import type { Draft } from "@sitecue/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { StrictMode } from "react";
import { Toaster } from "react-hot-toast";
import { describe, expect, it, vi } from "vitest";
import { server } from "../../../../vitest.setup";
import DraftEditor from "./DraftEditor";

const mockPush = vi.fn();
const mockReplace = vi.fn();
const mockBack = vi.fn();
const mockRefresh = vi.fn();

vi.mock("next/navigation", () => ({
	useRouter: () => ({
		push: mockPush,
		replace: mockReplace,
		back: mockBack,
		refresh: mockRefresh,
	}),
	useSearchParams: () => new URLSearchParams("tab=review"),
}));

// Mock matchMedia
Object.defineProperty(window, "matchMedia", {
	writable: true,
	value: vi.fn().mockImplementation((query) => ({
		matches: true,
		media: query,
		onchange: null,
		addListener: vi.fn(),
		removeListener: vi.fn(),
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
		dispatchEvent: vi.fn(),
	})),
});

// Mock Supabase Auth / Client
let mockReviewNotesData: Array<Record<string, unknown>> = [];

vi.mock("@/utils/supabase/client", () => {
	const mockSupabase = {
		auth: {
			getUser: vi.fn().mockResolvedValue({
				data: { user: { id: "user-123" } },
			}),
			getSession: vi.fn().mockResolvedValue({
				data: {
					session: { access_token: "mock-token", user: { id: "user-123" } },
				},
			}),
		},
		from: vi.fn((table: string) => ({
			select: vi.fn().mockReturnThis(),
			eq: vi.fn().mockReturnThis(),
			is: vi.fn().mockReturnThis(),
			order: vi.fn().mockImplementation(() =>
				Promise.resolve({
					data: table === "sitecue_notes" ? mockReviewNotesData : [],
					error: null,
				}),
			),
			maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
			insert: vi.fn().mockReturnValue({
				select: vi.fn().mockReturnValue({
					single: vi.fn().mockResolvedValue({
						data: {
							id: "draft-new",
							title: "New Title",
							content: "Content",
							created_at: "2026-12-23T10:00:00.000Z",
							updated_at: "2026-12-23T10:00:00.000Z",
						},
						error: null,
					}),
				}),
			}),
			update: vi.fn().mockReturnValue({
				eq: vi.fn().mockReturnValue({
					select: vi.fn().mockReturnValue({
						single: vi.fn().mockResolvedValue({
							data: {
								id: "draft-1",
								title: "Updated Title",
								content: "Content",
								created_at: "2026-12-23T10:00:00.000Z",
								updated_at: "2026-12-23T11:00:00.000Z",
							},
							error: null,
						}),
					}),
				}),
			}),
		})),
	};
	return { createClient: () => mockSupabase };
});

const mockDraft: Draft = {
	id: "draft-1",
	content: "Test Content",
	title: "Test Title",
	metadata: { slug: "test-slug" },
	created_at: new Date().toISOString(),
	updated_at: new Date().toISOString(),
	user_id: "user-123",
	template_id: null,
	tags: null,
	deleted_at: null,
};

describe("DraftEditor - Error Handling & Architecture", () => {
	const createTestQueryClient = () =>
		new QueryClient({
			defaultOptions: {
				queries: { retry: false },
				mutations: { retry: false },
			},
		});

	it("Weave機能がAPIエラーになった際、エラーメッセージがトーストで表示されること", async () => {
		mockReviewNotesData = [
			{
				id: "rev-weave-err-1",
				content: "Active review note for weave",
				note_type: "info",
				draft_id: "draft-1",
				scope: "draft",
				url_pattern: "sitecue://draft/draft-1",
				user_id: "user-123",
				created_at: "2026-12-23T10:00:00.000Z",
				updated_at: "2026-12-23T10:00:00.000Z",
				is_expanded: false,
				is_favorite: false,
				is_pinned: false,
				is_resolved: false,
				sort_order: 0,
				tags: null,
				deleted_at: null,
			},
		];
		server.use(
			http.post("*/ai/weave", () => {
				return HttpResponse.json(
					{ error: "Internal Server Error" },
					{ status: 500 },
				);
			}),
		);
		try {
			const renderWithProvider = (ui: React.ReactElement) => {
				const queryClient = createTestQueryClient();
				return render(
					<QueryClientProvider client={queryClient}>
						<Toaster />
						{ui}
					</QueryClientProvider>,
				);
			};
			const user = userEvent.setup();
			renderWithProvider(
				<DraftEditor initialDraft={mockDraft} template={null} />,
			);
			const weaveButtons = await screen.findAllByRole("button", {
				name: /weave/i,
			});
			await user.click(weaveButtons[0]);
			expect(
				await screen.findByText(
					"The AI server is currently busy. Please wait a moment and try again.",
				),
			).toBeInTheDocument();
		} finally {
			mockReviewNotesData = [];
		}
	});

	it("手元キャッシュ（オブジェクト形式含む）から0msでデータが復元され、スケルトンなしで即時描画されること", async () => {
		const queryClient = createTestQueryClient();
		// オブジェクト形式キャッシュで注入
		queryClient.setQueryData(["drafts"], { drafts: [mockDraft], notes: [] });

		render(
			<QueryClientProvider client={queryClient}>
				<DraftEditor draftId="draft-1" initialDraft={mockDraft} />
			</QueryClientProvider>,
		);

		expect(screen.getAllByDisplayValue("Test Title")[0]).toBeInTheDocument();
		expect(screen.getAllByText("OUTLINE")[0]).toBeInTheDocument();
		expect(screen.getAllByText("REVIEW")[0]).toBeInTheDocument();
		expect(screen.getAllByText("MATERIALS")[0]).toBeInTheDocument();
	});

	it("一覧キャッシュのスニペットを流用せず、詳細フェッチで取得した既存ドラフトの全文が非同期ハイドレーションされること", async () => {
		const queryClient = createTestQueryClient();
		// 一覧キャッシュには切り詰められた200文字スニペットが入っている状態を想定
		queryClient.setQueryData(
			["drafts"],
			[{ ...mockDraft, id: "draft-cold-1", content: "Truncated snippet..." }],
		);
		// 詳細キャッシュを非同期到着させる
		queryClient.setQueryData(["drafts", "draft-cold-1"], {
			...mockDraft,
			id: "draft-cold-1",
			title: "Cold Loaded Title",
			content: "Full content loaded from detail query",
		});

		render(
			<QueryClientProvider client={queryClient}>
				<DraftEditor draftId="draft-cold-1" />
			</QueryClientProvider>,
		);

		await waitFor(() => {
			expect(screen.getByDisplayValue("Cold Loaded Title")).toBeInTheDocument();
			const editor = screen.getByTestId(
				"codemirror-mock",
			) as HTMLTextAreaElement;
			expect(editor.value).toBe("Full content loaded from detail query");
		});
		// ハイドレーション直後は未変更なので Save ボタンは disabled であること
		expect(screen.getByRole("button", { name: /^Save$/i })).toBeDisabled();
	});

	it("未編集の初期状態では Save ボタンが disabled であること", async () => {
		const queryClient = createTestQueryClient();
		render(
			<QueryClientProvider client={queryClient}>
				<DraftEditor initialDraft={mockDraft} />
			</QueryClientProvider>,
		);

		const saveButton = screen.getAllByRole("button", { name: /^Save$/i })[0];
		expect(saveButton).toBeDisabled();
	});

	it("新規保存時に router.replace() を呼ばずに window.history.replaceState でURLとクエリを維持し再マウントを防ぐこと", async () => {
		const replaceStateSpy = vi.spyOn(window.history, "replaceState");
		const queryClient = createTestQueryClient();
		const user = userEvent.setup();

		render(
			<QueryClientProvider client={queryClient}>
				<DraftEditor />
			</QueryClientProvider>,
		);

		const titleInput = screen.getAllByPlaceholderText("Title (optional)")[0];
		fireEvent.change(titleInput, { target: { value: "New Title" } });

		const saveButton = screen.getAllByRole("button", { name: /^Save$/i })[0];
		expect(saveButton).not.toBeDisabled();
		await user.click(saveButton);

		await waitFor(() => {
			expect(replaceStateSpy).toHaveBeenCalledWith(
				null,
				"",
				expect.stringContaining("/studio/draft-new"),
			);
			expect(mockReplace).not.toHaveBeenCalled();
			expect(mockRefresh).not.toHaveBeenCalled();
		});
		replaceStateSpy.mockRestore();
	});

	it("新規保存後に Save ボタンが disabled になり、Back ボタンをクリックしても未保存確認ダイアログが表示されないこと", async () => {
		const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
		const queryClient = createTestQueryClient();
		const user = userEvent.setup();

		render(
			<QueryClientProvider client={queryClient}>
				<DraftEditor />
			</QueryClientProvider>,
		);

		const titleInput = screen.getAllByPlaceholderText("Title (optional)")[0];
		fireEvent.change(titleInput, { target: { value: "New Title" } });

		const saveButton = screen.getAllByRole("button", { name: /^Save$/i })[0];
		expect(saveButton).not.toBeDisabled();
		await user.click(saveButton);

		await waitFor(() => {
			expect(saveButton).toBeDisabled();
		});

		const backButton = screen.getAllByRole("button", { name: /^Back$/i })[0];
		await user.click(backButton);

		expect(confirmSpy).not.toHaveBeenCalled();
		confirmSpy.mockRestore();
	});

	it("タブ切替（OUTLINE / REVIEW / MATERIALS）が正しく動作すること", async () => {
		const queryClient = createTestQueryClient();
		const user = userEvent.setup();
		render(
			<QueryClientProvider client={queryClient}>
				<DraftEditor initialDraft={mockDraft} />
			</QueryClientProvider>,
		);

		const outlineTab = screen.getAllByRole("button", { name: "OUTLINE" })[0];
		expect(outlineTab).toBeInTheDocument();

		await user.click(outlineTab);
		expect(
			screen.getAllByPlaceholderText(/filter headings/i)[0],
		).toBeInTheDocument();
	});

	it("More options メニューで既存ドラフト時は Info エリア（Created / Last updated）が表示され、新規未保存ドラフト時は非表示であること", async () => {
		const user = userEvent.setup();
		const queryClient = createTestQueryClient();
		const { unmount } = render(
			<QueryClientProvider client={queryClient}>
				<DraftEditor initialDraft={mockDraft} />
			</QueryClientProvider>,
		);
		const moreBtn = screen.getAllByRole("button", { name: "More options" })[0];
		await user.click(moreBtn);
		expect(await screen.findByText("Created")).toBeInTheDocument();
		expect(screen.getByText("Last updated")).toBeInTheDocument();
		unmount();

		const newQueryClient = createTestQueryClient();
		render(
			<QueryClientProvider client={newQueryClient}>
				<DraftEditor />
			</QueryClientProvider>,
		);
		const newMoreBtn = screen.getAllByRole("button", {
			name: "More options",
		})[0];
		await user.click(newMoreBtn);
		expect(await screen.findByText("Save as Template")).toBeInTheDocument();
		expect(screen.queryByText("Created")).not.toBeInTheDocument();
		expect(screen.queryByText("Last updated")).not.toBeInTheDocument();
	});

	it("レビューノートの挿入ボタンを押すと未操作時は末尾へ挿入され、Undo で挿入前の内容へ戻せること", async () => {
		mockReviewNotesData = [
			{
				id: "rev-1",
				content: "Inserted Review Memo",
				note_type: "info",
				draft_id: "draft-1",
				scope: "draft",
				url_pattern: "sitecue://draft/draft-1",
				user_id: "user-123",
				created_at: "2026-12-23T10:00:00.000Z",
				updated_at: "2026-12-23T10:00:00.000Z",
				is_expanded: false,
				is_favorite: false,
				is_pinned: false,
				is_resolved: false,
				sort_order: 0,
				tags: null,
				deleted_at: null,
			},
		];
		try {
			const user = userEvent.setup();
			const queryClient = createTestQueryClient();
			render(
				<QueryClientProvider client={queryClient}>
					<DraftEditor initialDraft={mockDraft} />
				</QueryClientProvider>,
			);

			const insertButtons = await screen.findAllByTitle("Insert to Editor");
			await user.click(insertButtons[0]);

			await waitFor(() => {
				const editor = screen.getAllByTestId(
					"codemirror-mock",
				)[0] as HTMLTextAreaElement;
				expect(editor.value).toContain("Inserted Review Memo");
			});

			const undoButton = screen.getAllByTitle("Undo (Ctrl+Z)")[0];
			expect(undoButton).not.toBeDisabled();
			await user.click(undoButton);

			await waitFor(() => {
				const editor = screen.getAllByTestId(
					"codemirror-mock",
				)[0] as HTMLTextAreaElement;
				expect(editor.value).not.toContain("Inserted Review Memo");
				expect(editor.value).toBe("Test Content");
			});
		} finally {
			mockReviewNotesData = [];
		}
	});
});

describe("DraftEditor - Local Suspense Shell Protection", () => {
	it("ローディング状態でも Header とタイトル領域が 0ms で破綻なく描画されること", () => {
		const queryClient = new QueryClient({
			defaultOptions: { queries: { retry: false } },
		});

		render(
			<QueryClientProvider client={queryClient}>
				<DraftEditor draftId="draft-1" />
			</QueryClientProvider>,
		);

		// Header とタイトル入力領域の存在確認（0ms即時表示）
		expect(
			screen.getAllByRole("button", { name: /^Save$/i })[0],
		).toBeInTheDocument();
		expect(
			screen.getAllByPlaceholderText("Title (optional)")[0],
		).toBeInTheDocument();
	});
});

describe("DraftEditor - Preview Mode & Outline Jump", () => {
	const createTestQueryClient = () =>
		new QueryClient({
			defaultOptions: {
				queries: { retry: false },
				mutations: { retry: false },
			},
		});

	it("プレビューボタン切替でMarkdownプレビューと読み取り専用タイトルが表示され、空本文時はNothing to preview.が表示されること", async () => {
		const user = userEvent.setup();
		const queryClient = createTestQueryClient();
		const draftWithMarkdown: Draft = {
			...mockDraft,
			title: "Preview Title",
			content: "# Section One\n\nBody text",
		};

		render(
			<QueryClientProvider client={queryClient}>
				<DraftEditor initialDraft={draftWithMarkdown} />
			</QueryClientProvider>,
		);

		const previewButtons = screen.getAllByRole("button", {
			name: "Preview Markdown",
		});
		await user.click(previewButtons[0]);

		expect(
			screen.getAllByRole("heading", { name: "Preview Title" })[0],
		).toBeInTheDocument();
		expect(
			screen.getAllByRole("heading", { name: "Section One" })[0],
		).toBeInTheDocument();
		expect(previewButtons[0]).toHaveAttribute("aria-pressed", "true");

		// 空本文時
		const emptyDraft: Draft = {
			...mockDraft,
			id: "draft-empty",
			title: "",
			content: "",
		};
		render(
			<QueryClientProvider client={createTestQueryClient()}>
				<DraftEditor initialDraft={emptyDraft} />
			</QueryClientProvider>,
		);
		const allPreviewBtns = screen.getAllByRole("button", {
			name: "Preview Markdown",
		});
		await user.click(allPreviewBtns[allPreviewBtns.length - 1]);
		expect(screen.getAllByText("Nothing to preview.")[0]).toBeInTheDocument();
	});

	it("プレビュー中もStudioEditorをhidden保持し、レビューノート挿入・Undo・OUTLINE見出しジャンプが動作すること", async () => {
		mockReviewNotesData = [
			{
				id: "rev-preview-1",
				content: "Inserted While Preview",
				note_type: "info",
				draft_id: "draft-1",
				scope: "draft",
				url_pattern: "sitecue://draft/draft-1",
				user_id: "user-123",
				created_at: "2026-12-23T10:00:00.000Z",
				updated_at: "2026-12-23T10:00:00.000Z",
				is_expanded: false,
				is_favorite: false,
				is_pinned: false,
				is_resolved: false,
				sort_order: 0,
				tags: null,
				deleted_at: null,
			},
		];

		try {
			const user = userEvent.setup();
			const queryClient = createTestQueryClient();
			const draftWithHeadings: Draft = {
				...mockDraft,
				content: "# First Heading\n\nParagraph\n\n## Second Heading\n\nDetails",
			};

			render(
				<StrictMode>
					<QueryClientProvider client={queryClient}>
						<DraftEditor initialDraft={draftWithHeadings} />
					</QueryClientProvider>
				</StrictMode>,
			);

			const previewButton = screen.getAllByRole("button", {
				name: "Preview Markdown",
			})[0];
			await user.click(previewButton);

			// StudioEditor がアンマウントされず hidden 保持されていること
			const editor = screen.getAllByTestId(
				"codemirror-mock",
			)[0] as HTMLTextAreaElement;
			expect(editor).toBeInTheDocument();
			expect(editor.closest(".hidden")).not.toBeNull();

			// プレビュー中にレビューノートを挿入
			const insertButtons = await screen.findAllByTitle("Insert to Editor");
			await user.click(insertButtons[0]);

			await waitFor(() => {
				expect(editor.value).toContain("Inserted While Preview");
			});

			// Undo で挿入前へ戻る
			const undoButton = screen.getAllByTitle("Undo (Ctrl+Z)")[0];
			await user.click(undoButton);

			await waitFor(() => {
				expect(editor.value).not.toContain("Inserted While Preview");
				expect(editor.value).toBe(
					"# First Heading\n\nParagraph\n\n## Second Heading\n\nDetails",
				);
			});

			// OUTLINE タブで見出しをクリックするとプレビュー内の見出しへ scrollIntoView が呼ばれること
			const outlineTab = screen.getAllByRole("button", { name: "OUTLINE" })[0];
			await user.click(outlineTab);

			const firstHeadingEl = screen.getAllByRole("heading", {
				name: "First Heading",
			})[0];
			const secondHeadingEl = screen.getAllByRole("heading", {
				name: "Second Heading",
			})[0];
			const firstScrollMock = vi.fn();
			const secondScrollMock = vi.fn();
			firstHeadingEl.scrollIntoView = firstScrollMock;
			secondHeadingEl.scrollIntoView = secondScrollMock;

			await user.click(
				screen.getAllByRole("button", { name: /First Heading/ })[0],
			);
			expect(firstScrollMock).toHaveBeenCalledWith({
				behavior: "smooth",
				block: "start",
			});

			await user.click(
				screen.getAllByRole("button", { name: /Second Heading/ })[0],
			);
			expect(secondScrollMock).toHaveBeenCalledWith({
				behavior: "smooth",
				block: "start",
			});
		} finally {
			mockReviewNotesData = [];
		}
	});

	it("モバイル表示時の右下フローティングボタンのラベルがPanelであること", () => {
		const originalMatchMedia = window.matchMedia;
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

		try {
			const queryClient = createTestQueryClient();
			render(
				<QueryClientProvider client={queryClient}>
					<DraftEditor initialDraft={mockDraft} />
				</QueryClientProvider>,
			);

			expect(screen.getByRole("button", { name: "Panel" })).toBeInTheDocument();
		} finally {
			window.matchMedia = originalMatchMedia;
		}
	});

	it("PC表示・モバイル表示のいずれでも StudioEditor が二重マウントされず1セットのみ描画されること", () => {
		const originalMatchMedia = window.matchMedia;
		try {
			// 1. PC (1024px+)
			window.matchMedia = vi.fn().mockImplementation((query: string) => ({
				matches: query.includes("1024px") || query.includes("768px"),
				media: query,
				onchange: null,
				addListener: vi.fn(),
				removeListener: vi.fn(),
				addEventListener: vi.fn(),
				removeEventListener: vi.fn(),
				dispatchEvent: vi.fn(),
			}));
			const { unmount } = render(
				<QueryClientProvider client={createTestQueryClient()}>
					<DraftEditor initialDraft={mockDraft} />
				</QueryClientProvider>,
			);
			expect(screen.getAllByTestId("codemirror-mock")).toHaveLength(1);
			unmount();

			// 2. Mobile (<768px)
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
				<QueryClientProvider client={createTestQueryClient()}>
					<DraftEditor initialDraft={mockDraft} />
				</QueryClientProvider>,
			);
			expect(screen.getAllByTestId("codemirror-mock")).toHaveLength(1);
		} finally {
			window.matchMedia = originalMatchMedia;
		}
	});
});
