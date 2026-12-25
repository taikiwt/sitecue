import {
	fetchActiveStorageCounts,
	fetchOrResetUserProfile,
} from "@sitecue/shared";
import type { Session } from "@supabase/supabase-js";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { localClient, supabase } from "../supabaseClient";
import type { AuthStatus } from "./useAuth";
import { useUserStats } from "./useUserStats";

vi.mock("@sitecue/shared", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@sitecue/shared")>();
	return {
		...actual,
		fetchOrResetUserProfile: vi.fn(),
		fetchActiveStorageCounts: vi.fn(),
	};
});

describe("useUserStats hook", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("認証モード時に fetchOrResetUserProfile と fetchActiveStorageCounts が並列実行され値が反映されること", async () => {
		vi.mocked(fetchOrResetUserProfile).mockResolvedValue({
			id: "user-1",
			plan: "pro",
			ai_usage_count: 12,
			ai_usage_reset_at: "2027-01-01T00:00:00Z",
		});
		vi.mocked(fetchActiveStorageCounts).mockResolvedValue({
			notesCount: 123,
			draftsCount: 5,
		});

		const authStatus: AuthStatus = {
			mode: "authenticated",
			session: { user: { id: "user-1" } } as unknown as Session,
			userId: "user-1",
		};

		const { result } = renderHook(() => useUserStats(authStatus));

		await waitFor(() => {
			expect(result.current.userStatsLoading).toBe(false);
		});

		expect(fetchOrResetUserProfile).toHaveBeenCalledWith(supabase, "user-1");
		expect(fetchActiveStorageCounts).toHaveBeenCalledWith(supabase, "user-1");
		expect(result.current.userPlan).toBe("pro");
		expect(result.current.aiUsageCount).toBe(12);
		expect(result.current.totalNoteCount).toBe(123);
	});

	it("ゲストモード時に userPlan が guest になり、localClient 経由で全未削除件数（Inbox含む）が totalNoteCount に反映されること", async () => {
		vi.mocked(fetchActiveStorageCounts).mockResolvedValue({
			notesCount: 47,
			draftsCount: 0,
		});

		const authStatus: AuthStatus = {
			mode: "guest",
			session: null,
			userId: "guest-user",
		};

		const { result } = renderHook(() => useUserStats(authStatus));

		await waitFor(() => {
			expect(result.current.totalNoteCount).toBe(47);
		});

		expect(result.current.userPlan).toBe("guest");
		expect(result.current.aiUsageCount).toBe(0);
		expect(result.current.userStatsLoading).toBe(false);
		expect(fetchOrResetUserProfile).not.toHaveBeenCalled();
		expect(fetchActiveStorageCounts).toHaveBeenCalledWith(
			localClient,
			"guest-user",
		);
	});
});
