import { act, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { describe, expect, it, vi } from "vitest";
import MarkdownRenderer from "./MarkdownRenderer";

// InlineCopyButton のモック
vi.mock("@/components/ui/inline-copy-button", () => ({
	InlineCopyButton: ({ text }: { text: string }) => (
		<button
			type="button"
			data-testid="copy-button"
			title="Copy to clipboard"
			aria-label={`Copy ${text}`}
		>
			Copy
		</button>
	),
}));

describe("MarkdownRenderer", () => {
	it("renders a single non-nested <pre> with header bar and toggles wrapping", async () => {
		const content = "```javascript\nconst a = 1;\n```";
		const { container } = render(<MarkdownRenderer content={content} />);
		expect(container.querySelectorAll("pre")).toHaveLength(1);
		expect(screen.getByText("javascript")).toBeInTheDocument();

		const wrapButton = screen.getByTitle("Wrap text");
		const pre = container.querySelector("pre") as HTMLPreElement;
		expect(pre).toBeInTheDocument();
		expect(pre).not.toHaveClass("whitespace-pre-wrap");
		expect(wrapButton).toHaveAttribute("aria-pressed", "false");

		await act(async () => {
			fireEvent.click(wrapButton);
		});

		expect(pre).toHaveClass("whitespace-pre-wrap");
		expect(pre).toHaveClass("break-all");
		expect(wrapButton).toHaveAttribute("title", "Disable wrap");
		expect(wrapButton).toHaveAttribute("aria-pressed", "true");

		await act(async () => {
			fireEvent.click(wrapButton);
		});

		expect(pre).not.toHaveClass("whitespace-pre-wrap");
		expect(wrapButton).toHaveAttribute("title", "Wrap text");
	});

	it("shows language fallback 'text' and always-visible copy button without hover classes", () => {
		const content = "```\nplain snippet\n```";
		const { container } = render(<MarkdownRenderer content={content} />);
		expect(container.querySelectorAll("pre")).toHaveLength(1);
		expect(screen.getByText("text")).toBeInTheDocument();
		const copyButton = screen.getByTestId("copy-button");
		expect(copyButton).toBeInTheDocument();
		expect(copyButton).toHaveAttribute("aria-label", "Copy plain snippet");
		expect(copyButton.closest("div")?.className).not.toContain(
			"pointer-fine:opacity-0",
		);
	});

	it("プロトコルが省略された外部リンクにhttps://が補完されること", () => {
		render(<MarkdownRenderer content="Check [Google](google.com)" />);
		const link = screen.getByRole("link", { name: /Google/i });
		expect(link).toHaveAttribute("href", "https://google.com");
	});

	it("連続する空行が視覚的な空行段落として保持され、コードブロック内の空行は変更されないこと", () => {
		const content =
			"Line 1\n\n\n\nLine 2\n\n```js\nconst a = 1;\n\n\nconst b = 2;\n```";
		const { container } = render(<MarkdownRenderer content={content} />);
		const paragraphs = container.querySelectorAll("p");
		expect(paragraphs.length).toBeGreaterThanOrEqual(4);
		expect(paragraphs[1].textContent).toBe("\u00A0");
		expect(paragraphs[2].textContent).toBe("\u00A0");

		const codeEl = container.querySelector("pre code");
		expect(codeEl?.textContent).toContain("const a = 1;\n\n\nconst b = 2;");
	});

	it("searchQueryが指定された場合に本文およびコードブロック内のテキストノードを<mark>でハイライトし一致件数を通知すること", () => {
		const onMatchCountChange = vi.fn();
		const { container } = render(
			<MarkdownRenderer
				content={"Hello **world**\n\n```ts\nconst hello = 1;\n```"}
				searchQuery="hello"
				activeMatchIndex={1}
				onMatchCountChange={onMatchCountChange}
			/>,
		);

		const marks = container.querySelectorAll('mark[data-search-match="true"]');
		expect(marks).toHaveLength(2);
		expect(marks[0]).not.toHaveAttribute("data-search-active", "true");
		expect(marks[1]).toHaveAttribute("data-search-active", "true");
		expect(onMatchCountChange).toHaveBeenCalledWith(2);
	});

	it("StrictMode下でもh1〜h4にdata-outline-heading='true'が付与され、h5には付与されず、検索ハイライトと共存すること", () => {
		const { container } = render(
			<StrictMode>
				<MarkdownRenderer
					content={
						"# Heading One\n\n## Heading Two\n\n### Heading Three\n\n#### Heading Four\n\n##### Heading Five"
					}
					searchQuery="Heading"
				/>
			</StrictMode>,
		);

		const outlineHeadings = container.querySelectorAll(
			'[data-outline-heading="true"]',
		);
		expect(outlineHeadings).toHaveLength(4);
		expect(outlineHeadings[0].tagName).toBe("H1");
		expect(outlineHeadings[1].tagName).toBe("H2");
		expect(outlineHeadings[2].tagName).toBe("H3");
		expect(outlineHeadings[3].tagName).toBe("H4");

		const h5 = container.querySelector("h5");
		expect(h5).not.toHaveAttribute("data-outline-heading");
		expect(container.querySelector("[data-heading-index]")).toBeNull();

		const marks = container.querySelectorAll('mark[data-search-match="true"]');
		expect(marks).toHaveLength(5);
	});

	it("formatTimestamps=true 時に単独行と remark-breaks 同居行の [HH:MM] に data-outline-timestamp='true' が付与され、false 時は付与されないこと", () => {
		const diaryContent = "[09:30]\n朝のメモ\n\n[17:45]\n\n夕方のメモ";
		const { container, rerender } = render(
			<MarkdownRenderer content={diaryContent} formatTimestamps={false} />,
		);
		expect(
			container.querySelectorAll('[data-outline-timestamp="true"]'),
		).toHaveLength(0);

		rerender(
			<MarkdownRenderer
				content={diaryContent}
				formatTimestamps={true}
				searchQuery="メモ"
			/>,
		);
		const tsEls = container.querySelectorAll('[data-outline-timestamp="true"]');
		expect(tsEls).toHaveLength(2);
		expect(tsEls[0]).toHaveAttribute("data-timestamp-value", "[09:30]");
		expect(tsEls[1]).toHaveAttribute("data-timestamp-value", "[17:45]");
		expect(
			container.querySelectorAll('mark[data-search-match="true"]'),
		).toHaveLength(2);
	});
});
