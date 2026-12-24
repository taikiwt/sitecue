import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DiaryMaterialsPane } from "./DiaryMaterialsPane";

const mockUpdateNoteMutateAsync = vi.fn();

vi.mock("@/hooks/useNotesQuery", () => ({
	useUpdateNote: () => ({
		mutateAsync: mockUpdateNoteMutateAsync,
	}),
}));

vi.mock("@/utils/supabase/client", () => ({
	createClient: () => ({
		auth: {
			getUser: vi.fn().mockResolvedValue({ data: { user: { id: "u-1" } } }),
		},
	}),
}));

vi.mock("@sitecue/shared", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@sitecue/shared")>();
	return {
		...actual,
		fetchNotesByDate: vi.fn().mockResolvedValue([
			{
				id: "note-1",
				content: "Test Diary Note Content",
				note_type: "info",
				created_at: "2026-08-06T10:00:00Z",
				updated_at: "2026-08-06T10:00:00Z",
				url_pattern: "example.com",
				user_id: "u-1",
				is_expanded: false,
				is_favorite: false,
				is_pinned: false,
				is_resolved: false,
				sort_order: 0,
				scope: "exact",
				draft_id: null,
			},
		]),
		fetchDraftsByDate: vi.fn().mockResolvedValue([
			{
				id: "draft-1",
				user_id: "u-1",
				title: "Daily Draft",
				content: "Test Diary Draft Content",
				template_id: null,
				metadata: {},
				tags: [],
				created_at: "2026-08-06T11:00:00Z",
				updated_at: "2026-08-06T11:30:00Z",
				deleted_at: null,
			},
		]),
	};
});

describe("DiaryMaterialsPane Component", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("通常ノートはスコープ選択なしでインライン編集・Open note遷移ができ、ドラフトは編集なしでOpen draft遷移ができること", async () => {
		mockUpdateNoteMutateAsync.mockResolvedValue({
			id: "note-1",
			content: "Updated Diary Note Content",
			note_type: "info",
			created_at: "2026-08-06T10:00:00Z",
			updated_at: "2026-08-06T12:00:00Z",
			url_pattern: "example.com",
			user_id: "u-1",
			is_expanded: false,
			is_favorite: false,
			is_pinned: false,
			is_resolved: false,
			sort_order: 0,
			scope: "exact",
			draft_id: null,
			tags: [],
			deleted_at: null,
		});

		const queryClient = new QueryClient({
			defaultOptions: { queries: { retry: false } },
		});
		render(
			<QueryClientProvider client={queryClient}>
				<DiaryMaterialsPane date="2026-08-06" />
			</QueryClientProvider>,
		);

		expect(
			await screen.findByText("Test Diary Note Content"),
		).toBeInTheDocument();
		expect(screen.getByText("Test Diary Draft Content")).toBeInTheDocument();
		expect(screen.queryByTitle("Insert to Editor")).not.toBeInTheDocument();

		const openNoteLink = screen.getByRole("link", { name: "Open note" });
		expect(openNoteLink).toHaveAttribute(
			"href",
			"/notes?domain=example.com&view=domains&exact=example.com&noteId=note-1",
		);

		const openDraftLink = screen.getByRole("link", { name: "Open draft" });
		expect(openDraftLink).toHaveAttribute("href", "/studio/draft-1");

		// 編集ボタンは通常ノートの1件のみ（ドラフトカードには表示されない）
		const editButtons = screen.getAllByTitle("Edit Note");
		expect(editButtons).toHaveLength(1);

		fireEvent.click(editButtons[0]);
		expect(screen.queryByRole("combobox")).toBeNull();

		const textarea = screen.getByPlaceholderText("Edit note content...");
		fireEvent.change(textarea, {
			target: { value: "Updated Diary Note Content" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Save" }));

		await waitFor(() => {
			expect(mockUpdateNoteMutateAsync).toHaveBeenCalledWith({
				id: "note-1",
				updates: { content: "Updated Diary Note Content" },
			});
		});
	});
});
