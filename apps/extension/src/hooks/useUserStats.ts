import {
	fetchActiveStorageCounts,
	fetchOrResetUserProfile,
} from "@sitecue/shared";
import { useEffect, useState } from "react";
import { localClient, supabase } from "../supabaseClient";
import type { AuthStatus } from "./useAuth";

export function useUserStats(authStatus: AuthStatus) {
	const [userPlan, setUserPlan] = useState<"free" | "pro" | "guest">("free");
	const [aiUsageCount, setAiUsageCount] = useState<number>(0);
	const [totalNoteCount, setTotalNoteCount] = useState<number>(0);
	const [userStatsLoading, setUserStatsLoading] = useState(true);

	const authMode = authStatus.mode;
	const userId = authStatus.userId;

	useEffect(() => {
		if (authMode === "loading") {
			setUserStatsLoading(true);
			return;
		}
		let isMounted = true;

		if (authMode === "guest") {
			setUserPlan("guest");
			setAiUsageCount(0);
			setUserStatsLoading(false);
			async function fetchGuestCount() {
				try {
					const counts = await fetchActiveStorageCounts(
						localClient as unknown as typeof supabase,
						"guest-user",
					);
					if (isMounted) {
						setTotalNoteCount(counts.notesCount);
					}
				} catch (error) {
					console.error("Failed to fetch guest note count:", error);
				}
			}
			void fetchGuestCount();
			return () => {
				isMounted = false;
			};
		}

		if (!userId) {
			setUserPlan("free");
			setAiUsageCount(0);
			setTotalNoteCount(0);
			setUserStatsLoading(false);
			return;
		}

		setUserStatsLoading(true);
		async function fetchStats(targetUserId: string) {
			try {
				const [profile, counts] = await Promise.all([
					fetchOrResetUserProfile(supabase, targetUserId),
					fetchActiveStorageCounts(supabase, targetUserId),
				]);
				if (isMounted) {
					setUserPlan(profile?.plan ?? "free");
					setAiUsageCount(profile?.ai_usage_count ?? 0);
					setTotalNoteCount(counts.notesCount);
				}
			} catch (error) {
				console.error("Failed to fetch user stats:", error);
			} finally {
				if (isMounted) {
					setUserStatsLoading(false);
				}
			}
		}
		void fetchStats(userId);
		return () => {
			isMounted = false;
		};
	}, [authMode, userId]);

	return {
		userPlan,
		aiUsageCount,
		totalNoteCount,
		setTotalNoteCount,
		userStatsLoading,
	};
}
