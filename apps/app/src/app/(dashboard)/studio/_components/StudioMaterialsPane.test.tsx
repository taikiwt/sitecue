import type { Note } from "@sitecue/shared";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StudioMaterialsPane from "./StudioMaterialsPane";

describe("StudioMaterialsPane Component", () => {
	const writeTextMock = vi.fn().mockResolvedValue(undefined);

	beforeEach(() => {
		vi.clearAllMocks();
		Object.defineProperty(navigator, "clipboard", {
			value: { writeText: writeTextMock },
			configurable: true,
		});
	});

	const mockResults: Note[] = [
		{
			id: "mat-1",
			content: "Material One",
			note_type: "info",
			scope: "domain",
			url_pattern: "example.com",
			user_id: "u-1",
			created_at: "2026-06-01T00:00:00.000Z",
			updated_at: "2026-06-01T00:00:00.000Z",
			is_expanded: false,
			is_favorite: false,
			is_pinned: false,
			is_resolved: false,
			sort_order: 0,
			draft_id: null,
			tags: [],
			deleted_at: null,
		},
		{
			id: "mat-2",
			content: "Material Two",
			note_type: "idea",
			scope: "inbox",
			url_pattern: "inbox",
			user_id: "u-1",
			created_at: "2026-06-02T00:00:00.000Z",
			updated_at: "2026-06-02T00:00:00.000Z",
			is_expanded: false,
			is_favorite: false,
			is_pinned: false,
			is_resolved: false,
			sort_order: 1,
			draft_id: null,
			tags: [],
			deleted_at: null,
		},
	];

	it("検索結果0件時は一括コピーボタンがdisabledであること", () => {
		render(
			<StudioMaterialsPane
				searchKeyword=""
				onSearchKeywordChange={vi.fn()}
				onSearch={vi.fn().mockResolvedValue(undefined)}
				searchResults={[]}
				isSearching={false}
			/>,
		);
		expect(screen.getByRole("button", { name: "Bulk Copy" })).toBeDisabled();
	});

	it("検索結果があるときにテキスト形式およびJSON形式で一括コピーできること", async () => {
		const user = userEvent.setup();
		Object.defineProperty(navigator, "clipboard", {
			value: { writeText: writeTextMock },
			configurable: true,
		});
		render(
			<StudioMaterialsPane
				searchKeyword="Material"
				onSearchKeywordChange={vi.fn()}
				onSearch={vi.fn().mockResolvedValue(undefined)}
				searchResults={mockResults}
				isSearching={false}
			/>,
		);

		const copyTrigger = screen.getByRole("button", { name: "Bulk Copy" });
		expect(copyTrigger).not.toBeDisabled();
		await user.click(copyTrigger);

		await user.click(screen.getByRole("button", { name: "as Text" }));
		expect(writeTextMock).toHaveBeenCalledWith(
			"Material One\n\n---\n\nMaterial Two",
		);

		await user.click(screen.getByRole("button", { name: "as JSON" }));
		expect(writeTextMock).toHaveBeenLastCalledWith(
			JSON.stringify(
				[
					{ type: "info", content: "Material One" },
					{ type: "idea", content: "Material Two" },
				],
				null,
				2,
			),
		);
	});

	it("onUpdateNote と onToggleNoteResolved を渡したとき、Open note リンクとスコープ選択なしのインライン編集が動作すること", async () => {
		const user = userEvent.setup();
		const onUpdateNote = vi.fn().mockResolvedValue(undefined);
		const onToggleNoteResolved = vi.fn().mockResolvedValue(undefined);

		render(
			<StudioMaterialsPane
				searchKeyword="Material"
				onSearchKeywordChange={vi.fn()}
				onSearch={vi.fn().mockResolvedValue(undefined)}
				searchResults={mockResults}
				isSearching={false}
				onUpdateNote={onUpdateNote}
				onToggleNoteResolved={onToggleNoteResolved}
			/>,
		);

		const openLinks = screen.getAllByRole("link", { name: "Open note" });
		expect(openLinks).toHaveLength(2);
		expect(openLinks[0]).toHaveAttribute(
			"href",
			"/notes?domain=example.com&view=domains&exact=domain&noteId=mat-1",
		);
		expect(openLinks[1]).toHaveAttribute(
			"href",
			"/notes?view=inbox&noteId=mat-2",
		);

		const editButtons = screen.getAllByTitle("Edit Note");
		expect(editButtons).toHaveLength(2);
		await user.click(editButtons[0]);

		expect(screen.queryByRole("combobox")).toBeNull();
		const textarea = screen.getByPlaceholderText("Edit note content...");
		await user.clear(textarea);
		await user.type(textarea, "Edited Material One");
		await user.click(screen.getByRole("button", { name: "Save" }));

		expect(onUpdateNote).toHaveBeenCalledWith("mat-1", "Edited Material One");
	});
});
