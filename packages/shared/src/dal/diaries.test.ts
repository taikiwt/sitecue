import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { appendDiaryLog, deleteDiaryEntity, fetchNotesByDate } from "./diaries";

describe("Shared Diaries DAL: appendDiaryLog", () => {
	it("初回入力時にタイムスタンプ [HH:MM] が正しく先頭に添えられて保存されること", async () => {
		const mockSingle = vi.fn().mockResolvedValue({
			data: {
				user_id: "u1",
				date: "2026-06-21",
				content: "[17:45]\nFirst hello",
				topics: [],
			},
			error: null,
		});
		const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
		const mockUpsert = vi.fn().mockReturnValue({ select: mockSelect });

		const mockMaybeSingle = vi
			.fn()
			.mockResolvedValue({ data: null, error: null });
		const mockEq2 = vi.fn().mockReturnValue({ maybeSingle: mockMaybeSingle });
		const mockEq1 = vi.fn().mockReturnValue({ eq: mockEq2 });
		const mockSelectFetch = vi.fn().mockReturnValue({ eq: mockEq1 });

		const mockFrom = vi.fn().mockImplementation((table) => {
			if (table === "sitecue_diaries") {
				return { select: mockSelectFetch, upsert: mockUpsert };
			}
			return {};
		});

		const supabase = { from: mockFrom } as unknown as SupabaseClient;

		// タイムスタンプ時間を固定化
		vi.useFakeTimers();
		vi.setSystemTime(new Date("2026-06-21T17:45:00"));

		const res = await appendDiaryLog(
			supabase,
			"u1",
			"2026-06-21",
			"First hello",
		);

		expect(res.content).toBe("[17:45]\nFirst hello");
		vi.useRealTimers();
	});

	it("2回目以降の追記時、末尾に改行2つ（\\n\\n）を挟んでアトミックに追記結合されること", async () => {
		const mockSingle = vi.fn().mockResolvedValue({
			data: {
				user_id: "u1",
				date: "2026-06-21",
				content: "[17:45]\nFirst hello\n\n[18:00]\nSecond burst",
				topics: [],
			},
			error: null,
		});
		const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
		const mockUpsert = vi.fn().mockReturnValue({ select: mockSelect });

		const mockMaybeSingle = vi.fn().mockResolvedValue({
			data: { content: "[17:45]\nFirst hello", topics: [] },
			error: null,
		});
		const mockEq2 = vi.fn().mockReturnValue({ maybeSingle: mockMaybeSingle });
		const mockEq1 = vi.fn().mockReturnValue({ eq: mockEq2 });
		const mockSelectFetch = vi.fn().mockReturnValue({ eq: mockEq1 });

		const mockFrom = vi.fn().mockImplementation((table) => {
			if (table === "sitecue_diaries") {
				return { select: mockSelectFetch, upsert: mockUpsert };
			}
			return {};
		});

		const supabase = { from: mockFrom } as unknown as SupabaseClient;

		vi.useFakeTimers();
		vi.setSystemTime(new Date("2026-06-21T18:00:00"));

		await appendDiaryLog(supabase, "u1", "2026-06-21", "Second burst");

		expect(mockUpsert).toHaveBeenCalledWith(
			expect.objectContaining({
				content: "[17:45]\nFirst hello\n\n[18:00]\nSecond burst",
			}),
		);
		vi.useRealTimers();
	});

	it("トピック数が10個を超える、または50文字を超えるトピックがある場合は即座にDAL層で例外をスローすること", async () => {
		const supabase = { from: vi.fn() } as unknown as SupabaseClient;
		const longTopic = "a".repeat(51);

		await expect(
			appendDiaryLog(supabase, "u1", "2026-06-21", "hello", [longTopic]),
		).rejects.toThrow("Topic length cannot exceed 50 characters");

		const excessTopics = Array(11).fill("topic");
		await expect(
			appendDiaryLog(supabase, "u1", "2026-06-21", "hello", excessTopics),
		).rejects.toThrow("Maximum 10 topics allowed");
	});

	it("deleteDiaryEntityがuser_idとdateを指定して削除しdateStrを返すこと", async () => {
		const mockEq2 = vi.fn().mockResolvedValue({ error: null });
		const mockEq1 = vi.fn().mockReturnValue({ eq: mockEq2 });
		const mockDelete = vi.fn().mockReturnValue({ eq: mockEq1 });
		const mockFrom = vi.fn().mockReturnValue({ delete: mockDelete });
		const supabase = { from: mockFrom } as unknown as SupabaseClient;

		const res = await deleteDiaryEntity(supabase, "u1", "2026-06-21");

		expect(mockFrom).toHaveBeenCalledWith("sitecue_diaries");
		expect(mockEq1).toHaveBeenCalledWith("user_id", "u1");
		expect(mockEq2).toHaveBeenCalledWith("date", "2026-06-21");
		expect(res).toBe("2026-06-21");
	});

	it("fetchNotesByDate は scope='draft' または draft_id 付きのレビューノートを除外して返却すること", async () => {
		const mockRpc = vi.fn().mockResolvedValue({
			data: [
				{
					id: "normal-note-1",
					scope: "domain",
					draft_id: null,
					content: "Normal note",
				},
				{
					id: "review-note-1",
					scope: "draft",
					draft_id: "draft-1",
					content: "Draft review note",
				},
				{
					id: "review-note-2",
					scope: "inbox",
					draft_id: "draft-2",
					content: "Linked draft note",
				},
			],
			error: null,
		});
		const mockSupabase = {
			rpc: mockRpc,
		} as unknown as SupabaseClient;

		const result = await fetchNotesByDate(mockSupabase, "user-1", "2026-12-24");

		expect(mockRpc).toHaveBeenCalledWith("get_notes_by_date", {
			p_user_id: "user-1",
			p_date: "2026-12-24",
		});
		expect(result).toHaveLength(1);
		expect(result[0]?.id).toBe("normal-note-1");
	});
});
