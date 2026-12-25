"use client";

import type { Diary } from "@sitecue/shared";
import {
	appendDiaryLog,
	deleteDiaryEntity,
	fetchDiariesList,
	fetchDiaryByDate,
	searchDiaries,
	updateDiaryContent,
} from "@sitecue/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getCachedAuthUser } from "@/hooks/useAuthQuery";
import { broadcastCacheSync } from "@/hooks/useTabSync";
import { createClient } from "@/utils/supabase/client";

export const DIARIES_SEARCH_QUERY_KEY = ["diaries-search"] as const;
const SLIM_CONTENT_LIMIT = 200;

function toSlimDiary(diary: Diary): Diary {
	return {
		...diary,
		content: diary.content.slice(0, SLIM_CONTENT_LIMIT),
	};
}

export function useFetchDiaries(options?: { enabled?: boolean }) {
	const queryClient = useQueryClient();

	return useQuery({
		queryKey: ["diaries"],
		enabled: options?.enabled ?? true,
		queryFn: async () => {
			const supabase = createClient();
			const user = await getCachedAuthUser(queryClient, supabase);
			if (!user) return [];
			return fetchDiariesList(supabase, user.id);
		},
	});
}

export function useFetchDiaryByDate(date: string, initialData?: Diary | null) {
	const queryClient = useQueryClient();

	return useQuery({
		queryKey: ["diaries", date],
		enabled: !!date,
		initialData: initialData !== undefined ? initialData : undefined,
		queryFn: async (): Promise<Diary | null> => {
			if (!date) return null;
			const supabase = createClient();
			const user = await getCachedAuthUser(queryClient, supabase);
			if (!user) return null;
			return fetchDiaryByDate(supabase, user.id, date);
		},
		staleTime: 5 * 60 * 1000,
	});
}

export function useAppendDiary() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async ({
			date,
			text,
			topics,
		}: {
			date: string;
			text: string;
			topics?: string[];
		}) => {
			const supabase = createClient();
			const user = await getCachedAuthUser(queryClient, supabase);
			if (!user) throw new Error("Unauthenticated");
			return appendDiaryLog(supabase, user.id, date, text, topics);
		},
		onSuccess: (newDiary) => {
			const slimDiary = toSlimDiary(newDiary);
			// 1. 詳細キャッシュの明示的ハイドレーション
			queryClient.setQueryData<Diary | null>(
				["diaries", newDiary.date],
				newDiary,
			);

			// 2. プレフィックス一致を用いて関連キャッシュを一括同期（配列 vs オブジェクトの型分岐）
			queryClient.setQueriesData<Diary[] | Diary | null>(
				{ queryKey: ["diaries"] },
				(old) => {
					if (!old) return old;

					// 配列キャッシュ（一覧: ["diaries"]）の更新
					if (Array.isArray(old)) {
						const exists = old.some((d) => d.date === newDiary.date);
						if (exists) {
							return old.map((d) => (d.date === newDiary.date ? slimDiary : d));
						}
						return [slimDiary, ...old].sort((a, b) =>
							b.date.localeCompare(a.date),
						);
					}

					// 単一オブジェクトキャッシュ（詳細: ["diaries", date]）の更新
					if (typeof old === "object" && "date" in old) {
						return old.date === newDiary.date ? newDiary : old;
					}

					return old;
				},
			);
			queryClient.invalidateQueries({ queryKey: DIARIES_SEARCH_QUERY_KEY });
			broadcastCacheSync(["diaries"]);
		},
	});
}

export function useUpdateDiary() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async ({
			date,
			text,
			topics,
		}: {
			date: string;
			text: string;
			topics?: string[];
		}) => {
			const supabase = createClient();
			const user = await getCachedAuthUser(queryClient, supabase);
			if (!user) throw new Error("Unauthenticated");
			return updateDiaryContent(supabase, user.id, date, text, topics);
		},
		onSuccess: (newDiary) => {
			const slimDiary = toSlimDiary(newDiary);
			// 1. 詳細キャッシュの明示的ハイドレーション
			queryClient.setQueryData<Diary | null>(
				["diaries", newDiary.date],
				newDiary,
			);

			// 2. プレフィックス一致を用いて関連キャッシュを一括同期（配列 vs オブジェクトの型分岐）
			queryClient.setQueriesData<Diary[] | Diary | null>(
				{ queryKey: ["diaries"] },
				(old) => {
					if (!old) return old;

					// 配列キャッシュ（一覧: ["diaries"]）の更新
					if (Array.isArray(old)) {
						const exists = old.some((d) => d.date === newDiary.date);
						if (exists) {
							return old.map((d) => (d.date === newDiary.date ? slimDiary : d));
						}
						return [slimDiary, ...old].sort((a, b) =>
							b.date.localeCompare(a.date),
						);
					}

					// 単一オブジェクトキャッシュ（詳細: ["diaries", date]）の更新
					if (typeof old === "object" && "date" in old) {
						return old.date === newDiary.date ? newDiary : old;
					}

					return old;
				},
			);
			queryClient.invalidateQueries({ queryKey: DIARIES_SEARCH_QUERY_KEY });
			broadcastCacheSync(["diaries"]);
		},
	});
}

export function useDeleteDiary() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (date: string) => {
			const supabase = createClient();
			const user = await getCachedAuthUser(queryClient, supabase);
			if (!user) throw new Error("Unauthenticated");
			return deleteDiaryEntity(supabase, user.id, date);
		},
		onSuccess: (deletedDate) => {
			queryClient.removeQueries({
				queryKey: ["diaries", deletedDate],
				exact: true,
			});
			queryClient.setQueriesData<Diary[] | Diary | null>(
				{ queryKey: ["diaries"] },
				(old) => {
					if (!old) return old;
					if (Array.isArray(old)) {
						return old.filter((d) => d.date !== deletedDate);
					}
					if (typeof old === "object" && "date" in old) {
						return old.date === deletedDate ? null : old;
					}
					return old;
				},
			);
			queryClient.invalidateQueries({ queryKey: ["diaries"] });
			queryClient.invalidateQueries({ queryKey: DIARIES_SEARCH_QUERY_KEY });
			broadcastCacheSync(["diaries"]);
		},
	});
}

export function useSearchDiaries(
	q?: string,
	options: { enabled?: boolean } = {},
) {
	const trimmed = q?.trim() ?? "";
	return useQuery({
		queryKey: [...DIARIES_SEARCH_QUERY_KEY, trimmed],
		enabled: Boolean(trimmed) && (options.enabled ?? true),
		staleTime: 5 * 60 * 1000,
		queryFn: async (): Promise<Diary[]> => {
			if (!trimmed) return [];
			const supabase = createClient();
			return searchDiaries(supabase, trimmed);
		},
	});
}
