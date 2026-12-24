import { markdownLanguage } from "@codemirror/lang-markdown";

export const DIARY_TIMESTAMP_LINE_REGEX = /^\[([01]\d|2[0-3]):[0-5]\d\]$/;

export type OutlineItemKind = "heading" | "timestamp";

export interface HeadingItem {
	id: string;
	index: number;
	level: number;
	text: string;
	line: number;
	pos: number;
}

export interface OutlineItem {
	id: string;
	kind: OutlineItemKind;
	index: number;
	level: number; // heading: 1..4, timestamp: 0
	text: string; // heading本文 または "[09:30]"
	displayTime?: string; // timestamp の場合 "09:30"
	snippet?: string; // timestamp 直後の最初の非空本文行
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

function formatTimestampSnippet(rawLine: string): string {
	const cleaned = rawLine
		.replace(/^[ \t]*(?:[-*+]|\d+\.)[ \t]+/, "")
		.replace(/^[ \t]*>+[ \t]*/, "")
		.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
		.replace(/[`*_~]/g, "")
		.replace(/\s+/g, " ")
		.trim();
	if (cleaned.length <= 60) return cleaned;
	return `${cleaned.slice(0, 60)}…`;
}

function isPosInsideRanges(
	pos: number,
	ranges: Array<{ from: number; to: number }>,
): boolean {
	for (const range of ranges) {
		if (pos >= range.from && pos < range.to) return true;
	}
	return false;
}

export function parseOutlineItems(
	content: string,
	options?: { includeTimestamps?: boolean },
): OutlineItem[] {
	if (!content) return [];
	const includeTimestamps = options?.includeTimestamps ?? false;
	const tree = markdownLanguage.parser.parse(content);
	const lineStarts = computeLineStarts(content);
	const codeBlockRanges: Array<{ from: number; to: number }> = [];
	const items: OutlineItem[] = [];

	tree.iterate({
		enter(node) {
			if (node.name === "FencedCode" || node.name === "CodeBlock") {
				codeBlockRanges.push({ from: node.from, to: node.to });
				return false;
			}
			const level = ATX_HEADING_LEVEL_MAP[node.name];
			if (!level) return;
			const raw = content.slice(node.from, node.to).replace(/\r$/, "");
			const text = raw
				.replace(/^[ \t]*#{1,4}(?:[ \t]+|$)/, "")
				.replace(/[ \t]+#+[ \t]*$/, "")
				.trim();
			if (!text) return;
			const line = getLineNumberFromPos(lineStarts, node.from);
			items.push({
				id: `heading-${line - 1}-${node.from}`,
				kind: "heading",
				index: 0,
				level,
				text,
				line,
				pos: node.from,
			});
		},
	});

	if (includeTimestamps) {
		const rawLines = content.split("\n");
		for (let i = 0; i < rawLines.length; i += 1) {
			const lineStartPos = lineStarts[i];
			if (isPosInsideRanges(lineStartPos, codeBlockRanges)) continue;
			const normalizedLine = rawLines[i].replace(/\r$/, "");
			if (!DIARY_TIMESTAMP_LINE_REGEX.test(normalizedLine)) continue;

			let snippet: string | undefined;
			for (let j = i + 1; j < rawLines.length; j += 1) {
				const nextPos = lineStarts[j];
				if (isPosInsideRanges(nextPos, codeBlockRanges)) break;
				const candidate = rawLines[j].replace(/\r$/, "").trim();
				if (!candidate) continue;
				if (
					DIARY_TIMESTAMP_LINE_REGEX.test(candidate) ||
					/^#{1,6}(?:\s|$)/.test(candidate) ||
					/^(?:`{3,}|~{3,})/.test(candidate)
				) {
					break;
				}
				const formatted = formatTimestampSnippet(candidate);
				if (formatted) {
					snippet = formatted;
				}
				break;
			}

			items.push({
				id: `timestamp-${i}-${lineStartPos}`,
				kind: "timestamp",
				index: 0,
				level: 0,
				text: normalizedLine,
				displayTime: normalizedLine.slice(1, -1),
				snippet,
				line: i + 1,
				pos: lineStartPos,
			});
		}
	}

	items.sort((a, b) => a.pos - b.pos);
	return items.map((item, idx) => ({
		...item,
		index: idx,
	}));
}

export function parseHeadings(content: string): HeadingItem[] {
	return parseOutlineItems(content, { includeTimestamps: false }).map(
		(item) => ({
			id: item.id,
			index: item.index,
			level: item.level,
			text: item.text,
			line: item.line,
			pos: item.pos,
		}),
	);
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

export function findOutlineElement(
	container: HTMLElement | null,
	item: OutlineItem,
	allItems: OutlineItem[],
): Element | null {
	if (!container) return null;
	if (item.kind === "heading") {
		const headingsOnly = allItems
			.filter((entry) => entry.kind === "heading")
			.map((entry, idx) => ({
				id: entry.id,
				index: idx,
				level: entry.level,
				text: entry.text,
				line: entry.line,
				pos: entry.pos,
			}));
		const targetHeading = headingsOnly.find((h) => h.id === item.id);
		if (!targetHeading) return null;
		return findOutlineHeadingElement(container, targetHeading, headingsOnly);
	}

	const domTimestamps = Array.from(
		container.querySelectorAll('[data-outline-timestamp="true"]'),
	);
	if (domTimestamps.length === 0) return null;

	const timestampsOnly = allItems.filter((entry) => entry.kind === "timestamp");
	let occurrenceIndex = 0;
	let fallbackIndex = 0;
	for (let i = 0; i < timestampsOnly.length; i += 1) {
		const entry = timestampsOnly[i];
		if (entry.id === item.id) {
			fallbackIndex = i;
			break;
		}
		if (entry.text === item.text) {
			occurrenceIndex += 1;
		}
	}

	const matchedElements = domTimestamps.filter((el) => {
		const attrVal = el.getAttribute("data-timestamp-value");
		return (attrVal ?? el.textContent?.trim()) === item.text;
	});
	if (matchedElements[occurrenceIndex]) {
		return matchedElements[occurrenceIndex];
	}
	return domTimestamps[fallbackIndex] ?? null;
}
