"use client";

import { syntaxTree } from "@codemirror/language";
import {
	Prec,
	RangeSetBuilder,
	type StateCommand,
	StateEffect,
	StateField,
} from "@codemirror/state";
import {
	Decoration,
	type DecorationSet,
	EditorView,
	gutter,
	keymap,
	ViewPlugin,
	type ViewUpdate,
	WidgetType,
} from "@codemirror/view";
import CodeMirror from "@uiw/react-codemirror";
import React, { useEffect, useMemo, useRef } from "react";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { DIARY_TIMESTAMP_LINE_REGEX } from "@/lib/markdownHeadings";
import { type EditorProps, editorExtensions } from "./EditorBase";
import { sitecueTheme } from "./sitecueTheme";

interface StudioEditorProps extends EditorProps {
	onGenerateHint?: (
		context: string,
		isExplicit?: boolean,
	) => Promise<string | null>;
	enableTimestampHighlight?: boolean;
}

export interface StudioEditorHandle {
	scrollToPos: (pos: number) => void;
	insertAtCursor: (
		text: string,
		options?: { shouldFocus?: boolean },
	) => string | null;
}

// --- CM6 Hint Extension ---
const setHintEffect = StateEffect.define<{
	pos: number;
	text: string;
} | null>();

class HintWidget extends WidgetType {
	constructor(public text: string) {
		super();
	}
	toDOM() {
		const span = document.createElement("span");
		span.textContent = this.text;
		span.className = "text-neutral-400 italic pointer-events-none opacity-60";
		return span;
	}
}

const hintField = StateField.define<DecorationSet>({
	create: () => Decoration.none,
	update: (hints, tr) => {
		const nextHints = hints.map(tr.changes);
		for (const e of tr.effects) {
			if (e.is(setHintEffect)) {
				if (e.value === null) return Decoration.none;
				return Decoration.set([
					Decoration.widget({
						widget: new HintWidget(e.value.text),
						side: 1,
					}).range(e.value.pos),
				]);
			}
		}
		if (tr.docChanged) return Decoration.none;
		return nextHints;
	},
	provide: (f) => EditorView.decorations.from(f),
});

const basicSetupConfig = {
	lineNumbers: false,
	foldGutter: false,
	highlightActiveLineGutter: false,
};

const studioScrollPaddingTheme = Prec.high(
	EditorView.theme({
		".cm-scroller": {
			paddingBottom: "40vh",
		},
		".cm-content": {
			padding: "24px 48px 40vh 0px",
		},
		".cm-line": {
			paddingLeft: "0px",
		},
		".cm-gutters": {
			backgroundColor: "transparent",
			borderRight: "none",
			color: "transparent",
			minWidth: "20px",
		},
		".cm-activeLineGutter": {
			backgroundColor: "transparent",
		},
		".cm-line-select-gutter": {
			width: "20px",
			userSelect: "none",
		},
		"@media (min-width: 768px)": {
			".cm-gutters": {
				minWidth: "36px",
			},
			".cm-line-select-gutter": {
				width: "36px",
			},
		},
		"@media (hover: hover) and (pointer: fine)": {
			".cm-line-select-gutter:hover": {
				cursor: "pointer",
			},
		},
		".cm-diary-timestamp-line": {
			paddingTop: "16px",
			borderTop: "1px solid var(--color-base-border)",
		},
		".cm-diary-timestamp-line-first": {
			paddingTop: "0",
			borderTop: "none",
		},
		".cm-diary-timestamp-token": {
			display: "inline",
			fontFamily: "var(--font-mono), ui-monospace, monospace",
			fontSize: "0.75rem",
			fontWeight: "600",
			color: "var(--color-action)",
			backgroundColor: "var(--color-base-surface)",
			border: "1px solid var(--color-base-border)",
			borderRadius: "9999px",
			padding: "1px 8px",
			textDecoration: "none",
		},
		".cm-diary-timestamp-token, .cm-diary-timestamp-token *": {
			color: "var(--color-action) !important",
			textDecoration: "none !important",
			fontWeight: "600",
		},
	}),
);

function isPositionInCodeBlock(view: EditorView, pos: number): boolean {
	const tree = syntaxTree(view.state);
	let node: ReturnType<typeof tree.resolveInner> | null = tree.resolveInner(
		pos,
		1,
	);
	while (node) {
		if (node.name === "FencedCode" || node.name === "CodeBlock") {
			return true;
		}
		node = node.parent;
	}
	return false;
}

function buildTimestampDecorations(view: EditorView): DecorationSet {
	const builder = new RangeSetBuilder<Decoration>();
	const seenLines = new Set<number>();

	for (const { from, to } of view.visibleRanges) {
		let pos = from;
		while (pos <= to) {
			const line = view.state.doc.lineAt(pos);
			if (!seenLines.has(line.number)) {
				seenLines.add(line.number);
				if (
					DIARY_TIMESTAMP_LINE_REGEX.test(line.text) &&
					!isPositionInCodeBlock(view, line.from)
				) {
					builder.add(
						line.from,
						line.from,
						Decoration.line({
							class:
								line.number === 1
									? "cm-diary-timestamp-line cm-diary-timestamp-line-first"
									: "cm-diary-timestamp-line",
						}),
					);
					builder.add(
						line.from,
						line.to,
						Decoration.mark({
							class: "cm-diary-timestamp-token",
						}),
					);
				}
			}
			if (line.to >= to || line.to >= view.state.doc.length) break;
			pos = line.to + 1;
		}
	}
	return builder.finish();
}

const diaryTimestampPlugin = ViewPlugin.fromClass(
	class {
		decorations: DecorationSet;
		constructor(view: EditorView) {
			this.decorations = buildTimestampDecorations(view);
		}
		update(update: ViewUpdate) {
			if (update.docChanged || update.viewportChanged) {
				this.decorations = buildTimestampDecorations(update.view);
			}
		}
	},
	{
		decorations: (v) => v.decorations,
	},
);

const lineSelectGutterExtension = gutter({
	class: "cm-line-select-gutter",
	domEventHandlers: {
		mousedown(view, lineBlock, event) {
			if (!(event instanceof MouseEvent) || event.button !== 0) {
				return false;
			}
			event.preventDefault();
			const startLine = view.state.doc.lineAt(lineBlock.from);
			view.dispatch({
				selection: { anchor: startLine.from, head: startLine.to },
			});
			view.focus();

			const handleMouseMove = (moveEvent: MouseEvent) => {
				const rawY = moveEvent.clientY - view.documentTop;
				const clampedY = Math.max(0, Math.min(view.contentHeight, rawY));
				const currentBlock = view.lineBlockAtHeight(clampedY);
				const currentLine = view.state.doc.lineAt(currentBlock.from);

				if (currentLine.from >= startLine.from) {
					view.dispatch({
						selection: { anchor: startLine.from, head: currentLine.to },
					});
				} else {
					view.dispatch({
						selection: { anchor: startLine.to, head: currentLine.from },
					});
				}
			};

			const handleMouseUp = () => {
				window.removeEventListener("mousemove", handleMouseMove);
				window.removeEventListener("mouseup", handleMouseUp);
			};

			window.addEventListener("mousemove", handleMouseMove);
			window.addEventListener("mouseup", handleMouseUp);
			return true;
		},
	},
});

export const StudioEditor = React.forwardRef<
	StudioEditorHandle,
	StudioEditorProps
>(
	(
		{
			value,
			onChange,
			placeholder,
			isDirty = false,
			onGenerateHint,
			enableTimestampHighlight = false,
		},
		ref,
	) => {
		useUnsavedChanges(isDirty);

		const editorViewRef = useRef<EditorView | null>(null);
		const hasUserInteractedRef = useRef(false);

		const interactionTrackerExtension = useMemo(
			() =>
				EditorView.updateListener.of((update) => {
					if (update.focusChanged && update.view.hasFocus) {
						hasUserInteractedRef.current = true;
						return;
					}
					if (
						update.transactions.some(
							(tr) =>
								tr.isUserEvent("select") ||
								tr.isUserEvent("input") ||
								tr.isUserEvent("delete") ||
								tr.isUserEvent("move"),
						)
					) {
						hasUserInteractedRef.current = true;
					}
				}),
			[],
		);

		React.useImperativeHandle(
			ref,
			() => ({
				scrollToPos: (pos: number) => {
					const view = editorViewRef.current;
					if (!view) return;
					hasUserInteractedRef.current = true;
					view.dispatch({
						selection: { anchor: pos },
						effects: EditorView.scrollIntoView(pos, {
							y: "start",
							yMargin: 80,
						}),
					});
					view.focus();
				},
				insertAtCursor: (text: string, options?: { shouldFocus?: boolean }) => {
					const view = editorViewRef.current;
					if (!view) return null;
					const shouldFocus = options?.shouldFocus ?? true;
					const docLength = view.state.doc.length;
					let from: number;
					let to: number;
					let insertText: string;

					if (!hasUserInteractedRef.current) {
						from = docLength;
						to = docLength;
						insertText = docLength > 0 ? `\n\n${text}` : text;
					} else {
						const selection = view.state.selection.main;
						from = selection.from;
						to = selection.to;
						insertText = text;
					}

					const nextCursorPos = from + insertText.length;
					view.dispatch({
						changes: { from, to, insert: insertText },
						selection: { anchor: nextCursorPos },
						...(shouldFocus
							? {
									effects: EditorView.scrollIntoView(nextCursorPos, {
										y: "nearest",
									}),
								}
							: {}),
					});
					hasUserInteractedRef.current = true;
					if (shouldFocus) {
						view.focus();
					}
					return view.state.doc.toString();
				},
			}),
			[],
		);

		const onGenerateHintRef = useRef(onGenerateHint);
		useEffect(() => {
			onGenerateHintRef.current = onGenerateHint;
		}, [onGenerateHint]);

		const hintExtension = useMemo(() => {
			const requestHint = (view: EditorView) => {
				if (!onGenerateHintRef.current) return false;

				const pos = view.state.selection.main.head;
				const textBefore = view.state.sliceDoc(Math.max(0, pos - 500), pos);
				const initialDocLength = view.state.doc.length;

				onGenerateHintRef.current(textBefore, true).then((hintText) => {
					if (hintText && view.state.doc.length === initialDocLength) {
						view.dispatch({
							effects: [
								setHintEffect.of({
									pos: view.state.selection.main.head,
									text: hintText,
								}),
							],
						});
					}
				});
				return true;
			};

			const acceptHint: StateCommand = ({ state, dispatch }) => {
				const activeHints = state.field(hintField, false);
				if (!activeHints) return false;

				let accepted = false;
				activeHints.between(
					state.selection.main.head,
					state.selection.main.head,
					(from, _to, value) => {
						const widget = value.spec.widget as HintWidget;
						if (widget?.text) {
							dispatch(
								state.update({
									changes: { from, insert: widget.text },
									effects: [setHintEffect.of(null)],
								}),
							);
							accepted = true;
						}
					},
				);
				return accepted;
			};

			return [
				hintField,
				Prec.highest(
					keymap.of([
						{ key: "Mod-j", run: requestHint, preventDefault: true },
						{ key: "Alt-j", run: requestHint, preventDefault: true },
						{ key: "Tab", run: acceptHint },
						{
							key: "Escape",
							run: ({ state, dispatch }) => {
								dispatch(state.update({ effects: [setHintEffect.of(null)] }));
								return true;
							},
						},
					]),
				),
			];
		}, []);

		const timestampExtension = useMemo(
			() => (enableTimestampHighlight ? [diaryTimestampPlugin] : []),
			[enableTimestampHighlight],
		);

		const extensions = React.useMemo(
			() => [
				...editorExtensions,
				studioScrollPaddingTheme,
				...(Array.isArray(sitecueTheme) ? sitecueTheme : [sitecueTheme]),
				lineSelectGutterExtension,
				interactionTrackerExtension,
				...timestampExtension,
				...hintExtension,
			],
			[hintExtension, interactionTrackerExtension, timestampExtension],
		);

		return (
			<div className="w-full rounded-xl bg-base-surface/50 focus-within:bg-base-bg focus-within:shadow-sm border border-transparent focus-within:border-base-border transition-all duration-200 overflow-hidden">
				<CodeMirror
					onCreateEditor={(view) => {
						editorViewRef.current = view;
					}}
					value={value}
					onChange={onChange}
					extensions={extensions}
					placeholder={placeholder}
					basicSetup={basicSetupConfig}
					className="text-base"
					theme="light"
				/>
			</div>
		);
	},
);

StudioEditor.displayName = "StudioEditor";
