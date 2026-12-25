import { describe, expect, it, vi } from "vitest";
import {
	fetchDashboardActivityData,
	fetchDashboardOverviewData,
	getTodayFocusMeta,
} from "./dashboard";

describe("getTodayFocusMeta", () => {
	it("指定した日時からローカルタイムゾーン基準の今日の日付メタ情報と UTC startOfDay を算出すること", () => {
		const fixedDate = new Date(2026, 7, 11, 12, 34, 56); // ローカル 2026-08-11 12:34:56
		const expectedStartOfDay = new Date(2026, 7, 11, 0, 0, 0, 0).toISOString();
		const meta = getTodayFocusMeta(fixedDate, "en");

		expect(meta.todayStr).toBe("2026-08-11");
		expect(meta.currentYear).toBe("2026");
		expect(meta.currentMonth).toBe("08");
		expect(meta.dayNumStr).toBe("11");
		expect(meta.startOfDay).toBe(expectedStartOfDay);
	});
});

describe("fetchDashboardActivityData & fetchDashboardOverviewData DAL", () => {
	it("get_dashboard_activity RPC を1回呼び出し、返却データを TodayFocusMeta と結合して返すこと", async () => {
		const mockRpcPayload = {
			todayTotal: 3,
			noteCount7d: 5,
			draftCount7d: 2,
			notes7d: [
				{
					id: "n-0",
					content: "Note 0",
					is_resolved: false,
					scope: "inbox",
					url_pattern: "inbox",
					created_at: "2026-12-25T01:00:00.000Z",
					note_type: "info",
				},
			],
			drafts7d: [
				{
					id: "d-0",
					title: "Draft 0",
					content: "Content 0",
					created_at: "2026-12-25T01:00:00.000Z",
				},
			],
			recentNotes: [
				{
					id: "n-0",
					content: "Note 0",
					is_resolved: false,
					scope: "inbox",
					url_pattern: "inbox",
					created_at: "2026-12-25T01:00:00.000Z",
				},
			],
			recentDrafts: [
				{
					id: "d-0",
					title: "Draft 0",
					content: "Content 0",
					created_at: "2026-12-25T01:00:00.000Z",
				},
			],
		};

		const mockRpc = vi.fn().mockResolvedValue({
			data: mockRpcPayload,
			error: null,
		});
		const mockSupabase = { rpc: mockRpc };

		const result = await fetchDashboardActivityData(
			mockSupabase as unknown as Parameters<
				typeof fetchDashboardActivityData
			>[0],
			"user-123",
		);

		expect(mockRpc).toHaveBeenCalledTimes(1);
		expect(mockRpc).toHaveBeenCalledWith("get_dashboard_activity", {
			p_user_id: "user-123",
			p_since: expect.any(String),
			p_start_of_day: expect.stringMatching(
				/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
			),
		});
		expect(result.todayTotal).toBe(3);
		expect(result.noteCount7d).toBe(5);
		expect(result.draftCount7d).toBe(2);
		expect(result.recentNotes).toHaveLength(1);
		expect(result.recentDrafts).toHaveLength(1);
	});

	it("fetchDashboardOverviewData が activity と domain activity の両 RPC を並列呼び出しして結合すること", async () => {
		const mockRpc = vi.fn().mockImplementation((name: string) => {
			if (name === "get_dashboard_activity") {
				return Promise.resolve({
					data: {
						todayTotal: 1,
						noteCount7d: 1,
						draftCount7d: 0,
						notes7d: [],
						drafts7d: [],
						recentNotes: [],
						recentDrafts: [],
					},
					error: null,
				});
			}
			if (name === "get_dashboard_domain_activity") {
				return Promise.resolve({
					data: [
						{
							domain: "example.com",
							total_count: 2,
							domain_notes: [],
							top_pages: [],
						},
					],
					error: null,
				});
			}
			return Promise.resolve({ data: null, error: null });
		});

		const result = await fetchDashboardOverviewData(
			{ rpc: mockRpc } as unknown as Parameters<
				typeof fetchDashboardOverviewData
			>[0],
			"user-123",
		);

		expect(mockRpc).toHaveBeenCalledWith(
			"get_dashboard_activity",
			expect.objectContaining({ p_user_id: "user-123" }),
		);
		expect(mockRpc).toHaveBeenCalledWith("get_dashboard_domain_activity", {
			p_user_id: "user-123",
			p_limit: 6,
		});
		expect(result.todayTotal).toBe(1);
		expect(result.domainActivities).toHaveLength(1);
		expect(result.domainActivities[0]?.domain).toBe("example.com");
	});
});
