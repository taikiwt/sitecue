"use client";

import {
	type CreateNoteInput,
	createNoteEntity,
	emptyTrashNotesEntity,
	fetchNoteById,
	fetchNoteContents,
	fetchNoteDomainPages,
	fetchNoteDomainSummaries,
	fetchNoteMetadatas,
	fetchNotesListSlim,
	fetchTrashNotes,
	type Note,
	type NoteDomainPagesResult,
	type NoteDomainSummary,
	type NotesListPageResult,
	type NotesListScopeType,
	type NoteType,
	normalizeUrlForGrouping,
	permanentlyDeleteNoteEntity,
	restoreNoteEntity,
	SHARED_LIMITS,
	type SlimNote,
	searchNotesAndDrafts,
	softDeleteNoteEntity,
	softDeleteNotesEntity,
	updateNoteEntity,
	upsertNotesEntity,
	type ViewScope,
} from "@sitecue/shared";
import {
	type InfiniteData,
	type Query,
	type QueryClient,
	useInfiniteQuery,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type { Draft } from "@/app/(dashboard)/notes/types";
import {
	getCachedAuthUser,
	STORAGE_COUNTS_QUERY_KEY,
} from "@/hooks/useAuthQuery";
import { DASHBOARD_QUERY_KEY } from "@/hooks/useDashboardQuery";
import { broadcastCacheSync } from "@/hooks/useTabSync";
import { createClient } from "@/utils/supabase/client";

export const NOTES_QUERY_KEY = ["notes"];
export const TRASH_NOTES_QUERY_KEY = ["trash-notes"];
export const NOTES_LIST_PAGE_SIZE = 50;
export const BULK_COPY_MAX_NOTES = SHARED_LIMITS.BULK_COPY_MAX;
const SLIM_NOTE_CONTENT_LIMIT = 200;

export interface NotesListQueryParams {
	scopeType: NotesListScopeType;
	domain?: string | null;
	exact?: string | null;
	noteType?: NoteType | "all";
	includeResolved: boolean;
	search?: string;
}

type NotesSearchCache = { notes: Note[]; drafts: Draft[] | unknown[] };
type NotesCacheData =
	| Note[]
	| NotesSearchCache
	| Note
	| InfiniteData<NotesListPageResult>
	| NoteDomainSummary[]
	| NoteDomainPagesResult
	| undefined;

export function toSlimNote(note: Note): SlimNote {
	const content = note.content ?? "";
	return {
		...note,
		content: content.slice(0, SLIM_NOTE_CONTENT_LIMIT),
		is_truncated: content.length > SLIM_NOTE_CONTENT_LIMIT,
	};
}

function sortNotes(notes: Note[]): Note[] {
	return [...notes].sort((a, b) => {
		if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
		if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
		return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
	});
}

function sortNotesByScope<T extends Note>(
	notes: T[],
	scopeType?: NotesListScopeType,
): T[] {
	if (scopeType === "domain_all") {
		return [...notes].sort(
			(a, b) =>
				new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
		);
	}
	return [...notes].sort((a, b) => {
		if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
		if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
		return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
	});
}

function extractNoteDomain(urlPattern: string): string {
	return normalizeUrlForGrouping(urlPattern).split("/")[0] || "";
}

function isLegacyOrDetailOrSearchQuery(query: Query): boolean {
	const subKey = query.queryKey[1];
	return subKey !== "domains" && subKey !== "pages" && subKey !== "list";
}

function matchesListContext(queryKey: readonly unknown[], note: Note): boolean {
	if (queryKey[0] !== "notes" || queryKey[1] !== "list") return false;
	const scopeType = queryKey[2] as NotesListScopeType;
	const domain = String(queryKey[3] ?? "");
	const exact = String(queryKey[4] ?? "");
	const noteType = String(queryKey[5] ?? "all");
	const includeResolved = Boolean(queryKey[6]);
	const search = String(queryKey[7] ?? "").trim();

	if (search) return false;
	if (!includeResolved && note.is_resolved) return false;
	if (noteType !== "all" && note.note_type !== noteType) return false;

	if (scopeType === "inbox") return note.scope === "inbox";
	if (scopeType === "domain_all") {
		return (
			(note.scope === "domain" || note.scope === "exact") &&
			extractNoteDomain(note.url_pattern) === domain
		);
	}
	if (scopeType === "domain_only") {
		return (
			note.scope === "domain" && extractNoteDomain(note.url_pattern) === domain
		);
	}
	if (scopeType === "exact") {
		return note.scope === "exact" && note.url_pattern === exact;
	}
	return false;
}

function syncInfiniteListsOnCreate(queryClient: QueryClient, newNote: Note) {
	const slimNote = toSlimNote(newNote);
	const listEntries = queryClient.getQueriesData<
		InfiniteData<NotesListPageResult>
	>({
		queryKey: [...NOTES_QUERY_KEY, "list"],
	});
	for (const [queryKey, data] of listEntries) {
		if (!data || !Array.isArray(data.pages) || data.pages.length === 0) {
			continue;
		}
		if (!matchesListContext(queryKey, newNote)) continue;
		const scopeType = queryKey[2] as NotesListScopeType;
		const exists = data.pages.some((p) =>
			p.items.some((item) => item.id === newNote.id),
		);
		const nextPages = data.pages.map((page, index) => {
			if (index !== 0) {
				return {
					...page,
					total_count: exists ? page.total_count : page.total_count + 1,
				};
			}
			const baseItems = exists
				? page.items.map((item) => (item.id === newNote.id ? slimNote : item))
				: [slimNote, ...page.items];
			return {
				...page,
				total_count: exists ? page.total_count : page.total_count + 1,
				items: sortNotesByScope(baseItems, scopeType),
			};
		});
		queryClient.setQueryData<InfiniteData<NotesListPageResult>>(queryKey, {
			...data,
			pages: nextPages,
		});
	}
}

function syncInfiniteListsOnUpdate(
	queryClient: QueryClient,
	updatedNote: Note,
) {
	const slimNote = toSlimNote(updatedNote);
	const listEntries = queryClient.getQueriesData<
		InfiniteData<NotesListPageResult>
	>({
		queryKey: [...NOTES_QUERY_KEY, "list"],
	});
	for (const [queryKey, data] of listEntries) {
		if (!data || !Array.isArray(data.pages)) continue;
		const scopeType = queryKey[2] as NotesListScopeType;
		const noteTypeFilter = String(queryKey[5] ?? "all");
		const includeResolved = Boolean(queryKey[6]);
		const shouldKeep =
			(includeResolved || !updatedNote.is_resolved) &&
			(noteTypeFilter === "all" || updatedNote.note_type === noteTypeFilter);

		let foundInCache = false;
		const flattened = data.pages.flatMap((page) => page.items);
		const nextItems: SlimNote[] = [];
		for (const item of flattened) {
			if (item.id === updatedNote.id) {
				foundInCache = true;
				if (shouldKeep) {
					nextItems.push(slimNote);
				}
			} else {
				nextItems.push(item);
			}
		}
		if (!foundInCache) continue;

		const sorted = sortNotesByScope(nextItems, scopeType);
		const countDelta = shouldKeep ? 0 : -1;
		let cursor = 0;
		const nextPages = data.pages.map((page, index) => {
			const sliceLen =
				index === data.pages.length - 1
					? sorted.length - cursor
					: Math.min(page.items.length, Math.max(0, sorted.length - cursor));
			const pageItems = sorted.slice(cursor, cursor + sliceLen);
			cursor += sliceLen;
			return {
				...page,
				total_count: Math.max(0, page.total_count + countDelta),
				items: pageItems,
			};
		});
		queryClient.setQueryData<InfiniteData<NotesListPageResult>>(queryKey, {
			...data,
			pages: nextPages,
		});
	}
}

function syncInfiniteListsOnDelete(
	queryClient: QueryClient,
	deletedIds: Set<string>,
) {
	const listEntries = queryClient.getQueriesData<
		InfiniteData<NotesListPageResult>
	>({
		queryKey: [...NOTES_QUERY_KEY, "list"],
	});
	for (const [queryKey, data] of listEntries) {
		if (!data || !Array.isArray(data.pages)) continue;
		let removedCount = 0;
		const filteredPages = data.pages.map((page) => {
			const nextItems = page.items.filter((item) => {
				if (deletedIds.has(item.id)) {
					removedCount += 1;
					return false;
				}
				return true;
			});
			return { ...page, items: nextItems };
		});
		if (removedCount === 0) continue;
		queryClient.setQueryData<InfiniteData<NotesListPageResult>>(queryKey, {
			...data,
			pages: filteredPages.map((page) => ({
				...page,
				total_count: Math.max(0, page.total_count - removedCount),
			})),
		});
	}
}

export function useFetchNoteDomainSummaries(options?: { enabled?: boolean }) {
	const queryClient = useQueryClient();
	return useQuery<NoteDomainSummary[]>({
		queryKey: [...NOTES_QUERY_KEY, "domains"],
		enabled: options?.enabled ?? true,
		staleTime: 5 * 60 * 1000,
		queryFn: async () => {
			const supabase = createClient();
			const user = await getCachedAuthUser(queryClient, supabase);
			if (!user) throw new Error("User not authenticated");
			return fetchNoteDomainSummaries(supabase, user.id);
		},
	});
}

export function useFetchNoteDomainPages(
	domain?: string | null,
	options?: { enabled?: boolean },
) {
	const queryClient = useQueryClient();
	const targetDomain = domain ?? "";
	return useQuery<NoteDomainPagesResult>({
		queryKey: [...NOTES_QUERY_KEY, "pages", targetDomain],
		enabled: Boolean(targetDomain) && (options?.enabled ?? true),
		staleTime: 5 * 60 * 1000,
		queryFn: async () => {
			const supabase = createClient();
			const user = await getCachedAuthUser(queryClient, supabase);
			if (!user) throw new Error("User not authenticated");
			return fetchNoteDomainPages(supabase, user.id, targetDomain);
		},
	});
}

export function useFetchNotesList(
	params: NotesListQueryParams,
	options?: { enabled?: boolean },
) {
	const queryClient = useQueryClient();
	const normalizedSearch = params.search?.trim() ?? "";
	return useInfiniteQuery<NotesListPageResult>({
		queryKey: [
			...NOTES_QUERY_KEY,
			"list",
			params.scopeType,
			params.domain ?? "",
			params.exact ?? "",
			params.noteType ?? "all",
			params.includeResolved,
			normalizedSearch,
		],
		enabled: options?.enabled ?? true,
		staleTime: 5 * 60 * 1000,
		initialPageParam: 0,
		getNextPageParam: (lastPage, allPages) => {
			if (!lastPage.has_more) return undefined;
			return allPages.reduce((sum, page) => sum + page.items.length, 0);
		},
		queryFn: async ({ pageParam }) => {
			const supabase = createClient();
			const user = await getCachedAuthUser(queryClient, supabase);
			if (!user) throw new Error("User not authenticated");
			return fetchNotesListSlim(supabase, {
				userId: user.id,
				scopeType: params.scopeType,
				domain: params.domain,
				exact: params.exact,
				noteType: params.noteType ?? "all",
				includeResolved: params.includeResolved,
				search: normalizedSearch,
				limit: NOTES_LIST_PAGE_SIZE,
				offset: typeof pageParam === "number" ? pageParam : 0,
			});
		},
	});
}

export function useFetchNotes(options?: { enabled?: boolean }) {
	const queryClient = useQueryClient();

	return useQuery({
		queryKey: NOTES_QUERY_KEY,
		enabled: options?.enabled ?? true,
		staleTime: 5 * 60 * 1000, // 5分間はバックグラウンドフェッチによる上書きを防ぐ
		queryFn: async (): Promise<Note[]> => {
			const supabase = createClient();
			const user = await getCachedAuthUser(queryClient, supabase);
			if (!user) throw new Error("User not authenticated");

			const metadatas = await fetchNoteMetadatas(supabase, user.id);

			// 既存の一覧キャッシュおよび並列取得済みの詳細キャッシュから本文 (content) を保護・マージする
			const existingContentMap = new Map<string, string>();
			const existingCache = queryClient.getQueryData<Note[]>(NOTES_QUERY_KEY);
			if (Array.isArray(existingCache)) {
				for (const n of existingCache) {
					if (n.content !== undefined) {
						existingContentMap.set(n.id, n.content);
					}
				}
			}
			const detailEntries = queryClient.getQueriesData<Note | undefined>({
				queryKey: [...NOTES_QUERY_KEY, "detail"],
			});
			for (const [, detailNote] of detailEntries) {
				if (detailNote && detailNote.content !== undefined) {
					existingContentMap.set(detailNote.id, detailNote.content);
				}
			}

			return metadatas.map((meta) => {
				const existingContent = existingContentMap.get(meta.id);
				return {
					...meta,
					...(existingContent !== undefined
						? { content: existingContent }
						: {}),
				};
			}) as unknown as Note[];
		},
	});
}

export function useFetchNote(id?: string, options?: { enabled?: boolean }) {
	const queryClient = useQueryClient();
	const isEnabled = Boolean(id) && (options?.enabled ?? true);

	return useQuery({
		queryKey: [...NOTES_QUERY_KEY, "detail", id],
		enabled: isEnabled,
		staleTime: 5 * 60 * 1000,
		queryFn: async (): Promise<Note | undefined> => {
			if (!id) return undefined;
			const supabase = createClient();
			const fetched = await fetchNoteById(supabase, id);
			if (fetched) {
				queryClient.setQueriesData<NotesCacheData>(
					{
						queryKey: NOTES_QUERY_KEY,
						predicate: isLegacyOrDetailOrSearchQuery,
					},
					(old) => {
						if (!old || "pages" in old) return old;
						if (Array.isArray(old)) {
							return (old as Note[]).map((n) =>
								n.id === fetched.id ? { ...n, content: fetched.content } : n,
							);
						}
						if ("notes" in old) {
							return {
								...old,
								notes: old.notes.map((n) =>
									n.id === fetched.id ? { ...n, content: fetched.content } : n,
								),
							};
						}
						return old;
					},
				);
			}
			return fetched;
		},
	});
}

export function useCreateNote() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (input: CreateNoteInput) => {
			const supabase = createClient();
			const user = await getCachedAuthUser(queryClient, supabase);
			if (!user) throw new Error("User not authenticated");

			return await createNoteEntity(supabase, user.id, input);
		},
		onSuccess: (newNote) => {
			queryClient.setQueryData<Note | undefined>(
				[...NOTES_QUERY_KEY, "detail", newNote.id],
				newNote,
			);
			syncInfiniteListsOnCreate(queryClient, newNote);

			// 1. 手元キャッシュへ 0ms 即時追加（domains / pages / list は除外して安全更新）
			queryClient.setQueriesData<NotesCacheData>(
				{
					queryKey: NOTES_QUERY_KEY,
					predicate: isLegacyOrDetailOrSearchQuery,
				},
				(old) => {
					if (!old || "pages" in old) return old;
					if (Array.isArray(old)) {
						const notesArray = old as Note[];
						const exists = notesArray.some((n) => n.id === newNote.id);
						const updated = exists
							? notesArray.map((n) => (n.id === newNote.id ? newNote : n))
							: [newNote, ...notesArray];
						return sortNotes(updated);
					}
					if ("notes" in old) {
						const exists = old.notes.some((n) => n.id === newNote.id);
						const updated = exists
							? old.notes.map((n) => (n.id === newNote.id ? newNote : n))
							: [newNote, ...old.notes];
						return {
							...old,
							notes: sortNotes(updated),
						};
					}
					return old;
				},
			);

			// 2. 関連キャッシュを一括バックグラウンド再検証
			queryClient.invalidateQueries({ queryKey: NOTES_QUERY_KEY });
			queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEY });
			queryClient.invalidateQueries({ queryKey: STORAGE_COUNTS_QUERY_KEY });
			broadcastCacheSync(NOTES_QUERY_KEY);
			broadcastCacheSync(DASHBOARD_QUERY_KEY);
		},
	});
}

export function useUpdateNote() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async ({
			id,
			updates,
		}: {
			id: string;
			updates: {
				content?: string;
				note_type?: NoteType;
				scope?: ViewScope;
				currentUrl?: string;
				is_resolved?: boolean;
				is_pinned?: boolean;
				is_favorite?: boolean;
				is_expanded?: boolean;
				sort_order?: number;
			};
		}) => {
			const supabase = createClient();
			return await updateNoteEntity(supabase, id, updates);
		},
		onSuccess: (updatedNote) => {
			queryClient.setQueryData<Note | undefined>(
				[...NOTES_QUERY_KEY, "detail", updatedNote.id],
				updatedNote,
			);
			syncInfiniteListsOnUpdate(queryClient, updatedNote);

			// プレフィックス一致でキャッシュを一括分配・更新する規約を順守
			queryClient.setQueriesData<NotesCacheData>(
				{
					queryKey: NOTES_QUERY_KEY,
					predicate: isLegacyOrDetailOrSearchQuery,
				},
				(old) => {
					if (!old || "pages" in old) return old;
					if (Array.isArray(old)) {
						const updated = (old as Note[]).map((note) =>
							note.id === updatedNote.id ? updatedNote : note,
						);
						return sortNotes(updated);
					}
					if ("notes" in old) {
						const updated = old.notes.map((note) =>
							note.id === updatedNote.id ? updatedNote : note,
						);
						return {
							...old,
							notes: sortNotes(updated),
						};
					}
					if ("id" in old) {
						return old.id === updatedNote.id ? updatedNote : old;
					}
					return old;
				},
			);
			queryClient.invalidateQueries({ queryKey: NOTES_QUERY_KEY });
			queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEY });
			broadcastCacheSync(NOTES_QUERY_KEY);
			broadcastCacheSync(DASHBOARD_QUERY_KEY);
		},
	});
}

export function useDeleteNote() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (id: string) => {
			const supabase = createClient();
			return await softDeleteNoteEntity(supabase, id);
		},
		onSuccess: (deletedNote) => {
			queryClient.removeQueries({
				queryKey: [...NOTES_QUERY_KEY, "detail", deletedNote.id],
				exact: true,
			});
			syncInfiniteListsOnDelete(queryClient, new Set([deletedNote.id]));
			queryClient.setQueriesData<NotesCacheData>(
				{
					queryKey: NOTES_QUERY_KEY,
					predicate: isLegacyOrDetailOrSearchQuery,
				},
				(old) => {
					if (!old || "pages" in old) return old;
					if (Array.isArray(old)) {
						return (old as Note[]).filter((note) => note.id !== deletedNote.id);
					}
					if ("notes" in old) {
						return {
							...old,
							notes: old.notes.filter((note) => note.id !== deletedNote.id),
						};
					}
					if ("id" in old) {
						return old.id === deletedNote.id ? undefined : old;
					}
					return old;
				},
			);

			queryClient.invalidateQueries({ queryKey: NOTES_QUERY_KEY });
			queryClient.invalidateQueries({ queryKey: TRASH_NOTES_QUERY_KEY });
			queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEY });
			queryClient.invalidateQueries({ queryKey: STORAGE_COUNTS_QUERY_KEY });
			broadcastCacheSync(NOTES_QUERY_KEY);
			broadcastCacheSync(TRASH_NOTES_QUERY_KEY);
			broadcastCacheSync(DASHBOARD_QUERY_KEY);
		},
	});
}

/**
 * Lazily fetch content for multiple notes and update the query cache.
 */
export function useFetchNoteContents() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (ids: string[]) => {
			const supabase = createClient();
			return await fetchNoteContents(supabase, ids);
		},
		onSuccess: (contents) => {
			if (contents.length === 0) return;

			const contentMap = new Map(contents.map((n) => [n.id, n.content]));

			queryClient.setQueriesData<NotesCacheData>(
				{
					queryKey: NOTES_QUERY_KEY,
					predicate: isLegacyOrDetailOrSearchQuery,
				},
				(old) => {
					if (!old || "pages" in old) return old;

					const updateNote = (n: Note): Note =>
						contentMap.has(n.id)
							? ({ ...n, content: contentMap.get(n.id) } as Note)
							: n;

					if (Array.isArray(old)) {
						return (old as Note[]).map(updateNote);
					}
					if ("notes" in old) {
						return { ...old, notes: old.notes.map(updateNote) };
					}
					if ("id" in old) {
						return updateNote(old);
					}
					return old;
				},
			);
		},
	});
}

export function useUpsertNotes() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (notes: Partial<Note>[]) => {
			if (notes.length === 0) return [];
			const supabase = createClient();
			return await upsertNotesEntity(supabase, notes);
		},
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: NOTES_QUERY_KEY });
			queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEY });
			broadcastCacheSync(NOTES_QUERY_KEY);
			broadcastCacheSync(DASHBOARD_QUERY_KEY);
		},
	});
}

export function useDeleteNotes() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (ids: string[]) => {
			const supabase = createClient();
			return await softDeleteNotesEntity(supabase, ids);
		},
		onSuccess: (deletedIds) => {
			const deletedSet = new Set(deletedIds);
			for (const id of deletedIds) {
				queryClient.removeQueries({
					queryKey: [...NOTES_QUERY_KEY, "detail", id],
					exact: true,
				});
			}
			syncInfiniteListsOnDelete(queryClient, deletedSet);
			queryClient.setQueriesData<NotesCacheData>(
				{
					queryKey: NOTES_QUERY_KEY,
					predicate: isLegacyOrDetailOrSearchQuery,
				},
				(old) => {
					if (!old || "pages" in old) return old;
					if (Array.isArray(old)) {
						return (old as Note[]).filter((note) => !deletedSet.has(note.id));
					}
					if ("notes" in old) {
						return {
							...old,
							notes: old.notes.filter((note) => !deletedSet.has(note.id)),
						};
					}
					if ("id" in old) {
						return deletedSet.has(old.id) ? undefined : old;
					}
					return old;
				},
			);
			queryClient.invalidateQueries({ queryKey: NOTES_QUERY_KEY });
			queryClient.invalidateQueries({ queryKey: TRASH_NOTES_QUERY_KEY });
			queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEY });
			queryClient.invalidateQueries({ queryKey: STORAGE_COUNTS_QUERY_KEY });
			broadcastCacheSync(NOTES_QUERY_KEY);
			broadcastCacheSync(TRASH_NOTES_QUERY_KEY);
			broadcastCacheSync(DASHBOARD_QUERY_KEY);
		},
	});
}

export function useFetchTrashNotes(retentionDays: number) {
	const queryClient = useQueryClient();

	return useQuery({
		queryKey: [...TRASH_NOTES_QUERY_KEY, retentionDays],
		staleTime: 60 * 1000,
		queryFn: async (): Promise<Note[]> => {
			const supabase = createClient();
			const user = await getCachedAuthUser(queryClient, supabase);
			if (!user) throw new Error("User not authenticated");

			return await fetchTrashNotes(supabase, user.id, retentionDays);
		},
	});
}

export function useRestoreNote() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (id: string) => {
			const supabase = createClient();
			return await restoreNoteEntity(supabase, id);
		},
		onSuccess: (restoredNote) => {
			queryClient.setQueriesData<Note[]>(
				{ queryKey: TRASH_NOTES_QUERY_KEY },
				(old) => {
					if (!old || !Array.isArray(old)) return old;
					return old.filter((n) => n.id !== restoredNote.id);
				},
			);
			queryClient.invalidateQueries({ queryKey: TRASH_NOTES_QUERY_KEY });
			queryClient.invalidateQueries({ queryKey: NOTES_QUERY_KEY });
			queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEY });
			queryClient.invalidateQueries({ queryKey: STORAGE_COUNTS_QUERY_KEY });
			broadcastCacheSync(TRASH_NOTES_QUERY_KEY);
			broadcastCacheSync(NOTES_QUERY_KEY);
			broadcastCacheSync(DASHBOARD_QUERY_KEY);
		},
	});
}

export function usePermanentlyDeleteNote() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (id: string) => {
			const supabase = createClient();
			return await permanentlyDeleteNoteEntity(supabase, id);
		},
		onSuccess: (deletedId) => {
			queryClient.setQueriesData<Note[]>(
				{ queryKey: TRASH_NOTES_QUERY_KEY },
				(old) => {
					if (!old || !Array.isArray(old)) return old;
					return old.filter((n) => n.id !== deletedId);
				},
			);
			queryClient.invalidateQueries({ queryKey: TRASH_NOTES_QUERY_KEY });
			broadcastCacheSync(TRASH_NOTES_QUERY_KEY);
		},
	});
}

export function useEmptyTrashNotes() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async () => {
			const supabase = createClient();
			const user = await getCachedAuthUser(queryClient, supabase);
			if (!user) throw new Error("User not authenticated");
			await emptyTrashNotesEntity(supabase, user.id);
		},
		onSuccess: () => {
			queryClient.setQueriesData<Note[]>(
				{ queryKey: TRASH_NOTES_QUERY_KEY },
				() => [],
			);
			queryClient.invalidateQueries({ queryKey: TRASH_NOTES_QUERY_KEY });
			broadcastCacheSync(TRASH_NOTES_QUERY_KEY);
		},
	});
}

export function useSearchNotes(
	q?: string,
	tags?: string,
	options: { enabled?: boolean } = {},
) {
	return useQuery({
		queryKey: [...NOTES_QUERY_KEY, "search", q, tags],
		queryFn: async () => {
			if (!q && !tags) return { notes: [], drafts: [] };
			const supabase = createClient();
			return await searchNotesAndDrafts(supabase, { q, tags });
		},
		staleTime: 5 * 60 * 1000,
		...options,
	});
}
