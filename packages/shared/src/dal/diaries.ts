import type { SupabaseClient } from "@supabase/supabase-js";
import type { Diary, Draft, Note } from "../types/app";

export async function appendDiaryLog(
	supabase: SupabaseClient,
	userId: string,
	dateStr: string, // YYYY-MM-DD
	text: string,
	topics?: string[],
): Promise<Diary> {
	const trimmedText = text.trim();
	if (!trimmedText) throw new Error("Content cannot be empty");
	if (topics && topics.length > 10)
		throw new Error("Maximum 10 topics allowed");
	if (topics?.some((t) => t.length > 50))
		throw new Error("Topic length cannot exceed 50 characters");

	// クライアントのローカル時刻に基づく[HH:MM]タイムスタンプを算出
	const now = new Date();
	const timestamp = `[${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}]\n`;

	const { data: existing, error: fetchError } = await supabase
		.from("sitecue_diaries")
		.select("content, topics")
		.eq("user_id", userId)
		.eq("date", dateStr)
		.maybeSingle();

	if (fetchError) throw fetchError;

	let newContent = "";
	let finalTopics = existing?.topics || [];
	if (topics) {
		finalTopics = Array.from(new Set([...finalTopics, ...topics])).slice(0, 10);
	}

	if (existing?.content) {
		// 結合仕様: 既存の末尾に改行2つを挟み、今回のタイムスタンプ＋本文をアトミック結合
		newContent = `${existing.content}\n\n${timestamp}${trimmedText}`;
	} else {
		newContent = `${timestamp}${trimmedText}`;
	}

	const { data, error } = await supabase
		.from("sitecue_diaries")
		.upsert({
			user_id: userId,
			date: dateStr,
			content: newContent,
			topics: finalTopics,
			updated_at: new Date().toISOString(),
		})
		.select()
		.single();

	if (error) throw error;
	return data as Diary;
}

/**
 * ローカル日付文字列 (YYYY-MM-DD) から、クライアントのローカルタイムゾーンにおける
 * 1日の開始・終了（翌00:00:00未満）を UTC ISO 文字列ペアへ変換する。
 */
export function getLocalDateUtcRange(
	dateStr: string,
): { startAt: string; endAt: string } | null {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
	if (!match) return null;
	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const start = new Date(year, month - 1, day, 0, 0, 0, 0);
	if (
		start.getFullYear() !== year ||
		start.getMonth() !== month - 1 ||
		start.getDate() !== day
	) {
		return null;
	}
	const end = new Date(year, month - 1, day + 1, 0, 0, 0, 0);
	return {
		startAt: start.toISOString(),
		endAt: end.toISOString(),
	};
}

export async function fetchDiariesList(
	supabase: SupabaseClient,
	userId: string,
): Promise<Diary[]> {
	const { data, error } = await supabase.rpc("get_diaries_list_slim", {
		p_user_id: userId,
	});
	if (error) throw error;
	return (data as Diary[]) || [];
}

export async function fetchNotesByDate(
	supabase: SupabaseClient,
	userId: string,
	dateStr: string,
): Promise<Note[]> {
	const range = getLocalDateUtcRange(dateStr);
	const { data, error } = await supabase.rpc("get_notes_by_date", {
		p_user_id: userId,
		p_date: dateStr,
		...(range ? { p_start_at: range.startAt, p_end_at: range.endAt } : {}),
	});
	if (error) throw error;
	const notes = (data as Note[]) || [];
	return notes.filter((note) => note.scope !== "draft" && !note.draft_id);
}

export async function fetchDraftsByDate(
	supabase: SupabaseClient,
	userId: string,
	dateStr: string,
): Promise<Draft[]> {
	const range = getLocalDateUtcRange(dateStr);
	const { data, error } = await supabase.rpc("get_drafts_by_date", {
		p_user_id: userId,
		p_date: dateStr,
		...(range ? { p_start_at: range.startAt, p_end_at: range.endAt } : {}),
	});
	if (error) throw error;
	return (data as Draft[]) || [];
}

export async function searchDiaries(
	supabase: SupabaseClient,
	query: string,
): Promise<Diary[]> {
	const trimmed = query.trim();
	if (!trimmed) return [];
	const { data, error } = await supabase.rpc("search_diaries", {
		search_query: trimmed,
	});
	if (error) throw error;
	return (data as Diary[]) || [];
}

export async function updateDiaryContent(
	supabase: SupabaseClient,
	userId: string,
	dateStr: string,
	fullContent: string,
	topics?: string[],
): Promise<Diary> {
	if (topics && topics.length > 10)
		throw new Error("Maximum 10 topics allowed");
	if (topics?.some((t) => t.length > 50))
		throw new Error("Topic length cannot exceed 50 characters");

	const { data, error } = await supabase
		.from("sitecue_diaries")
		.upsert({
			user_id: userId,
			date: dateStr,
			content: fullContent,
			topics: topics || [],
			updated_at: new Date().toISOString(),
		})
		.select()
		.single();

	if (error) throw error;
	return data as Diary;
}

export async function fetchDiaryByDate(
	supabase: SupabaseClient,
	userId: string,
	dateStr: string,
): Promise<Diary | null> {
	const { data, error } = await supabase
		.from("sitecue_diaries")
		.select("*")
		.eq("user_id", userId)
		.eq("date", dateStr)
		.maybeSingle();

	if (error) throw error;
	return data as Diary | null;
}

export async function deleteDiaryEntity(
	supabase: SupabaseClient,
	userId: string,
	dateStr: string,
): Promise<string> {
	const { error } = await supabase
		.from("sitecue_diaries")
		.delete()
		.eq("user_id", userId)
		.eq("date", dateStr);

	if (error) throw error;
	return dateStr;
}
