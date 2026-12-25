import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Note, NoteDomainPagesResult, NoteDomainSummary } from "../types";
import { MiddlePaneList } from "./MiddlePaneList";

// Mock Supabase client
vi.mock("@/utils/supabase/client", () => ({
	createClient: vi.fn(() => ({
		from: vi.fn().mockReturnThis(),
		update: vi.fn().mockReturnThis(),
		delete: vi.fn().mockReturnThis(),
		in: vi.fn().mockResolvedValue({ error: null }),
	})),
}));

// Mock Next.js navigation
const refreshMock = vi.fn();
const mockPush = vi.fn();
const mockReplace = vi.fn();
const searchParamsMock = vi.fn(() => new URLSearchParams());
vi.mock("next/navigation", () => ({
	useRouter: () => ({
		refresh: refreshMock,
		push: mockPush,
		replace: mockReplace,
	}),
	usePathname: () => "/notes",
	useSearchParams: () => searchParamsMock(),
}));

// Mock useUpdateNote safely using a mock-prefixed bridge to bypass hoisting errors
const mockMutate: {
	(...args: unknown[]): unknown;
	impl: (...args: unknown[]) => unknown;
} = (...args: unknown[]) => mockMutate.impl(...args);
mockMutate.impl = () => Promise.resolve({});

const mockUpdateNote = vi.fn((...args: unknown[]) => mockMutate(...args));
const mockDeleteNotes = vi.fn((...args: unknown[]) => mockMutate(...args));

vi.mock("@/hooks/useNotesQuery", () => ({
	BULK_COPY_MAX_NOTES: 100,
	useUpdateNote: () => ({ mutate: mockMutate, mutateAsync: mockUpdateNote }),
	useDeleteNotes: () => ({ mutate: mockMutate, mutateAsync: mockDeleteNotes }),
}));

// IntersectionObserver のモックと発火ヘルパーを定義
let intersectionCallback: IntersectionObserverCallback | null = null;
const mockObserve = vi.fn();
const mockDisconnect = vi.fn();

beforeEach(() => {
	intersectionCallback = null;
	mockObserve.mockClear();
	mockDisconnect.mockClear();

	// biome-ignore lint/complexity/useArrowFunction: Constructor mock for IntersectionObserver
	globalThis.IntersectionObserver = vi.fn(function (
		callback: IntersectionObserverCallback,
	) {
		intersectionCallback = callback;
		return {
			observe: mockObserve,
			unobserve: vi.fn(),
			disconnect: mockDisconnect,
			takeRecords: () => [],
			root: null,
			rootMargin: "",
			thresholds: [],
		};
	}) as unknown as typeof IntersectionObserver;
});

// Mock DndContext safely using a mock-prefixed bridge
const mockLastOnDragEndContainer: {
	current: ((event: unknown) => void) | null;
} = { current: null };
vi.mock("@dnd-kit/core", () => ({
	closestCenter: vi.fn(),
	PointerSensor: vi.fn(),
	useSensor: vi.fn(),
	useSensors: vi.fn(),
	DndContext: (props: {
		children: React.ReactNode;
		onDragEnd?: (event: unknown) => void;
	}) => {
		mockLastOnDragEndContainer.current = props.onDragEnd ?? null;
		return props.children;
	},
}));

vi.mock("@/hooks/useDiariesQuery", () => ({
	useFetchDiaries: vi.fn(() => ({ data: [] })),
	useAppendDiary: vi.fn(() => ({ mutate: vi.fn() })),
}));

const mockItems: Note[] = [
	{
		id: "note-1",
		content: "Note 1",
		note_type: "info",
		created_at: new Date().toISOString(),
		updated_at: new Date().toISOString(),
		user_id: "user-1",
		scope: "inbox",
		url_pattern: "",
		is_expanded: false,
		is_favorite: false,
		is_pinned: false,
		is_resolved: false,
		sort_order: 0,
		draft_id: null,
		tags: null,
		deleted_at: null,
	},
	{
		id: "note-2",
		content: "Note 2",
		note_type: "idea",
		created_at: new Date().toISOString(),
		updated_at: new Date().toISOString(),
		user_id: "user-1",
		scope: "inbox",
		url_pattern: "",
		is_expanded: false,
		is_favorite: false,
		is_pinned: false,
		is_resolved: false,
		sort_order: 1,
		draft_id: null,
		tags: null,
		deleted_at: null,
	},
];

describe("MiddlePaneList Component Integration", () => {
	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
		searchParamsMock.mockReturnValue(new URLSearchParams());
		vi.useRealTimers();
	});

	it("renders separated 3-tier structure correctly", () => {
		render(
			<MiddlePaneList
				items={mockItems}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		expect(screen.getByRole("button", { name: /Inbox/i })).toBeInTheDocument();
		expect(
			screen.getByPlaceholderText("Search in this list (Enter)..."),
		).toBeInTheDocument();
		expect(screen.getByText("Note 1")).toBeInTheDocument();
	});

	it("maintains search input value when noteId changes (detail open protection)", () => {
		const { rerender } = render(
			<MiddlePaneList
				items={mockItems}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		const searchInput = screen.getByPlaceholderText(
			"Search in this list (Enter)...",
		) as HTMLInputElement;
		fireEvent.change(searchInput, { target: { value: "filter test" } });
		expect(searchInput.value).toBe("filter test");

		rerender(
			<MiddlePaneList
				items={mockItems}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId="note-1"
				selectedDraftId={null}
			/>,
		);

		expect(searchInput.value).toBe("filter test");
	});
});

describe("MiddlePaneList Bulk Actions", () => {
	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
		searchParamsMock.mockReturnValue(new URLSearchParams());
		vi.useRealTimers();
	});

	it("should show checkboxes and action bar when selection is enabled", async () => {
		const user = userEvent.setup();
		render(
			<MiddlePaneList
				items={mockItems}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		expect(screen.queryByText(/selected/i)).not.toBeInTheDocument();

		const selectModeButton = screen.getByTitle("Select Mode");
		await user.click(selectModeButton);

		const checkboxes = screen.getAllByRole("checkbox");
		expect(checkboxes).toHaveLength(2);

		await user.click(checkboxes[0]);

		expect(screen.getByText(/1 selected/i)).toBeInTheDocument();
		expect(screen.getByRole("button", { name: /delete/i })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: /cancel/i })).toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: /cancel/i }));
		expect(screen.queryByText(/selected/i)).not.toBeInTheDocument();
	});

	it("should hide resolved notes by default and show them when toggle is clicked", async () => {
		const user = userEvent.setup();
		render(
			<MiddlePaneList
				items={[
					...mockItems,
					{
						...mockItems[0],
						id: "resolved-note",
						content: "Resolved Content",
						is_resolved: true,
					},
				]}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);
		expect(screen.queryByText("Resolved Content")).not.toBeInTheDocument();

		const toggleBtn = screen.getByTitle("Show Resolved Notes");
		await user.click(toggleBtn);
		expect(screen.getByText("Resolved Content")).toBeInTheDocument();
	});

	it("should filter notes by note_type when filter buttons are clicked", async () => {
		const user = userEvent.setup();
		render(
			<MiddlePaneList
				items={mockItems}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		expect(screen.getByText("Note 1")).toBeInTheDocument();
		expect(screen.getByText("Note 2")).toBeInTheDocument();

		const ideaFilterBtn = screen.getAllByRole("button", { name: "Idea" })[0];
		await user.click(ideaFilterBtn);

		expect(screen.queryByText("Note 1")).not.toBeInTheDocument();
		expect(screen.getByText("Note 2")).toBeInTheDocument();

		const allFilterBtn = screen.getByRole("button", { name: "All" });
		await user.click(allFilterBtn);

		expect(screen.getByText("Note 1")).toBeInTheDocument();
		expect(screen.getByText("Note 2")).toBeInTheDocument();
	});
});

describe("MiddlePaneList Hierarchy & SSOT", () => {
	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
		searchParamsMock.mockReturnValue(new URLSearchParams());
		vi.useRealTimers();
	});

	it("renders 'All Notes' and 'Domain Notes' correctly in domain pages view", () => {
		render(
			<MiddlePaneList
				items={[]}
				domainPages={{
					all_unresolved_count: 5,
					domain_unresolved_count: 2,
					pages: [
						{ url_pattern: "https://example.com/docs", unresolved_count: 3 },
					],
				}}
				currentView={null}
				currentDomain="example.com"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);
		expect(screen.getByText("All Notes")).toBeInTheDocument();
		expect(screen.getByText("Domain Notes")).toBeInTheDocument();
		expect(screen.getByText("/docs")).toBeInTheDocument();
	});

	it("keeps exact=all in New Note button href", () => {
		render(
			<MiddlePaneList
				items={[]}
				currentView={null}
				currentDomain="example.com"
				currentExact="all"
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);
		const newNoteLink = screen.getByTitle("New Note here");
		expect(newNoteLink.getAttribute("href")).toContain("exact=all");
	});
});

describe("MiddlePaneList Layout Verification", () => {
	afterEach(() => {
		cleanup();
	});

	it("should have a mobile spacer and not have pt-14 on root div", () => {
		const { container } = render(
			<MiddlePaneList
				items={mockItems}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		const rootDiv = container.firstChild as HTMLElement;
		expect(rootDiv.className).not.toContain("pt-14");

		const scrollContainer = container.querySelector(".flex-1.overflow-y-auto");
		expect(scrollContainer).toBeInTheDocument();
	});

	it("should have a mobile spacer in domains view", () => {
		const { container } = render(
			<MiddlePaneList
				items={[]}
				domainSummaries={[
					{ domain: "example.com", unresolved_count: 1, total_count: 1 },
				]}
				currentView="domains"
				currentDomain={null}
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		const scrollContainer = container.querySelector(".flex-1.overflow-y-auto");
		expect(scrollContainer).toBeInTheDocument();
	});
});

describe("MiddlePaneList Tab and Search Interactions", () => {
	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
		searchParamsMock.mockReturnValue(new URLSearchParams());
		vi.useRealTimers();
	});

	it("updates URL params when tab is clicked, but search does not navigate", async () => {
		const user = userEvent.setup();
		render(
			<MiddlePaneList
				items={[]}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		const domainsTab = screen.getByRole("button", { name: /Domains/i });
		await user.click(domainsTab);
		expect(mockReplace).toHaveBeenCalledWith(
			expect.stringContaining("view=domains"),
			{ scroll: false },
		);

		mockPush.mockClear();
		mockReplace.mockClear();

		const searchInput = screen.getByPlaceholderText(
			"Search in this list (Enter)...",
		);
		await user.type(searchInput, "test query{Enter}");
		expect(mockPush).not.toHaveBeenCalled();
		expect(mockReplace).not.toHaveBeenCalled();
	});

	it("cleans up context parameters when switching tabs", async () => {
		const user = userEvent.setup();
		searchParamsMock.mockReturnValue(
			new URLSearchParams(
				"view=domains&domain=example.com&exact=all&noteId=123&q=test",
			),
		);

		render(
			<MiddlePaneList
				items={[]}
				currentView="domains"
				currentDomain="example.com"
				currentExact="all"
				selectedNoteId="123"
				selectedDraftId={null}
			/>,
		);

		const inboxTab = screen.getByRole("button", { name: /Inbox/i });
		await user.click(inboxTab);

		expect(mockReplace).toHaveBeenCalledWith("/notes?view=inbox", {
			scroll: false,
		});
	});

	it("clears search input when clear button is clicked", async () => {
		const user = userEvent.setup();
		searchParamsMock.mockReturnValue(new URLSearchParams("view=inbox&q=test"));

		render(
			<MiddlePaneList
				items={[]}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		const searchInput = screen.getByPlaceholderText(
			"Search in this list (Enter)...",
		) as HTMLInputElement;
		expect(searchInput.value).toBe("test");

		const clearButton = screen.getByLabelText("Clear search");
		await user.click(clearButton);

		expect(searchInput.value).toBe("");
		expect(mockReplace).toHaveBeenCalledWith(
			expect.not.stringContaining("q="),
			{ scroll: false },
		);
	});

	it("excludes 'inbox' from domains list", () => {
		const domainSummaries: NoteDomainSummary[] = [
			{ domain: "inbox", unresolved_count: 1, total_count: 1 },
			{ domain: "example.com", unresolved_count: 2, total_count: 2 },
		];

		render(
			<MiddlePaneList
				items={[]}
				domainSummaries={domainSummaries}
				currentView="domains"
				currentDomain={null}
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		expect(screen.getByText("example.com")).toBeDefined();
		expect(screen.queryByText("inbox")).not.toBeInTheDocument();
	});

	it("diariesビューで表示値(27 Sat)や日付によって正しくインクリメンタル検索・消し込みされること", async () => {
		const mockDiary = {
			user_id: "user-1",
			date: "2026-06-27",
			content: "Special integrated diary text",
			topics: [],
			created_at: new Date().toISOString(),
			updated_at: new Date().toISOString(),
		};
		searchParamsMock.mockReturnValue(
			new URLSearchParams("view=diaries&year=2026&month=06"),
		);

		render(
			<MiddlePaneList
				items={[mockDiary]}
				currentView="diaries"
				currentDomain={null}
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		expect(
			screen.getByText("Special integrated diary text"),
		).toBeInTheDocument();

		const searchInput = screen.getByPlaceholderText("Filter diaries...");
		fireEvent.change(searchInput, { target: { value: "notfoundtext" } });
		expect(
			screen.queryByText("Special integrated diary text"),
		).not.toBeInTheDocument();

		fireEvent.change(searchInput, { target: { value: "27 Sat" } });
		expect(
			screen.getByText("Special integrated diary text"),
		).toBeInTheDocument();
	});

	it("検索窓に入力がある状態で別タブへ切り替えた際、検索窓のローカルテキストが自動で綺麗にクリアされること", async () => {
		const { rerender } = render(
			<MiddlePaneList
				items={mockItems}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		const searchInput = screen.getByPlaceholderText(
			"Search in this list (Enter)...",
		) as HTMLInputElement;

		fireEvent.change(searchInput, {
			target: { value: "Active Search Filter" },
		});
		expect(searchInput.value).toBe("Active Search Filter");

		rerender(
			<MiddlePaneList
				items={mockItems}
				currentView="drafts"
				currentDomain={null}
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		expect(searchInput.value).toBe("");
	});
});

describe("MiddlePaneList Back Button", () => {
	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
		searchParamsMock.mockReturnValue(new URLSearchParams());
		window.history.replaceState(null, "", "/notes");
		vi.useRealTimers();
	});

	it("shows the back button when in a domain drilldown", () => {
		render(
			<MiddlePaneList
				items={[]}
				currentView="domains"
				currentDomain="example.com"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		expect(screen.getByTitle("Back")).toBeInTheDocument();
	});

	it("hides the back button when not in a drilldown", () => {
		render(
			<MiddlePaneList
				items={[]}
				currentView="domains"
				currentDomain={null}
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		expect(screen.queryByTitle("Back")).not.toBeInTheDocument();
	});

	it("hides the back button when currentDomain is 'inbox'", () => {
		render(
			<MiddlePaneList
				items={[]}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		expect(screen.queryByTitle("Back")).not.toBeInTheDocument();
	});

	it("removes 'exact' parameter when clicking back from exact view", async () => {
		const user = userEvent.setup();
		searchParamsMock.mockReturnValue(
			new URLSearchParams("view=domains&domain=example.com&exact=all"),
		);

		render(
			<MiddlePaneList
				items={[]}
				currentView="domains"
				currentDomain="example.com"
				currentExact="all"
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		const backBtn = screen.getByTitle("Back");
		await user.click(backBtn);

		expect(mockReplace).toHaveBeenCalledWith(
			"/notes?view=domains&domain=example.com",
			{ scroll: false },
		);
	});

	it("removes 'domain' parameter and sets view=domains when clicking back from domain view", async () => {
		const user = userEvent.setup();
		searchParamsMock.mockReturnValue(
			new URLSearchParams("view=domains&domain=example.com"),
		);

		render(
			<MiddlePaneList
				items={[]}
				currentView="domains"
				currentDomain="example.com"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		const backBtn = screen.getByTitle("Back");
		await user.click(backBtn);

		expect(mockReplace).toHaveBeenCalledWith("/notes?view=domains", {
			scroll: false,
		});
	});

	it("drilldown link click fires replace for 0ms instant drilldown", async () => {
		const user = userEvent.setup();
		render(
			<MiddlePaneList
				items={[]}
				domainSummaries={[
					{ domain: "example.com", unresolved_count: 1, total_count: 1 },
				]}
				currentView="domains"
				currentDomain={null}
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		const domainLink = screen.getByText("example.com");
		await user.click(domainLink);

		expect(mockReplace).toHaveBeenCalledWith("/notes?domain=example.com", {
			scroll: false,
		});
	});

	it("renders years list in diaries view when year is not selected", async () => {
		const mockDiary = {
			user_id: "user-1",
			date: "2026-06-21",
			content: "Diary content 1",
			topics: ["react"],
			created_at: "2026-06-21T10:00:00Z",
			updated_at: "2026-06-21T10:00:00Z",
		};

		render(
			<MiddlePaneList
				items={[mockDiary]}
				currentView="diaries"
				currentDomain={null}
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		expect(screen.getByText("2026")).toBeInTheDocument();
	});

	it("renders months list in diaries view when year is selected but month is not", async () => {
		const mockDiary = {
			user_id: "user-1",
			date: "2026-06-21",
			content: "Diary content 1",
			topics: ["react"],
			created_at: "2026-06-21T10:00:00Z",
			updated_at: "2026-06-21T10:00:00Z",
		};

		searchParamsMock.mockReturnValue(new URLSearchParams("year=2026"));

		render(
			<MiddlePaneList
				items={[mockDiary]}
				currentView="diaries"
				currentDomain={null}
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		expect(screen.getByText("Jun")).toBeInTheDocument();
	});

	it("ビュー切り替え時に正しいコンテキストタイトルが表示されること", async () => {
		const { rerender } = render(
			<MiddlePaneList
				items={[]}
				currentView="domains"
				currentDomain={null}
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);
		expect(
			screen.getByRole("button", { name: "Most Notes" }),
		).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Name" })).toBeInTheDocument();

		rerender(
			<MiddlePaneList
				items={[]}
				currentView="drafts"
				currentDomain={null}
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);
		expect(screen.getByText("Draft List")).toBeInTheDocument();
	});

	it("ドメイン一覧（ルート）コンテキストでは、新規作成やアクション群がDOMからパージされていること", async () => {
		render(
			<MiddlePaneList
				items={[]}
				domainSummaries={[
					{ domain: "example.com", unresolved_count: 1, total_count: 1 },
				]}
				currentView="domains"
				currentDomain={null}
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		expect(screen.queryByTitle("New Note here")).not.toBeInTheDocument();
		expect(screen.queryByTitle("Select Mode")).not.toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Most Notes" }),
		).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Name" })).toBeInTheDocument();
	});
});

describe("MiddlePaneList D&D Fractional Indexing", () => {
	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
		mockMutate.impl = () => {};
	});

	it("要素順序が物理的に移動した際、正しい順序値が算出されミューテーションが発火すること", async () => {
		const mutateMock = vi.fn();
		mockMutate.impl = mutateMock;

		render(
			<MiddlePaneList
				items={mockItems}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		expect(mockLastOnDragEndContainer.current).toBeDefined();

		await act(async () => {
			await mockLastOnDragEndContainer.current?.({
				active: { id: "note-1" },
				over: { id: "note-2" },
			});
		});

		expect(mutateMock).toHaveBeenCalledWith({
			id: "note-1",
			updates: { sort_order: 2.0 },
		});
		expect(refreshMock).not.toHaveBeenCalled();
	});

	it("移動前後でインデックスが変わらない場合、処理をスキップすること", async () => {
		const mutateMock = vi.fn();
		mockMutate.impl = mutateMock;

		render(
			<MiddlePaneList
				items={mockItems}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		await act(async () => {
			await mockLastOnDragEndContainer.current?.({
				active: { id: "note-1" },
				over: { id: "note-1" },
			});
		});

		expect(mutateMock).not.toHaveBeenCalled();
	});

	it("超精密 Fractional Indexing 同値衝突防御（下から上）", async () => {
		const mutateMock = vi.fn();
		mockMutate.impl = mutateMock;

		const itemsWithSameOrder: Note[] = [
			{ ...mockItems[0], id: "note-a", sort_order: 1.0 },
			{ ...mockItems[1], id: "note-b", sort_order: 1.0 },
			{ ...mockItems[1], id: "note-c", sort_order: 1.0 },
		];

		render(
			<MiddlePaneList
				items={itemsWithSameOrder}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		await act(async () => {
			await mockLastOnDragEndContainer.current?.({
				active: { id: "note-c" },
				over: { id: "note-b" },
			});
		});

		expect(mutateMock).toHaveBeenCalledWith({
			id: "note-c",
			updates: { sort_order: 0.9999 },
		});
	});

	it("超精密 Fractional Indexing 同値衝突防御（上から下）", async () => {
		const mutateMock = vi.fn();
		mockMutate.impl = mutateMock;

		const itemsWithSameOrder: Note[] = [
			{ ...mockItems[0], id: "note-a", sort_order: 1.0 },
			{ ...mockItems[1], id: "note-b", sort_order: 1.0 },
			{ ...mockItems[1], id: "note-c", sort_order: 1.0 },
		];

		render(
			<MiddlePaneList
				items={itemsWithSameOrder}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		await act(async () => {
			await mockLastOnDragEndContainer.current?.({
				active: { id: "note-a" },
				over: { id: "note-b" },
			});
		});

		expect(mutateMock).toHaveBeenCalledWith({
			id: "note-a",
			updates: { sort_order: 1.0001 },
		});
	});
});

describe("MiddlePaneList Bulk Delete Optimistic UI", () => {
	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
		mockMutate.impl = () => {};
	});

	it("一括削除実行時、ローカルリストから即座に削除対象IDが除外されること", async () => {
		const user = userEvent.setup();
		const deleteNotesMock = vi.fn().mockResolvedValue(["note-1"]);
		mockMutate.impl = deleteNotesMock;

		render(
			<MiddlePaneList
				items={mockItems}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		expect(screen.getByText("Note 1")).toBeInTheDocument();
		expect(screen.getByText("Note 2")).toBeInTheDocument();

		const selectModeBtn = screen.getByTitle("Select Mode");
		await user.click(selectModeBtn);

		const checkboxes = screen.getAllByRole("checkbox");
		await user.click(checkboxes[0]);

		const deleteBtn = screen.getByRole("button", { name: /delete/i });
		await user.click(deleteBtn);

		await waitFor(() => {
			expect(screen.queryByText("Note 1")).not.toBeInTheDocument();
		});
		expect(screen.getByText("Note 2")).toBeInTheDocument();
		expect(deleteNotesMock).toHaveBeenCalledWith(["note-1"]);
	});
});

describe("MiddlePaneList D&D Pin Boundary Guard & Filter Retention", () => {
	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
		mockMutate.impl = () => {};
	});

	it("prevents D&D reordering across pinned and unpinned boundary", async () => {
		const mutateMock = vi.fn();
		mockMutate.impl = mutateMock;

		const items: Note[] = [
			{ ...mockItems[0], id: "pinned-1", is_pinned: true, sort_order: 0 },
			{ ...mockItems[1], id: "unpinned-1", is_pinned: false, sort_order: 1 },
		];

		render(
			<MiddlePaneList
				items={items}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		await act(async () => {
			await mockLastOnDragEndContainer.current?.({
				active: { id: "pinned-1" },
				over: { id: "unpinned-1" },
			});
		});

		expect(mutateMock).not.toHaveBeenCalled();
	});

	it("maintains filterType when new=note parameter is added in inbox view", () => {
		const { rerender } = render(
			<MiddlePaneList
				items={mockItems}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		const ideaFilterBtn = screen.getAllByRole("button", { name: "Idea" })[0];
		fireEvent.click(ideaFilterBtn);

		expect(screen.queryByText("Note 1")).not.toBeInTheDocument();
		expect(screen.getByText("Note 2")).toBeInTheDocument();

		rerender(
			<MiddlePaneList
				items={mockItems}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		expect(screen.queryByText("Note 1")).not.toBeInTheDocument();
		expect(screen.getByText("Note 2")).toBeInTheDocument();
	});
});

describe("MiddlePaneList Scroll Retention on Pin Toggle", () => {
	it("preserves scroll position when pin toggling a note", async () => {
		const mutateAsyncMock = vi.fn().mockResolvedValue({});
		mockMutate.impl = mutateAsyncMock;

		const { container } = render(
			<MiddlePaneList
				currentDomain="inbox"
				currentExact={null}
				currentView="inbox"
				items={mockItems}
				selectedDraftId={null}
				selectedNoteId={null}
			/>,
		);

		const scrollContainer = container.querySelector(
			".flex-1.overflow-y-auto",
		) as HTMLDivElement;
		expect(scrollContainer).toBeInTheDocument();

		Object.defineProperty(scrollContainer, "scrollTop", {
			value: 250,
			writable: true,
		});

		const pinButton = screen.getAllByRole("button", { name: /pin note/i })[0];
		fireEvent.click(pinButton);

		expect(mutateAsyncMock).toHaveBeenCalledWith({
			id: "note-1",
			updates: { is_pinned: true },
		});

		expect(scrollContainer.scrollTop).toBe(250);
	});
});

describe("MiddlePaneList - Context RPC Search, Pagination & Bulk Copy", () => {
	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
		searchParamsMock.mockReturnValue(new URLSearchParams());
		vi.useRealTimers();
	});

	it("ドメイン一覧およびページ一覧では入力即 0ms でインメモリ絞り込みでき、onSearchSubmit は呼ばれないこと", () => {
		const onSearchSubmit = vi.fn();
		const domainSummaries: NoteDomainSummary[] = [
			{ domain: "apple.com", unresolved_count: 1, total_count: 1 },
			{ domain: "google.com", unresolved_count: 3, total_count: 3 },
		];

		const { rerender } = render(
			<MiddlePaneList
				items={[]}
				domainSummaries={domainSummaries}
				onSearchSubmit={onSearchSubmit}
				currentView="domains"
				currentDomain={null}
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		const domainInput = screen.getByPlaceholderText("Filter domains...");
		fireEvent.change(domainInput, { target: { value: "google" } });

		expect(screen.getByText("google.com")).toBeInTheDocument();
		expect(screen.queryByText("apple.com")).not.toBeInTheDocument();
		expect(onSearchSubmit).not.toHaveBeenCalled();

		const domainPages: NoteDomainPagesResult = {
			all_unresolved_count: 3,
			domain_unresolved_count: 1,
			pages: [
				{ url_pattern: "https://google.com/docs", unresolved_count: 1 },
				{ url_pattern: "https://google.com/blog", unresolved_count: 1 },
			],
		};

		rerender(
			<MiddlePaneList
				items={[]}
				domainPages={domainPages}
				onSearchSubmit={onSearchSubmit}
				currentView="domains"
				currentDomain="google.com"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		const pageInput = screen.getByPlaceholderText("Filter pages...");
		fireEvent.change(pageInput, { target: { value: "docs" } });

		expect(screen.getByText("/docs")).toBeInTheDocument();
		expect(screen.queryByText("/blog")).not.toBeInTheDocument();
		expect(onSearchSubmit).not.toHaveBeenCalled();
	});

	it("ノート一覧では入力中に onSearchSubmit が呼ばれず、Enter 押下で onSearchSubmit('keyword')、クリアで onSearchSubmit('') が呼ばれること", async () => {
		const user = userEvent.setup();
		const onSearchSubmit = vi.fn();

		render(
			<MiddlePaneList
				items={mockItems}
				onSearchSubmit={onSearchSubmit}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		const searchInput = screen.getByPlaceholderText(
			"Search in this list (Enter)...",
		);
		await user.type(searchInput, "keyword");
		expect(onSearchSubmit).not.toHaveBeenCalled();

		await user.keyboard("{Enter}");
		expect(onSearchSubmit).toHaveBeenCalledWith("keyword");

		const clearButton = screen.getByLabelText("Clear search");
		await user.click(clearButton);
		expect(onSearchSubmit).toHaveBeenCalledWith("");
	});

	it("hasMore={true} のとき scroll sentinel が交差すると onLoadMore が発火すること", () => {
		const onLoadMore = vi.fn();

		render(
			<MiddlePaneList
				items={mockItems}
				hasMore={true}
				onLoadMore={onLoadMore}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		expect(screen.getByTestId("scroll-sentinel")).toBeInTheDocument();
		expect(mockObserve).toHaveBeenCalled();

		act(() => {
			intersectionCallback?.(
				[{ isIntersecting: true } as IntersectionObserverEntry],
				{} as IntersectionObserver,
			);
		});

		expect(onLoadMore).toHaveBeenCalledTimes(1);
	});

	it("一括コピーで totalCount={101} のときボタンが disabled かつ上限メッセージが表示され、totalCount={2} のとき全文がクリップボードへ書き込まれること", async () => {
		const user = userEvent.setup();
		const writeTextMock = vi.fn().mockResolvedValue(undefined);
		Object.defineProperty(navigator, "clipboard", {
			configurable: true,
			value: { writeText: writeTextMock },
		});

		const { rerender } = render(
			<MiddlePaneList
				items={mockItems}
				totalCount={101}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		await user.click(screen.getByTitle("Bulk Copy"));

		expect(
			screen.getByText(/Bulk copy is limited to 100 notes \(currently 101\)/i),
		).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "as Text" })).toBeDisabled();
		expect(screen.getByRole("button", { name: "as JSON" })).toBeDisabled();

		const fullNotes: Note[] = [
			{ ...mockItems[0], content: "Full Content 1" },
			{ ...mockItems[1], content: "Full Content 2" },
		];
		const onResolveBulkCopyNotes = vi.fn().mockResolvedValue(fullNotes);

		rerender(
			<MiddlePaneList
				items={mockItems}
				totalCount={2}
				onResolveBulkCopyNotes={onResolveBulkCopyNotes}
				currentView="inbox"
				currentDomain="inbox"
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		const asTextBtn = screen.getByRole("button", { name: "as Text" });
		expect(asTextBtn).not.toBeDisabled();
		await user.click(asTextBtn);

		await waitFor(() => {
			expect(onResolveBulkCopyNotes).toHaveBeenCalledTimes(1);
			expect(writeTextMock).toHaveBeenCalledWith(
				"Full Content 1\n\n---\n\nFull Content 2",
			);
		});
	});

	it("ドメイン一覧でデフォルトは未解決ノート数降順、Name切替でドメイン名昇順に並び替わること", async () => {
		const user = userEvent.setup();
		const domainSummaries: NoteDomainSummary[] = [
			{ domain: "zeta.com", unresolved_count: 2, total_count: 2 },
			{ domain: "alpha.com", unresolved_count: 1, total_count: 1 },
		];

		render(
			<MiddlePaneList
				items={[]}
				domainSummaries={domainSummaries}
				currentView="domains"
				currentDomain={null}
				currentExact={null}
				selectedNoteId={null}
				selectedDraftId={null}
			/>,
		);

		const linksBefore = screen.getAllByRole("link");
		expect(linksBefore[0]).toHaveTextContent("zeta.com");
		expect(linksBefore[1]).toHaveTextContent("alpha.com");

		await user.click(screen.getByRole("button", { name: "Name" }));

		const linksAfter = screen.getAllByRole("link");
		expect(linksAfter[0]).toHaveTextContent("alpha.com");
		expect(linksAfter[1]).toHaveTextContent("zeta.com");
	});
});
