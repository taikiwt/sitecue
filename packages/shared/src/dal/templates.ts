import type { SupabaseClient } from "@supabase/supabase-js";
import type { Template } from "../types/app";

/**
 * テンプレート一覧を作成日時昇順で取得する
 */
export async function fetchTemplatesList(
	supabase: SupabaseClient,
): Promise<Template[]> {
	const { data, error } = await supabase
		.from("sitecue_templates")
		.select("*")
		.order("created_at", { ascending: true });
	if (error) throw error;
	return (data as Template[]) || [];
}

/**
 * テンプレートを作成する
 */
export async function createTemplateEntity(
	supabase: SupabaseClient,
	userId: string,
	newTemplate: Partial<Template>,
): Promise<Template> {
	const { data, error } = await supabase
		.from("sitecue_templates")
		.insert({
			...newTemplate,
			user_id: userId,
		})
		.select()
		.single();
	if (error) throw error;
	return data as Template;
}

/**
 * テンプレートを更新する
 */
export async function updateTemplateEntity(
	supabase: SupabaseClient,
	id: string,
	updates: Partial<Template>,
): Promise<Template> {
	const { data, error } = await supabase
		.from("sitecue_templates")
		.update(updates)
		.eq("id", id)
		.select()
		.single();
	if (error) throw error;
	return data as Template;
}

/**
 * テンプレートを削除する
 */
export async function deleteTemplateEntity(
	supabase: SupabaseClient,
	id: string,
): Promise<string> {
	const { error } = await supabase
		.from("sitecue_templates")
		.delete()
		.eq("id", id);
	if (error) throw error;
	return id;
}
