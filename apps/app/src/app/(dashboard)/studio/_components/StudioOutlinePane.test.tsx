import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
	findOutlineElement,
	findOutlineHeadingElement,
	parseOutlineItems,
} from "@/lib/markdownHeadings";
import StudioOutlinePane, { parseHeadings } from "./StudioOutlinePane";

describe("StudioOutlinePane & parseHeadings", () => {
	const markdownSample = `
# Title 1
Intro text

## Subtitle 1.1
Some content

\`\`\`bash
# Ignored code comment
echo "hello"
\`\`\`

### Deep Section
Final text
`;

	it("Markdownテキストから見出しを正しく抽出し、コードブロック内のコメントは無視すること", () => {
		const headings = parseHeadings(markdownSample);
		expect(headings).toHaveLength(3);
		expect(headings[0]).toMatchObject({ level: 1, text: "Title 1" });
		expect(headings[1]).toMatchObject({ level: 2, text: "Subtitle 1.1" });
		expect(headings[2]).toMatchObject({ level: 3, text: "Deep Section" });
	});

	it("チルダフェンスや異なる長さのフェンス、インラインコード内も正しく無視できること", () => {
		const complexSample = `
# Title

\`\`\`\`markdown
\`\`\`js
# Ignored inner comment
\`\`\`
\`\`\`\`

~~~python
# Ignored python comment
~~~

## Valid Subtitle
\`\`\`inline code\`\`\`
### Another Section
`;
		const headings = parseHeadings(complexSample);
		expect(headings).toHaveLength(3);
		expect(headings[0].text).toBe("Title");
		expect(headings[1].text).toBe("Valid Subtitle");
		expect(headings[2].text).toBe("Another Section");
	});

	it("見出し一覧がレンダリングされ、クリック時にコールバックが発火すること", () => {
		const handleSelect = vi.fn();
		render(
			<StudioOutlinePane
				content={markdownSample}
				onSelectHeading={handleSelect}
			/>,
		);

		expect(screen.getByText("Title 1")).toBeInTheDocument();
		expect(screen.getByText("Subtitle 1.1")).toBeInTheDocument();
		expect(screen.getByText("Deep Section")).toBeInTheDocument();

		fireEvent.click(screen.getByText("Subtitle 1.1"));
		expect(handleSelect).toHaveBeenCalledWith(
			expect.objectContaining({ text: "Subtitle 1.1", level: 2 }),
		);
	});

	it("検索キーワードを入力した際、見出しが絞り込まれること", () => {
		render(
			<StudioOutlinePane content={markdownSample} onSelectHeading={vi.fn()} />,
		);

		const searchInput = screen.getByPlaceholderText("Filter headings...");
		fireEvent.change(searchInput, { target: { value: "Deep" } });

		expect(screen.queryByText("Title 1")).not.toBeInTheDocument();
		expect(screen.getByText("Deep Section")).toBeInTheDocument();
	});

	it("リスト項目と同一行の開始コードフェンスや引用内コードブロックの直後にある見出しも漏れなく抽出できること", () => {
		const fence = `${"`"}${"`"}${"`"}`;
		const sample = [
			"#### LocalSend",
			"- 他に `firewalld` を使う場合もあるらしい",
			`  - ${fence}bash`,
			"    # ignored comment in list code fence",
			"    sudo firewall-cmd --reload",
			`    ${fence}`,
			"",
			"#### Ghostty",
			`${fence}bash`,
			"# ignored comment",
			"sudo pacman -S ghostty",
			fence,
			"",
			`> ${fence}sh`,
			"> # ignored in blockquote fence",
			`> ${fence}`,
			"",
			"  #### Chrome or Brave",
		].join("\n");

		const headings = parseHeadings(sample);
		expect(headings.map((h) => ({ level: h.level, text: h.text }))).toEqual([
			{ level: 4, text: "LocalSend" },
			{ level: 4, text: "Ghostty" },
			{ level: 4, text: "Chrome or Brave" },
		]);
		expect(headings.map((h) => h.index)).toEqual([0, 1, 2]);
	});

	it("findOutlineHeadingElement が同名見出しの出現順やインライン装飾付き見出しを正しく解決し、DOM側に余分な見出しがあっても玉突きズレしないこと", () => {
		const container = document.createElement("div");
		container.innerHTML = [
			'<h4 data-outline-heading="true">Unexpected Heading</h4>',
			'<h4 data-outline-heading="true">LocalSend</h4>',
			'<h4 data-outline-heading="true">Ghostty</h4>',
			'<h4 data-outline-heading="true">Ghostty</h4>',
			'<h4 data-outline-heading="true">Chrome or Brave</h4>',
		].join("");

		const markdown = [
			"#### LocalSend",
			"#### `Ghostty`",
			"#### **Ghostty**",
			"#### Chrome or Brave",
		].join("\n\n");
		const headings = parseHeadings(markdown);

		const domHeadings = container.querySelectorAll(
			'[data-outline-heading="true"]',
		);
		expect(findOutlineHeadingElement(container, headings[0], headings)).toBe(
			domHeadings[1],
		);
		expect(findOutlineHeadingElement(container, headings[1], headings)).toBe(
			domHeadings[2],
		);
		expect(findOutlineHeadingElement(container, headings[2], headings)).toBe(
			domHeadings[3],
		);
		expect(findOutlineHeadingElement(container, headings[3], headings)).toBe(
			domHeadings[4],
		);
	});

	it("includeTimestamps=true のとき、コードブロック外の [HH:MM] と見出しが出現順に統合抽出され、直後本文のスニペットが付くこと", () => {
		const fence = `${"`"}${"`"}${"`"}`;
		const diarySample = [
			"[09:30]",
			"朝のタスク整理をした",
			"## 午前メモ",
			`${fence}text`,
			"[10:00]",
			"# ignored heading",
			fence,
			"",
			"[17:45]",
			"- 夕方の振り返り",
			"",
			"[23:59]",
		].join("\n");

		const items = parseOutlineItems(diarySample, { includeTimestamps: true });
		expect(
			items.map((i) => ({ kind: i.kind, text: i.text, snippet: i.snippet })),
		).toEqual([
			{ kind: "timestamp", text: "[09:30]", snippet: "朝のタスク整理をした" },
			{ kind: "heading", text: "午前メモ", snippet: undefined },
			{ kind: "timestamp", text: "[17:45]", snippet: "夕方の振り返り" },
			{ kind: "timestamp", text: "[23:59]", snippet: undefined },
		]);
	});

	it("findOutlineElement が同一時刻や見出し混在時でも正確な DOM 要素を解決すること", () => {
		const container = document.createElement("div");
		container.innerHTML = [
			'<div data-outline-timestamp="true" data-timestamp-value="[09:30]">09:30</div>',
			'<h2 data-outline-heading="true">午前</h2>',
			'<div data-outline-timestamp="true" data-timestamp-value="[09:30]">09:30</div>',
		].join("");

		const markdown = "[09:30]\n最初\n\n## 午前\n\n[09:30]\n2回目";
		const items = parseOutlineItems(markdown, { includeTimestamps: true });
		const tsNodes = container.querySelectorAll(
			'[data-outline-timestamp="true"]',
		);
		const headingNode = container.querySelector(
			'[data-outline-heading="true"]',
		);

		expect(findOutlineElement(container, items[0], items)).toBe(tsNodes[0]);
		expect(findOutlineElement(container, items[1], items)).toBe(headingNode);
		expect(findOutlineElement(container, items[2], items)).toBe(tsNodes[1]);
	});

	it("StudioOutlinePane で includeTimestamps=true 時に時刻・スニペットで絞り込みでき、クリックで onSelectItem が発火すること", () => {
		const handleSelectItem = vi.fn();
		render(
			<StudioOutlinePane
				content={"[09:30]\n朝の会議\n\n[15:00]\n実装レビュー"}
				includeTimestamps={true}
				onSelectItem={handleSelectItem}
			/>,
		);
		expect(screen.getByText("09:30")).toBeInTheDocument();
		expect(screen.getByText("朝の会議")).toBeInTheDocument();
		const searchInput = screen.getByPlaceholderText("Filter outline...");
		fireEvent.change(searchInput, { target: { value: "レビュー" } });
		expect(screen.queryByText("09:30")).not.toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: /15:00/ }));
		expect(handleSelectItem).toHaveBeenCalledWith(
			expect.objectContaining({ kind: "timestamp", text: "[15:00]" }),
		);
	});
});
