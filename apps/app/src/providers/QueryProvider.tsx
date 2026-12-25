"use client";
import type { User } from "@supabase/supabase-js";
import {
	QueryClient,
	QueryClientProvider,
	useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { AUTH_USER_QUERY_KEY } from "@/hooks/useAuthQuery";
import { useTabSync } from "@/hooks/useTabSync";
import { useUserStore } from "@/store/useUserStore";
import { createClient } from "@/utils/supabase/client";

function TabSyncListener() {
	useTabSync();
	return null;
}

function AuthSyncListener() {
	const queryClient = useQueryClient();
	useEffect(() => {
		const supabase = createClient();
		if (!supabase.auth?.onAuthStateChange) return;
		const {
			data: { subscription },
		} = supabase.auth.onAuthStateChange((event, session) => {
			if (event === "INITIAL_SESSION") {
				return;
			}
			if (event === "SIGNED_OUT") {
				queryClient.clear();
				useUserStore.getState().setUserData(0, "free");
				return;
			}
			if (
				event === "SIGNED_IN" ||
				event === "TOKEN_REFRESHED" ||
				event === "USER_UPDATED"
			) {
				const prevUser = queryClient.getQueryData<User | null>(
					AUTH_USER_QUERY_KEY,
				);
				const nextUser = session?.user ?? null;
				if (prevUser?.id && nextUser?.id && prevUser.id !== nextUser.id) {
					queryClient.clear();
				}
				queryClient.setQueryData(AUTH_USER_QUERY_KEY, nextUser);
			}
		});
		return () => {
			subscription.unsubscribe();
		};
	}, [queryClient]);
	return null;
}

export function QueryProvider({ children }: { children: React.ReactNode }) {
	const [queryClient] = useState(
		() =>
			new QueryClient({
				defaultOptions: {
					queries: {
						staleTime: 1000 * 60 * 5,
						refetchOnWindowFocus: false,
					},
				},
			}),
	);
	return (
		<QueryClientProvider client={queryClient}>
			<AuthSyncListener />
			<TabSyncListener />
			{children}
		</QueryClientProvider>
	);
}
