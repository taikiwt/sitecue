import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
	createQuickLink,
	deleteQuickLink,
	fetchQuickLinksForDomain,
	updateQuickLink,
} from "./links";

describe("Shared DAL: links", () => {
	it("fetchQuickLinksForDomain が get_quick_links_for_domain RPC を呼び出して結果を返すこと", async () => {
		const mockLinks = [
			{
				id: "link-1",
				user_id: "user-1",
				domain: "example.com",
				target_url: "https://staging.example.com",
				label: "Staging",
				type: "env",
				created_at: "2026-01-01T00:00:00Z",
			},
		];
		const mockRpc = vi.fn().mockResolvedValue({ data: mockLinks, error: null });
		const supabase = { rpc: mockRpc } as unknown as SupabaseClient;

		const res = await fetchQuickLinksForDomain(supabase, "example.com");

		expect(mockRpc).toHaveBeenCalledWith("get_quick_links_for_domain", {
			p_domain: "example.com",
		});
		expect(res).toEqual(mockLinks);
	});

	it("createQuickLink が sitecue_links へ insert().select().single() して作成したリンクを返すこと", async () => {
		const created = {
			id: "link-2",
			user_id: "user-1",
			domain: "example.com",
			target_url: "https://docs.example.com",
			label: "Docs",
			type: "related" as const,
			created_at: "2026-01-01T00:00:00Z",
		};
		const mockSingle = vi
			.fn()
			.mockResolvedValue({ data: created, error: null });
		const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
		const mockInsert = vi.fn().mockReturnValue({ select: mockSelect });
		const mockFrom = vi.fn().mockReturnValue({ insert: mockInsert });
		const supabase = { from: mockFrom } as unknown as SupabaseClient;

		const input = {
			domain: "example.com",
			target_url: "https://docs.example.com",
			label: "Docs",
			type: "related" as const,
		};

		const res = await createQuickLink(supabase, input);

		expect(mockFrom).toHaveBeenCalledWith("sitecue_links");
		expect(mockInsert).toHaveBeenCalledWith([input]);
		expect(mockSelect).toHaveBeenCalledTimes(1);
		expect(mockSingle).toHaveBeenCalledTimes(1);
		expect(res).toEqual(created);
	});

	it("updateQuickLink が sitecue_links を id 一致で更新して返すこと", async () => {
		const updated = {
			id: "link-2",
			user_id: "user-1",
			domain: "example.com",
			target_url: "https://docs.example.com/v2",
			label: "Docs v2",
			type: "related" as const,
			created_at: "2026-01-01T00:00:00Z",
		};
		const mockSingle = vi
			.fn()
			.mockResolvedValue({ data: updated, error: null });
		const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
		const mockEq = vi.fn().mockReturnValue({ select: mockSelect });
		const mockUpdate = vi.fn().mockReturnValue({ eq: mockEq });
		const mockFrom = vi.fn().mockReturnValue({ update: mockUpdate });
		const supabase = { from: mockFrom } as unknown as SupabaseClient;

		const res = await updateQuickLink(supabase, "link-2", {
			label: "Docs v2",
			target_url: "https://docs.example.com/v2",
		});

		expect(mockFrom).toHaveBeenCalledWith("sitecue_links");
		expect(mockUpdate).toHaveBeenCalledWith({
			label: "Docs v2",
			target_url: "https://docs.example.com/v2",
		});
		expect(mockEq).toHaveBeenCalledWith("id", "link-2");
		expect(res).toEqual(updated);
	});

	it("deleteQuickLink が sitecue_links から id 一致で削除して id を返すこと", async () => {
		const mockEq = vi.fn().mockResolvedValue({ error: null });
		const mockDelete = vi.fn().mockReturnValue({ eq: mockEq });
		const mockFrom = vi.fn().mockReturnValue({ delete: mockDelete });
		const supabase = { from: mockFrom } as unknown as SupabaseClient;

		const res = await deleteQuickLink(supabase, "link-2");

		expect(mockFrom).toHaveBeenCalledWith("sitecue_links");
		expect(mockDelete).toHaveBeenCalledTimes(1);
		expect(mockEq).toHaveBeenCalledWith("id", "link-2");
		expect(res).toBe("link-2");
	});
});
