import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import MarkdownRenderer from "./MarkdownRenderer";

describe("Extension MarkdownRenderer - Blank Lines Preservation", () => {
	it("複数の連続空行が省略されず NBSP 段落として描画されること", () => {
		const { container } = render(
			<MarkdownRenderer content={"First line\n\n\n\nSecond line"} />,
		);
		const paragraphs = container.querySelectorAll("p");
		expect(paragraphs).toHaveLength(4);
		expect(paragraphs[0]?.textContent).toBe("First line");
		expect(paragraphs[1]?.textContent).toBe("\u00A0");
		expect(paragraphs[2]?.textContent).toBe("\u00A0");
		expect(paragraphs[3]?.textContent).toBe("Second line");
	});

	it("コードブロック内の連続空行は NBSP へ変換されず維持されること", () => {
		const fence = "`".repeat(3);
		const codeContent = `${fence}ts\nconst a = 1;\n\n\nconst b = 2;\n${fence}`;
		const { container } = render(<MarkdownRenderer content={codeContent} />);
		expect(container.textContent).not.toContain("\u00A0");
		expect(container.textContent).toContain("const a = 1;");
		expect(container.textContent).toContain("const b = 2;");
	});
});
