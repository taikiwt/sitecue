"use client";

import { ExternalLink, WrapText } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import { InlineCopyButton } from "@/components/ui/inline-copy-button";
import { DIARY_TIMESTAMP_LINE_REGEX } from "@/lib/markdownHeadings";
import { cn } from "@/lib/utils";
import "highlight.js/styles/github.css";

// Make sure to add highlight.js theme in globals.css or here
// import "highlight.js/styles/github-dark.css";

// Helper to extract text from React nodes (recursively)
const extractText = (node: React.ReactNode): string => {
	if (typeof node === "string" || typeof node === "number") {
		return String(node);
	}
	if (Array.isArray(node)) {
		return node.map(extractText).join("");
	}
	if (React.isValidElement(node)) {
		return extractText((node.props as { children?: React.ReactNode }).children);
	}
	return "";
};

const ensureAbsoluteUrl = (url: string | undefined): string | undefined => {
	if (!url) return url;
	if (
		url.startsWith("http://") ||
		url.startsWith("https://") ||
		url.startsWith("mailto:") ||
		url.startsWith("tel:") ||
		url.startsWith("/") ||
		url.startsWith("#")
	) {
		return url;
	}
	return `https://${url}`;
};

interface CodeBlockNodeProps {
	children: React.ReactNode;
	className?: string;
	codeString: string;
	language: string;
}

function CodeBlockNode({
	children,
	className,
	codeString,
	language,
}: CodeBlockNodeProps) {
	const { t } = useTranslation();
	const [isWrapped, setIsWrapped] = useState(false);

	return (
		<div className="my-4 not-prose min-w-0 w-full max-w-full rounded-xl border border-base-border bg-base-bg overflow-hidden">
			<div className="flex items-center justify-between px-3 py-1.5 bg-base-surface border-b border-base-border select-none">
				<span className="text-[11px] font-mono text-muted-foreground leading-none">
					{language}
				</span>
				<div className="flex items-center gap-1">
					<button
						type="button"
						onClick={() => setIsWrapped((prev) => !prev)}
						aria-pressed={isWrapped}
						aria-label={
							isWrapped ? t("common.disableWrap") : t("common.wrapText")
						}
						title={isWrapped ? t("common.disableWrap") : t("common.wrapText")}
						className={cn(
							"p-1.5 rounded-md transition-colors cursor-pointer flex items-center justify-center",
							isWrapped
								? "bg-action text-action-text"
								: "text-muted-foreground hover-safe:text-action hover-safe:bg-muted",
						)}
					>
						<WrapText className="w-3.5 h-3.5" aria-hidden="true" />
					</button>
					<InlineCopyButton
						text={codeString}
						className="text-muted-foreground hover-safe:text-action hover-safe:bg-muted"
					/>
				</div>
			</div>
			<pre
				className={cn(
					"overflow-x-auto bg-base-bg border-0 rounded-none p-4 text-xs md:text-sm font-mono leading-relaxed transition-all duration-200 w-full max-w-full min-w-0 m-0",
					isWrapped && "whitespace-pre-wrap break-all",
				)}
			>
				<code
					className={cn(
						"block border-0 rounded-none bg-transparent p-0",
						className,
					)}
					style={{ background: "transparent", padding: 0 }}
				>
					{children}
				</code>
			</pre>
		</div>
	);
}

function preserveBlankLines(markdown: string): string {
	if (!markdown) return markdown;
	const normalized = markdown.replace(/\r\n/g, "\n");
	// フェンスドコードブロック（``` または ~~~）を分割して保護
	const parts = normalized.split(/(^```[\s\S]*?^```|^~~~[\s\S]*?^~~~)/gm);
	return parts
		.map((part, index) => {
			// キャプチャグループ（奇数インデックス）はコードブロックなのでそのまま返す
			if (index % 2 === 1) return part;
			return part.replace(/\n{3,}/g, (match) => {
				const extraBlankLines = match.length - 2;
				return `\n\n${Array(extraBlankLines).fill("\u00A0").join("\n\n")}\n\n`;
			});
		})
		.join("");
}

function escapeRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function highlightReactNode(
	node: React.ReactNode,
	regex: RegExp,
	activeMatchIndex: number,
	matchCounter: { current: number },
	keyPrefix = "hl",
): React.ReactNode {
	if (typeof node === "string") {
		if (!node) return node;
		regex.lastIndex = 0;
		const parts = node.split(regex);
		if (parts.length === 1) return node;

		const nodes: React.ReactNode[] = [];
		let partOffset = 0;
		for (let i = 0; i < parts.length; i += 1) {
			const part = parts[i];
			if (!part) continue;
			if (i % 2 === 1) {
				const currentIndex = matchCounter.current;
				matchCounter.current += 1;
				const isActive = currentIndex === activeMatchIndex;
				nodes.push(
					<mark
						key={`${keyPrefix}-m-${currentIndex}`}
						data-search-match="true"
						data-search-active={isActive ? "true" : undefined}
						className={
							isActive
								? "bg-note-idea text-white rounded-xs px-0.5"
								: "bg-note-idea/25 text-inherit rounded-xs px-0.5"
						}
					>
						{part}
					</mark>,
				);
			} else {
				nodes.push(
					<React.Fragment key={`${keyPrefix}-t-${partOffset}`}>
						{part}
					</React.Fragment>,
				);
			}
			partOffset += part.length;
		}
		return nodes;
	}

	if (typeof node === "number") {
		return highlightReactNode(
			String(node),
			regex,
			activeMatchIndex,
			matchCounter,
			keyPrefix,
		);
	}

	if (Array.isArray(node)) {
		return node.map((child, idx) => {
			const childKey =
				React.isValidElement(child) && child.key !== null
					? String(child.key)
					: `${keyPrefix}-${idx}`;
			return highlightReactNode(
				child,
				regex,
				activeMatchIndex,
				matchCounter,
				childKey,
			);
		});
	}

	if (React.isValidElement(node)) {
		if (node.type === "mark") return node;
		const props = node.props as { children?: React.ReactNode };
		if (props.children === undefined || props.children === null) {
			return node;
		}
		return React.cloneElement(
			node,
			undefined,
			highlightReactNode(
				props.children,
				regex,
				activeMatchIndex,
				matchCounter,
				`${keyPrefix}-c`,
			),
		);
	}

	return node;
}

interface MarkdownRendererProps {
	content: string;
	className?: string;
	searchQuery?: string;
	activeMatchIndex?: number;
	onMatchCountChange?: (count: number) => void;
	formatTimestamps?: boolean;
}

export default function MarkdownRenderer({
	content,
	className = "",
	searchQuery = "",
	activeMatchIndex = 0,
	onMatchCountChange,
	formatTimestamps = false,
}: MarkdownRendererProps) {
	const containerRef = useRef<HTMLDivElement>(null);
	const processedContent = preserveBlankLines(content);
	const trimmedQuery = searchQuery.trim();
	const hasSearch = trimmedQuery.length > 0;
	const searchRegex = hasSearch
		? new RegExp(`(${escapeRegExp(trimmedQuery)})`, "gi")
		: null;
	const matchCounter = { current: 0 };

	const withHighlight = (children: React.ReactNode): React.ReactNode => {
		if (!searchRegex) return children;
		return highlightReactNode(
			children,
			searchRegex,
			activeMatchIndex,
			matchCounter,
		);
	};

	const renderHeading = (
		Tag: "h1" | "h2" | "h3" | "h4",
		children: React.ReactNode,
	) => (
		<Tag data-outline-heading="true" className="scroll-mt-4">
			{withHighlight(children)}
		</Tag>
	);

	const renderedMarkdown = (
		<ReactMarkdown
			remarkPlugins={[remarkGfm, remarkBreaks]}
			rehypePlugins={[rehypeHighlight]}
			components={{
				p: ({ children }) => {
					if (!formatTimestamps) {
						return <p>{withHighlight(children)}</p>;
					}
					const childArray = React.Children.toArray(children);
					const lines: React.ReactNode[][] = [[]];
					for (const child of childArray) {
						if (React.isValidElement(child) && child.type === "br") {
							lines.push([]);
						} else {
							lines[lines.length - 1].push(child);
						}
					}

					const hasTimestampLine = lines.some((lineNodes) =>
						DIARY_TIMESTAMP_LINE_REGEX.test(extractText(lineNodes).trim()),
					);
					if (!hasTimestampLine) {
						return <p>{withHighlight(children)}</p>;
					}

					type BodyLine = { id: string; nodes: React.ReactNode[] };
					type BlockSegment =
						| { kind: "timestamp"; value: string; key: string }
						| { kind: "body"; lines: BodyLine[]; key: string };

					const segments: BlockSegment[] = [];
					lines.forEach((lineNodes, lineIdx) => {
						const rawText = extractText(lineNodes).trim();
						if (DIARY_TIMESTAMP_LINE_REGEX.test(rawText)) {
							segments.push({
								kind: "timestamp",
								value: rawText,
								key: `ts-${rawText}-${lineIdx}`,
							});
						} else {
							const bodyLine: BodyLine = {
								id: `line-${lineIdx}-${rawText.slice(0, 16)}`,
								nodes: lineNodes,
							};
							const last = segments[segments.length - 1];
							if (last && last.kind === "body") {
								last.lines.push(bodyLine);
							} else {
								segments.push({
									kind: "body",
									lines: [bodyLine],
									key: `body-${lineIdx}`,
								});
							}
						}
					});

					return (
						<>
							{segments.map((segment) => {
								if (segment.kind === "timestamp") {
									return (
										<div
											key={segment.key}
											data-outline-timestamp="true"
											data-timestamp-value={segment.value}
											className="not-prose scroll-mt-4 flex items-center gap-2.5 mt-6 mb-2 first:mt-0 select-none"
										>
											<span className="inline-flex items-center gap-1.5 rounded-full border border-base-border bg-base-surface px-2.5 py-0.5 font-mono text-xs font-semibold text-action shrink-0">
												<span
													className="size-1.5 rounded-full bg-action/60"
													aria-hidden="true"
												/>
												<span>{withHighlight(segment.value)}</span>
											</span>
											<span
												className="h-px flex-1 bg-base-border/70"
												aria-hidden="true"
											/>
										</div>
									);
								}

								const hasContent = segment.lines.some(
									(line) =>
										extractText(line.nodes).trim().length > 0 ||
										line.nodes.length > 0,
								);
								if (!hasContent) return null;

								return (
									<p key={segment.key} className="mt-1">
										{segment.lines.map((line, idx) => (
											<React.Fragment key={line.id}>
												{idx > 0 && <br />}
												{withHighlight(line.nodes)}
											</React.Fragment>
										))}
									</p>
								);
							})}
						</>
					);
				},
				li: ({ children }) => <li>{withHighlight(children)}</li>,
				h1: ({ children }) => renderHeading("h1", children),
				h2: ({ children }) => renderHeading("h2", children),
				h3: ({ children }) => renderHeading("h3", children),
				h4: ({ children }) => renderHeading("h4", children),
				h5: ({ children }) => <h5>{withHighlight(children)}</h5>,
				h6: ({ children }) => <h6>{withHighlight(children)}</h6>,
				blockquote: ({ children }) => (
					<blockquote>{withHighlight(children)}</blockquote>
				),
				td: ({ children }) => <td>{withHighlight(children)}</td>,
				th: ({ children }) => <th>{withHighlight(children)}</th>,
				// Link Styling - Force external new tab
				a: ({ href, children }) => {
					const safeHref = ensureAbsoluteUrl(href);
					return (
						<a
							href={safeHref}
							target="_blank"
							rel="noopener noreferrer"
							className="inline-flex items-center gap-1 text-action font-medium underline underline-offset-4 hover:text-action-hover transition-colors"
						>
							{children}
							<ExternalLink className="w-3 h-3" aria-hidden="true" />
						</a>
					);
				},
				// Code Styling
				pre: ({ children }) => {
					const child = React.Children.toArray(children)[0];
					if (
						React.isValidElement<{
							className?: string;
							children?: React.ReactNode;
							"data-code-class"?: string;
						}>(child)
					) {
						const codeClassName =
							child.props["data-code-class"] ?? child.props.className;
						const codeChildren = child.props.children;
						const match = /language-([\w-]+)/.exec(codeClassName || "");
						const language = match ? match[1] : "text";
						const rawText = extractText(codeChildren);
						const codeString = rawText.replace(/\n$/, "");
						return (
							<CodeBlockNode
								className={codeClassName}
								codeString={codeString}
								language={language}
							>
								{withHighlight(codeChildren)}
							</CodeBlockNode>
						);
					}
					return <pre>{children}</pre>;
				},
				code(props) {
					const { children, className, node: _node, ...rest } = props;
					return (
						<code
							{...rest}
							data-code-class={className}
							className="px-1.5 py-0.5 bg-base-surface dark:bg-neutral-800 text-action dark:text-neutral-100 rounded font-mono text-[0.85em] before:content-none after:content-none"
						>
							{children}
						</code>
					);
				},
				// Checkbox styling (remark-gfm)
				input: (props) => {
					if (props.type === "checkbox") {
						return (
							<input
								type="checkbox"
								checked={props.checked}
								readOnly
								className="w-4 h-4 rounded border-base-border text-action focus:ring-action mr-2"
							/>
						);
					}
					return <input {...props} />;
				},
			}}
		>
			{processedContent}
		</ReactMarkdown>
	);

	useEffect(() => {
		if (!trimmedQuery || !content) {
			onMatchCountChange?.(0);
			return;
		}
		const matches = containerRef.current?.querySelectorAll(
			'[data-search-match="true"]',
		);
		onMatchCountChange?.(matches?.length ?? 0);
	}, [trimmedQuery, content, onMatchCountChange]);

	useEffect(() => {
		if (!trimmedQuery) return;
		const matches = containerRef.current?.querySelectorAll(
			'[data-search-match="true"]',
		);
		const target = matches?.[activeMatchIndex];
		if (target && typeof target.scrollIntoView === "function") {
			target.scrollIntoView({ behavior: "smooth", block: "center" });
		}
	}, [trimmedQuery, activeMatchIndex]);

	return (
		<div
			ref={containerRef}
			className={cn(
				"prose prose-sm md:prose-base dark:prose-invert max-w-none wrap-break-word",
				className,
			)}
		>
			{renderedMarkdown}
		</div>
	);
}
