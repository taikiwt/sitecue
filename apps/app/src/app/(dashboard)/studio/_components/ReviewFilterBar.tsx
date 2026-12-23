"use client";

import type { NoteType } from "@sitecue/shared";
import {
	AlertTriangle,
	ArrowLeftToLine,
	Check,
	CheckSquare,
	Copy,
	FileJson,
	Files,
	FileText,
	FilterX,
	Info,
	Lightbulb,
	Plus,
	Search,
	SlidersHorizontal,
	X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface ReviewFilterBarProps {
	filterType: "all" | NoteType;
	onFilterTypeChange: (type: "all" | NoteType) => void;
	showResolved: boolean;
	onShowResolvedChange: (show: boolean) => void;
	searchQuery: string;
	onSearchQueryChange: (query: string) => void;
	selectedTag: string | null;
	onSelectedTagChange: (tag: string | null) => void;
	availableTags: string[];
	hasActiveFilter: boolean;
	onResetFilters: () => void;
	onOpenAddInput: () => void;
	filteredCount: number;
	canCopyWithDraft: boolean;
	onCopyAsText: () => Promise<void>;
	onCopyAsJson: () => Promise<void>;
	onCopyWithDraft: () => Promise<void>;
	onInsertAll: () => void;
}

export default function ReviewFilterBar({
	filterType,
	onFilterTypeChange,
	showResolved,
	onShowResolvedChange,
	searchQuery,
	onSearchQueryChange,
	selectedTag,
	onSelectedTagChange,
	availableTags,
	hasActiveFilter,
	onResetFilters,
	onOpenAddInput,
	filteredCount,
	canCopyWithDraft,
	onCopyAsText,
	onCopyAsJson,
	onCopyWithDraft,
	onInsertAll,
}: ReviewFilterBarProps) {
	const { t } = useTranslation();
	const [isFilterOpen, setIsFilterOpen] = useState(false);
	const [isBulkMenuOpen, setIsBulkMenuOpen] = useState(false);
	const [copiedAction, setCopiedAction] = useState<
		"text" | "json" | "withDraft" | null
	>(null);
	const searchInputRef = useRef<HTMLInputElement>(null);
	const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		return () => {
			if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
		};
	}, []);

	const triggerCopy = async (
		kind: "text" | "json" | "withDraft",
		action: () => Promise<void>,
	) => {
		await action();
		setCopiedAction(kind);
		if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
		copyTimerRef.current = setTimeout(() => {
			setCopiedAction(null);
			setIsBulkMenuOpen(false);
		}, 1000);
	};

	return (
		<div className="shrink-0 border-b border-base-border bg-base-surface px-3 py-2 flex flex-col gap-2 z-20 w-full min-w-0">
			{/* 1段目: 3カラム中央集権アクションバー */}
			<div className="grid grid-cols-3 items-center gap-2">
				{/* 左カラム: フィルタトグル ＆ リセット */}
				<div className="flex items-center justify-start gap-1.5 min-w-0">
					<button
						type="button"
						onClick={() => setIsFilterOpen((prev) => !prev)}
						aria-expanded={isFilterOpen}
						aria-label={t("studio.toggleFilters")}
						title={t("studio.toggleFilters")}
						className={cn(
							"relative cursor-pointer flex items-center justify-center size-7 p-0 rounded-full transition-colors shrink-0",
							isFilterOpen || hasActiveFilter
								? "bg-action text-action-text shadow-xs"
								: "bg-base-bg border border-base-border/70 text-muted-foreground hover-safe:bg-muted hover-safe:text-action",
						)}
					>
						<SlidersHorizontal className="size-3.5" aria-hidden="true" />
						{hasActiveFilter && !isFilterOpen && (
							<span
								className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-note-info ring-2 ring-base-surface"
								aria-hidden="true"
							/>
						)}
					</button>
					{hasActiveFilter && (
						<button
							type="button"
							onClick={onResetFilters}
							title={t("studio.resetFilterTooltip")}
							className="cursor-pointer h-7 px-2.5 rounded-full text-xs font-medium inline-flex items-center gap-1 bg-base-bg border border-base-border/70 text-muted-foreground hover-safe:bg-muted hover-safe:text-action transition-colors shrink-0"
						>
							<FilterX className="size-3.5 shrink-0" aria-hidden="true" />
							<span>{t("studio.resetFilter")}</span>
						</button>
					)}
				</div>

				{/* 中央カラム: 丸い ＋ ボタン */}
				<div className="flex justify-center">
					<button
						type="button"
						onClick={onOpenAddInput}
						aria-label={t("studio.addNotes")}
						title={t("studio.addNotes")}
						className="cursor-pointer size-9 p-0 rounded-full bg-action text-action-text shadow-md hover-safe:bg-action-hover transition-transform hover-safe:scale-105 active:scale-95 flex items-center justify-center"
					>
						<Plus className="size-4" aria-hidden="true" />
					</button>
				</div>

				{/* 右カラム: 一括コピー＆一括挿入メニュー */}
				<div className="flex justify-end">
					<Popover open={isBulkMenuOpen} onOpenChange={setIsBulkMenuOpen}>
						<PopoverTrigger
							render={
								<button
									type="button"
									aria-label={t("studio.bulkActions")}
									title={t("studio.bulkActions")}
									className={cn(
										"cursor-pointer flex items-center justify-center size-7 p-0 rounded-full transition-colors shrink-0",
										copiedAction !== null
											? "text-note-info bg-note-info/10"
											: isBulkMenuOpen
												? "bg-action text-action-text"
												: "bg-base-bg border border-base-border/70 text-muted-foreground hover-safe:bg-muted hover-safe:text-action",
									)}
								>
									{copiedAction !== null ? (
										<Check className="size-3.5" aria-hidden="true" />
									) : (
										<Copy className="size-3.5" aria-hidden="true" />
									)}
								</button>
							}
						/>
						<PopoverContent align="end" className="w-56 p-2">
							<div className="flex flex-col gap-1">
								<Button
									type="button"
									variant="ghost"
									size="sm"
									disabled={filteredCount === 0}
									onClick={() => void triggerCopy("text", onCopyAsText)}
									className="w-full justify-start gap-2 px-2 py-1.5 font-medium text-muted-foreground hover-safe:text-action"
								>
									{copiedAction === "text" ? (
										<Check
											className="size-3.5 text-note-info"
											aria-hidden="true"
										/>
									) : (
										<FileText className="size-3.5" aria-hidden="true" />
									)}
									<span>
										{copiedAction === "text"
											? t("common.copied")
											: t("notes.asText")}
									</span>
								</Button>
								<Button
									type="button"
									variant="ghost"
									size="sm"
									disabled={filteredCount === 0}
									onClick={() => void triggerCopy("json", onCopyAsJson)}
									className="w-full justify-start gap-2 px-2 py-1.5 font-medium text-muted-foreground hover-safe:text-action"
								>
									{copiedAction === "json" ? (
										<Check
											className="size-3.5 text-note-info"
											aria-hidden="true"
										/>
									) : (
										<FileJson className="size-3.5" aria-hidden="true" />
									)}
									<span>
										{copiedAction === "json"
											? t("common.copied")
											: t("notes.asJson")}
									</span>
								</Button>
								<Button
									type="button"
									variant="ghost"
									size="sm"
									disabled={!canCopyWithDraft}
									onClick={() => void triggerCopy("withDraft", onCopyWithDraft)}
									className="w-full justify-start gap-2 px-2 py-1.5 font-medium text-muted-foreground hover-safe:text-action"
								>
									{copiedAction === "withDraft" ? (
										<Check
											className="size-3.5 text-note-info"
											aria-hidden="true"
										/>
									) : (
										<Files className="size-3.5" aria-hidden="true" />
									)}
									<span>
										{copiedAction === "withDraft"
											? t("common.copied")
											: t("studio.copyWithDraft")}
									</span>
								</Button>
							</div>
							<div className="mt-1.5 pt-1.5 border-t border-base-border/60 flex flex-col gap-1">
								<Button
									type="button"
									variant="ghost"
									size="sm"
									disabled={filteredCount === 0}
									onClick={() => {
										onInsertAll();
										setIsBulkMenuOpen(false);
									}}
									className="w-full justify-start gap-2 px-2 py-1.5 font-medium text-muted-foreground hover-safe:text-action"
								>
									<ArrowLeftToLine className="size-3.5" aria-hidden="true" />
									<span>{t("studio.insertAllToEditor")}</span>
								</Button>
							</div>
						</PopoverContent>
					</Popover>
				</div>
			</div>

			{/* 2段目以降: 折りたたみ式フィルタ＆検索パネル */}
			{isFilterOpen && (
				<div className="flex flex-col gap-2 pt-1 animate-fadeIn">
					<div className="flex items-center justify-between gap-2 w-full">
						{/* 種別フィルタ */}
						<div className="flex items-center bg-base-bg p-0.5 rounded-full border border-base-border/60 shrink-0">
							<button
								type="button"
								onClick={() => onFilterTypeChange("all")}
								className={cn(
									"cursor-pointer py-1 px-2.5 rounded-full text-xs font-medium transition-colors",
									filterType === "all"
										? "bg-action text-action-text shadow-xs"
										: "text-muted-foreground hover-safe:text-action hover-safe:bg-muted",
								)}
							>
								{t("common.all")}
							</button>
							<button
								type="button"
								onClick={() => onFilterTypeChange("info")}
								title={t("notes.typeInfo")}
								aria-label={t("notes.typeInfo")}
								className={cn(
									"cursor-pointer flex items-center justify-center rounded-full size-7 p-0 transition-colors",
									filterType === "info"
										? "bg-note-info text-action-text shadow-xs"
										: "text-muted-foreground hover-safe:text-note-info hover-safe:bg-muted",
								)}
							>
								<Info className="size-3.5" aria-hidden="true" />
							</button>
							<button
								type="button"
								onClick={() => onFilterTypeChange("alert")}
								title={t("notes.typeAlert")}
								aria-label={t("notes.typeAlert")}
								className={cn(
									"cursor-pointer flex items-center justify-center rounded-full size-7 p-0 transition-colors",
									filterType === "alert"
										? "bg-note-alert text-action-text shadow-xs"
										: "text-muted-foreground hover-safe:text-note-alert hover-safe:bg-muted",
								)}
							>
								<AlertTriangle className="size-3.5" aria-hidden="true" />
							</button>
							<button
								type="button"
								onClick={() => onFilterTypeChange("idea")}
								title={t("notes.typeIdea")}
								aria-label={t("notes.typeIdea")}
								className={cn(
									"cursor-pointer flex items-center justify-center rounded-full size-7 p-0 transition-colors",
									filterType === "idea"
										? "bg-note-idea text-action-text shadow-xs"
										: "text-muted-foreground hover-safe:text-note-idea hover-safe:bg-muted",
								)}
							>
								<Lightbulb className="size-3.5" aria-hidden="true" />
							</button>
						</div>

						{/* キーワード検索 ＋ 完了済みトグル */}
						<div className="flex items-center gap-1.5 flex-1 justify-end min-w-0">
							<div className="relative flex items-center bg-base-bg border border-base-border/60 rounded-full px-2.5 h-7 flex-1 min-w-0">
								<Search
									className="size-3.5 text-muted-foreground shrink-0"
									aria-hidden="true"
								/>
								<input
									ref={searchInputRef}
									type="text"
									value={searchQuery}
									onChange={(e) => onSearchQueryChange(e.target.value)}
									placeholder={t("studio.searchReviewNotesPlaceholder")}
									className="w-full min-w-0 text-base md:text-xs pl-1.5 pr-5 bg-transparent border-none focus:outline-none placeholder:text-muted-foreground text-action h-full"
								/>
								{searchQuery && (
									<button
										type="button"
										onMouseDown={(e) => e.preventDefault()}
										onClick={() => {
											onSearchQueryChange("");
											searchInputRef.current?.focus();
										}}
										aria-label={t("common.clearSearch")}
										title={t("common.clearSearch")}
										className="absolute right-1 cursor-pointer p-1 text-muted-foreground hover-safe:text-action transition-colors shrink-0"
									>
										<X className="size-3" aria-hidden="true" />
									</button>
								)}
							</div>

							<button
								type="button"
								onClick={() => onShowResolvedChange(!showResolved)}
								aria-pressed={showResolved}
								aria-label={t("studio.showResolved")}
								title={t("studio.showResolved")}
								className={cn(
									"cursor-pointer flex items-center justify-center size-7 p-0 rounded-full border transition-colors shrink-0",
									showResolved
										? "bg-action border-action text-action-text"
										: "bg-base-bg border-base-border text-muted-foreground hover-safe:bg-muted hover-safe:text-action",
								)}
							>
								<CheckSquare className="size-3.5" aria-hidden="true" />
							</button>
						</div>
					</div>

					{/* #タグ ピル（タグが存在するときのみ表示） */}
					{availableTags.length > 0 && (
						<div className="relative w-full min-w-0 shrink-0 overflow-hidden">
							<div className="flex items-center gap-1.5 overflow-x-auto pb-1 pr-10">
								{availableTags.map((tag) => (
									<button
										key={tag}
										type="button"
										onClick={() =>
											onSelectedTagChange(selectedTag === tag ? null : tag)
										}
										className={cn(
											"cursor-pointer whitespace-nowrap px-2 py-0.5 rounded-full text-[10px] font-medium border transition-colors",
											selectedTag === tag
												? "bg-action text-action-text border-action"
												: "bg-base-bg text-muted-foreground border-base-border hover-safe:bg-muted hover-safe:text-action",
										)}
									>
										#{tag}
									</button>
								))}
							</div>
							<div
								className="absolute right-0 top-0 bottom-1 w-10 bg-linear-to-r from-transparent to-base-surface pointer-events-none"
								aria-hidden="true"
							/>
						</div>
					)}
				</div>
			)}
		</div>
	);
}
