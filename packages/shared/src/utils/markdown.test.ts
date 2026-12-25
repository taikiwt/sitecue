import { describe, expect, it } from "vitest";
import { preserveBlankLines } from "./markdown";

describe("preserveBlankLines", () => {
	it("空文字や単一空行（段落区切り）はそのまま返すこと", () => {
		expect(preserveBlankLines("")).toBe("");
		expect(preserveBlankLines("line1\n\nline2")).toBe("line1\n\nline2");
	});

	it("2行以上の連続空行を NBSP 段落へ変換して空行数を維持すること", () => {
		expect(preserveBlankLines("a\n\n\nb")).toBe("a\n\n\u00A0\n\nb");
		expect(preserveBlankLines("a\n\n\n\nb")).toBe("a\n\n\u00A0\n\n\u00A0\n\nb");
	});

	it("CRLF 改行を LF へ正規化した上で空行を維持すること", () => {
		expect(preserveBlankLines("a\r\n\r\n\r\nb")).toBe("a\n\n\u00A0\n\nb");
	});

	it("フェンスドコードブロック（バッククォートおよびチルダ）内の連続空行は変換せず保護すること", () => {
		const fence = "`".repeat(3);
		const tilde = "~".repeat(3);
		const input = [
			"before",
			"",
			"",
			`${fence}ts`,
			"const x = 1;",
			"",
			"",
			"const y = 2;",
			fence,
			"",
			"",
			`${tilde}txt`,
			"foo",
			"",
			"",
			"bar",
			tilde,
		].join("\n");

		const output = preserveBlankLines(input);
		expect(output).toContain("before\n\n\u00A0\n\n");
		expect(output).toContain(
			`${fence}ts\nconst x = 1;\n\n\nconst y = 2;\n${fence}`,
		);
		expect(output).toContain(`${tilde}txt\nfoo\n\n\nbar\n${tilde}`);
	});
});
