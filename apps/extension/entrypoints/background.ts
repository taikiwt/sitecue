import { getMatchingNoteCount, getScopeUrls, type Note } from "@sitecue/shared";
import { supabase } from "../src/supabaseClient";

const BADGE_CACHE_TTL_MS = 2000;
const GUEST_STORAGE_SYNC_DELAY_MS = 50;

interface BadgeCacheEntry {
	url: string;
	count: number;
	updatedAt: number;
}

export default defineBackground(() => {
	const badgeCache = new Map<number, BadgeCacheEntry>();
	const inFlightRequests = new Map<string, Promise<number>>();

	chrome.sidePanel
		.setPanelBehavior({ openPanelOnActionClick: true })
		.catch((error: unknown) => console.error(error));

	async function applyBadge(tabId: number, count: number): Promise<void> {
		const countStr = count > 0 ? count.toString() : "";
		await chrome.action.setBadgeText({ tabId, text: countStr });
		if (count > 0) {
			await chrome.action.setBadgeBackgroundColor({
				tabId,
				color: "#3B82F6",
			});
			await chrome.action.setBadgeTextColor({ tabId, color: "#FFFFFF" });
		}
	}

	async function fetchAuthenticatedNoteCount(
		tabId: number,
		url: string,
		forceRefresh: boolean,
	): Promise<number | null> {
		const {
			data: { session },
		} = await supabase.auth.getSession();
		if (!session) {
			badgeCache.delete(tabId);
			return null;
		}

		const now = Date.now();
		if (!forceRefresh) {
			const cached = badgeCache.get(tabId);
			if (
				cached &&
				cached.url === url &&
				now - cached.updatedAt < BADGE_CACHE_TTL_MS
			) {
				return cached.count;
			}
		}

		const requestKey = `${tabId}:${url}`;
		if (!forceRefresh) {
			const existingPromise = inFlightRequests.get(requestKey);
			if (existingPromise) {
				return existingPromise;
			}
		}

		const { domain, exact } = getScopeUrls(url);
		const fetchPromise = getMatchingNoteCount(supabase, domain, exact)
			.then((count) => {
				const safeCount = count || 0;
				badgeCache.set(tabId, {
					url,
					count: safeCount,
					updatedAt: Date.now(),
				});
				return safeCount;
			})
			.finally(() => {
				if (inFlightRequests.get(requestKey) === fetchPromise) {
					inFlightRequests.delete(requestKey);
				}
			});

		inFlightRequests.set(requestKey, fetchPromise);
		return fetchPromise;
	}

	async function updateBadge(
		tabId: number,
		url: string,
		options: { forceRefresh?: boolean } = {},
	): Promise<void> {
		if (!url?.startsWith("http")) {
			badgeCache.delete(tabId);
			await chrome.action.setBadgeText({ tabId, text: "" });
			return;
		}

		const forceRefresh = options.forceRefresh ?? false;
		const storageRes = await chrome.storage.local.get([
			"sitecue_guest_mode",
			"sitecue_guest_notes",
		]);
		const isGuestMode = storageRes.sitecue_guest_mode === true;

		if (isGuestMode) {
			// UI側の非同期 chrome.storage.local 書き込み完了を待つ
			await new Promise((resolve) =>
				setTimeout(resolve, GUEST_STORAGE_SYNC_DELAY_MS),
			);
			const latestStorageRes = await chrome.storage.local.get([
				"sitecue_guest_notes",
			]);
			const guestNotes = (latestStorageRes.sitecue_guest_notes as Note[]) || [];
			const { domain, exact } = getScopeUrls(url);
			const matchingGuestCount = guestNotes.filter((note) => {
				if (note.is_resolved || note.deleted_at) return false;
				return (
					(note.scope === "domain" && note.url_pattern === domain) ||
					(note.scope === "exact" && note.url_pattern === exact)
				);
			}).length;
			await applyBadge(tabId, matchingGuestCount);
			return;
		}

		try {
			const count = await fetchAuthenticatedNoteCount(tabId, url, forceRefresh);
			if (count === null) {
				await chrome.action.setBadgeText({ tabId, text: "" });
				return;
			}
			await applyBadge(tabId, count);
		} catch (err) {
			console.error("Unexpected error in updateBadge:", err);
			await chrome.action.setBadgeText({ tabId, text: "" });
		}
	}

	chrome.tabs.onActivated.addListener(async (activeInfo) => {
		try {
			const tab = await chrome.tabs.get(activeInfo.tabId);
			if (tab.url) {
				await updateBadge(activeInfo.tabId, tab.url);
			}
		} catch (error) {
			console.debug(
				"[sitecue] Tab closed or unavailable before badge update:",
				error,
			);
		}
	});

	chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
		if (changeInfo.url || changeInfo.status === "complete") {
			if (tab.url) {
				await updateBadge(tabId, tab.url);
			}
		}
	});

	chrome.tabs.onRemoved.addListener((tabId) => {
		badgeCache.delete(tabId);
	});

	chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
		if (message.type === "REFRESH_BADGE") {
			(async () => {
				try {
					const tabs = await chrome.tabs.query({
						active: true,
						currentWindow: true,
					});
					if (tabs.length > 0 && tabs[0].id && tabs[0].url) {
						await updateBadge(tabs[0].id, tabs[0].url, {
							forceRefresh: true,
						});
					}
					sendResponse({ status: "ok" });
				} catch (error) {
					console.error("[sitecue] Failed to refresh badge:", error);
					sendResponse({ status: "error", error });
				}
			})();
			return true;
		}
		return false;
	});
});
