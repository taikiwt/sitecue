import type {
	Draft,
	Note,
	NoteDomainPageItem,
	NoteDomainPagesResult,
	NoteDomainSummary,
	NotesListPageResult,
	NotesListScopeType,
	SlimNote,
} from "@sitecue/shared";

export type {
	Draft,
	Note,
	NoteDomainPageItem,
	NoteDomainPagesResult,
	NoteDomainSummary,
	NotesListPageResult,
	NotesListScopeType,
	SlimNote,
};
export interface DomainGroup {
	domainNotes: Note[]; // scope === 'domain' のノート
	pages: {
		[exactUrlPattern: string]: Note[]; // scope === 'exact' のノート
	};
}

export type GroupedNotes = {
	inbox: Note[];
	drafts: Draft[];
	domains: Record<string, DomainGroup>;
};

export type SearchParams = {
	view?: "inbox" | "drafts" | "domains" | "diaries";
	domain?: string;
	exact?: string;
	noteId?: string;
	draftId?: string;
	new?: string;
	q?: string;
	tags?: string;
	year?: string;
	month?: string;
	date?: string;
};
