import type { SupabaseClient } from "@supabase/supabase-js";
import type { QuickLink, QuickLinkType } from "../types/app";

export interface CreateQuickLinkInput {
	domain: string;
	target_url: string;
	label: string;
	type: QuickLinkType;
}

export interface UpdateQuickLinkInput {
	target_url?: string;
	label?: string;
	type?: QuickLinkType;
}

export async function fetchQuickLinksForDomain(
	supabase: SupabaseClient,
	domain: string,
): Promise<QuickLink[]> {
	const { data, error } = await supabase.rpc("get_quick_links_for_domain", {
		p_domain: domain,
	});
	if (error) throw error;
	return (data as QuickLink[] | null) ?? [];
}

export async function createQuickLink(
	supabase: SupabaseClient,
	input: CreateQuickLinkInput,
): Promise<QuickLink> {
	const { data, error } = await supabase
		.from("sitecue_links")
		.insert([input])
		.select()
		.single();
	if (error) throw error;
	return data as QuickLink;
}

export async function updateQuickLink(
	supabase: SupabaseClient,
	id: string,
	updates: UpdateQuickLinkInput,
): Promise<QuickLink> {
	const { data, error } = await supabase
		.from("sitecue_links")
		.update(updates)
		.eq("id", id)
		.select()
		.single();
	if (error) throw error;
	return data as QuickLink;
}

export async function deleteQuickLink(
	supabase: SupabaseClient,
	id: string,
): Promise<string> {
	const { error } = await supabase.from("sitecue_links").delete().eq("id", id);
	if (error) throw error;
	return id;
}
