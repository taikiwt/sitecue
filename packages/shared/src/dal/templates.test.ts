import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
	createTemplateEntity,
	deleteTemplateEntity,
	fetchTemplatesList,
	updateTemplateEntity,
} from "./templates";

describe("Shared DAL: templates", () => {
	it("fetchTemplatesList が作成日時昇順でテンプレート一覧を取得すること", async () => {
		const mockData = [{ id: "tpl-1", name: "Weekly Report" }];
		const mockOrder = vi
			.fn()
			.mockResolvedValue({ data: mockData, error: null });
		const mockSelect = vi.fn().mockReturnValue({ order: mockOrder });
		const mockFrom = vi.fn().mockReturnValue({ select: mockSelect });
		const supabase = { from: mockFrom } as unknown as SupabaseClient;

		const res = await fetchTemplatesList(supabase);

		expect(mockFrom).toHaveBeenCalledWith("sitecue_templates");
		expect(mockSelect).toHaveBeenCalledWith("*");
		expect(mockOrder).toHaveBeenCalledWith("created_at", { ascending: true });
		expect(res).toEqual(mockData);
	});

	it("createTemplateEntity が user_id を付与して insert().select().single() すること", async () => {
		const mockCreated = { id: "tpl-2", user_id: "u-1", name: "Zenn" };
		const mockSingle = vi
			.fn()
			.mockResolvedValue({ data: mockCreated, error: null });
		const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
		const mockInsert = vi.fn().mockReturnValue({ select: mockSelect });
		const mockFrom = vi.fn().mockReturnValue({ insert: mockInsert });
		const supabase = { from: mockFrom } as unknown as SupabaseClient;

		const res = await createTemplateEntity(supabase, "u-1", { name: "Zenn" });

		expect(mockFrom).toHaveBeenCalledWith("sitecue_templates");
		expect(mockInsert).toHaveBeenCalledWith({ name: "Zenn", user_id: "u-1" });
		expect(res).toEqual(mockCreated);
	});

	it("updateTemplateEntity が指定 ID のテンプレートを更新して返すこと", async () => {
		const mockUpdated = { id: "tpl-2", name: "Zenn Updated" };
		const mockSingle = vi
			.fn()
			.mockResolvedValue({ data: mockUpdated, error: null });
		const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
		const mockEq = vi.fn().mockReturnValue({ select: mockSelect });
		const mockUpdate = vi.fn().mockReturnValue({ eq: mockEq });
		const mockFrom = vi.fn().mockReturnValue({ update: mockUpdate });
		const supabase = { from: mockFrom } as unknown as SupabaseClient;

		const res = await updateTemplateEntity(supabase, "tpl-2", {
			name: "Zenn Updated",
		});

		expect(mockFrom).toHaveBeenCalledWith("sitecue_templates");
		expect(mockUpdate).toHaveBeenCalledWith({ name: "Zenn Updated" });
		expect(mockEq).toHaveBeenCalledWith("id", "tpl-2");
		expect(res).toEqual(mockUpdated);
	});

	it("deleteTemplateEntity が指定 ID のテンプレートを削除して ID を返すこと", async () => {
		const mockEq = vi.fn().mockResolvedValue({ error: null });
		const mockDelete = vi.fn().mockReturnValue({ eq: mockEq });
		const mockFrom = vi.fn().mockReturnValue({ delete: mockDelete });
		const supabase = { from: mockFrom } as unknown as SupabaseClient;

		const res = await deleteTemplateEntity(supabase, "tpl-2");

		expect(mockFrom).toHaveBeenCalledWith("sitecue_templates");
		expect(mockDelete).toHaveBeenCalled();
		expect(mockEq).toHaveBeenCalledWith("id", "tpl-2");
		expect(res).toBe("tpl-2");
	});
});
