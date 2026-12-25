const FENCED_CODE_BLOCK_REGEX = /(^`{3}[\s\S]*?^`{3}|^~{3}[\s\S]*?^~{3})/gm;

/**
 * Markdownテキスト内の連続空行（2行以上の空行）を `\u00A0` 段落へ変換し、
 * 閲覧・プレビュー時に入力通りの空行数を維持する純粋関数。
 * フェンスドコードブロック内の空行はそのまま保護する。
 */
export function preserveBlankLines(markdown: string): string {
	if (!markdown) return markdown;
	const normalized = markdown.replace(/\r\n/g, "\n");
	const parts = normalized.split(FENCED_CODE_BLOCK_REGEX);
	return parts
		.map((part, index) => {
			if (index % 2 === 1) return part;
			return part.replace(/\n{3,}/g, (match) => {
				const extraBlankLines = match.length - 2;
				return `\n\n${Array(extraBlankLines).fill("\u00A0").join("\n\n")}\n\n`;
			});
		})
		.join("");
}
