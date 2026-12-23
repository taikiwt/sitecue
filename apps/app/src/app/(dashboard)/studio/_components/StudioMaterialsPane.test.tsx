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
});
