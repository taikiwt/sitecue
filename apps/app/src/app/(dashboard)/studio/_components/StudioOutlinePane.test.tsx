import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { findOutlineHeadingElement } from "@/lib/markdownHeadings";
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
});
