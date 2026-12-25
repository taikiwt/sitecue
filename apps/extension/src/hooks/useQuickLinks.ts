import {
	createQuickLink,
	deleteQuickLink,
	fetchQuickLinksForDomain,
	type QuickLink,
	type QuickLinkType,
	updateQuickLink,
} from "@sitecue/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { localClient, supabase } from "../supabaseClient";
import type { AuthStatus } from "./useAuth";

export type QuickLinkInput = {
	label: string;
	target_url: string;
	type: QuickLinkType;
};

const sortQuickLinks = (list: QuickLink[]): QuickLink[] =>
	[...list].sort((a, b) => {
		if (a.type === "env" && b.type !== "env") return -1;
		if (a.type !== "env" && b.type === "env") return 1;
		return 0;
	});

export function useQuickLinks(
	currentDomain: string | null,
	authMode: AuthStatus["mode"] = "authenticated",
) {
	const [links, setLinks] = useState<QuickLink[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const prevKeyRef = useRef<string | null>(null);

	const client = authMode === "guest" ? localClient : supabase;

	const fetchLinks = useCallback(async () => {
		if (authMode === "loading") return;
		if (!currentDomain) {
			setLinks([]);
			setLoading(false);
			return;
		}
		const fetchKey = `${authMode}:${currentDomain}`;
		if (prevKeyRef.current === fetchKey) {
			return;
		}
		prevKeyRef.current = fetchKey;

		try {
			setLoading(true);
			setError(null);
			const data = await fetchQuickLinksForDomain(
				client as unknown as typeof supabase,
				currentDomain,
			);
			const processedLinks = data
				.map((link): QuickLink | null => {
					if (link.domain === currentDomain) {
						return link;
					}
					if (link.type === "env") {
						try {
							const targetOrigin = new URL(link.target_url).origin;
							const targetHost = targetOrigin.replace(/^https?:\/\//, "");
							if (targetHost === currentDomain) {
								const protocol =
									link.domain.includes("localhost") ||
									link.domain.includes("127.0.0.1")
										? "http://"
										: "https://";
								return {
									...link,
									label: link.domain,
									target_url: `${protocol}${link.domain}`,
								};
							}
						} catch {
							console.error("Invalid URL in env link", link);
						}
					}
					return null;
				})
				.filter((link): link is QuickLink => link !== null);

			setLinks(sortQuickLinks(processedLinks));
		} catch (e: unknown) {
			const msg =
				typeof e === "object" && e !== null && "message" in e
					? String((e as { message: unknown }).message)
					: String(e);
			console.error("Error fetching links:", e);
			setError(msg);
		} finally {
			setLoading(false);
		}
	}, [currentDomain, authMode, client]);

	useEffect(() => {
		void fetchLinks();
	}, [fetchLinks]);

	const addLink = async (link: QuickLinkInput) => {
		if (!currentDomain || authMode === "loading") return;
		try {
			const data = await createQuickLink(client as unknown as typeof supabase, {
				...link,
				domain: currentDomain,
			});
			setLinks((prev) => sortQuickLinks([...prev, data]));
			return data;
		} catch (err: unknown) {
			console.error("Error adding link:", err);
			throw err;
		}
	};

	const updateLink = async (id: string, updates: Partial<QuickLinkInput>) => {
		if (authMode === "loading") return;
		try {
			const data = await updateQuickLink(
				client as unknown as typeof supabase,
				id,
				updates,
			);
			setLinks((prev) =>
				sortQuickLinks(prev.map((l) => (l.id === id ? data : l))),
			);
			return data;
		} catch (err: unknown) {
			console.error("Error updating link:", err);
			throw err;
		}
	};

	const deleteLink = async (id: string) => {
		if (authMode === "loading") return;
		try {
			await deleteQuickLink(client as unknown as typeof supabase, id);
			setLinks((prev) => prev.filter((l) => l.id !== id));
		} catch (err: unknown) {
			console.error("Error deleting link:", err);
			throw err;
		}
	};

	return {
		links,
		loading,
		error,
		addLink,
		updateLink,
		deleteLink,
		refreshLinks: fetchLinks,
	};
}
