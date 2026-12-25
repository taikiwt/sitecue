import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
	deleteDomainSetting,
	fetchDomainSetting,
	upsertDomainSetting,
} from "./domainSettings";

describe("Shared DAL: domainSettings", () => {
	it("fetchDomainSetting が maybeSingle でドメイン設定を取得して返すこと", async () => {
		const mockSetting = {
			id: "ds-1",
			user_id: "user-1",
			domain: "example.com",
			label: "PROD",
			color: "rose-400",
			created_at: "2026-01-01T00:00:00Z",
			updated_at: "2026-01-01T00:00:00Z",
		};
		const mockMaybeSingle = vi
			.fn()
			.mockResolvedValue({ data: mockSetting, error: null });
		const mockEq = vi.fn().mockReturnValue({ maybeSingle: mockMaybeSingle });
		const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
		const mockFrom = vi.fn().mockReturnValue({ select: mockSelect });
		const supabase = { from: mockFrom } as unknown as SupabaseClient;

		const res = await fetchDomainSetting(supabase, "example.com");

		expect(mockFrom).toHaveBeenCalledWith("sitecue_domain_settings");
		expect(mockSelect).toHaveBeenCalledWith("*");
		expect(mockEq).toHaveBeenCalledWith("domain", "example.com");
		expect(mockMaybeSingle).toHaveBeenCalledTimes(1);
		expect(res).toEqual(mockSetting);
	});

	it("fetchDomainSetting が該当データなしの場合に null を返すこと", async () => {
		const mockMaybeSingle = vi
			.fn()
			.mockResolvedValue({ data: null, error: null });
		const mockEq = vi.fn().mockReturnValue({ maybeSingle: mockMaybeSingle });
		const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
		const mockFrom = vi.fn().mockReturnValue({ select: mockSelect });
		const supabase = { from: mockFrom } as unknown as SupabaseClient;

		const res = await fetchDomainSetting(supabase, "none.example.com");

		expect(res).toBeNull();
	});

	it("upsertDomainSetting が onConflict: 'user_id, domain' を指定して upsert を呼ぶこと", async () => {
		const mockUpsert = vi.fn().mockResolvedValue({ error: null });
		const mockFrom = vi.fn().mockReturnValue({ upsert: mockUpsert });
		const supabase = { from: mockFrom } as unknown as SupabaseClient;

		const payload = {
			user_id: "user-1",
			domain: "example.com",
			color: "blue-400",
			label: "DEV",
		};

		await upsertDomainSetting(supabase, payload);

		expect(mockFrom).toHaveBeenCalledWith("sitecue_domain_settings");
		expect(mockUpsert).toHaveBeenCalledWith(payload, {
			onConflict: "user_id, domain",
		});
	});

	it("deleteDomainSetting が user_id と domain の 2 連 eq で削除すること", async () => {
		const mockEqDomain = vi.fn().mockResolvedValue({ error: null });
		const mockEqUser = vi.fn().mockReturnValue({ eq: mockEqDomain });
		const mockDelete = vi.fn().mockReturnValue({ eq: mockEqUser });
		const mockFrom = vi.fn().mockReturnValue({ delete: mockDelete });
		const supabase = { from: mockFrom } as unknown as SupabaseClient;

		await deleteDomainSetting(supabase, "user-1", "example.com");

		expect(mockFrom).toHaveBeenCalledWith("sitecue_domain_settings");
		expect(mockDelete).toHaveBeenCalledTimes(1);
		expect(mockEqUser).toHaveBeenCalledWith("user_id", "user-1");
		expect(mockEqDomain).toHaveBeenCalledWith("domain", "example.com");
	});
});
