import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { useSearchParams } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
	Note,
	NoteDomainPagesResult,
	NoteDomainSummary,
	NotesListPageResult,
	SlimNote,
} from "../types";
import { NotesContainer } from "./NotesContainer";

// モック: Next.js Navigation
vi.mock("next/navigation", () => ({
	useSearchParams: vi.fn(),
	useRouter: () => ({
		push: vi.fn(),
		replace: vi.fn(),
		refresh: vi.fn(),
		prefetch: vi.fn(),
	}),
}));

const mockFetchNoteDomainSummaries = vi.fn(
	(_options?: { enabled?: boolean }) => ({
		data: [] as NoteDomainSummary[] | undefined,
		isLoading: false,
	}),
);

const mockFetchNoteDomainPages = vi.fn(
	(_domain?: string | null, _options?: { enabled?: boolean }) => ({
		data: {
			all_unresolved_count: 0,
			domain_unresolved_count: 0,
			pages: [],
		} as NoteDomainPagesResult | undefined,
		isLoading: false,
	}),
);

const mockFetchNotesList = vi.fn(
	(_params?: unknown, _options?: { enabled?: boolean }) => ({
		data: {
			pages: [{ total_count: 0, has_more: false, items: [] as SlimNote[] }],
			pageParams: [0],
		} as { pages: NotesListPageResult[]; pageParams: number[] } | undefined,
		isLoading: false,
		hasNextPage: false,
		isFetchingNextPage: false,
		fetchNextPage: vi.fn(),
	}),
);

const mockFetchNote = vi.fn(
	(_id?: string, _options?: { enabled?: boolean }) => ({
		data: undefined as Note | undefined,
		isLoading: false,
	}),
);

const mockSearchNotes = vi.fn(
	(_q?: string, _tags?: string, _options?: { enabled?: boolean }) => ({
		data: { notes: [] as Note[], drafts: [] as unknown[] } as
			| { notes: Note[]; drafts: unknown[] }
			| undefined,
		isLoading: false,
	}),
);

const mockDraftsResult = { data: [], isLoading: false };
const mockDiariesResult = { data: [], isLoading: false };

const mockFetchDrafts = vi.fn(
	(_initialData?: unknown, _options?: { enabled?: boolean }) =>
		mockDraftsResult,
);
const mockFetchDraft = vi.fn((_id?: string) => ({
	data: undefined,
	isLoading: false,
}));
const mockFetchDiaries = vi.fn(
	(_options?: { enabled?: boolean }) => mockDiariesResult,
);

vi.mock("@/hooks/useNotesQuery", () => ({
	BULK_COPY_MAX_NOTES: 100,
	NOTES_QUERY_KEY: ["notes"],
	useFetchNoteDomainSummaries: (options?: { enabled?: boolean }) =>
		mockFetchNoteDomainSummaries(options),
	useFetchNoteDomainPages: (
		domain?: string | null,
		options?: { enabled?: boolean },
	) => mockFetchNoteDomainPages(domain, options),
	useFetchNotesList: (params?: unknown, options?: { enabled?: boolean }) =>
		mockFetchNotesList(params, options),
	useFetchNote: (id?: string, options?: { enabled?: boolean }) =>
		mockFetchNote(id, options),
	useSearchNotes: (
		q?: string,
		tags?: string,
		options?: { enabled?: boolean },
	) => mockSearchNotes(q, tags, options),
}));

vi.mock("@/hooks/useDraftsQuery", () => ({
	useFetchDrafts: (initialData?: unknown, options?: { enabled?: boolean }) =>
		mockFetchDrafts(initialData, options),
	useFetchDraft: (id?: string) => mockFetchDraft(id),
}));

vi.mock("@/hooks/useDiariesQuery", () => ({
	useFetchDiaries: (options?: { enabled?: boolean }) =>
		mockFetchDiaries(options),
}));

vi.mock("./MiddlePaneList", () => ({
	MiddlePaneList: (props: {
		currentView?: string;
		items?: unknown[];
		isLoading?: boolean;
	}) => (
		<div
			data-testid="middle-pane"
			data-view={props.currentView}
			data-loading={props.isLoading}
		>
			{props.isLoading ? "loading" : `${props.items?.length ?? 0} items`}
		</div>
	),
}));

vi.mock("./RightPaneDetail", () => ({
	RightPaneDetail: (props: { note?: Note; isLoading?: boolean }) => (
		<div
			data-testid="right-pane"
			data-note-id={props.note?.id ?? ""}
			data-note-content={
				props.note?.content === undefined ? "__UNDEFINED__" : props.note.content
			}
			data-loading={String(Boolean(props.isLoading))}
		/>
	),
}));

// window.matchMedia のモック
Object.defineProperty(window, "matchMedia", {
	writable: true,
	value: vi.fn().mockImplementation((query) => ({
		matches: false,
		media: query,
		onchange: null,
		addListener: vi.fn(),
		removeListener: vi.fn(),
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
		dispatchEvent: vi.fn(),
	})),
});

function renderNotesContainer() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return render(
		<QueryClientProvider client={queryClient}>
			<NotesContainer />
		</QueryClientProvider>,
	);
}

const createSlimNote = (overrides: Partial<SlimNote> = {}): SlimNote => ({
	id: "note-1",
	user_id: "user-1",
	url_pattern: "inbox",
	scope: "inbox",
	note_type: "info",
	content: "Short note body",
	is_truncated: false,
	is_pinned: false,
	is_resolved: false,
	is_favorite: false,
	is_expanded: false,
	sort_order: 0,
	created_at: "2026-08-01T00:00:00.000Z",
	updated_at: "2026-08-01T00:00:00.000Z",
	draft_id: null,
	tags: [],
	deleted_at: null,
	...overrides,
});

describe("NotesContainer - Context RPC Routing & Lazy Hydration", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockFetchNoteDomainSummaries.mockReturnValue({
			data: [],
			isLoading: false,
		});
		mockFetchNoteDomainPages.mockReturnValue({
			data: {
				all_unresolved_count: 0,
				domain_unresolved_count: 0,
				pages: [],
			},
			isLoading: false,
		});
		mockFetchNotesList.mockReturnValue({
			data: {
				pages: [{ total_count: 0, has_more: false, items: [] }],
				pageParams: [0],
			},
			isLoading: false,
			hasNextPage: false,
			isFetchingNextPage: false,
			fetchNextPage: vi.fn(),
		});
		mockFetchNote.mockReturnValue({
			data: undefined,
			isLoading: false,
		});
		mockSearchNotes.mockReturnValue({
			data: { notes: [], drafts: [] },
			isLoading: false,
		});
	});

	it("view=domains（ドメイン未選択）では useFetchNoteDomainSummaries のみ enabled: true となること", () => {
		vi.mocked(useSearchParams).mockReturnValue(
			new URLSearchParams("?view=domains") as unknown as ReturnType<
				typeof useSearchParams
			>,
		);

		renderNotesContainer();

		expect(mockFetchNoteDomainSummaries).toHaveBeenCalledWith({
			enabled: true,
		});
		expect(mockFetchNoteDomainPages).toHaveBeenCalledWith(undefined, {
			enabled: false,
		});
		expect(mockFetchNotesList).toHaveBeenCalledWith(expect.anything(), {
			enabled: false,
		});
		expect(mockFetchDrafts).toHaveBeenCalledWith(undefined, { enabled: false });
		expect(mockFetchDiaries).toHaveBeenCalledWith({ enabled: false });
	});

	it("domain=example.com（exact未指定）では useFetchNoteDomainPages のみ enabled: true となること", () => {
		vi.mocked(useSearchParams).mockReturnValue(
			new URLSearchParams("?domain=example.com") as unknown as ReturnType<
				typeof useSearchParams
			>,
		);

		renderNotesContainer();

		expect(mockFetchNoteDomainSummaries).toHaveBeenCalledWith({
			enabled: false,
		});
		expect(mockFetchNoteDomainPages).toHaveBeenCalledWith("example.com", {
			enabled: true,
		});
		expect(mockFetchNotesList).toHaveBeenCalledWith(expect.anything(), {
			enabled: false,
		});
	});

	it("domain=example.com&exact=domain では useFetchNotesList(scopeType: 'domain_only') のみ enabled: true となること", () => {
		vi.mocked(useSearchParams).mockReturnValue(
			new URLSearchParams(
				"?domain=example.com&exact=domain",
			) as unknown as ReturnType<typeof useSearchParams>,
		);

		renderNotesContainer();

		expect(mockFetchNoteDomainSummaries).toHaveBeenCalledWith({
			enabled: false,
		});
		expect(mockFetchNoteDomainPages).toHaveBeenCalledWith("example.com", {
			enabled: false,
		});
		expect(mockFetchNotesList).toHaveBeenCalledWith(
			expect.objectContaining({
				scopeType: "domain_only",
				domain: "example.com",
				exact: "domain",
			}),
			{ enabled: true },
		);
	});

	it("is_truncated: false の短文ノート選択時は useFetchNote が enabled: false となり、RightPaneDetail に content がそのまま渡ること", async () => {
		vi.mocked(useSearchParams).mockReturnValue(
			new URLSearchParams(
				"?view=inbox&noteId=short-note-1",
			) as unknown as ReturnType<typeof useSearchParams>,
		);

		const shortNote = createSlimNote({
			id: "short-note-1",
			content: "Short body instant render",
			is_truncated: false,
		});
		mockFetchNotesList.mockReturnValue({
			data: {
				pages: [{ total_count: 1, has_more: false, items: [shortNote] }],
				pageParams: [0],
			},
			isLoading: false,
			hasNextPage: false,
			isFetchingNextPage: false,
			fetchNextPage: vi.fn(),
		});

		renderNotesContainer();

		await waitFor(() => {
			expect(mockFetchNote).toHaveBeenCalledWith("short-note-1", {
				enabled: false,
			});
			const rightPane = screen.getByTestId("right-pane");
			expect(rightPane.getAttribute("data-note-id")).toBe("short-note-1");
			expect(rightPane.getAttribute("data-note-content")).toBe(
				"Short body instant render",
			);
		});
	});

	it("is_truncated: true の長文ノート選択時は useFetchNote が enabled: true となり、詳細未到着の間は切り詰めスニペットが RightPaneDetail へ渡らないこと", async () => {
		vi.mocked(useSearchParams).mockReturnValue(
			new URLSearchParams(
				"?view=inbox&noteId=long-note-1",
			) as unknown as ReturnType<typeof useSearchParams>,
		);

		const longNoteSnippet = createSlimNote({
			id: "long-note-1",
			content: "A".repeat(200),
			is_truncated: true,
		});
		mockFetchNotesList.mockReturnValue({
			data: {
				pages: [{ total_count: 1, has_more: false, items: [longNoteSnippet] }],
				pageParams: [0],
			},
			isLoading: false,
			hasNextPage: false,
			isFetchingNextPage: false,
			fetchNextPage: vi.fn(),
		});
		mockFetchNote.mockReturnValue({
			data: undefined,
			isLoading: true,
		});

		renderNotesContainer();

		await waitFor(() => {
			expect(mockFetchNote).toHaveBeenCalledWith("long-note-1", {
				enabled: true,
			});
			const rightPane = screen.getByTestId("right-pane");
			expect(rightPane.getAttribute("data-note-id")).toBe("long-note-1");
			expect(rightPane.getAttribute("data-note-content")).toBe("__UNDEFINED__");
			expect(rightPane.getAttribute("data-loading")).toBe("true");
		});
	});

	it("view=exact などの非正規なパラメータが渡されても、effectiveView として 'domains' に自動フォールバックされること", async () => {
		vi.mocked(useSearchParams).mockReturnValue(
			new URLSearchParams(
				"?view=exact&domain=example.com",
			) as unknown as ReturnType<typeof useSearchParams>,
		);

		renderNotesContainer();

		await waitFor(() => {
			const middlePane = screen.getByTestId("middle-pane");
			expect(middlePane).toBeInTheDocument();
			expect(middlePane.getAttribute("data-view")).toBe("domains");
		});
	});

	it("キャッシュがない初回読み込み時は loading が true となること", () => {
		vi.mocked(useSearchParams).mockReturnValue(
			new URLSearchParams("?view=domains") as unknown as ReturnType<
				typeof useSearchParams
			>,
		);
		mockFetchNoteDomainSummaries.mockReturnValue({
			data: undefined,
			isLoading: true,
		});

		renderNotesContainer();

		const middlePane = screen.getByTestId("middle-pane");
		expect(middlePane.getAttribute("data-loading")).toBe("true");
	});

	it("draftId 指定時に useFetchDraft でドラフト詳細を個別取得すること", async () => {
		vi.mocked(useSearchParams).mockReturnValue(
			new URLSearchParams(
				"?view=drafts&draftId=draft-1",
			) as unknown as ReturnType<typeof useSearchParams>,
		);

		renderNotesContainer();

		await waitFor(() => {
			expect(mockFetchDraft).toHaveBeenCalledWith("draft-1");
		});
	});
});
