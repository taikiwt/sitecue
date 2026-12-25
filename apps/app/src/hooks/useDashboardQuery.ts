"use client";
import {
	fetchDashboardActivityData,
	fetchDashboardDomainActivity,
	fetchDashboardOverviewData,
} from "@sitecue/shared/dal";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCachedAuthUser } from "@/hooks/useAuthQuery";
import { createClient } from "@/utils/supabase/client";

export const DASHBOARD_QUERY_KEY = ["dashboard"];

export function useFetchDashboardActivity() {
	const queryClient = useQueryClient();
	return useQuery({
		queryKey: [...DASHBOARD_QUERY_KEY, "activity"],
		staleTime: 5 * 60 * 1000,
		queryFn: async () => {
			const supabase = createClient();
			const user = await getCachedAuthUser(queryClient, supabase);
			if (!user) throw new Error("Unauthenticated");
			return await fetchDashboardActivityData(supabase, user.id);
		},
	});
}

export function useFetchDashboardDomains() {
	const queryClient = useQueryClient();
	return useQuery({
		queryKey: [...DASHBOARD_QUERY_KEY, "domains"],
		staleTime: 5 * 60 * 1000,
		queryFn: async () => {
			const supabase = createClient();
			const user = await getCachedAuthUser(queryClient, supabase);
			if (!user) throw new Error("Unauthenticated");
			return await fetchDashboardDomainActivity(supabase, user.id, 6);
		},
	});
}

export function useFetchDashboardData() {
	const queryClient = useQueryClient();
	return useQuery({
		queryKey: [...DASHBOARD_QUERY_KEY, "data"],
		staleTime: 5 * 60 * 1000,
		queryFn: async () => {
			const supabase = createClient();
			const user = await getCachedAuthUser(queryClient, supabase);
			if (!user) throw new Error("Unauthenticated");
			return await fetchDashboardOverviewData(supabase, user.id);
		},
	});
}
