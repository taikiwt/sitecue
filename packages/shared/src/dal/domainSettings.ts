import type { SupabaseClient } from "@supabase/supabase-js";
import type { DomainSetting } from "../types/app";

export async function fetchDomainSetting(
	supabase: SupabaseClient,
	domain: string,
): Promise<DomainSetting | null> {
	const { data, error } = await supabase
		.from("sitecue_domain_settings")
		.select("*")
		.eq("domain", domain)
		.maybeSingle();
	if (error) throw error;
	return (data as DomainSetting | null) ?? null;
}

export async function upsertDomainSetting(
	supabase: SupabaseClient,
	payload: {
		user_id: string;
		domain: string;
		color: string;
		label: string | null;
	},
): Promise<void> {
	const { error } = await supabase
		.from("sitecue_domain_settings")
		.upsert(payload, { onConflict: "user_id, domain" });
	if (error) throw error;
}

export async function deleteDomainSetting(
	supabase: SupabaseClient,
	userId: string,
	domain: string,
): Promise<void> {
	const { error } = await supabase
		.from("sitecue_domain_settings")
		.delete()
		.eq("user_id", userId)
		.eq("domain", domain);
	if (error) throw error;
}
