import { describe, expect, it, vi } from "vitest";
import {
	deleteNoteEntity,
	fetchDraftReviewNotes,
	fetchExtensionFavoriteMetadatas,
	fetchExtensionInboxMetadatas,
	fetchExtensionNoteMetadatas,
	fetchNoteById,
	fetchNoteContents,
	fetchNoteDomainPages,
	fetchNoteDomainSummaries,
	fetchNoteMetadatas,
	fetchNotesListSlim,
	getMatchingNoteCount,
	restoreNoteEntity,
	searchNotesAndDrafts,
	softDeleteNoteEntity,
	softDeleteNotesEntity,
	updateNoteEntity,
	upsertNotesEntity,
} from "./notes";

// biome-ignore lint/suspicious/noExplicitAny: モック構築用
type AnyClient = any;

describe("Shared DAL: notes", () => {
	it("fetchNoteMetadatasがレビューノートを除外した正しいクエリチェーンを構築してデータを返すこと", async () => {
		const mockData = [{ id: "note-1", url_pattern: "example.com" }];

		// Supabaseクライアントのメソッドチェーンを正確にモック化
		const mockOrder3 = vi
			.fn()
			.mockResolvedValue({ data: mockData, error: null });
		const mockOrder2 = vi.fn().mockReturnValue({ order: mockOrder3 });
		const mockOrder1 = vi.fn().mockReturnValue({ order: mockOrder2 });
		const mockIsDraftId = vi.fn().mockReturnValue({ order: mockOrder1 });
		const mockNeqScope = vi.fn().mockReturnValue({ is: mockIsDraftId });
		const mockIsDeleted = vi.fn().mockReturnValue({ neq: mockNeqScope });
		const mockEq = vi.fn().mockReturnValue({ is: mockIsDeleted });
		const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
		const mockFrom = vi.fn().mockReturnValue({ select: mockSelect });
		const supabase: AnyClient = { from: mockFrom };

		const res = await fetchNoteMetadatas(supabase, "user-123");

		expect(mockFrom).toHaveBeenCalledWith("sitecue_notes");
		expect(mockSelect).toHaveBeenCalled();
		expect(mockEq).toHaveBeenCalledWith("user_id", "user-123");
		expect(mockIsDeleted).toHaveBeenCalledWith("deleted_at", null);
		expect(mockNeqScope).toHaveBeenCalledWith("scope", "draft");
		expect(mockIsDraftId).toHaveBeenCalledWith("draft_id", null);
		expect(res).toEqual(mockData);
	});

	it("fetchNoteByIdがdeleted_at IS NULL条件付きで単一ノートを取得すること", async () => {
		const mockNote = { id: "note-1", content: "Full note body" };
		const mockMaybeSingle = vi
			.fn()
			.mockResolvedValue({ data: mockNote, error: null });
		const mockIs = vi.fn().mockReturnValue({ maybeSingle: mockMaybeSingle });
		const mockEq = vi.fn().mockReturnValue({ is: mockIs });
		const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
		const mockFrom = vi.fn().mockReturnValue({ select: mockSelect });
		const supabase: AnyClient = { from: mockFrom };

		const res = await fetchNoteById(supabase, "note-1");

		expect(mockFrom).toHaveBeenCalledWith("sitecue_notes");
		expect(mockSelect).toHaveBeenCalledWith("*");
		expect(mockEq).toHaveBeenCalledWith("id", "note-1");
		expect(mockIs).toHaveBeenCalledWith("deleted_at", null);
		expect(res).toEqual(mockNote);
	});

	it("fetchNoteContentsが空配列の時はAPIを叩かずに早期リターンすること", async () => {
		const mockIn = vi.fn();
		const mockSelect = vi.fn().mockReturnValue({ in: mockIn });
		const mockFrom = vi.fn().mockReturnValue({ select: mockSelect });
		const supabase: AnyClient = { from: mockFrom };

		const res = await fetchNoteContents(supabase, []);

		expect(res).toEqual([]);
		expect(mockFrom).not.toHaveBeenCalled();
	});

	it("deleteNoteEntityが正しいクエリチェーンを構築してIDを返すこと", async () => {
		const mockEq = vi.fn().mockResolvedValue({ error: null });
		const mockDelete = vi.fn().mockReturnValue({ eq: mockEq });
		const mockFrom = vi.fn().mockReturnValue({ delete: mockDelete });
		const supabase: AnyClient = { from: mockFrom };

		const res = await deleteNoteEntity(supabase, "note-123");

		expect(mockFrom).toHaveBeenCalledWith("sitecue_notes");
		expect(mockDelete).toHaveBeenCalled();
		expect(mockEq).toHaveBeenCalledWith("id", "note-123");
		expect(res).toBe("note-123");
	});

	it("getMatchingNoteCountが新設RPC get_matching_active_note_count を正しいパラメータで呼び出し件数を返すこと", async () => {
		const mockRpc = vi.fn().mockResolvedValue({ data: 3, error: null });
		const supabase: AnyClient = { rpc: mockRpc };

		const count = await getMatchingNoteCount(
			supabase,
			"example.com",
			"https://example.com/page",
		);

		expect(mockRpc).toHaveBeenCalledWith("get_matching_active_note_count", {
			p_domain: "example.com",
			p_exact: "https://example.com/page",
		});
		expect(count).toBe(3);
	});

	it("getMatchingNoteCountでRPCがnullを返した場合に0を返すこと", async () => {
		const mockRpc = vi.fn().mockResolvedValue({ data: null, error: null });
		const supabase: AnyClient = { rpc: mockRpc };

		const count = await getMatchingNoteCount(
			supabase,
			"example.com",
			"https://example.com/page",
		);

		expect(count).toBe(0);
	});

	it("updateNoteEntityがupdated_atをペイロードに含めて更新すること", async () => {
		const mockSingle = vi.fn().mockResolvedValue({
			data: {
				id: "note-1",
				content: "updated",
				updated_at: "2026-10-20T00:00:00Z",
			},
			error: null,
		});
		const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
		const mockEq = vi.fn().mockReturnValue({ select: mockSelect });
		const mockUpdate = vi.fn().mockReturnValue({ eq: mockEq });
		const mockFrom = vi.fn().mockReturnValue({ update: mockUpdate });
		const supabase: AnyClient = { from: mockFrom };

		await updateNoteEntity(supabase, "note-1", { content: "updated" });

		expect(mockUpdate).toHaveBeenCalledWith(
			expect.objectContaining({
				content: "updated",
				updated_at: expect.any(String),
			}),
		);
	});

	it("softDeleteNoteEntityがdeleted_atとupdated_atをペイロードに含めて更新すること", async () => {
		const mockSingle = vi.fn().mockResolvedValue({
			data: {
				id: "note-1",
				deleted_at: "2026-11-25T00:00:00Z",
				updated_at: "2026-11-25T00:00:00Z",
			},
			error: null,
		});
		const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
		const mockEq = vi.fn().mockReturnValue({ select: mockSelect });
		const mockUpdate = vi.fn().mockReturnValue({ eq: mockEq });
		const mockFrom = vi.fn().mockReturnValue({ update: mockUpdate });
		const supabase: AnyClient = { from: mockFrom };

		const res = await softDeleteNoteEntity(supabase, "note-1");

		expect(mockFrom).toHaveBeenCalledWith("sitecue_notes");
		expect(mockUpdate).toHaveBeenCalledWith({
			deleted_at: expect.any(String),
			updated_at: expect.any(String),
		});
		expect(mockEq).toHaveBeenCalledWith("id", "note-1");
		expect(res.id).toBe("note-1");
	});

	it("restoreNoteEntityがdeleted_at: nullとupdated_atをペイロードに含めて更新すること", async () => {
		const mockSingle = vi.fn().mockResolvedValue({
			data: {
				id: "note-1",
				deleted_at: null,
				updated_at: "2026-11-25T00:00:00Z",
			},
			error: null,
		});
		const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
		const mockEq = vi.fn().mockReturnValue({ select: mockSelect });
		const mockUpdate = vi.fn().mockReturnValue({ eq: mockEq });
		const mockFrom = vi.fn().mockReturnValue({ update: mockUpdate });
		const supabase: AnyClient = { from: mockFrom };

		const res = await restoreNoteEntity(supabase, "note-1");

		expect(mockFrom).toHaveBeenCalledWith("sitecue_notes");
		expect(mockUpdate).toHaveBeenCalledWith({
			deleted_at: null,
			updated_at: expect.any(String),
		});
		expect(mockEq).toHaveBeenCalledWith("id", "note-1");
		expect(res.deleted_at).toBeNull();
	});

	it("fetchDraftReviewNotes が draft_id 一致かつ deleted_at IS NULL で作成日時降順に取得すること", async () => {
		const mockData = [{ id: "rev-1", draft_id: "draft-1", deleted_at: null }];
		const mockOrder = vi
			.fn()
			.mockResolvedValue({ data: mockData, error: null });
		const mockIs = vi.fn().mockReturnValue({ order: mockOrder });
		const mockEq = vi.fn().mockReturnValue({ is: mockIs });
		const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
		const mockFrom = vi.fn().mockReturnValue({ select: mockSelect });
		const supabase: AnyClient = { from: mockFrom };

		const res = await fetchDraftReviewNotes(supabase, "draft-1");

		expect(mockFrom).toHaveBeenCalledWith("sitecue_notes");
		expect(mockSelect).toHaveBeenCalledWith("*");
		expect(mockEq).toHaveBeenCalledWith("draft_id", "draft-1");
		expect(mockIs).toHaveBeenCalledWith("deleted_at", null);
		expect(mockOrder).toHaveBeenCalledWith("created_at", { ascending: false });
		expect(res).toEqual(mockData);
	});

	it("upsertNotesEntity が空配列時に早期リターンし、非空時に upsert().select() を実行すること", async () => {
		const mockSelect = vi
			.fn()
			.mockResolvedValue({ data: [{ id: "n-1" }], error: null });
		const mockUpsert = vi.fn().mockReturnValue({ select: mockSelect });
		const mockFrom = vi.fn().mockReturnValue({ upsert: mockUpsert });
		const supabase: AnyClient = { from: mockFrom };

		expect(await upsertNotesEntity(supabase, [])).toEqual([]);
		expect(mockFrom).not.toHaveBeenCalled();

		const res = await upsertNotesEntity(supabase, [
			{ id: "n-1", content: "updated" },
		]);
		expect(mockFrom).toHaveBeenCalledWith("sitecue_notes");
		expect(mockUpsert).toHaveBeenCalledWith([
			{ id: "n-1", content: "updated" },
		]);
		expect(res).toEqual([{ id: "n-1" }]);
	});

	it("fetchNoteDomainSummaries が get_notes_domain_summaries RPC を呼び出して返すこと", async () => {
		const mockSummary = [
			{ domain: "example.com", unresolved_count: 3, total_count: 5 },
		];
		const mockRpc = vi
			.fn()
			.mockResolvedValue({ data: mockSummary, error: null });
		const supabase: AnyClient = { rpc: mockRpc };

		const res = await fetchNoteDomainSummaries(supabase, "user-1");

		expect(mockRpc).toHaveBeenCalledWith("get_notes_domain_summaries", {
			p_user_id: "user-1",
		});
		expect(res).toEqual(mockSummary);
	});

	it("fetchNoteDomainPages が get_notes_domain_pages RPC を呼び出して返すこと", async () => {
		const mockPages = {
			all_unresolved_count: 4,
			domain_unresolved_count: 1,
			pages: [{ url_pattern: "example.com/docs", unresolved_count: 3 }],
		};
		const mockRpc = vi.fn().mockResolvedValue({ data: mockPages, error: null });
		const supabase: AnyClient = { rpc: mockRpc };

		const res = await fetchNoteDomainPages(supabase, "user-1", "example.com");

		expect(mockRpc).toHaveBeenCalledWith("get_notes_domain_pages", {
			p_user_id: "user-1",
			p_domain: "example.com",
		});
		expect(res).toEqual(mockPages);
	});

	it("fetchNotesListSlim がページング・フィルタ引数付きで get_notes_list_slim RPC を呼び出すこと", async () => {
		const mockPage = {
			total_count: 60,
			has_more: true,
			items: [{ id: "n-1", content: "snippet", is_truncated: true }],
		};
		const mockRpc = vi.fn().mockResolvedValue({ data: mockPage, error: null });
		const supabase: AnyClient = { rpc: mockRpc };

		const res = await fetchNotesListSlim(supabase, {
			userId: "user-1",
			scopeType: "inbox",
			noteType: "idea",
			includeResolved: true,
			search: "  react  ",
			limit: 50,
			offset: 0,
		});

		expect(mockRpc).toHaveBeenCalledWith("get_notes_list_slim", {
			p_user_id: "user-1",
			p_scope_type: "inbox",
			p_domain: null,
			p_exact: null,
			p_note_type: "idea",
			p_include_resolved: true,
			p_search: "react",
			p_limit: 50,
			p_offset: 0,
		});
		expect(res).toEqual(mockPage);
	});

	it("fetchNoteContents が 250 件の ID を 100件・100件・50件の 3 チャンクへ分割して結合すること", async () => {
		const ids = Array.from({ length: 250 }, (_, i) => `note-${i + 1}`);
		const mockIn = vi.fn().mockImplementation((_col: string, chunk: string[]) =>
			Promise.resolve({
				data: chunk.map((id) => ({ id, content: `body-${id}` })),
				error: null,
			}),
		);
		const mockSelect = vi.fn().mockReturnValue({ in: mockIn });
		const mockFrom = vi.fn().mockReturnValue({ select: mockSelect });
		const supabase: AnyClient = { from: mockFrom };

		const res = await fetchNoteContents(supabase, ids);

		expect(mockIn).toHaveBeenCalledTimes(3);
		expect(mockIn.mock.calls[0]?.[1]).toHaveLength(100);
		expect(mockIn.mock.calls[1]?.[1]).toHaveLength(100);
		expect(mockIn.mock.calls[2]?.[1]).toHaveLength(50);
		expect(res).toHaveLength(250);
		expect(res[249]).toEqual({ id: "note-250", content: "body-note-250" });
	});
});

describe("Shared DAL: Extension Notes Isolation", () => {
	it("fetchExtensionNoteMetadatasがget_extension_note_metadatas RPCを正しいパラメータで呼び出すこと", async () => {
		const mockData = [{ id: "note-1", scope: "domain" }];
		const mockRpc = vi.fn().mockResolvedValue({ data: mockData, error: null });
		const supabase: AnyClient = { rpc: mockRpc };

		// 1. デフォルト呼び出し（includeInbox: false）
		const resDefault = await fetchExtensionNoteMetadatas(supabase, {
			domain: "example.com",
			exact: "https://example.com/page",
		});
		expect(mockRpc).toHaveBeenCalledWith("get_extension_note_metadatas", {
			p_domain: "example.com",
			p_exact: "https://example.com/page",
			p_include_inbox: false,
		});
		expect(resDefault).toEqual(mockData);

		// 2. includeInbox: true 呼び出し
		await fetchExtensionNoteMetadatas(
			supabase,
			{ domain: "example.com", exact: "https://example.com/page" },
			{ includeInbox: true },
		);
		expect(mockRpc).toHaveBeenLastCalledWith("get_extension_note_metadatas", {
			p_domain: "example.com",
			p_exact: "https://example.com/page",
			p_include_inbox: true,
		});
	});

	it("fetchExtensionNoteMetadatasでRPCがnullを返した場合に空配列を返すこと", async () => {
		const mockRpc = vi.fn().mockResolvedValue({ data: null, error: null });
		const supabase: AnyClient = { rpc: mockRpc };

		const res = await fetchExtensionNoteMetadatas(supabase, {
			domain: "example.com",
			exact: "https://example.com/page?a=1,2",
		});

		expect(mockRpc).toHaveBeenCalledWith("get_extension_note_metadatas", {
			p_domain: "example.com",
			p_exact: "https://example.com/page?a=1,2",
			p_include_inbox: false,
		});
		expect(res).toEqual([]);
	});

	it("fetchExtensionFavoriteMetadatasがお気に入り条件とレビューノート除外条件でクエリを構築すること", async () => {
		const mockOrder2 = vi.fn().mockResolvedValue({ data: [], error: null });
		const mockOrder1 = vi.fn().mockReturnValue({ order: mockOrder2 });
		const mockIsDraftId = vi.fn().mockReturnValue({ order: mockOrder1 });
		const mockNeqScope = vi.fn().mockReturnValue({ is: mockIsDraftId });
		const mockIsDeleted = vi.fn().mockReturnValue({ neq: mockNeqScope });
		const mockEq = vi.fn().mockReturnValue({ is: mockIsDeleted });
		const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
		const mockFrom = vi.fn().mockReturnValue({ select: mockSelect });
		const supabase: AnyClient = { from: mockFrom };

		await fetchExtensionFavoriteMetadatas(supabase);

		expect(mockFrom).toHaveBeenCalledWith("sitecue_notes");
		expect(mockEq).toHaveBeenCalledWith("is_favorite", true);
		expect(mockIsDeleted).toHaveBeenCalledWith("deleted_at", null);
		expect(mockNeqScope).toHaveBeenCalledWith("scope", "draft");
		expect(mockIsDraftId).toHaveBeenCalledWith("draft_id", null);
	});

	it("fetchExtensionInboxMetadatasがscope=inboxとレビューノート除外条件でクエリを構築すること", async () => {
		const mockOrder2 = vi.fn().mockResolvedValue({ data: [], error: null });
		const mockOrder1 = vi.fn().mockReturnValue({ order: mockOrder2 });
		const mockIsDraftId = vi.fn().mockReturnValue({ order: mockOrder1 });
		const mockNeqScope = vi.fn().mockReturnValue({ is: mockIsDraftId });
		const mockIsDeleted = vi.fn().mockReturnValue({ neq: mockNeqScope });
		const mockEq = vi.fn().mockReturnValue({ is: mockIsDeleted });
		const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
		const mockFrom = vi.fn().mockReturnValue({ select: mockSelect });
		const supabase: AnyClient = { from: mockFrom };

		await fetchExtensionInboxMetadatas(supabase);

		expect(mockFrom).toHaveBeenCalledWith("sitecue_notes");
		expect(mockEq).toHaveBeenCalledWith("scope", "inbox");
		expect(mockIsDeleted).toHaveBeenCalledWith("deleted_at", null);
		expect(mockNeqScope).toHaveBeenCalledWith("scope", "draft");
		expect(mockIsDraftId).toHaveBeenCalledWith("draft_id", null);
	});
});

describe("Shared DAL: searchNotesAndDrafts", () => {
	it("qが指定された場合、RPC search_notes と search_drafts が並列実行されること", async () => {
		const mockNotes = [{ id: "1", content: "Test note" }];
		const mockRpc = vi.fn().mockImplementation((name) => ({
			order: vi.fn().mockReturnThis(),
			// biome-ignore lint/suspicious/noThenProperty: Supabase thenable mock
			then: vi.fn().mockImplementation((cb) =>
				cb({
					data: name === "search_notes" ? mockNotes : [],
					error: null,
				}),
			),
		}));
		const supabase: AnyClient = { rpc: mockRpc };

		const res = await searchNotesAndDrafts(supabase, { q: "Test" });

		expect(mockRpc).toHaveBeenCalledWith("search_notes", {
			search_query: "Test",
		});
		expect(mockRpc).toHaveBeenCalledWith("search_drafts", {
			search_query: "Test",
		});
		expect(res).toEqual({ notes: mockNotes, drafts: [] });
	});

	it("tagsのみが指定された場合、通常のテーブルクエリでcontainsフィルタが適用されること", async () => {
		const mockChain = {
			select: vi.fn().mockReturnThis(),
			is: vi.fn().mockReturnThis(),
			contains: vi.fn().mockReturnThis(),
			order: vi.fn().mockReturnThis(),
			// biome-ignore lint/suspicious/noThenProperty: Supabase thenable mock
			then: vi.fn().mockImplementation((cb) => cb({ data: [], error: null })),
		};
		const mockFrom = vi.fn().mockReturnValue(mockChain);
		const supabase: AnyClient = { from: mockFrom };

		await searchNotesAndDrafts(supabase, { tags: "tag1" });

		expect(mockFrom).toHaveBeenCalledWith("sitecue_notes");
		expect(mockFrom).toHaveBeenCalledWith("sitecue_drafts");
		expect(mockChain.contains).toHaveBeenCalledWith("tags", ["tag1"]);
	});

	it("softDeleteNotesEntityが複数IDに対してdeleted_atとupdated_atを一括更新すること", async () => {
		const mockIn = vi.fn().mockResolvedValue({ error: null });
		const mockUpdate = vi.fn().mockReturnValue({ in: mockIn });
		const mockFrom = vi.fn().mockReturnValue({ update: mockUpdate });
		const supabase: AnyClient = { from: mockFrom };

		const res = await softDeleteNotesEntity(supabase, ["note-1", "note-2"]);

		expect(mockFrom).toHaveBeenCalledWith("sitecue_notes");
		expect(mockUpdate).toHaveBeenCalledWith({
			deleted_at: expect.any(String),
			updated_at: expect.any(String),
		});
		expect(mockIn).toHaveBeenCalledWith("id", ["note-1", "note-2"]);
		expect(res).toEqual(["note-1", "note-2"]);
	});
});
