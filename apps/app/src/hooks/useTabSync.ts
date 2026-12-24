"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

export const TAB_SYNC_CHANNEL_NAME = "sitecue-cache-sync";

export type TabSyncMessage = {
	type: "INVALIDATE";
	queryKey: readonly unknown[];
};

export function broadcastCacheSync(queryKey: readonly unknown[]): void {
	if (typeof window === "undefined" || !("BroadcastChannel" in window)) return;
	try {
		const channel = new BroadcastChannel(TAB_SYNC_CHANNEL_NAME);
		channel.postMessage({
			type: "INVALIDATE",
			queryKey,
		} satisfies TabSyncMessage);
		channel.close();
	} catch (err) {
		console.warn("Failed to broadcast cache sync:", err);
	}
}

export function useTabSync(): void {
	const queryClient = useQueryClient();
	const pendingKeysRef = useRef<Map<string, readonly unknown[]>>(new Map());

	useEffect(() => {
		if (typeof window === "undefined" || !("BroadcastChannel" in window))
			return;

		const channel = new BroadcastChannel(TAB_SYNC_CHANNEL_NAME);
		channel.onmessage = (event: MessageEvent<TabSyncMessage>) => {
			if (
				event.data &&
				event.data.type === "INVALIDATE" &&
				Array.isArray(event.data.queryKey)
			) {
				const queryKey = event.data.queryKey;
				if (document.visibilityState === "hidden") {
					void queryClient.invalidateQueries({
						queryKey,
						refetchType: "none",
					});
					pendingKeysRef.current.set(JSON.stringify(queryKey), queryKey);
				} else {
					void queryClient.invalidateQueries({ queryKey });
				}
			}
		};

		const handleVisibilityChange = () => {
			if (
				document.visibilityState === "visible" &&
				pendingKeysRef.current.size > 0
			) {
				const keysToRefetch = Array.from(pendingKeysRef.current.values());
				pendingKeysRef.current.clear();
				for (const queryKey of keysToRefetch) {
					void queryClient.refetchQueries({
						queryKey,
						type: "active",
						stale: true,
					});
				}
			}
		};

		document.addEventListener("visibilitychange", handleVisibilityChange);

		return () => {
			document.removeEventListener("visibilitychange", handleVisibilityChange);
			channel.close();
		};
	}, [queryClient]);
}
