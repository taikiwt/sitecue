"use client";

import type { Note, ViewScope as NoteScope, NoteType } from "@sitecue/shared";
import { SHARED_LIMITS } from "@sitecue/shared";
import {
	ArrowLeft,
	ArrowRight,
	Check,
	ChevronDown,
	Copy,
	GripVertical,
	Pencil,
	Trash2,
	X,
} from "lucide-react";
import React, { memo, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import TextareaAutosize from "react-textarea-autosize";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import { Button } from "@/components/ui/button";
import { CustomLink } from "@/components/ui/custom-link";
import { FilterBadge } from "@/components/ui/filter-badge";
import { NoteStatusBadge } from "@/components/ui/note-status-badge";
import { useMarkdownAssist } from "@/hooks/useMarkdownAssist";
import { toIntlLocale } from "@/lib/dateFormat";
import { cn } from "@/lib/utils";
import { useUserStore } from "@/store/useUserStore";

const COLLAPSE_THRESHOLD = 160;

const MemoizedMarkdown = React.memo(
	function MemoizedMarkdown({ content }: { content: string }) {
		return (
			<MarkdownRenderer
				className="prose-headings:text-sm prose-headings:font-bold break-words [overflow-wrap:anywhere] [&_p]:[overflow-wrap:anywhere] [&_a]:break-all [&_a]:[overflow-wrap:anywhere] [&_code]:[overflow-wrap:anywhere]"
				content={content}
			/>
		);
	},
	(prevProps, nextProps) => prevProps.content === nextProps.content,
);

export interface NoteCardProps {
	note: Note;
	onUpdate?: (id: string, content: string) => void | Promise<void>;
	onUpdateType?: (id: string, noteType: NoteType) => void | Promise<void>;
	onUpdateScope?: (id: string, scope: NoteScope) => void | Promise<void>;
	onToggleResolved?: (id: string) => void | Promise<void>;
	onDelete?: (id: string) => void;
	onInsert?: (content: string) => void;
	dragHandleProps?: React.HTMLAttributes<HTMLDivElement>;
	showTimeOnly?: boolean;
	isDraft?: boolean;
	hideScopeSelect?: boolean;
	rightAction?: React.ReactNode;
	openHref?: string;
	openLabel?: string;
}

function NoteCardBase({
	note,
	onUpdate,
	onUpdateType,
	onUpdateScope,
	onToggleResolved,
	onDelete,
	onInsert,
	dragHandleProps,
	showTimeOnly = false,
	isDraft = false,
	hideScopeSelect = false,
	rightAction,
	openHref,
	openLabel,
}: NoteCardProps) {
	const { t, i18n } = useTranslation();
	const planState = useUserStore((state) => state.plan);
	const userPlan = typeof planState === "string" ? planState : "free";
	const maxNoteLength =
		SHARED_LIMITS.NOTE_LENGTH[userPlan.toUpperCase() as "FREE" | "PRO"] ||
		SHARED_LIMITS.NOTE_LENGTH.FREE;

	const [isEditing, setIsEditing] = useState(false);
	const [isSaving, setIsSaving] = useState(false);
	const [editContent, setEditContent] = useState(note.content);
	const [editType, setEditType] = useState<NoteType>(
		(note.note_type as NoteType) || "info",
	);
	const [editScope, setEditScope] = useState<NoteScope>(note.scope || "draft");
	const [isCopied, setIsCopied] = useState(false);

	const [isExpanded, setIsExpanded] = useState(false);
	const [isOverflowing, setIsOverflowing] = useState(() => {
		return (note.content ?? "").length > 120;
	});

	const isCollapsed = isOverflowing && !isExpanded;
	const contentRef = useRef<HTMLDivElement>(null);
	const cardRef = useRef<HTMLDivElement>(null);
	const topSentinelRef = useRef<HTMLDivElement | null>(null);
	const bottomSentinelRef = useRef<HTMLDivElement | null>(null);
	const [isStuck, setIsStuck] = useState(false);
	const prevExpandedRef = useRef(isExpanded);
	const { onKeyDown, onPaste } = useMarkdownAssist();

	const charCount = editContent.length;
	const isOverLimit = charCount > maxNoteLength;

	useEffect(() => {
		const topSentinel = topSentinelRef.current;
		const bottomSentinel = bottomSentinelRef.current;
		if (
			!topSentinel ||
			!bottomSentinel ||
			typeof IntersectionObserver === "undefined"
		) {
			return;
		}
		const scrollRoot = topSentinel.closest(".overflow-y-auto");
		let isTopPassed = false;
		let isBottomReached = false;
		const updateStuck = () => {
			setIsStuck(isTopPassed && !isBottomReached);
		};
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					const rootTop = entry.rootBounds?.top ?? 0;
					if (entry.target === topSentinel) {
						isTopPassed =
							!entry.isIntersecting && entry.boundingClientRect.top < rootTop;
					} else if (entry.target === bottomSentinel) {
						isBottomReached =
							!entry.isIntersecting && entry.boundingClientRect.top <= rootTop;
					}
				}
				updateStuck();
			},
			{ root: scrollRoot, threshold: [0, 1] },
		);
		observer.observe(topSentinel);
		observer.observe(bottomSentinel);
		return () => observer.disconnect();
	}, []);

	useEffect(() => {
		if (prevExpandedRef.current && !isExpanded) {
			if (
				cardRef.current &&
				typeof cardRef.current.scrollIntoView === "function"
			) {
				cardRef.current.scrollIntoView({
					behavior: "smooth",
					block: "nearest",
				});
			}
		}
		prevExpandedRef.current = isExpanded;
	}, [isExpanded]);

	useEffect(() => {
		const el = contentRef.current;
		if (!el || isEditing) return;
		if (note.content && el.scrollHeight > 0) {
			setIsOverflowing(el.scrollHeight > COLLAPSE_THRESHOLD);
		}
	}, [note.content, isEditing]);

	const handleSave = async () => {
		if (isOverLimit || !editContent.trim() || isSaving) return;
		setIsSaving(true);
		try {
			if (onUpdate) await onUpdate(note.id, editContent);
			if (onUpdateType && editType !== note.note_type) {
				await onUpdateType(note.id, editType);
			}
			if (onUpdateScope && editScope !== note.scope) {
				await onUpdateScope(note.id, editScope);
			}
			setIsEditing(false);
		} catch {
			// エラー通知は親側ハンドラで行い、入力内容保護のため編集モードを維持する
		} finally {
			setIsSaving(false);
		}
	};

	const handleCancel = () => {
		setEditContent(note.content);
		setEditType((note.note_type as NoteType) || "info");
		setEditScope(note.scope || "draft");
		setIsEditing(false);
	};

	const handleBadgeClick = () => {
		if (onToggleResolved) {
			onToggleResolved(note.id);
		} else if (onUpdateType) {
			const types: NoteType[] = ["info", "alert", "idea"];
			const currentIndex = types.indexOf(
				(note.note_type as NoteType) || "info",
			);
			const nextType = types[(currentIndex + 1) % types.length];
			onUpdateType(note.id, nextType);
		}
	};

	const handleCopy = () => {
		navigator.clipboard.writeText(note.content);
		setIsCopied(true);
		toast(t("toast.copiedToClipboard"));
		setTimeout(() => setIsCopied(false), 2000);
	};

	const timeStr = note.created_at
		? new Date(note.created_at).toLocaleTimeString(
				toIntlLocale(i18n.language),
				{
					hour: "2-digit",
					minute: "2-digit",
				},
			)
		: "";

	return (
		/* 🚨最外殻: Sticky動作を保護するため、overflow-hidden を絶対指定しないこと */
		<div
			ref={cardRef}
			className={cn(
				"group cursor-default rounded-xl border border-base-border bg-base-bg relative flex flex-col transition-all hover:border-neutral-400 min-w-0 w-full overflow-clip",
				note.is_resolved && "opacity-60 bg-neutral-50/50",
			)}
		>
			<div
				ref={topSentinelRef}
				aria-hidden="true"
				className="absolute top-0 left-0 right-0 h-px pointer-events-none"
			/>
			<div
				ref={bottomSentinelRef}
				aria-hidden="true"
				className="absolute bottom-14 left-0 right-0 h-px pointer-events-none"
			/>
			{isEditing ? (
				<div className="space-y-3 flex flex-col flex-1 min-w-0 relative animate-fadeIn">
					<div
						className={cn(
							"sticky z-20 flex flex-col gap-0 shrink-0 select-none transition-all duration-200 px-3.5 py-2",
							isStuck
								? "top-1.5 mx-1.5 rounded-2xl border border-base-border shadow-2xs bg-base-bg/70 backdrop-blur-md"
								: "top-0 rounded-t-xl border-b border-base-border/60 bg-base-bg",
						)}
					>
						{isStuck && (
							<div
								aria-hidden="true"
								className="pointer-events-none absolute -top-2 -left-1.5 -right-1.5 h-3 bg-linear-to-b from-base-bg via-base-bg/80 to-transparent"
							/>
						)}
						<div className="flex items-center justify-between w-full min-h-[36px]">
							<span className="text-xs font-bold text-neutral-400 uppercase tracking-wider">
								{t("studio.editingNote")}
							</span>
							<div className="flex items-center gap-1.5">
								<Button
									type="button"
									onClick={handleCancel}
									disabled={isSaving}
									radius="full"
									size="xs"
									variant="ghost"
								>
									<X aria-hidden="true" className="w-3.5 h-3.5" />
									{t("common.cancel")}
								</Button>
								<Button
									type="button"
									onClick={() => void handleSave()}
									disabled={isOverLimit || !editContent.trim() || isSaving}
									radius="full"
									size="xs"
									variant="default"
								>
									<Check aria-hidden="true" className="w-3.5 h-3.5" />
									{t("common.save")}
								</Button>
							</div>
						</div>

						<div className="flex items-center justify-between w-full pt-2 border-t border-base-border/30">
							{!hideScopeSelect ? (
								<div className="relative flex items-center shrink-0 px-3 py-1 bg-base-surface rounded-full border border-base-border/50">
									<select
										value={editScope}
										onChange={(e) => setEditScope(e.target.value as NoteScope)}
										className="cursor-pointer appearance-none bg-transparent pr-4 py-0 text-xs font-bold text-neutral-800 focus:outline-none select-none border-none ring-0 focus:ring-0"
									>
										<option value="draft">{t("studio.draftNote")}</option>
										<option value="exact">{t("studio.pageNote")}</option>
										<option value="domain">{t("studio.domainNote")}</option>
										<option value="inbox">{t("studio.inboxNote")}</option>
									</select>
									<div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-neutral-400 text-[9px] select-none">
										▼
									</div>
								</div>
							) : (
								<div />
							)}

							<div className="flex p-0.5 rounded-full bg-base-surface border border-base-border/50 shrink-0">
								<FilterBadge
									isActive={editType === "info"}
									onClick={() => setEditType("info")}
									className="px-2 py-0.5 text-[10px] uppercase"
								>
									{t("notes.typeInfo")}
								</FilterBadge>
								<FilterBadge
									isActive={editType === "alert"}
									onClick={() => setEditType("alert")}
									className="px-2 py-0.5 text-[10px] uppercase"
								>
									{t("notes.typeAlert")}
								</FilterBadge>
								<FilterBadge
									isActive={editType === "idea"}
									onClick={() => setEditType("idea")}
									className="px-2 py-0.5 text-[10px] uppercase"
								>
									{t("notes.typeIdea")}
								</FilterBadge>
							</div>
						</div>
					</div>

					<div className="flex-1 min-w-0 w-full px-3.5 pt-1">
						<TextareaAutosize
							autoFocus
							value={editContent}
							onChange={(e) => setEditContent(e.target.value)}
							onKeyDown={(e) => {
								if (e.nativeEvent.isComposing) return;
								if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
									e.preventDefault();
									if (editContent.trim() && !isOverLimit) {
										void handleSave();
									}
								} else {
									onKeyDown(e);
								}
							}}
							onPaste={onPaste}
							className="w-full border border-base-border rounded-xl p-2.5 text-base md:text-sm bg-base-bg text-neutral-800 antialiased font-mono leading-relaxed focus:outline-none focus:ring-0 resize-none"
							placeholder={t("studio.editNotePlaceholder")}
						/>
					</div>

					<div className="flex items-center justify-end px-3.5 pb-3 text-[10px] font-mono font-bold">
						<span
							className={cn(
								isOverLimit ? "text-note-alert" : "text-neutral-400",
							)}
						>
							{charCount.toLocaleString()} / {maxNoteLength.toLocaleString()}
						</span>
					</div>
				</div>
			) : (
				<div className="flex flex-col flex-1 min-w-0">
					{/* Sticky Header: 親スクロールコンテナに対して確実に吸着動作 */}
					<div
						className={cn(
							"sticky z-20 flex flex-col gap-0 select-none transition-all duration-200",
							isStuck
								? "top-1.5 mx-1.5 rounded-full border border-base-border shadow-2xs bg-base-bg/70 backdrop-blur-md px-3 py-1.5"
								: "top-0 rounded-t-xl border-b border-base-border/60 bg-base-bg px-3.5 pt-3 pb-2",
						)}
					>
						{isStuck && (
							<div
								aria-hidden="true"
								className="pointer-events-none absolute -top-2 -left-1.5 -right-1.5 h-3 bg-linear-to-b from-base-bg via-base-bg/80 to-transparent"
							/>
						)}
						<div className="flex items-center justify-between w-full min-h-[32px] gap-2">
							<div className="flex items-center gap-1.5 min-w-0">
								{dragHandleProps && (
									<div
										{...dragHandleProps}
										className="cursor-grab active:cursor-grabbing p-0.5 text-neutral-300 hover:text-neutral-600 rounded touch-none shrink-0"
										title={t("studio.dragToReorder")}
									>
										<GripVertical aria-hidden="true" className="w-4 h-4" />
									</div>
								)}
								{isDraft ? (
									<span className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide bg-neutral-100 text-neutral-600 shrink-0">
										{t("studio.draftLabel")}
									</span>
								) : (
									<NoteStatusBadge
										type={note.note_type || "info"}
										isResolved={note.is_resolved}
										onClick={
											onToggleResolved || onUpdateType
												? handleBadgeClick
												: undefined
										}
									/>
								)}
								<span className="text-[10px] font-mono text-neutral-400 font-bold truncate">
									{showTimeOnly
										? timeStr
										: note.created_at
											? note.created_at.split("T")[0]
											: ""}
								</span>
							</div>

							<div className="flex items-center gap-1 shrink-0 opacity-100 pointer-fine:opacity-0 group-hover-safe:opacity-100 transition-opacity">
								{rightAction}
								{onInsert && (
									<Button
										type="button"
										onClick={() => onInsert(note.content)}
										radius="full"
										size="icon-sm"
										variant="ghost"
										title={t("studio.insertToEditor")}
									>
										<ArrowLeft aria-hidden="true" className="w-3.5 h-3.5" />
									</Button>
								)}
								{openHref && (
									<CustomLink
										href={openHref}
										variant="ghost"
										size="icon-sm"
										radius="full"
										title={openLabel || t("studio.openNote")}
										aria-label={openLabel || t("studio.openNote")}
									>
										<ArrowRight aria-hidden="true" className="w-3.5 h-3.5" />
									</CustomLink>
								)}
								{onUpdate && (
									<Button
										type="button"
										onClick={() => {
											setEditContent(note.content);
											setEditType((note.note_type as NoteType) || "info");
											setEditScope(note.scope || "draft");
											setIsEditing(true);
										}}
										radius="full"
										size="icon-sm"
										variant="ghost"
										title={t("studio.editNote")}
									>
										<Pencil aria-hidden="true" className="w-3.5 h-3.5" />
									</Button>
								)}
								<Button
									type="button"
									onClick={handleCopy}
									radius="full"
									size="icon-sm"
									variant="ghost"
									title={t("studio.copyNote")}
								>
									{isCopied ? (
										<Check
											aria-hidden="true"
											className="w-3.5 h-3.5 text-emerald-500"
										/>
									) : (
										<Copy aria-hidden="true" className="w-3.5 h-3.5" />
									)}
								</Button>
								{onDelete && (
									<Button
										type="button"
										onClick={() => onDelete(note.id)}
										radius="full"
										size="icon-sm"
										variant="ghost"
										title={t("notes.deleteNote")}
										className="hover-safe:text-red-500 hover-safe:bg-red-50"
									>
										<Trash2 aria-hidden="true" className="w-3.5 h-3.5" />
									</Button>
								)}
							</div>
						</div>

						{/* Sticky Show less button floating below header */}
						{isOverflowing && isExpanded && (
							<div className="absolute top-11 left-1/2 -translate-x-1/2 z-20 pointer-events-auto">
								<button
									type="button"
									onClick={(e) => {
										e.stopPropagation();
										setIsExpanded(false);
									}}
									className="cursor-pointer text-[10px] font-bold text-neutral-500 hover:text-action hover:bg-base-surface px-2.5 py-1 rounded-full flex items-center gap-1 transition-all border border-base-border/50 bg-base-bg/90 shadow-sm"
								>
									<ChevronDown
										aria-hidden="true"
										className="w-3.5 h-3.5 shrink-0 rotate-180"
									/>
									<span>{t("studio.showLess")}</span>
								</button>
							</div>
						)}
					</div>

					{/* Content Area: 本文直近で横膨張を防止（min-w-0 w-full break-words） */}
					<div
						className={cn(
							"px-3.5 flex-1 min-w-0 w-full overflow-hidden",
							isOverflowing && isExpanded ? "pt-7 pb-2.5" : "py-2.5",
						)}
					>
						<div
							className={cn(
								"relative w-full min-w-0",
								isCollapsed && "max-h-40 overflow-hidden pb-8",
							)}
						>
							<div
								ref={contentRef}
								className={cn(
									"text-sm leading-relaxed min-w-0 w-full break-words [overflow-wrap:anywhere]",
									note.is_resolved
										? "line-through text-neutral-400"
										: "text-neutral-700 group-hover:text-neutral-900",
								)}
							>
								<MemoizedMarkdown content={note.content} />
							</div>

							{isCollapsed && (
								<>
									<div className="absolute bottom-0 left-0 w-full h-16 bg-gradient-to-t from-base-bg via-base-bg/80 to-transparent pointer-events-none" />
									<div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20">
										<button
											type="button"
											onClick={(e) => {
												e.stopPropagation();
												setIsExpanded(true);
											}}
											className="cursor-pointer text-[10px] font-bold text-neutral-500 hover:text-action bg-base-bg hover:bg-base-surface px-2.5 py-1 rounded-full shadow-sm flex items-center gap-1 transition-colors border border-base-border"
										>
											<ChevronDown
												aria-hidden="true"
												className="w-3.5 h-3.5 shrink-0"
											/>
											<span>{t("studio.readMore")}</span>
										</button>
									</div>
								</>
							)}
						</div>
					</div>
				</div>
			)}

			{note.url_pattern && !note.url_pattern.startsWith("sitecue://") && (
				<p className="px-3.5 pb-2 text-[10px] text-neutral-400 truncate">
					{note.url_pattern}
				</p>
			)}
		</div>
	);
}

function arePropsEqual(prevProps: NoteCardProps, nextProps: NoteCardProps) {
	const prevNote = prevProps.note;
	const nextNote = nextProps.note;

	const isNoteEqual =
		prevNote === nextNote ||
		(prevNote.id === nextNote.id &&
			prevNote.content === nextNote.content &&
			prevNote.is_expanded === nextNote.is_expanded &&
			prevNote.is_favorite === nextNote.is_favorite &&
			prevNote.is_pinned === nextNote.is_pinned &&
			prevNote.is_resolved === nextNote.is_resolved &&
			prevNote.note_type === nextNote.note_type &&
			prevNote.scope === nextNote.scope);

	return (
		isNoteEqual &&
		prevProps.showTimeOnly === nextProps.showTimeOnly &&
		prevProps.isDraft === nextProps.isDraft &&
		prevProps.hideScopeSelect === nextProps.hideScopeSelect &&
		prevProps.onUpdate === nextProps.onUpdate &&
		prevProps.onUpdateType === nextProps.onUpdateType &&
		prevProps.onUpdateScope === nextProps.onUpdateScope &&
		prevProps.onToggleResolved === nextProps.onToggleResolved &&
		prevProps.onDelete === nextProps.onDelete &&
		prevProps.onInsert === nextProps.onInsert &&
		prevProps.dragHandleProps === nextProps.dragHandleProps &&
		prevProps.openHref === nextProps.openHref &&
		prevProps.openLabel === nextProps.openLabel
	);
}

export const NoteCard = memo(NoteCardBase, arePropsEqual);
export default NoteCard;
