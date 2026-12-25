import type { Diary } from "@sitecue/shared";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { Note } from "../types";
import { RightPaneDetail } from "./RightPaneDetail";

const mockPush = vi.fn();
const mockReplace = vi.fn();
let mockSearchParams = new URLSearchParams();
let mockDiaryDetail: Diary | null | undefined = null;
let mockIsDiaryLoading = false;

vi.mock("next/navigation", () => ({
	useRouter: () => ({ push: mockPush, replace: mockReplace }),
	useSearchParams: () => mockSearchParams,
}));

vi.mock("@/hooks/useDiariesQuery", () => ({
	useFetchDiaryByDate: (date: string) => ({
		data: date ? mockDiaryDetail : null,
		isLoading: date ? mockIsDiaryLoading : false,
	}),
	useDeleteDiary: () => ({ mutateAsync: vi.fn() }),
}));

vi.mock("@/hooks/useDraftsQuery", () => ({
	useDeleteDraft: () => ({ mutateAsync: vi.fn() }),
}));

const mockCreateNoteMutateAsync = vi.fn();
const mockUpdateNoteMutateAsync = vi.fn();
const mockDeleteNoteMutateAsync = vi.fn();

vi.mock("@/hooks/useNotesQuery", () => ({
	useCreateNote: () => ({ mutateAsync: mockCreateNoteMutateAsync }),
	useUpdateNote: () => ({ mutateAsync: mockUpdateNoteMutateAsync }),
	useDeleteNote: () => ({ mutateAsync: mockDeleteNoteMutateAsync }),
}));

describe("RightPaneDetail - SWRBoundary Key Isolation", () => {
	it("bypasses skeleton immediately (0ms) when note with content is selected", () => {
		const noteWithContent = {
			id: "note-cached-1",
			created_at: "2026-07-28T00:00:00Z",
			updated_at: "2026-07-28T00:00:00Z",
			content: "Cached Note Content Here",
			note_type: "info",
			scope: "inbox",
			url_pattern: "",
			is_resolved: false,
			is_pinned: false,
			is_favorite: false,
		} as Note;

		render(<RightPaneDetail note={noteWithContent} />);

		// 0ms でスケルトンが出ずに即座に本文が表示されること
		expect(screen.queryByTestId("detail-skeleton")).not.toBeInTheDocument();
		expect(screen.getByText("Cached Note Content Here")).toBeInTheDocument();
	});

	it("renders detailed aligned skeleton when isLoading is true even without note", () => {
		render(<RightPaneDetail isLoading={true} />);

		const skeleton = screen.getByTestId("detail-skeleton");
		expect(skeleton).toBeInTheDocument();
		// 本文エリアの min-h-50 が骨格として確保されていること
		expect(skeleton.querySelector(".min-h-50")).toBeInTheDocument();
	});

	it("renders aligned skeleton when switching to a note with undefined content", () => {
		const partialNote = {
			id: "note-uncached-2",
			created_at: "2026-07-28T00:00:00Z",
			updated_at: "2026-07-28T00:00:00Z",
			content: undefined as unknown as string,
			note_type: "info",
			scope: "inbox",
			url_pattern: "",
			is_resolved: false,
			is_pinned: false,
			is_favorite: false,
		} as Note;

		render(<RightPaneDetail note={partialNote} />);

		const skeleton = screen.getByTestId("detail-skeleton");
		expect(skeleton).toBeInTheDocument();
		expect(skeleton.querySelector(".min-h-50")).toBeInTheDocument();
	});
});

describe("RightPaneDetail - SWRBoundary with isDataReady", () => {
	it("renders content immediately (0ms) when note.content is cached and defined", () => {
		const cachedNote = {
			id: "cached-note-1",
			created_at: "2026-07-28T00:00:00Z",
			updated_at: "2026-07-28T00:00:00Z",
			content: "Instant Cached Body",
			note_type: "info",
			scope: "inbox",
			url_pattern: "",
			is_resolved: false,
			is_pinned: false,
			is_favorite: false,
		} as Note;

		render(<RightPaneDetail note={cachedNote} />);

		expect(screen.queryByTestId("detail-skeleton")).not.toBeInTheDocument();
		expect(screen.getByText("Instant Cached Body")).toBeInTheDocument();
	});
});

describe("RightPaneDetail - New Note Scope & NoteType Integration", () => {
	it("saves note with exact scope and user-entered URL when user changes scope to Page", async () => {
		mockSearchParams = new URLSearchParams("?domain=example.com&new=note");
		mockCreateNoteMutateAsync.mockResolvedValueOnce({
			id: "new-note-123",
			scope: "exact",
			url_pattern: "example.com/sub-page",
			note_type: "info",
			content: "Page note content",
			created_at: new Date().toISOString(),
			updated_at: new Date().toISOString(),
			is_pinned: false,
			is_resolved: false,
			is_favorite: false,
			sort_order: 0,
		});

		render(<RightPaneDetail isNewNote={true} />);

		// Scope を Page に切り替え
		const pageButton = screen.getByRole("button", { name: "Page" });
		fireEvent.click(pageButton);

		// URL 入力欄に exact URL を入力
		const urlInput = screen.getByPlaceholderText("https://...");
		fireEvent.change(urlInput, {
			target: { value: "https://example.com/sub-page" },
		});

		// 本文を入力（CodeMirror の onChange 相当）
		const textarea = screen.getByPlaceholderText("What's on your mind?");
		fireEvent.change(textarea, { target: { value: "Page note content" } });

		// Save ボタンをクリック
		const saveButton = screen.getByRole("button", { name: "Save" });
		fireEvent.click(saveButton);

		await waitFor(() => {
			expect(mockCreateNoteMutateAsync).toHaveBeenCalledWith({
				content: "Page note content",
				scope: "exact",
				note_type: "info",
				currentUrl: "example.com/sub-page",
			});
			expect(mockReplace).toHaveBeenCalledWith(
				`/notes?domain=example.com&view=domains&exact=${encodeURIComponent("example.com/sub-page")}&noteId=new-note-123`,
			);
		});
	});

	it("initializes editNoteType from URL searchParams 'type'", async () => {
		mockSearchParams = new URLSearchParams(
			"?domain=example.com&new=note&type=alert",
		);
		mockCreateNoteMutateAsync.mockResolvedValueOnce({
			id: "alert-note-456",
			scope: "domain",
			url_pattern: "example.com",
			note_type: "alert",
			content: "Alert note content",
			created_at: new Date().toISOString(),
			updated_at: new Date().toISOString(),
			is_pinned: false,
			is_resolved: false,
			is_favorite: false,
			sort_order: 0,
		});

		render(<RightPaneDetail isNewNote={true} />);

		// 本文入力
		const textarea = screen.getByPlaceholderText("What's on your mind?");
		fireEvent.change(textarea, { target: { value: "Alert note content" } });

		// Save 実行
		const saveButton = screen.getByRole("button", { name: "Save" });
		fireEvent.click(saveButton);

		await waitFor(() => {
			expect(mockCreateNoteMutateAsync).toHaveBeenCalledWith(
				expect.objectContaining({
					note_type: "alert",
				}),
			);
		});
	});

	it("initializes scope as 'domain' and url as currentDomain when creating a new note in exact=domain folder", async () => {
		mockSearchParams = new URLSearchParams(
			"?domain=github.com&exact=domain&new=note",
		);
		mockCreateNoteMutateAsync.mockResolvedValueOnce({
			id: "domain-note-789",
			scope: "domain",
			url_pattern: "github.com",
			note_type: "info",
			content: "New domain note",
			created_at: new Date().toISOString(),
			updated_at: new Date().toISOString(),
			is_pinned: false,
			is_resolved: false,
			is_favorite: false,
			sort_order: 0,
		});

		render(<RightPaneDetail isNewNote={true} />);

		const textarea = screen.getByPlaceholderText("What's on your mind?");
		fireEvent.change(textarea, { target: { value: "New domain note" } });

		const saveButton = screen.getByRole("button", { name: "Save" });
		fireEvent.click(saveButton);

		await waitFor(() => {
			expect(mockCreateNoteMutateAsync).toHaveBeenCalledWith({
				content: "New domain note",
				scope: "domain",
				note_type: "info",
				currentUrl: "github.com",
			});
			expect(mockReplace).toHaveBeenCalledWith(
				"/notes?domain=github.com&view=domains&exact=domain&noteId=domain-note-789",
			);
		});
	});
});

describe("RightPaneDetail - In-Note Word Search", () => {
	it("ヘッダーの検索バーに入力すると一致件数がカウントされ、次へ・前へボタンとクリアが動作すること", async () => {
		const noteWithRepeats = {
			id: "note-search-1",
			created_at: "2026-07-28T00:00:00Z",
			updated_at: "2026-07-28T00:00:00Z",
			content: "Alpha beta alpha gamma ALPHA",
			note_type: "info",
			scope: "inbox",
			url_pattern: "",
			is_resolved: false,
			is_pinned: false,
			is_favorite: false,
		} as Note;

		render(<RightPaneDetail note={noteWithRepeats} />);

		const searchInput = screen.getByPlaceholderText("Find in note...");
		expect(searchInput.parentElement).toHaveClass(
			"order-last",
			"basis-full",
			"lg:order-none",
			"lg:basis-auto",
		);
		fireEvent.change(searchInput, { target: { value: "alpha" } });

		await waitFor(() => {
			expect(screen.getByText("1/3")).toBeInTheDocument();
		});

		const nextBtn = screen.getByRole("button", { name: "Next match" });
		fireEvent.click(nextBtn);
		expect(screen.getByText("2/3")).toBeInTheDocument();

		const prevBtn = screen.getByRole("button", { name: "Previous match" });
		fireEvent.click(prevBtn);
		expect(screen.getByText("1/3")).toBeInTheDocument();

		const clearBtn = screen.getByRole("button", { name: "Clear find in note" });
		fireEvent.click(clearBtn);
		expect(searchInput).toHaveValue("");
		expect(screen.queryByText("1/3")).not.toBeInTheDocument();
	});
});

describe("RightPaneDetail - Outline Popover", () => {
	it("見出しを含むノートでOutlineボタンが表示され、見出し0件のノートでは非表示であること", () => {
		const noteWithHeadings = {
			id: "note-headings-1",
			created_at: "2026-07-28T00:00:00Z",
			updated_at: "2026-07-28T00:00:00Z",
			content: "# Heading A\n\n## Heading B",
			note_type: "info",
			scope: "inbox",
			url_pattern: "",
			is_resolved: false,
			is_pinned: false,
			is_favorite: false,
		} as Note;

		const { rerender } = render(<RightPaneDetail note={noteWithHeadings} />);
		expect(screen.getByRole("button", { name: "Outline" })).toBeInTheDocument();

		const noteWithoutHeadings = {
			...noteWithHeadings,
			id: "note-no-headings-1",
			content: "Plain paragraph without headings",
		} as Note;

		rerender(<RightPaneDetail note={noteWithoutHeadings} />);
		expect(
			screen.queryByRole("button", { name: "Outline" }),
		).not.toBeInTheDocument();
	});

	it("StrictMode下でもPC(1024px+)で複数見出し（偶数・奇数インデックス）へ正確にジャンプしPopoverが開いたまま維持され、モバイル(<1024px)では自動で閉じること", async () => {
		const originalMatchMedia = window.matchMedia;
		const noteWithHeadings = {
			id: "note-outline-jump-1",
			created_at: "2026-07-28T00:00:00Z",
			updated_at: "2026-07-28T00:00:00Z",
			content:
				"# First Section\n\nBody\n\n## Second Section\n\nMore\n\n### Third Section",
			note_type: "info",
			scope: "inbox",
			url_pattern: "",
			is_resolved: false,
			is_pinned: false,
			is_favorite: false,
		} as Note;

		// 1. PC (1024px+)
		window.matchMedia = vi.fn().mockImplementation((query: string) => ({
			matches: query.includes("1024px"),
			media: query,
			onchange: null,
			addListener: vi.fn(),
			removeListener: vi.fn(),
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
			dispatchEvent: vi.fn(),
		}));

		try {
			const { unmount } = render(
				<StrictMode>
					<RightPaneDetail note={noteWithHeadings} />
				</StrictMode>,
			);
			const outlineBtn = screen.getByRole("button", { name: "Outline" });
			fireEvent.click(outlineBtn);

			const firstHeadingEl = screen.getByRole("heading", {
				name: "First Section",
			});
			const secondHeadingEl = screen.getByRole("heading", {
				name: "Second Section",
			});
			const thirdHeadingEl = screen.getByRole("heading", {
				name: "Third Section",
			});
			const firstScrollMock = vi.fn();
			const secondScrollMock = vi.fn();
			const thirdScrollMock = vi.fn();
			firstHeadingEl.scrollIntoView = firstScrollMock;
			secondHeadingEl.scrollIntoView = secondScrollMock;
			thirdHeadingEl.scrollIntoView = thirdScrollMock;

			// index 0 (偶数)
			fireEvent.click(
				await screen.findByRole("button", { name: /First Section/ }),
			);
			expect(firstScrollMock).toHaveBeenCalledWith({
				behavior: "smooth",
				block: "start",
			});
			expect(outlineBtn).toHaveAttribute("aria-expanded", "true");

			// index 1 (奇数)
			fireEvent.click(screen.getByRole("button", { name: /Second Section/ }));
			expect(secondScrollMock).toHaveBeenCalledWith({
				behavior: "smooth",
				block: "start",
			});
			expect(outlineBtn).toHaveAttribute("aria-expanded", "true");

			// index 2 (偶数)
			fireEvent.click(screen.getByRole("button", { name: /Third Section/ }));
			expect(thirdScrollMock).toHaveBeenCalledWith({
				behavior: "smooth",
				block: "start",
			});
			expect(outlineBtn).toHaveAttribute("aria-expanded", "true");
			unmount();

			// 2. Mobile (<1024px)
			window.matchMedia = vi.fn().mockImplementation((query: string) => ({
				matches: false,
				media: query,
				onchange: null,
				addListener: vi.fn(),
				removeListener: vi.fn(),
				addEventListener: vi.fn(),
				removeEventListener: vi.fn(),
				dispatchEvent: vi.fn(),
			}));

			render(
				<StrictMode>
					<RightPaneDetail note={noteWithHeadings} />
				</StrictMode>,
			);
			const mobileOutlineBtn = screen.getByRole("button", { name: "Outline" });
			fireEvent.click(mobileOutlineBtn);

			const mobileHeadingItemBtn = await screen.findByRole("button", {
				name: /Second Section/,
			});
			const mobileHeadingEl = screen.getByRole("heading", {
				name: "Second Section",
			});
			const mobileScrollMock = vi.fn();
			mobileHeadingEl.scrollIntoView = mobileScrollMock;

			fireEvent.click(mobileHeadingItemBtn);

			expect(mobileScrollMock).toHaveBeenCalledWith({
				behavior: "smooth",
				block: "start",
			});
			await waitFor(() => {
				expect(mobileOutlineBtn).toHaveAttribute("aria-expanded", "false");
			});
		} finally {
			window.matchMedia = originalMatchMedia;
		}
	});

	it("リスト項目内のコードブロック直後にあるH4見出しも目次に表示され、正確な見出し要素へジャンプできること", async () => {
		const originalMatchMedia = window.matchMedia;
		window.matchMedia = vi.fn().mockImplementation((query: string) => ({
			matches: query.includes("1024px"),
			media: query,
			onchange: null,
			addListener: vi.fn(),
			removeListener: vi.fn(),
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
			dispatchEvent: vi.fn(),
		}));

		try {
			const fence = `${"`"}${"`"}${"`"}`;
			const noteWithListCodeFence = {
				id: "note-list-fence-1",
				created_at: "2026-07-28T00:00:00Z",
				updated_at: "2026-07-28T00:00:00Z",
				content: [
					"#### LocalSend",
					"- firewalld 例",
					`  - ${fence}bash`,
					"    sudo firewall-cmd --reload",
					`    ${fence}`,
					"",
					"#### Ghostty",
					"端末設定",
					"",
					"#### Chrome or Brave",
					"ブラウザ設定",
				].join("\n"),
				note_type: "info",
				scope: "inbox",
				url_pattern: "",
				is_resolved: false,
				is_pinned: false,
				is_favorite: false,
			} as Note;

			render(
				<StrictMode>
					<RightPaneDetail note={noteWithListCodeFence} />
				</StrictMode>,
			);

			const outlineBtn = screen.getByRole("button", { name: "Outline" });
			fireEvent.click(outlineBtn);

			const ghosttyHeading = screen.getByRole("heading", { name: "Ghostty" });
			const chromeHeading = screen.getByRole("heading", {
				name: "Chrome or Brave",
			});
			const ghosttyScrollMock = vi.fn();
			const chromeScrollMock = vi.fn();
			ghosttyHeading.scrollIntoView = ghosttyScrollMock;
			chromeHeading.scrollIntoView = chromeScrollMock;

			fireEvent.click(await screen.findByRole("button", { name: /Ghostty/ }));
			expect(ghosttyScrollMock).toHaveBeenCalledWith({
				behavior: "smooth",
				block: "start",
			});

			fireEvent.click(screen.getByRole("button", { name: /Chrome or Brave/ }));
			expect(chromeScrollMock).toHaveBeenCalledWith({
				behavior: "smooth",
				block: "start",
			});
		} finally {
			window.matchMedia = originalMatchMedia;
		}
	});

	it("日記詳細で見出し0件・タイムスタンプのみの場合でもOutlineボタンが表示され、タイムスタンプへジャンプできること", async () => {
		const originalSearchParams = mockSearchParams;
		const originalDiary = mockDiaryDetail;
		const originalIsDiaryLoading = mockIsDiaryLoading;
		mockSearchParams = new URLSearchParams("?view=diaries&date=2026-11-06");
		mockDiaryDetail = {
			user_id: "u1",
			date: "2026-11-06",
			content: "[03:15]\n深夜メモ\n\n[17:44]\n夕方の記録",
			topics: [],
			created_at: "2026-11-06T03:15:00Z",
			updated_at: "2026-11-06T17:44:00Z",
		};
		mockIsDiaryLoading = false;

		try {
			const { container } = render(<RightPaneDetail />);
			const outlineBtn = screen.getByRole("button", { name: "Outline" });
			expect(outlineBtn).toBeInTheDocument();

			const tsElements = container.querySelectorAll(
				'[data-outline-timestamp="true"]',
			);
			expect(tsElements).toHaveLength(2);
			const secondTsScrollMock = vi.fn();
			tsElements[1].scrollIntoView = secondTsScrollMock;

			fireEvent.click(outlineBtn);
			const targetBtn = await screen.findByRole("button", { name: /17:44/ });
			fireEvent.click(targetBtn);

			expect(secondTsScrollMock).toHaveBeenCalledWith({
				behavior: "smooth",
				block: "start",
			});
		} finally {
			mockSearchParams = originalSearchParams;
			mockDiaryDetail = originalDiary;
			mockIsDiaryLoading = originalIsDiaryLoading;
		}
	});

	it("日記詳細の読み込み中でもヘッダーを0msで露出しつつ本文スロットにスケルトンを表示すること", () => {
		const originalSearchParams = mockSearchParams;
		const originalDiary = mockDiaryDetail;
		const originalIsDiaryLoading = mockIsDiaryLoading;
		mockSearchParams = new URLSearchParams("?view=diaries&date=2026-11-06");
		mockDiaryDetail = undefined;
		mockIsDiaryLoading = true;

		try {
			render(<RightPaneDetail />);

			expect(screen.getByTestId("diary-detail-skeleton")).toBeInTheDocument();
			expect(
				screen.getAllByRole("button", { name: /Open Studio/i })[0],
			).toBeInTheDocument();
			expect(
				screen.getByPlaceholderText("Find in note..."),
			).toBeInTheDocument();
		} finally {
			mockSearchParams = originalSearchParams;
			mockDiaryDetail = originalDiary;
			mockIsDiaryLoading = originalIsDiaryLoading;
		}
	});
});
