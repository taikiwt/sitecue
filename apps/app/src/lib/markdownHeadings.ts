import { markdownLanguage } from "@codemirror/lang-markdown";

export interface HeadingItem {
	id: string;
	index: number;
	level: number;
	text: string;
	line: number;
	pos: number;
}

const ATX_HEADING_LEVEL_MAP: Record<string, number> = {
	ATXHeading1: 1,
	ATXHeading2: 2,
	ATXHeading3: 3,
	ATXHeading4: 4,
};

function computeLineStarts(content: string): number[] {
	const starts = [0];
	for (let i = 0; i < content.length; i += 1) {
		if (content.charCodeAt(i) === 10) {
			starts.push(i + 1);
		}
	}
	return starts;
}

function getLineNumberFromPos(lineStarts: number[], pos: number): number {
	let low = 0;
	let high = lineStarts.length - 1;
	while (low <= high) {
		const mid = (low + high) >> 1;
		if (lineStarts[mid] <= pos) {
			low = mid + 1;
		} else {
			high = mid - 1;
		}
	}
	return Math.max(1, high + 1);
}

export function normalizeHeadingText(text: string): string {
	return text
		.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
		.replace(/[`*_~]/g, "")
		.replace(/\s+/g, " ")
		.trim()
		.toLowerCase();
}

export function parseHeadings(content: string): HeadingItem[] {
	if (!content) return [];

	const tree = markdownLanguage.parser.parse(content);
	const lineStarts = computeLineStarts(content);
	const headings: HeadingItem[] = [];

	tree.iterate({
		enter(node) {
			const level = ATX_HEADING_LEVEL_MAP[node.name];
			if (!level) return;

			const raw = content.slice(node.from, node.to).replace(/\r$/, "");
			const text = raw
				.replace(/^[ \t]*#{1,4}(?:[ \t]+|$)/, "")
				.replace(/[ \t]+#+[ \t]*$/, "")
				.trim();

			if (!text) return;

			const line = getLineNumberFromPos(lineStarts, node.from);
			const index = headings.length;

			headings.push({
				id: `heading-${line - 1}-${node.from}`,
				index,
				level,
				text,
				line,
				pos: node.from,
			});
		},
	});

	return headings;
}

export function findOutlineHeadingElement(
	container: HTMLElement | null,
	item: HeadingItem,
	allHeadings: HeadingItem[],
): Element | null {
	if (!container) return null;
	const domHeadings = Array.from(
		container.querySelectorAll('[data-outline-heading="true"]'),
	);
	if (domHeadings.length === 0) return null;

	const targetTag = `H${item.level}`;
	const targetNormalized = normalizeHeadingText(item.text);

	if (targetNormalized) {
		let occurrenceIndex = 0;
		for (const heading of allHeadings) {
			if (heading.index === item.index) break;
			if (
				heading.level === item.level &&
				normalizeHeadingText(heading.text) === targetNormalized
			) {
				occurrenceIndex += 1;
			}
		}

		const matchedElements = domHeadings.filter(
			(el) =>
				el.tagName === targetTag &&
				normalizeHeadingText(el.textContent || "") === targetNormalized,
		);
		if (matchedElements[occurrenceIndex]) {
			return matchedElements[occurrenceIndex];
		}
	}

	return domHeadings[item.index] ?? null;
}
