import type { SupabaseClient } from "@supabase/supabase-js";
import type {
	DashboardDomainActivity,
	Draft,
	Note,
	NoteDomainPagesResult,
	NoteDomainSummary,
	NoteMetadata,
	NotesListPageResult,
	NotesListScopeType,
} from "../types/app";
import { type CreateNoteInput, resolveNotePayload } from "../utils/notes";
import { extractTags } from "../utils/tags";
import { normalizeUrl } from "../utils/url";

/**
 * ノート一覧のメタデータを取得する (Slim Fetching / レビューノート除外)
 */
export async function fetchNoteMetadatas(
	supabase: SupabaseClient,
	userId: string,
): Promise<NoteMetadata[]> {
	const { data, error } = await supabase
		.from("sitecue_notes")
		.select(
			"id, user_id, url_pattern, scope, note_type, is_pinned, is_resolved, is_favorite, is_expanded, sort_order, created_at, updated_at, draft_id, tags",
		)
		.eq("user_id", userId)
		.is("deleted_at", null)
		.neq("scope", "draft")
		.is("draft_id", null)
		.order("is_pinned", { ascending: false })
		.order("sort_order", { ascending: true })
		.order("created_at", { ascending: false });

	if (error) throw error;
	return (data as NoteMetadata[]) || [];
}

/**
 * 指定 ID のノート全文を単一取得する（詳細表示・0ms並列ハイドレーション用）
 */
export async function fetchNoteById(
	supabase: SupabaseClient,
	id: string,
): Promise<Note | undefined> {
	const { data, error } = await supabase
		.from("sitecue_notes")
		.select("*")
		.eq("id", id)
		.is("deleted_at", null)
		.maybeSingle();

	if (error) throw error;
	return (data as Note | null) ?? undefined;
}

export async function createNoteEntity(
	supabase: SupabaseClient,
	userId: string,
	input: CreateNoteInput,
): Promise<Note> {
	const payload = resolveNotePayload(input);

	// 未ピン留めノートの中から最も若い（最小の）sort_orderを取得する
	const { data: existingNotes, error: fetchError } = await supabase
		.from("sitecue_notes")
		.select("sort_order")
		.eq("user_id", userId)
		.eq("scope", payload.scope)
		.eq("is_pinned", false)
		.is("deleted_at", null)
		.order("sort_order", { ascending: true })
		.limit(1);

	if (fetchError) throw fetchError;

	let newSortOrder = 0.0;
	if (existingNotes && existingNotes.length > 0) {
		// 最小値からさらに -1.0 減算することで、ピン留め直下の最上部に差し込む若い値を採番
		newSortOrder = existingNotes[0].sort_order - 1.0;
	} else {
		// 未ピン留めノートが存在しない場合は、全ノートの最小値を取得して基準とする
		const { data: allNotes, error: allFetchError } = await supabase
			.from("sitecue_notes")
			.select("sort_order")
			.eq("user_id", userId)
			.eq("scope", payload.scope)
			.is("deleted_at", null)
			.order("sort_order", { ascending: true })
			.limit(1);

		if (allFetchError) throw allFetchError;
		newSortOrder =
			allNotes && allNotes.length > 0 ? allNotes[0].sort_order - 1.0 : 0.0;
	}

	const insertData = {
		user_id: userId,
		url_pattern: payload.url_pattern,
		content: payload.content,
		scope: payload.scope,
		note_type: payload.note_type,
		tags: payload.tags,
		sort_order: newSortOrder,
		is_expanded: false,
		is_favorite: false,
		is_pinned: false,
		is_resolved: false,
	};

	const { data, error } = await supabase
		.from("sitecue_notes")
		.insert(insertData)
		.select()
		.single();

	if (error) throw error;
	return data as Note;
}

/**
 * ノートを更新する
 */
export async function updateNoteEntity(
	supabase: SupabaseClient,
	id: string,
	updates: {
		content?: string;
		note_type?: Note["note_type"];
		scope?: Note["scope"];
		currentUrl?: string;
		is_resolved?: boolean;
		is_pinned?: boolean;
		is_favorite?: boolean;
		is_expanded?: boolean;
		sort_order?: number;
	},
): Promise<Note> {
	const updatePayload: Record<string, unknown> = {};

	if (updates.content !== undefined) {
		const trimmed = updates.content.trim();
		updatePayload.content = trimmed;
		updatePayload.tags = extractTags(trimmed);
	}

	if (updates.note_type !== undefined) {
		updatePayload.note_type = updates.note_type;
	}

	if (updates.scope !== undefined) {
		updatePayload.scope = updates.scope;
		if (updates.scope === "inbox" || updates.scope === "draft") {
			updatePayload.url_pattern = updates.scope;
		} else if (updates.currentUrl) {
			updatePayload.url_pattern = normalizeUrl(
				updates.currentUrl,
				updates.scope,
			);
		}
	}

	if (updates.is_resolved !== undefined)
		updatePayload.is_resolved = updates.is_resolved;
	if (updates.is_pinned !== undefined)
		updatePayload.is_pinned = updates.is_pinned;
	if (updates.is_favorite !== undefined)
		updatePayload.is_favorite = updates.is_favorite;
	if (updates.is_expanded !== undefined)
		updatePayload.is_expanded = updates.is_expanded;
	if (updates.sort_order !== undefined)
		updatePayload.sort_order = updates.sort_order;

	updatePayload.updated_at = new Date().toISOString();

	const { data, error } = await supabase
		.from("sitecue_notes")
		.update(updatePayload)
		.eq("id", id)
		.select()
		.single();

	if (error) throw error;
	return data as Note;
}

export interface FetchNotesListSlimParams {
	userId: string;
	scopeType: NotesListScopeType;
	domain?: string | null;
	exact?: string | null;
	noteType?: Note["note_type"] | "all" | null;
	includeResolved?: boolean;
	search?: string | null;
	limit?: number;
	offset?: number;
}

/**
 * ドメイン一覧と未解決件数を集計取得する（1行JSON返却で max_rows=1000 を回避）
 */
export async function fetchNoteDomainSummaries(
	supabase: SupabaseClient,
	userId: string,
): Promise<NoteDomainSummary[]> {
	const { data, error } = await supabase.rpc("get_notes_domain_summaries", {
		p_user_id: userId,
	});
	if (error) throw error;
	return (data as NoteDomainSummary[] | null) ?? [];
}

/**
 * 指定ドメイン配下のページ一覧と未解決件数を集計取得する（1行JSON返却で max_rows=1000 を回避）
 */
export async function fetchNoteDomainPages(
	supabase: SupabaseClient,
	userId: string,
	domain: string,
): Promise<NoteDomainPagesResult> {
	const { data, error } = await supabase.rpc("get_notes_domain_pages", {
		p_user_id: userId,
		p_domain: domain,
	});
	if (error) throw error;
	const payload = data as Partial<NoteDomainPagesResult> | null;
	return {
		all_unresolved_count: payload?.all_unresolved_count ?? 0,
		domain_unresolved_count: payload?.domain_unresolved_count ?? 0,
		pages: payload?.pages ?? [],
	};
}

/**
 * コンテキスト別のスリムノート一覧をページング取得する（200文字スニペット＋is_truncated）
 */
export async function fetchNotesListSlim(
	supabase: SupabaseClient,
	params: FetchNotesListSlimParams,
): Promise<NotesListPageResult> {
	const { data, error } = await supabase.rpc("get_notes_list_slim", {
		p_user_id: params.userId,
		p_scope_type: params.scopeType,
		p_domain: params.domain ?? null,
		p_exact: params.exact ?? null,
		p_note_type:
			params.noteType && params.noteType !== "all" ? params.noteType : null,
		p_include_resolved: params.includeResolved ?? false,
		p_search: params.search?.trim() ? params.search.trim() : null,
		p_limit: params.limit ?? 50,
		p_offset: params.offset ?? 0,
	});
	if (error) throw error;
	const payload = data as Partial<NotesListPageResult> | null;
	return {
		total_count: payload?.total_count ?? 0,
		has_more: payload?.has_more ?? false,
		items: payload?.items ?? [],
	};
}

const NOTE_CONTENTS_CHUNK_SIZE = 100;

/**
 * ノート本文をまとめて取得する (100件チャンク分割で URL 長制限および max_rows=1000 を回避)
 */
export async function fetchNoteContents(
	supabase: SupabaseClient,
	ids: string[],
): Promise<{ id: string; content: string }[]> {
	const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
	if (uniqueIds.length === 0) return [];
	const results: { id: string; content: string }[] = [];
	for (let i = 0; i < uniqueIds.length; i += NOTE_CONTENTS_CHUNK_SIZE) {
		const chunk = uniqueIds.slice(i, i + NOTE_CONTENTS_CHUNK_SIZE);
		const { data, error } = await supabase
			.from("sitecue_notes")
			.select("id, content")
			.in("id", chunk);
		if (error) throw error;
		if (data) {
			results.push(...data);
		}
	}
	return results;
}

/**
 * バッジ表示用の未解決ノートカウントを取得する
 */
export async function getMatchingNoteCount(
	supabase: SupabaseClient,
	domain: string,
	exact: string,
): Promise<number> {
	const { data, error } = await supabase.rpc("get_matching_active_note_count", {
		p_domain: domain,
		p_exact: exact,
	});

	if (error) throw error;
	return (data as number) || 0;
}

/**
 * ノートを削除する (単一)
 */
export async function deleteNoteEntity(
	supabase: SupabaseClient,
	id: string,
): Promise<string> {
	const { error } = await supabase.from("sitecue_notes").delete().eq("id", id);
	if (error) throw error;
	return id;
}

/**
 * ノートを削除する (複数)
 */
export async function deleteNotesEntity(
	supabase: SupabaseClient,
	ids: string[],
): Promise<string[]> {
	if (ids.length === 0) return [];
	const { error } = await supabase.from("sitecue_notes").delete().in("id", ids);
	if (error) throw error;
	return ids;
}

/**
 * URLパターンでノートを取得する (API用)
 */
export async function fetchNotesByUrlPattern(
	supabase: SupabaseClient,
	urlPattern?: string,
): Promise<Note[]> {
	let query = supabase.from("sitecue_notes").select("*").is("deleted_at", null);
	if (urlPattern) {
		query = query.eq("url_pattern", urlPattern);
	}
	const { data, error } = await query;
	if (error) throw error;
	return data as Note[];
}

export interface FetchExtensionNotesOptions {
	includeInbox?: boolean;
}

/**
 * 拡張機能用のノートメタデータ一覧を取得する (お気に入り・Inboxを除外して純粋なURLスコープのみ超軽量取得)
 */
export async function fetchExtensionNoteMetadatas(
	supabase: SupabaseClient,
	scopeUrls: { domain: string; exact: string },
	options?: FetchExtensionNotesOptions,
): Promise<Note[]> {
	const orConditions = [
		`and(url_pattern.eq."${scopeUrls.domain}",scope.eq.domain)`,
		`and(url_pattern.eq."${scopeUrls.exact}",scope.eq.exact)`,
	];

	if (options?.includeInbox) {
		orConditions.push("scope.eq.inbox");
	}

	const { data, error } = await supabase
		.from("sitecue_notes")
		.select(
			"id, user_id, url_pattern, scope, note_type, sort_order, created_at, is_expanded, is_favorite, is_pinned, is_resolved, tags",
		)
		.is("deleted_at", null)
		.or(orConditions.join(","))
		.order("sort_order", { ascending: true })
		.order("created_at", { ascending: true });

	if (error) throw error;
	return data as Note[];
}

/**
 * 拡張機能用のノート本文をHydration取得する
 */
export async function fetchExtensionNoteContents(
	supabase: SupabaseClient,
	scopeUrls: { domain: string; exact: string },
	options?: FetchExtensionNotesOptions,
): Promise<{ id: string; content: string }[]> {
	const orConditions = [
		`and(url_pattern.eq."${scopeUrls.domain}",scope.eq.domain)`,
		`and(url_pattern.eq."${scopeUrls.exact}",scope.eq.exact)`,
	];

	if (options?.includeInbox) {
		orConditions.push("scope.eq.inbox");
	}

	const { data, error } = await supabase
		.from("sitecue_notes")
		.select("id, content")
		.is("deleted_at", null)
		.or(orConditions.join(","));

	if (error) throw error;
	return data || [];
}

/**
 * 拡張機能用のお気に入りノートメタデータを全件取得する
 */
export async function fetchExtensionFavoriteMetadatas(
	supabase: SupabaseClient,
): Promise<Note[]> {
	const { data, error } = await supabase
		.from("sitecue_notes")
		.select(
			"id, user_id, url_pattern, scope, note_type, sort_order, created_at, is_expanded, is_favorite, is_pinned, is_resolved, tags",
		)
		.eq("is_favorite", true)
		.is("deleted_at", null)
		.order("sort_order", { ascending: true })
		.order("created_at", { ascending: true });

	if (error) throw error;
	return data as Note[];
}

/**
 * 拡張機能用のお気に入りノート本文を取得する (Hydration用)
 */
export async function fetchExtensionFavoriteContents(
	supabase: SupabaseClient,
): Promise<{ id: string; content: string }[]> {
	const { data, error } = await supabase
		.from("sitecue_notes")
		.select("id, content")
		.eq("is_favorite", true)
		.is("deleted_at", null);

	if (error) throw error;
	return data || [];
}

/**
 * Inboxノートのメタデータを単独オンデマンド取得する
 */
export async function fetchExtensionInboxMetadatas(
	supabase: SupabaseClient,
): Promise<Note[]> {
	const { data, error } = await supabase
		.from("sitecue_notes")
		.select(
			"id, user_id, url_pattern, scope, note_type, sort_order, created_at, is_expanded, is_favorite, is_pinned, is_resolved, tags",
		)
		.eq("scope", "inbox")
		.is("deleted_at", null)
		.order("sort_order", { ascending: true })
		.order("created_at", { ascending: true });

	if (error) throw error;
	return data as Note[];
}

/**
 * Inboxノートの本文を単独Hydration取得する
 */
export async function fetchExtensionInboxContents(
	supabase: SupabaseClient,
): Promise<{ id: string; content: string }[]> {
	const { data, error } = await supabase
		.from("sitecue_notes")
		.select("id, content")
		.eq("scope", "inbox")
		.is("deleted_at", null);

	if (error) throw error;
	return data || [];
}

/**
 * ノート数が多い上位ドメインのアクティビティを取得する (RSC用)
 */
export async function fetchTopDomainActivity(
	supabase: SupabaseClient,
	userId: string,
	limit = 6,
): Promise<{ domain: string; noteCount: number }[]> {
	const { data, error } = await supabase
		.from("sitecue_notes")
		.select("url_pattern")
		.eq("user_id", userId)
		.eq("scope", "domain")
		.is("deleted_at", null);

	if (error) throw error;
	if (!data) return [];

	const counts: Record<string, number> = {};
	for (const row of data) {
		if (row.url_pattern) {
			counts[row.url_pattern] = (counts[row.url_pattern] || 0) + 1;
		}
	}

	return Object.entries(counts)
		.map(([domain, count]) => ({ domain, noteCount: count }))
		.sort((a, b) => b.noteCount - a.noteCount)
		.slice(0, limit);
}

/**
 * ダッシュボード用のドメインアクティビティを一括取得する (RSC用)
 * N+1クエリを回避し、単一のRPCで取得する。
 */
export async function fetchDashboardDomainActivity(
	supabase: SupabaseClient,
	userId: string,
	limit = 6,
): Promise<DashboardDomainActivity[]> {
	const { data, error } = await supabase.rpc("get_dashboard_domain_activity", {
		p_user_id: userId,
		p_limit: limit,
	});
	if (error) throw error;
	return (data as DashboardDomainActivity[]) || [];
}

/**
 * ノートおよびドラフトをキーワード・タグで横断検索する
 */
export async function searchNotesAndDrafts(
	supabase: SupabaseClient,
	params: { q?: string; tags?: string },
): Promise<{ notes: Note[]; drafts: Draft[] }> {
	const { q, tags } = params;
	if (!q && !tags) return { notes: [], drafts: [] };

	let notesQuery = q
		? supabase.rpc("search_notes", { search_query: q })
		: supabase
				.from("sitecue_notes")
				.select(
					"id, user_id, url_pattern, scope, note_type, content, is_pinned, is_resolved, is_favorite, is_expanded, sort_order, created_at, updated_at, draft_id, tags",
				)
				.is("deleted_at", null);

	if (tags) {
		const tagsArray = tags.split(",");
		notesQuery = notesQuery.contains("tags", tagsArray);
	}

	let draftsQuery = q
		? supabase.rpc("search_drafts", { search_query: q })
		: supabase.from("sitecue_drafts").select("*").is("deleted_at", null);

	if (tags) {
		const tagsArray = tags.split(",");
		draftsQuery = draftsQuery.contains("tags", tagsArray);
	}

	const [notesResult, draftsResult] = await Promise.all([
		notesQuery
			.order("is_pinned", { ascending: false })
			.order("created_at", { ascending: false }),
		draftsQuery.order("updated_at", { ascending: false }),
	]);

	if (notesResult.error) throw notesResult.error;
	if (draftsResult.error) throw draftsResult.error;

	return {
		notes: (notesResult.data as Note[]) || [],
		drafts: (draftsResult.data as Draft[]) || [],
	};
}

/**
 * ノートをゴミ箱へ移動する（論理削除）
 */
export async function softDeleteNoteEntity(
	supabase: SupabaseClient,
	id: string,
): Promise<Note> {
	const now = new Date().toISOString();
	const { data, error } = await supabase
		.from("sitecue_notes")
		.update({
			deleted_at: now,
			updated_at: now,
		})
		.eq("id", id)
		.select()
		.single();

	if (error) throw error;
	return data as Note;
}

/**
 * 複数のノートをゴミ箱へ移動する（一括論理削除）
 */
export async function softDeleteNotesEntity(
	supabase: SupabaseClient,
	ids: string[],
): Promise<string[]> {
	if (ids.length === 0) return [];
	const now = new Date().toISOString();
	const { error } = await supabase
		.from("sitecue_notes")
		.update({
			deleted_at: now,
			updated_at: now,
		})
		.in("id", ids);

	if (error) throw error;
	return ids;
}

/**
 * ゴミ箱内のノートを復元する
 */
export async function restoreNoteEntity(
	supabase: SupabaseClient,
	id: string,
): Promise<Note> {
	const { data, error } = await supabase
		.from("sitecue_notes")
		.update({
			deleted_at: null,
			updated_at: new Date().toISOString(),
		})
		.eq("id", id)
		.select()
		.single();

	if (error) throw error;
	return data as Note;
}

/**
 * 保持期限内のゴミ箱ノート一覧を取得する（Basecamp ゴミ箱ビュー用）
 */
export async function fetchTrashNotes(
	supabase: SupabaseClient,
	userId: string,
	retentionDays: number,
): Promise<Note[]> {
	const cutoff = new Date(
		Date.now() - retentionDays * 24 * 60 * 60 * 1000,
	).toISOString();

	const { data, error } = await supabase
		.from("sitecue_notes")
		.select("*")
		.eq("user_id", userId)
		.not("deleted_at", "is", null)
		.gte("deleted_at", cutoff)
		.order("deleted_at", { ascending: false });

	if (error) throw error;
	return (data as Note[]) || [];
}

/**
 * ゴミ箱内のノートを完全に物理削除する（単一・Basecamp ゴミ箱ビュー用）
 */
export async function permanentlyDeleteNoteEntity(
	supabase: SupabaseClient,
	id: string,
): Promise<string> {
	return deleteNoteEntity(supabase, id);
}

/**
 * ユーザーのゴミ箱を空にする（一括物理削除・Basecamp ゴミ箱ビュー用）
 */
export async function emptyTrashNotesEntity(
	supabase: SupabaseClient,
	userId: string,
): Promise<void> {
	const { error } = await supabase
		.from("sitecue_notes")
		.delete()
		.eq("user_id", userId)
		.not("deleted_at", "is", null);

	if (error) throw error;
}

/**
 * Draft Studio の Materials タブ用に、ドラフト紐づき以外のノートを検索する（論理削除除外・RPC利用）
 */
export async function searchMaterialNotes(
	supabase: SupabaseClient,
	keyword: string,
): Promise<Note[]> {
	const trimmed = keyword.trim();
	if (!trimmed) return [];
	const { data, error } = await supabase
		.rpc("search_notes", { search_query: trimmed })
		.is("draft_id", null)
		.order("created_at", { ascending: false });
	if (error) throw error;
	return (data as Note[]) || [];
}

/**
 * 指定ドラフトに紐づくレビューノート一覧を取得する（論理削除除外）
 */
export async function fetchDraftReviewNotes(
	supabase: SupabaseClient,
	draftId: string,
): Promise<Note[]> {
	const { data, error } = await supabase
		.from("sitecue_notes")
		.select("*")
		.eq("draft_id", draftId)
		.is("deleted_at", null)
		.order("created_at", { ascending: false });
	if (error) throw error;
	return (data as Note[]) || [];
}

/**
 * 複数ノートを一括 Upsert する（Draft Studio のレビューノート一括保存用）
 */
export async function upsertNotesEntity(
	supabase: SupabaseClient,
	notes: Partial<Note>[],
): Promise<Note[]> {
	if (notes.length === 0) return [];
	const { data, error } = await supabase
		.from("sitecue_notes")
		.upsert(notes)
		.select();
	if (error) throw error;
	return (data as Note[]) || [];
}
