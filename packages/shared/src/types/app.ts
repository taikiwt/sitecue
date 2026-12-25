import type {
	SitecueDomainSettingBase,
	SitecueDraftBase,
	SitecueLinkBase,
	SitecueNoteBase,
	SitecuePinnedSiteBase,
	SitecueTemplateBase,
} from "./database";

export type NoteType = "info" | "alert" | "idea";
export type ViewScope = "exact" | "domain" | "inbox" | "draft";

/**
 * 一覧取得（Slim Fetching）用のメタデータ型。
 * パフォーマンス最大化のため content を除外。
 */
export interface NoteMetadata
	extends Omit<SitecueNoteBase, "note_type" | "scope" | "content"> {
	note_type: NoteType;
	scope: ViewScope;
}

/**
 * 詳細表示・ハイドレーション完了後の完全なノート型。
 */
export interface Note extends NoteMetadata {
	content: string;
}

export type Draft = SitecueDraftBase & {
	sitecue_templates?: Template | null;
};
export type Template = SitecueTemplateBase;
export type PinnedSite = SitecuePinnedSiteBase;
export type DomainSetting = SitecueDomainSettingBase;
export type QuickLinkType = "related" | "env";
export interface QuickLink extends Omit<SitecueLinkBase, "type"> {
	type: QuickLinkType;
}

export interface DashboardSnippetNote {
	id: string;
	content: string;
	is_resolved: boolean;
}

export interface DashboardPageActivity {
	page_url: string;
	page_title: string | null;
	page_count: number;
	page_notes: DashboardSnippetNote[];
}

export interface DashboardDomainActivity {
	domain: string;
	total_count: number;
	domain_notes: DashboardSnippetNote[];
	top_pages: DashboardPageActivity[];
}

export interface Diary {
	user_id: string;
	date: string; // YYYY-MM-DD 形式のSSOT文字列
	content: string;
	topics: string[];
	created_at: string;
	updated_at: string;
}

export interface NoteDomainSummary {
	domain: string;
	unresolved_count: number;
	total_count: number;
}

export interface NoteDomainPageItem {
	url_pattern: string;
	unresolved_count: number;
}

export interface NoteDomainPagesResult {
	all_unresolved_count: number;
	domain_unresolved_count: number;
	pages: NoteDomainPageItem[];
}

export interface SlimNote extends Note {
	is_truncated?: boolean;
}

export type NotesListScopeType =
	| "inbox"
	| "domain_all"
	| "domain_only"
	| "exact";

export interface NotesListPageResult {
	total_count: number;
	has_more: boolean;
	items: SlimNote[];
}
