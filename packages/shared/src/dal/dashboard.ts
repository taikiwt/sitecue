import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchDashboardDomainActivity } from "./notes";

export interface TodayFocusMeta {
	todayStr: string;
	monthYearStr: string;
	dayNumStr: string;
	weekdayStr: string;
	currentYear: string;
	currentMonth: string;
	startOfDay: string;
}

export interface DashboardActivityData extends TodayFocusMeta {
	todayTotal: number;
	noteCount7d: number;
	draftCount7d: number;
	recentNotes: Array<{
		id: string;
		content: string | null;
		is_resolved: boolean;
		scope: "inbox" | "domain" | "exact";
		url_pattern: string;
		created_at: string;
	}>;
	recentDrafts: Array<{
		id: string;
		title: string | null;
		content: string | null;
		created_at: string;
	}>;
	notes7d: Array<{
		id: string;
		content: string | null;
		is_resolved: boolean;
		scope: "inbox" | "domain" | "exact";
		url_pattern: string;
		created_at: string;
		note_type: "info" | "alert" | "idea";
	}>;
	drafts7d: Array<{
		id: string;
		title: string | null;
		content: string | null;
		created_at: string;
	}>;
}

export interface DashboardOverviewData extends DashboardActivityData {
	domainActivities: Awaited<ReturnType<typeof fetchDashboardDomainActivity>>;
}

export function getTodayFocusMeta(
	now: Date = new Date(),
	locale: "en" | "ja" = "en",
): TodayFocusMeta {
	const jstTime = now.getTime() + 9 * 60 * 60 * 1000;
	const jstDate = new Date(jstTime);
	const year = jstDate.getUTCFullYear();
	const month = String(jstDate.getUTCMonth() + 1).padStart(2, "0");
	const day = String(jstDate.getUTCDate()).padStart(2, "0");
	const todayStr = `${year}-${month}-${day}`;
	const startOfDay = `${todayStr}T00:00:00+09:00`;

	const monthYearStr =
		locale === "ja"
			? `${year}年${Number(month)}月`
			: jstDate
					.toLocaleDateString("en-US", {
						month: "short",
						year: "numeric",
						timeZone: "UTC",
					})
					.toUpperCase();

	const weekdayStr =
		locale === "ja"
			? jstDate.toLocaleDateString("ja-JP", {
					weekday: "long",
					timeZone: "UTC",
				})
			: jstDate
					.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" })
					.toUpperCase();

	return {
		todayStr,
		monthYearStr,
		dayNumStr: day,
		weekdayStr,
		currentYear: year.toString(),
		currentMonth: month,
		startOfDay,
	};
}

type DashboardActivityRpcResult = {
	todayTotal?: number;
	noteCount7d?: number;
	draftCount7d?: number;
	recentNotes?: DashboardActivityData["recentNotes"];
	recentDrafts?: DashboardActivityData["recentDrafts"];
	notes7d?: DashboardActivityData["notes7d"];
	drafts7d?: DashboardActivityData["drafts7d"];
};

export async function fetchDashboardActivityData(
	supabase: SupabaseClient,
	userId: string,
): Promise<DashboardActivityData> {
	const meta = getTodayFocusMeta();
	const sevenDaysAgo = new Date();
	sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
	const dateStr = sevenDaysAgo.toISOString();

	const { data, error } = await supabase.rpc("get_dashboard_activity", {
		p_user_id: userId,
		p_since: dateStr,
		p_start_of_day: meta.startOfDay,
	});
	if (error) throw error;

	const payload = (data as DashboardActivityRpcResult | null) ?? {};
	return {
		...meta,
		todayTotal: payload.todayTotal ?? 0,
		noteCount7d: payload.noteCount7d ?? 0,
		draftCount7d: payload.draftCount7d ?? 0,
		recentNotes: payload.recentNotes ?? [],
		recentDrafts: payload.recentDrafts ?? [],
		notes7d: payload.notes7d ?? [],
		drafts7d: payload.drafts7d ?? [],
	};
}

export async function fetchDashboardOverviewData(
	supabase: SupabaseClient,
	userId: string,
): Promise<DashboardOverviewData> {
	const [activityData, domainActivities] = await Promise.all([
		fetchDashboardActivityData(supabase, userId),
		fetchDashboardDomainActivity(supabase, userId, 6),
	]);

	return {
		...activityData,
		domainActivities: domainActivities ?? [],
	};
}
