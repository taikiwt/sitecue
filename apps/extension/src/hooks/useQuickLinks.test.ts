import {
	createQuickLink,
	deleteQuickLink,
	fetchQuickLinksForDomain,
	type QuickLink,
	updateQuickLink,
} from "@sitecue/shared";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { localClient, supabase } from "../supabaseClient";
import { useQuickLinks } from "./useQuickLinks";

vi.mock("@sitecue/shared", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@sitecue/shared")>();
	return {
		...actual,
		fetchQuickLinksForDomain: vi.fn(),
		createQuickLink: vi.fn(),
		updateQuickLink: vi.fn(),
		deleteQuickLink: vi.fn(),
	};
});

describe("useQuickLinks hook", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("認証モード時に supabase 経由で取得・逆方向envリンク変換・env先頭ソートおよびCRUDが動作すること", async () => {
		const rawLinks: QuickLink[] = [
			{
				id: "rel-1",
				user_id: "user-1",
				domain: "staging.example.com",
				target_url: "https://docs.example.com",
				label: "Docs",
				type: "related",
				created_at: "2026-01-01T00:00:00Z",
			},
			{
				id: "env-reverse",
				user_id: "user-1",
				domain: "prod.example.com",
				target_url: "https://staging.example.com/dashboard",
				label: "Staging",
				type: "env",
				created_at: "2026-01-02T00:00:00Z",
			},
		];

		vi.mocked(fetchQuickLinksForDomain).mockResolvedValue(rawLinks);

		const { result } = renderHook(() =>
			useQuickLinks("staging.example.com", "authenticated"),
		);

		await waitFor(() => {
			expect(result.current.loading).toBe(false);
		});

		expect(fetchQuickLinksForDomain).toHaveBeenCalledWith(
			supabase,
			"staging.example.com",
		);
		expect(result.current.links).toHaveLength(2);
		// env リンクが先頭になり、逆方向リンクとして label / target_url が変換されていること
		expect(result.current.links[0]).toMatchObject({
			id: "env-reverse",
			type: "env",
			label: "prod.example.com",
			target_url: "https://prod.example.com",
		});
		expect(result.current.links[1].id).toBe("rel-1");

		// addLink
		const createdLink: QuickLink = {
			id: "rel-2",
			user_id: "user-1",
			domain: "staging.example.com",
			target_url: "https://status.example.com",
			label: "Status",
			type: "related",
			created_at: "2026-01-03T00:00:00Z",
		};
		vi.mocked(createQuickLink).mockResolvedValue(createdLink);

		await act(async () => {
			await result.current.addLink({
				label: "Status",
				target_url: "https://status.example.com",
				type: "related",
			});
		});

		expect(createQuickLink).toHaveBeenCalledWith(supabase, {
			label: "Status",
			target_url: "https://status.example.com",
			type: "related",
			domain: "staging.example.com",
		});
		expect(result.current.links.some((l) => l.id === "rel-2")).toBe(true);

		// updateLink
		const updatedLink: QuickLink = {
			...createdLink,
			label: "Status Page",
		};
		vi.mocked(updateQuickLink).mockResolvedValue(updatedLink);

		await act(async () => {
			await result.current.updateLink("rel-2", { label: "Status Page" });
		});

		expect(updateQuickLink).toHaveBeenCalledWith(supabase, "rel-2", {
			label: "Status Page",
		});
		expect(result.current.links.find((l) => l.id === "rel-2")?.label).toBe(
			"Status Page",
		);

		// deleteLink
		vi.mocked(deleteQuickLink).mockResolvedValue("rel-2");

		await act(async () => {
			await result.current.deleteLink("rel-2");
		});

		expect(deleteQuickLink).toHaveBeenCalledWith(supabase, "rel-2");
		expect(result.current.links.some((l) => l.id === "rel-2")).toBe(false);
	});

	it("ゲストモード時に localClient 経由で共有 DAL が呼び出されること", async () => {
		vi.mocked(fetchQuickLinksForDomain).mockResolvedValue([]);
		const guestCreated: QuickLink = {
			id: "guest-link-1",
			user_id: "guest-user",
			domain: "example.com",
			target_url: "https://github.com",
			label: "GitHub",
			type: "related",
			created_at: "2026-01-01T00:00:00Z",
		};
		vi.mocked(createQuickLink).mockResolvedValue(guestCreated);

		const { result } = renderHook(() => useQuickLinks("example.com", "guest"));

		await waitFor(() => {
			expect(result.current.loading).toBe(false);
		});

		expect(fetchQuickLinksForDomain).toHaveBeenCalledWith(
			localClient,
			"example.com",
		);

		await act(async () => {
			await result.current.addLink({
				label: "GitHub",
				target_url: "https://github.com",
				type: "related",
			});
		});

		expect(createQuickLink).toHaveBeenCalledWith(localClient, {
			label: "GitHub",
			target_url: "https://github.com",
			type: "related",
			domain: "example.com",
		});
		expect(result.current.links).toEqual([guestCreated]);
	});
});
