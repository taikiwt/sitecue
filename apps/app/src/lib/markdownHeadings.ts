export interface HeadingItem {
	id: string;
	index: number;
	level: number;
	text: string;
	line: number;
	pos: number;
}

export function parseHeadings(content: string): HeadingItem[] {
	if (!content) return [];
	const lines = content.split("\n");
	const headings: HeadingItem[] = [];

	// 開いているフェンスの文字（'`' または '~'）と長さを追跡
	let activeFence: { char: string; length: number } | null = null;
	let currentPos = 0;

	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		const trimmed = line.trim();

		if (activeFence) {
			// 閉じフェンス判定: 開始フェンスと同じ文字が同じ長さ以上連続し、それ以外の文字がないこと
			const closeFenceRegex = new RegExp(
				`^${activeFence.char}{${activeFence.length},}\\s*$`,
			);
			if (closeFenceRegex.test(trimmed)) {
				activeFence = null;
			}
			currentPos += line.length + 1;
			continue;
		}

		// 開始フェンス判定: 3つ以上の ` または ~ で始まる行
		const openFenceMatch = trimmed.match(/^(`{3,}|~{3,})/);
		if (openFenceMatch) {
			const fenceStr = openFenceMatch[1];
			// 1行で閉じるインラインフェンス（例: ```code```）でなければブロック開始
			const restOfLine = trimmed.slice(fenceStr.length);
			if (!restOfLine.includes(fenceStr[0])) {
				activeFence = { char: fenceStr[0], length: fenceStr.length };
				currentPos += line.length + 1;
				continue;
			}
		}

		// 見出し判定（コードブロック外のみ）
		const match = line.match(/^(#{1,4})\s+(.+)$/);
		if (match) {
			const level = match[1].length;
			const text = match[2].trim();
			headings.push({
				id: `heading-${i}-${currentPos}`,
				index: headings.length,
				level,
				text,
				line: i + 1,
				pos: currentPos,
			});
		}

		currentPos += line.length + 1;
	}

	return headings;
}
