"use client";

import {
	closestCenter,
	DndContext,
	type DragEndEvent,
	PointerSensor,
	useSensor,
	useSensors,
} from "@dnd-kit/core";
import {
	arrayMove,
	SortableContext,
	useSortable,
	verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { extractTags, type Note, type NoteType } from "@sitecue/shared";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
	formatDraftWithReviewNotes,
	formatNotesAsJson,
	formatNotesAsText,
} from "@/lib/noteExport";
import NoteCard from "./NoteCard";
import ReviewAiActionBar from "./ReviewAiActionBar";
import ReviewFilterBar from "./ReviewFilterBar";
import ReviewNoteInput from "./ReviewNoteInput";

interface StudioReviewPaneProps {
	reviewNotes: Note[];
	isLoadingReview: boolean;
	draftTitle?: string;
	draftContent?: string;
	onAddNote: (content: string, type: NoteType) => Promise<void>;
	onUpdateNote: (id: string, content: string) => void;
	onUpdateNoteType?: (id: string, noteType: NoteType) => void;
	onToggleNoteResolved?: (id: string) => void;
	onDeleteNote: (id: string) => void;
	onDeleteAllNotes: () => void;
	onReorderNotes: (newOrder: Note[]) => void;
	onInsertToEditor: (content: string) => void;
	onWeave: () => void;
	isWeaving: boolean;
	onGenerateReview: () => Promise<void>;
	isGeneratingReview: boolean;
}

export default function StudioReviewPane({
	reviewNotes,
	isLoadingReview,
	draftTitle = "",
	draftContent = "",
	onAddNote,
	onUpdateNote,
	onUpdateNoteType,
	onToggleNoteResolved,
	onDeleteNote,
	onDeleteAllNotes,
	onReorderNotes,
	onInsertToEditor,
	onWeave,
	isWeaving,
	onGenerateReview,
	isGeneratingReview,
}: StudioReviewPaneProps) {
	const { t } = useTranslation();
	const [filterType, setFilterType] = useState<"all" | NoteType>("all");
	const [showResolved, setShowResolved] = useState(false);
	const [searchQuery, setSearchQuery] = useState("");
	const [selectedTag, setSelectedTag] = useState<string | null>(null);
	const [isInputOpen, setIsInputOpen] = useState(false);

	const rawFilterState = useMemo(
		() => ({ filterType, showResolved, searchQuery, selectedTag }),
		[filterType, showResolved, searchQuery, selectedTag],
	);
	const deferredFilter = useDeferredValue(rawFilterState);

	const hasActiveFilter =
		filterType !== "all" ||
		showResolved ||
		searchQuery.trim().length > 0 ||
		selectedTag !== null;

	const isDndDisabled =
		filterType !== "all" ||
		searchQuery.trim().length > 0 ||
		selectedTag !== null;

	const handleResetFilters = () => {
		setFilterType("all");
		setShowResolved(false);
		setSearchQuery("");
		setSelectedTag(null);
	};

	const filteredWithoutTag = useMemo(() => {
		const q = deferredFilter.searchQuery.trim().toLowerCase();
		return reviewNotes.filter((note) => {
			if (!deferredFilter.showResolved && note.is_resolved) return false;
			if (
				deferredFilter.filterType !== "all" &&
				(note.note_type || "info") !== deferredFilter.filterType
			) {
				return false;
			}
			if (q) {
				const contentMatch = (note.content || "").toLowerCase().includes(q);
				const noteTags = extractTags(note.content);
				const tagMatch = noteTags.some((tag) => tag.toLowerCase().includes(q));
				if (!contentMatch && !tagMatch) return false;
			}
			return true;
		});
	}, [reviewNotes, deferredFilter]);

	const availableTags = useMemo(() => {
		const tagSet = new Set<string>();
		for (const note of filteredWithoutTag) {
			for (const tag of extractTags(note.content)) {
				tagSet.add(tag);
			}
		}
		return Array.from(tagSet).sort();
	}, [filteredWithoutTag]);

	useEffect(() => {
		if (selectedTag && !availableTags.includes(selectedTag)) {
			setSelectedTag(null);
		}
	}, [availableTags, selectedTag]);

	const filteredReviewNotes = useMemo(() => {
		if (!deferredFilter.selectedTag) return filteredWithoutTag;
		return filteredWithoutTag.filter((note) =>
			extractTags(note.content).includes(deferredFilter.selectedTag as string),
		);
	}, [filteredWithoutTag, deferredFilter.selectedTag]);

	const hasActiveReviewNotes = useMemo(
		() => reviewNotes.some((n) => !n.is_resolved),
		[reviewNotes],
	);

	const sensors = useSensors(
		useSensor(PointerSensor, {
			activationConstraint: {
				distance: 5,
			},
		}),
	);

	const handleDragEnd = (event: DragEndEvent) => {
		if (isDndDisabled) return;
		const { active, over } = event;
		if (!over || active.id === over.id) return;
		const oldIndex = filteredReviewNotes.findIndex(
			(item) => item.id === active.id,
		);
		const newIndex = filteredReviewNotes.findIndex(
			(item) => item.id === over.id,
		);
		if (oldIndex === -1 || newIndex === -1) return;
		const reorderedVisible = arrayMove(filteredReviewNotes, oldIndex, newIndex);
		if (showResolved) {
			onReorderNotes(reorderedVisible);
		} else {
			const hiddenResolved = reviewNotes.filter((n) => n.is_resolved);
			onReorderNotes([...reorderedVisible, ...hiddenResolved]);
		}
	};

	const handleCopyAsText = async () => {
		await navigator.clipboard.writeText(formatNotesAsText(filteredReviewNotes));
		toast(t("toast.copiedToClipboard"));
	};

	const handleCopyAsJson = async () => {
		await navigator.clipboard.writeText(formatNotesAsJson(filteredReviewNotes));
		toast(t("toast.copiedToClipboard"));
	};

	const handleCopyWithDraft = async () => {
		await navigator.clipboard.writeText(
			formatDraftWithReviewNotes(draftTitle, draftContent, filteredReviewNotes),
		);
		toast(t("toast.copiedToClipboard"));
	};

	const handleInsertAll = () => {
		if (filteredReviewNotes.length === 0) return;
		const combined = filteredReviewNotes
			.map((n) => n.content || "")
			.filter(Boolean)
			.join("\n\n");
		if (combined) {
			onInsertToEditor(combined);
		}
	};

	const canCopyWithDraft =
		draftTitle.trim().length > 0 ||
		draftContent.trim().length > 0 ||
		filteredReviewNotes.length > 0;

	return (
		<div className="relative flex h-full flex-col bg-base-surface/40 overflow-hidden min-w-0 w-full">
			{/* 1. 上部 3 カラムアクションバー ＆ 折りたたみフィルタ */}
			<ReviewFilterBar
				filterType={filterType}
				onFilterTypeChange={setFilterType}
				showResolved={showResolved}
				onShowResolvedChange={setShowResolved}
				searchQuery={searchQuery}
				onSearchQueryChange={setSearchQuery}
				selectedTag={selectedTag}
				onSelectedTagChange={setSelectedTag}
				availableTags={availableTags}
				hasActiveFilter={hasActiveFilter}
				onResetFilters={handleResetFilters}
				onOpenAddInput={() => setIsInputOpen(true)}
				filteredCount={filteredReviewNotes.length}
				canCopyWithDraft={canCopyWithDraft}
				onCopyAsText={handleCopyAsText}
				onCopyAsJson={handleCopyAsJson}
				onCopyWithDraft={handleCopyWithDraft}
				onInsertAll={handleInsertAll}
			/>

			{/* 2. Review Notes リスト（Phase 1 スティッキーヘッダー準拠: px-4 pb-4 ＋ 内側 pt-4） */}
			<div className="flex-1 overflow-y-auto px-4 pb-4 min-h-0 w-full min-w-0">
				<div className="flex justify-between items-center pt-4 mb-3">
					<span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
						{t("studio.reviewNotesCount", {
							count: filteredReviewNotes.length,
						})}
						{filteredReviewNotes.length !== reviewNotes.length && (
							<span className="ml-1 opacity-60">/ {reviewNotes.length}</span>
						)}
					</span>
					{reviewNotes.length > 0 && (
						<AlertDialog>
							<AlertDialogTrigger
								render={
									<Button
										variant="ghost"
										size="sm"
										className="text-note-alert hover-safe:bg-note-alert/10 hover-safe:text-note-alert h-6 px-2 text-xs font-bold uppercase"
									>
										{t("studio.deleteAll")}
									</Button>
								}
							/>
							<AlertDialogContent>
								<AlertDialogHeader>
									<AlertDialogTitle>
										{t("studio.deleteAllTitle")}
									</AlertDialogTitle>
									<AlertDialogDescription>
										{t("studio.deleteAllDesc")}
									</AlertDialogDescription>
								</AlertDialogHeader>
								<AlertDialogFooter>
									<AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
									<AlertDialogAction
										onClick={onDeleteAllNotes}
										className="bg-note-alert hover-safe:bg-note-alert/90 text-action-text font-bold"
									>
										{t("common.delete")}
									</AlertDialogAction>
								</AlertDialogFooter>
							</AlertDialogContent>
						</AlertDialog>
					)}
				</div>

				<div className="grid grid-cols-[minmax(0,1fr)] gap-3 w-full min-w-0">
					{isLoadingReview ? (
						["skel-1", "skel-2", "skel-3"].map((skelKey) => (
							<div
								key={skelKey}
								className="h-24 animate-pulse rounded-xl border border-base-border/60 bg-base-surface"
							/>
						))
					) : reviewNotes.length === 0 ? (
						<div className="flex h-40 flex-col items-center justify-center rounded-xl border border-dashed border-base-border px-4 py-8 text-center text-muted-foreground">
							<p className="text-sm font-medium">{t("studio.noReviewNotes")}</p>
							<p className="mt-1 text-[10px]">
								{t("studio.noReviewNotesHint")}
							</p>
						</div>
					) : filteredReviewNotes.length === 0 ? (
						<div className="flex h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-base-border px-4 py-8 text-center text-muted-foreground">
							<p className="text-sm font-medium">
								{t("studio.noMatchingReviewNotes")}
							</p>
							{hasActiveFilter ? (
								<Button
									type="button"
									variant="outline"
									size="xs"
									onClick={handleResetFilters}
								>
									{t("studio.resetFilter")}
								</Button>
							) : (
								<Button
									type="button"
									variant="outline"
									size="xs"
									onClick={() => setShowResolved(true)}
								>
									{t("studio.showResolved")}
								</Button>
							)}
						</div>
					) : (
						<DndContext
							id="studio-review-dnd"
							sensors={sensors}
							collisionDetection={closestCenter}
							onDragEnd={handleDragEnd}
						>
							<SortableContext
								items={filteredReviewNotes.map((n) => n.id)}
								strategy={verticalListSortingStrategy}
							>
								<div className="grid grid-cols-[minmax(0,1fr)] gap-3 w-full min-w-0">
									{filteredReviewNotes.map((note) => (
										<SortableNoteCard
											key={note.id}
											note={note}
											isDndDisabled={isDndDisabled}
											onUpdate={onUpdateNote}
											onUpdateType={onUpdateNoteType}
											onToggleResolved={onToggleNoteResolved}
											onDelete={onDeleteNote}
											onInsert={onInsertToEditor}
										/>
									))}
								</div>
							</SortableContext>
						</DndContext>
					)}
				</div>
			</div>

			{/* 3. 下部 AI 専用エリア（未解決ノート件数による動的アニメーション切替） */}
			<ReviewAiActionBar
				hasActiveReviewNotes={hasActiveReviewNotes}
				onGenerateReview={onGenerateReview}
				isGeneratingReview={isGeneratingReview}
				onWeave={onWeave}
				isWeaving={isWeaving}
			/>

			{/* 4. 新規レビューノート追加ローカルオーバーレイ（モーダル多重起動防止） */}
			{isInputOpen && (
				<>
					<button
						type="button"
						aria-label={t("studio.closeInput")}
						onClick={() => setIsInputOpen(false)}
						className="absolute inset-0 bg-black/20 backdrop-blur-[1px] z-40 transition-opacity duration-200 cursor-default"
					/>
					<div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[92%] max-w-md z-50 animate-in fade-in zoom-in-95 duration-200">
						<ReviewNoteInput
							initialType={filterType}
							onSubmit={onAddNote}
							onClose={() => setIsInputOpen(false)}
						/>
					</div>
				</>
			)}
		</div>
	);
}

function SortableNoteCard({
	note,
	isDndDisabled,
	onUpdate,
	onUpdateType,
	onToggleResolved,
	onDelete,
	onInsert,
}: {
	note: Note;
	isDndDisabled: boolean;
	onUpdate: (id: string, content: string) => void;
	onUpdateType?: (id: string, noteType: NoteType) => void;
	onToggleResolved?: (id: string) => void;
	onDelete: (id: string) => void;
	onInsert: (content: string) => void;
}) {
	const {
		setNodeRef,
		transform,
		transition,
		isDragging,
		attributes,
		listeners,
	} = useSortable({
		id: note.id,
		disabled: isDndDisabled,
	});
	const style = {
		transform: CSS.Translate.toString(transform),
		transition,
		zIndex: isDragging ? 50 : undefined,
		position: "relative" as const,
	};
	return (
		<div ref={setNodeRef} style={style} className="min-w-0 w-full">
			<NoteCard
				note={note}
				onUpdate={onUpdate}
				onUpdateType={onUpdateType}
				onToggleResolved={onToggleResolved}
				onDelete={onDelete}
				onInsert={onInsert}
				hideScopeSelect={true}
				dragHandleProps={
					isDndDisabled ? undefined : { ...attributes, ...listeners }
				}
			/>
		</div>
	);
}
