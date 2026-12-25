"use client";
import {
	type ActiveStorageCounts,
	type Draft,
	fetchActiveStorageCounts,
	fetchOrResetUserProfile,
	type Note,
} from "@sitecue/shared";
import type { User } from "@supabase/supabase-js";
import {
	type QueryClient,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { useUserStore } from "@/store/useUserStore";
import { createClient } from "@/utils/supabase/client";

export const AUTH_USER_QUERY_KEY = ["auth", "user"] as const;
export const USER_PROFILE_QUERY_KEY = ["user", "profile"] as const;
export const STORAGE_COUNTS_QUERY_KEY = ["user", "storage-counts"] as const;

type BrowserSupabaseClient = ReturnType<typeof createClient>;

/**
 * 並列発火した全クエリ／ミューテーションからの supabase.auth.getUser() を
 * TanStack Query の単一キャッシュで重複排除する。
 */
export async function getCachedAuthUser(
	queryClient: QueryClient,
	supabase?: BrowserSupabaseClient,
): Promise<User | null> {
	return queryClient.fetchQuery({
		queryKey: AUTH_USER_QUERY_KEY,
		staleTime: Number.POSITIVE_INFINITY,
		gcTime: Number.POSITIVE_INFINITY,
		queryFn: async () => {
			const client = supabase ?? createClient();
			const {
				data: { user },
			} = await client.auth.getUser();
			return user ?? null;
		},
	});
}

export function useAuthUser() {
	return useQuery<User | null>({
		queryKey: AUTH_USER_QUERY_KEY,
		staleTime: Number.POSITIVE_INFINITY,
		gcTime: Number.POSITIVE_INFINITY,
		queryFn: async () => {
			const supabase = createClient();
			const {
				data: { user },
			} = await supabase.auth.getUser();
			return user ?? null;
		},
	});
}

export function useUserProfile() {
	const { data: user } = useAuthUser();
	return useQuery({
		queryKey: [...USER_PROFILE_QUERY_KEY, user?.id ?? null],
		enabled: Boolean(user?.id),
		staleTime: 5 * 60 * 1000,
		queryFn: async () => {
			if (!user?.id) return null;
			const supabase = createClient();
			const profileData = await fetchOrResetUserProfile(supabase, user.id);
			if (profileData) {
				useUserStore
					.getState()
					.setUserData(profileData.ai_usage_count, profileData.plan);
			}
			return profileData;
		},
	});
}

export function useStorageCounts(enabled: boolean) {
	const queryClient = useQueryClient();
	const { data: user } = useAuthUser();
	return useQuery<ActiveStorageCounts>({
		queryKey: [...STORAGE_COUNTS_QUERY_KEY, user?.id ?? null],
		enabled: enabled && Boolean(user?.id),
		staleTime: 60 * 1000,
		queryFn: async () => {
			if (!user?.id) {
				return { notesCount: 0, draftsCount: 0 };
			}
			const cachedNotes = queryClient.getQueryData<Note[]>(["notes"]);
			const cachedDrafts = queryClient.getQueryData<Draft[]>(["drafts"]);
			if (Array.isArray(cachedNotes) && Array.isArray(cachedDrafts)) {
				return {
					notesCount: cachedNotes.length,
					draftsCount: cachedDrafts.length,
				};
			}
			const supabase = createClient();
			return fetchActiveStorageCounts(supabase, user.id);
		},
	});
}
