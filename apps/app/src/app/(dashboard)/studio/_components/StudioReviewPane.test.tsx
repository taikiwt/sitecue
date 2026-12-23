import type { Note } from "@sitecue/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StudioReviewPane from "./StudioReviewPane";

vi.mock("@/store/useUserStore", () => ({
	// biome-ignore lint/suspicious/noExplicitAny: mock state
	useUserStore: (selector?: (state: any) => any) => {
		const state = { plan: "free", openPaywall: vi.fn() };
		return selector ? selector(state) : state;
	},
}));

describe("StudioReviewPane Component", () => {
	const writeTextMock = vi.fn().mockResolvedValue(undefined);

	beforeEach(() => {
		vi.clearAllMocks();
		Object.defineProperty(navigator, "clipboard", {
			value: { writeText: writeTextMock },
			configurable: true,
		});
	});

	const baseNote: Note = {
		id: "note-1",
		content: "Test Review Note #ux",
		note_type: "info",
		scope: "draft",
		url_pattern: "sitecue://draft/d-1",
		user_id: "u-1",
		created_at: "2026-06-01T00:00:00.000Z",
		updated_at: "2026-06-01T00:00:00.000Z",
		is_expanded: false,
		is_favorite: false,
		is_pinned: false,
		is_resolved: false,
		sort_order: 0,
		draft_id: "d-1",
		tags: ["ux"],
		deleted_at: null,
	};

	const renderPane = (
		overrides?: Partial<React.ComponentProps<typeof StudioReviewPane>>,
	) => {
		const queryClient = new QueryClient({
			defaultOptions: {
				queries: { retry: false },
				mutations: { retry: false },
			},
		});
		return render(
			<QueryClientProvider client={queryClient}>
				<StudioReviewPane
					reviewNotes={[baseNote]}
					isLoadingReview={false}
					draftTitle="My Draft"
					draftContent="Draft Body"
					isWeaving={false}
					isGeneratingReview={false}
					onAddNote={vi.fn().mockResolvedValue(undefined)}
					onUpdateNote={vi.fn()}
					onDeleteNote={vi.fn()}
					onDeleteAllNotes={vi.fn()}
					onReorderNotes={vi.fn()}
					onInsertToEditor={vi.fn()}
					onWeave={vi.fn()}
					onGenerateReview={vi.fn().mockResolvedValue(undefined)}
					{...overrides}
				/>
			</QueryClientProvider>,
		);
	};

	it("未解決ノート0件時はAIレビューのみ有効表示され、1件以上時はAIで作り直すボタンが有効になること", async () => {
		const user = userEvent.setup();
		const mockGenerate = vi.fn().mockResolvedValue(undefined);
		const { rerender } = renderPane({
			reviewNotes: [],
			onGenerateReview: mockGenerate,
		});

		const aiButton = screen.getByRole("button", { name: /AI Review/i });
		await user.click(aiButton);
		expect(mockGenerate).toHaveBeenCalledTimes(1);
		expect(
			screen.getByText("AI analyzes your draft and creates review notes."),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: /WEAVE WITH AI/i }),
		).not.toBeInTheDocument();

		const queryClient = new QueryClient({
			defaultOptions: { queries: { retry: false } },
		});
		rerender(
			<QueryClientProvider client={queryClient}>
				<StudioReviewPane
					reviewNotes={[baseNote]}
					isLoadingReview={false}
					draftTitle="My Draft"
					draftContent="Draft Body"
					isWeaving={false}
					isGeneratingReview={false}
					onAddNote={vi.fn().mockResolvedValue(undefined)}
					onUpdateNote={vi.fn()}
					onDeleteNote={vi.fn()}
					onDeleteAllNotes={vi.fn()}
					onReorderNotes={vi.fn()}
					onInsertToEditor={vi.fn()}
					onWeave={vi.fn()}
					onGenerateReview={mockGenerate}
				/>
			</QueryClientProvider>,
		);

		expect(
			screen.getByRole("button", { name: /WEAVE WITH AI/i }),
		).not.toBeDisabled();
		expect(
			screen.getByText(
				"AI rewrites your draft by combining the text and review notes.",
			),
		).toBeInTheDocument();
	});

	it("中央の＋ボタンでオーバーレイ入力が開き、文字数警告・送信・Esc閉鎖が動作すること", async () => {
		const user = userEvent.setup();
		const onAddNote = vi.fn().mockResolvedValue(undefined);
		renderPane({ reviewNotes: [], onAddNote });

		await user.click(screen.getByRole("button", { name: "Add Notes" }));
		const textarea = screen.getByPlaceholderText("Write down your thoughts...");
		expect(textarea).toBeInTheDocument();

		// 90% 到達で警告カウンター表示、超過で送信ボタン disabled
		fireEvent.change(textarea, { target: { value: "a".repeat(9000) } });
		expect(screen.getByText("9,000 / 10,000")).toBeInTheDocument();
		fireEvent.change(textarea, { target: { value: "a".repeat(10001) } });
		expect(screen.getByRole("button", { name: "Save Note" })).toBeDisabled();

		// 正常入力で送信
		fireEvent.change(textarea, { target: { value: "New review point" } });
		await user.click(screen.getByRole("button", { name: "Save Note" }));
		expect(onAddNote).toHaveBeenCalledWith("New review point", "info");

		// Esc で閉じる
		fireEvent.keyDown(window, { key: "Escape" });
		await waitFor(() => {
			expect(
				screen.queryByPlaceholderText("Write down your thoughts..."),
			).not.toBeInTheDocument();
		});
	});

	it("完了済みノートがデフォルト非表示になり、フィルタ（種別・検索・完了済み・タグ・解除）が機能すること", async () => {
		const user = userEvent.setup();
		const notes: Note[] = [
			baseNote,
			{
				...baseNote,
				id: "note-2",
				content: "Alert item #bug",
				note_type: "alert",
				tags: ["bug"],
			},
			{
				...baseNote,
				id: "note-3",
				content: "Resolved item",
				is_resolved: true,
				tags: [],
			},
		];
		renderPane({ reviewNotes: notes });

		// 初期状態: 完了済みは非表示
		expect(screen.getByText("Test Review Note #ux")).toBeInTheDocument();
		expect(screen.getByText("Alert item #bug")).toBeInTheDocument();
		expect(screen.queryByText("Resolved item")).not.toBeInTheDocument();

		// フィルタパネルを開く
		await user.click(
			screen.getByRole("button", { name: "Toggle filters and search" }),
		);

		// 完了済み表示トグル ON
		await user.click(
			screen.getByRole("button", { name: "Show resolved notes" }),
		);
		expect(screen.getByText("Resolved item")).toBeInTheDocument();

		// #bug タグで絞り込み
		await user.click(screen.getByRole("button", { name: "#bug" }));
		expect(screen.getByText("Alert item #bug")).toBeInTheDocument();
		expect(screen.queryByText("Test Review Note #ux")).not.toBeInTheDocument();

		// 解除ボタンで全フィルタリセット
		await user.click(screen.getByRole("button", { name: "Reset" }));
		expect(screen.getByText("Test Review Note #ux")).toBeInTheDocument();
		expect(screen.queryByText("Resolved item")).not.toBeInTheDocument();
	});

	it("一括メニューから本文とまとめてコピーおよび本文へまとめて挿入が動作すること", async () => {
		const user = userEvent.setup();
		Object.defineProperty(navigator, "clipboard", {
			value: { writeText: writeTextMock },
			configurable: true,
		});
		const onInsertToEditor = vi.fn();
		const notes: Note[] = [
			baseNote,
			{
				...baseNote,
				id: "note-2",
				content: "Second review",
				note_type: "idea",
			},
		];
		renderPane({
			reviewNotes: notes,
			draftTitle: "Spec Title",
			draftContent: "Main Body",
			onInsertToEditor,
		});

		await user.click(
			screen.getByRole("button", { name: "Copy & insert options" }),
		);
		await user.click(screen.getByRole("button", { name: "Copy with Draft" }));

		expect(writeTextMock).toHaveBeenCalledWith(
			expect.stringContaining("# Spec Title"),
		);
		expect(writeTextMock).toHaveBeenCalledWith(
			expect.stringContaining("## Draft\n\nMain Body"),
		);
		expect(writeTextMock).toHaveBeenCalledWith(
			expect.stringContaining("Test Review Note #ux"),
		);

		// 一括挿入
		await user.click(
			screen.getByRole("button", { name: "Insert all to Editor" }),
		);
		expect(onInsertToEditor).toHaveBeenCalledWith(
			"Test Review Note #ux\n\nSecond review",
		);
	});

	it("NoteCard が overflow-clip と z-20 スティッキーヘッダーを持ち、リストスクロール領域に上端パディングの隙間がないこと", () => {
		const { container } = renderPane();
		const scrollArea = container.querySelector(".overflow-y-auto");
		expect(scrollArea).toHaveClass("px-4", "pb-4");
		expect(scrollArea).not.toHaveClass("p-4");

		const card = container.querySelector(".overflow-clip");
		expect(card).toBeInTheDocument();
		expect(card?.querySelector(".sticky.z-20")).toBeInTheDocument();
	});
});
