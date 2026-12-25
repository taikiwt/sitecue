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
	SortableContext,
	verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { type Diary, getSafeUrl } from "@sitecue/shared";
import { ChevronRight, FileText, Globe, Inbox, Layers } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { type RefObject, useCallback, useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { CustomLink as Link } from "@/components/ui/custom-link";
import { formatDiaryDayLabel } from "@/lib/dateFormat";
import { DomainFavicon } from "../../_components/DomainFavicon";
import type {
	Draft,
	Note,
	NoteDomainPagesResult,
	NoteDomainSummary,
} from "../types";
import type { DomainSortOrder } from "./MiddlePaneHeader";
import { NoteItem, SortableNoteItem } from "./NoteItem";
import { MiddlePaneListSkeleton } from "./NotesSkeletons";

const MONTH_MAP: Record<string, string> = {
	"01": "Jan",
	"02": "Feb",
	"03": "Mar",
	"04": "Apr",
	"05": "May",
	"06": "Jun",
	"07": "Jul",
	"08": "Aug",
	"09": "Sep",
	"10": "Oct",
	"11": "Nov",
	"12": "Dec",
};

interface MiddlePaneContentProps {
	items: (Note | Draft | Diary)[];
	searchedDisplayItems: (Note | Draft)[];
	domainSummaries?: NoteDomainSummary[];
	domainPages?: NoteDomainPagesResult | null;
	currentView: string | null;
	currentDomain: string | null;
	currentExact: string | null;
	currentYear: string | null;
	currentMonth: string | null;
	query: string;
	isSearchActive: boolean;
	selectedNoteId: string | null;
	selectedDraftId: string | null;
	isSelectMode: boolean;
	selectedIds: Set<string>;
	onSelectChange: (id: string, checked: boolean) => void;
	onTodoToggle: (e: React.MouseEvent, id: string, resolved: boolean) => void;
	onPinToggle?: (e: React.MouseEvent, id: string, pinned: boolean) => void;
	onDragEnd: (event: DragEndEvent) => void;
	onDrilldown: (e: React.MouseEvent, href: string) => void;
	onUpdateParams: (key: string, value: string) => void;
	scrollRef: RefObject<HTMLDivElement | null>;
	isLoading?: boolean;
	visibleCount: number;
	hasMore: boolean;
	onLoadMore: () => void;
	bulkExitingIds?: Set<string>;
	domainSortOrder?: DomainSortOrder;
}

export function MiddlePaneContent({
	items,
	searchedDisplayItems,
	domainSummaries = [],
	domainPages = null,
	currentView,
	currentDomain,
	currentExact,
	currentYear,
	currentMonth,
	query,
	isSearchActive,
	selectedNoteId,
	selectedDraftId,
	isSelectMode,
	selectedIds,
	onSelectChange,
	onTodoToggle,
	onPinToggle,
	onDragEnd,
	onDrilldown,
	onUpdateParams,
	scrollRef,
	isLoading = false,
	visibleCount,
	hasMore,
	onLoadMore,
	bulkExitingIds,
	domainSortOrder = "count",
}: MiddlePaneContentProps) {
	const { t, i18n } = useTranslation();
	const searchParams = useSearchParams();
	const selectedDate = searchParams.get("date");
	const searchParamsString = searchParams.toString();
	const baseQueryString = useMemo(() => {
		const params = new URLSearchParams(searchParamsString);
		params.delete("noteId");
		params.delete("draftId");
		params.delete("date");
		return params.toString();
	}, [searchParamsString]);

	const diaries = items.filter(
		(item): item is Diary => "date" in item && !("note_type" in item),
	);

	const observerRef = useRef<IntersectionObserver | null>(null);

	const sentinelCallbackRef = useCallback(
		(node: HTMLDivElement | null) => {
			if (observerRef.current) {
				observerRef.current.disconnect();
				observerRef.current = null;
			}
			if (!node) return;

			const observer = new IntersectionObserver(
				(entries) => {
					if (entries[0]?.isIntersecting) {
						onLoadMore();
					}
				},
				{ root: scrollRef.current, rootMargin: "200px" },
			);

			observer.observe(node);
			observerRef.current = observer;
		},
		[onLoadMore, scrollRef],
	);

	useEffect(() => {
		return () => {
			if (observerRef.current) {
				observerRef.current.disconnect();
			}
		};
	}, []);

	const sensors = useSensors(
		useSensor(PointerSensor, {
			activationConstraint: {
				distance: 5,
			},
		}),
	);

	const isSelected =
		!!currentView || !!currentDomain || !!currentExact || isSearchActive;

	const visibleItems = searchedDisplayItems.slice(0, visibleCount);

	return (
		<div
			ref={scrollRef}
			className="flex-1 overflow-y-auto divide-y divide-base-border"
		>
			{isLoading ? (
				<MiddlePaneListSkeleton />
			) : currentView === "diaries" ? (
				(() => {
					const years = Array.from(
						new Set(diaries.map((d) => d.date.split("-")[0])),
					).sort((a, b) => b.localeCompare(a));
					const filteredYears = years.filter(
						(year) => !query || year.includes(query),
					);
					if (!currentYear) {
						return filteredYears.length > 0 ? (
							filteredYears.map((year) => (
								<button
									key={year}
									type="button"
									onClick={() => onUpdateParams("year", year)}
									className="w-full flex items-center justify-between p-4 hover-safe:bg-base-surface text-left cursor-pointer transition-colors group"
								>
									<span className="text-sm font-medium text-action">
										{year}
									</span>
									<ChevronRight
										aria-hidden="true"
										className="w-4 h-4 text-gray-300 group-hover-safe:text-action"
									/>
								</button>
							))
						) : (
							<div className="flex flex-col items-center justify-center h-64 p-8 text-center text-gray-400">
								<Inbox
									aria-hidden="true"
									className="w-12 h-12 mb-4 text-base-border"
								/>
								<p className="text-sm font-medium">
									{t("notes.noDiariesFound")}
								</p>
							</div>
						);
					}

					if (currentYear && !currentMonth) {
						const months = Array.from(
							new Set(
								diaries
									.filter((d) => d.date.startsWith(currentYear))
									.map((d) => d.date.split("-")[1]),
							),
						).sort((a, b) => b.localeCompare(a));
						const fullMonths: Record<string, string> = {
							"01": "january",
							"02": "february",
							"03": "march",
							"04": "april",
							"05": "may",
							"06": "june",
							"07": "july",
							"08": "august",
							"09": "september",
							"10": "october",
							"11": "november",
							"12": "december",
						};
						const filteredMonths = months.filter((month) => {
							if (!query) return true;
							const shortEng = (MONTH_MAP[month] || "").toLowerCase();
							const fullEng = fullMonths[month] || "";
							const jaMonth = `${Number(month)}月`;
							const q = query.toLowerCase();
							return (
								month.includes(q) ||
								shortEng.includes(q) ||
								fullEng.includes(q) ||
								jaMonth.includes(q)
							);
						});
						const isJa = i18n.language.startsWith("ja");
						return filteredMonths.length > 0 ? (
							filteredMonths.map((month) => (
								<button
									key={month}
									type="button"
									onClick={() => onUpdateParams("month", month)}
									className="w-full flex items-center justify-between p-4 hover-safe:bg-base-surface text-left cursor-pointer transition-colors group"
								>
									<span className="text-sm font-medium text-action">
										{isJa ? `${Number(month)}月` : MONTH_MAP[month] || month}
									</span>
									<ChevronRight
										aria-hidden="true"
										className="w-4 h-4 text-gray-300 group-hover-safe:text-action"
									/>
								</button>
							))
						) : (
							<div className="flex flex-col items-center justify-center h-64 p-8 text-center text-gray-400">
								<Inbox
									aria-hidden="true"
									className="w-12 h-12 mb-4 text-base-border"
								/>
								<p className="text-sm font-medium">
									{t("notes.noDiariesYear")}
								</p>
							</div>
						);
					}

					const filteredDiaries = diaries.filter((d) =>
						d.date.startsWith(`${currentYear}-${currentMonth}`),
					);
					const displayDiaries = filteredDiaries.filter((diary) => {
						if (!query) return true;
						const dayLabel = formatDiaryDayLabel(diary.date, i18n.language);
						const matchStr =
							`${diary.content} ${diary.date}${dayLabel}`.toLowerCase();
						return matchStr.includes(query);
					});
					return displayDiaries.length > 0 ? (
						displayDiaries.map((diary) => (
							<NoteItem
								key={diary.date}
								item={diary}
								currentExact={currentExact}
								isActive={selectedDate === diary.date}
								baseQueryString={baseQueryString}
								selectable={false}
							/>
						))
					) : (
						<div className="flex flex-col items-center justify-center h-64 p-8 text-center text-gray-400">
							<Inbox
								aria-hidden="true"
								className="w-12 h-12 mb-4 text-base-border"
							/>
							<p className="text-sm font-medium">{t("notes.noDiariesMonth")}</p>
						</div>
					);
				})()
			) : currentView === "domains" && !currentDomain ? (
				[...domainSummaries]
					.filter((item) => item.domain !== "inbox")
					.filter((item) => !query || item.domain.toLowerCase().includes(query))
					.sort((a, b) => {
						if (domainSortOrder === "name") {
							return a.domain.localeCompare(b.domain);
						}
						const countDiff = b.unresolved_count - a.unresolved_count;
						return countDiff !== 0
							? countDiff
							: a.domain.localeCompare(b.domain);
					})
					.map((item) => (
						<Link
							key={item.domain}
							href={`/notes?domain=${item.domain}`}
							onClick={(e) => onDrilldown(e, `/notes?domain=${item.domain}`)}
							className="flex items-center justify-between p-4 hover-safe:bg-base-surface transition-colors group"
						>
							<div className="flex items-center gap-3 min-w-0 flex-1 mr-2">
								<div className="p-2 bg-base-surface rounded-lg group-hover-safe:bg-base-bg border border-base-border transition-colors shrink-0">
									<DomainFavicon domain={item.domain} sizeClassName="w-5 h-5" />
								</div>
								<div className="flex flex-col min-w-0 flex-1">
									<span
										className="text-sm font-medium text-action truncate block"
										title={item.domain}
									>
										{item.domain}
									</span>
									<span className="text-xs text-gray-400 shrink-0">
										{t("dashboard.notesCount", {
											count: item.unresolved_count,
										})}
									</span>
								</div>
							</div>
							<ChevronRight
								aria-hidden="true"
								className="w-4 h-4 text-gray-300 shrink-0"
							/>
						</Link>
					))
			) : currentDomain && currentDomain !== "inbox" && !currentExact ? (
				<>
					{!query && (
						<>
							<Link
								href={`/notes?domain=${currentDomain}&exact=all`}
								onClick={(e) =>
									onDrilldown(e, `/notes?domain=${currentDomain}&exact=all`)
								}
								className="flex items-center justify-between p-4 hover-safe:bg-base-surface transition-colors group"
							>
								<div className="flex items-center gap-3">
									<div className="p-2 bg-base-surface rounded-lg group-hover-safe:bg-base-bg border border-base-border transition-colors">
										<Layers
											aria-hidden="true"
											className="w-5 h-5 text-gray-500 group-hover-safe:text-action"
										/>
									</div>
									<div className="flex flex-col min-w-0">
										<span className="text-sm font-medium text-action">
											{t("notes.allNotes")}
										</span>
										<span className="text-xs text-gray-400">
											{t("dashboard.notesCount", {
												count: domainPages?.all_unresolved_count ?? 0,
											})}
										</span>
									</div>
								</div>
								<ChevronRight
									aria-hidden="true"
									className="w-4 h-4 text-gray-300"
								/>
							</Link>
							<Link
								href={`/notes?domain=${currentDomain}&exact=domain`}
								onClick={(e) =>
									onDrilldown(e, `/notes?domain=${currentDomain}&exact=domain`)
								}
								className="flex items-center justify-between p-4 hover-safe:bg-base-surface transition-colors group"
							>
								<div className="flex items-center gap-3">
									<div className="p-2 bg-base-surface rounded-lg group-hover-safe:bg-base-bg border border-base-border transition-colors">
										<Globe
											aria-hidden="true"
											className="w-5 h-5 text-note-info"
										/>
									</div>
									<div className="flex flex-col min-w-0">
										<span className="text-sm font-medium text-action">
											{t("notes.domainNotes")}
										</span>
										<span className="text-xs text-gray-400">
											{t("dashboard.notesCount", {
												count: domainPages?.domain_unresolved_count ?? 0,
											})}
										</span>
									</div>
								</div>
								<ChevronRight
									aria-hidden="true"
									className="w-4 h-4 text-gray-300"
								/>
							</Link>
						</>
					)}
					{(domainPages?.pages ?? [])
						.filter((page) => {
							if (!query) return true;
							const safeUrl = getSafeUrl(page.url_pattern);
							const searchablePath = safeUrl
								? safeUrl.pathname + safeUrl.search
								: page.url_pattern;

							return searchablePath.toLowerCase().includes(query);
						})
						.map((page) => {
							const url = page.url_pattern;
							const safeUrl = getSafeUrl(url);
							const path = safeUrl ? safeUrl.pathname + safeUrl.search : url;
							return (
								<Link
									key={url}
									href={`/notes?domain=${currentDomain}&exact=${encodeURIComponent(url)}`}
									onClick={(e) =>
										onDrilldown(
											e,
											`/notes?domain=${currentDomain}&exact=${encodeURIComponent(url)}`,
										)
									}
									className="flex items-center justify-between p-4 hover-safe:bg-base-surface transition-colors group"
								>
									<div className="flex items-center gap-3 overflow-hidden">
										<div className="p-2 bg-base-surface rounded-lg group-hover-safe:bg-base-bg border border-base-border transition-colors shrink-0">
											<FileText
												aria-hidden="true"
												className="w-5 h-5 text-gray-400 group-hover-safe:text-action"
											/>
										</div>
										<div className="flex flex-col min-w-0">
											<span
												className="text-sm font-medium text-action truncate"
												title={url}
											>
												{path}
											</span>
											<span className="text-xs text-gray-400">
												{t("dashboard.notesCount", {
													count: page.unresolved_count,
												})}
											</span>
										</div>
									</div>
									<ChevronRight
										aria-hidden="true"
										className="w-4 h-4 text-gray-300 shrink-0"
									/>
								</Link>
							);
						})}
				</>
			) : (
				<div className="flex flex-col h-full">
					{!isSelected ? (
						<div className="flex flex-col items-center justify-center h-full p-8 text-center text-gray-400">
							<Inbox
								aria-hidden="true"
								className="w-10 h-10 mb-4 text-gray-300"
							/>
							<p className="text-sm font-medium">
								{t("notes.selectCategoryTitle")}
							</p>
							<p className="text-xs mt-2 whitespace-pre-line">
								{t("notes.selectCategoryDesc")}
							</p>
						</div>
					) : visibleItems.length > 0 ? (
						<div className="divide-y divide-base-border">
							{currentView === "drafts" ? (
								visibleItems.map((item) => (
									<NoteItem
										key={item.id}
										item={item}
										currentExact={currentExact}
										isActive={selectedDraftId === item.id}
										baseQueryString={baseQueryString}
										selectable={false}
										onTodoToggle={onTodoToggle}
										onPinToggle={onPinToggle}
										isBulkExiting={Boolean(bulkExitingIds?.has(item.id))}
									/>
								))
							) : (
								<DndContext
									id="notes-dnd-context"
									sensors={sensors}
									collisionDetection={closestCenter}
									onDragEnd={onDragEnd}
								>
									<SortableContext
										items={visibleItems.map((item) => item.id)}
										strategy={verticalListSortingStrategy}
									>
										{visibleItems.map((item) => {
											const isItemActive =
												"note_type" in item
													? selectedNoteId === item.id
													: selectedDraftId === item.id;
											return (
												<SortableNoteItem
													key={item.id}
													item={item}
													currentView={currentView}
													isSearchActive={isSearchActive}
													currentExact={currentExact}
													isActive={isItemActive}
													baseQueryString={baseQueryString}
													selectable={currentView !== "drafts" && isSelectMode}
													isSelected={selectedIds.has(item.id)}
													onSelectChange={onSelectChange}
													onTodoToggle={onTodoToggle}
													onPinToggle={onPinToggle}
													isBulkExiting={Boolean(bulkExitingIds?.has(item.id))}
												/>
											);
										})}
									</SortableContext>
								</DndContext>
							)}
							{hasMore && (
								<div
									ref={sentinelCallbackRef}
									data-testid="scroll-sentinel"
									className="h-4 w-full pointer-events-none"
								/>
							)}
						</div>
					) : (
						<div className="flex flex-col items-center justify-center h-64 p-8 text-center text-gray-400">
							<Inbox
								aria-hidden="true"
								className="w-12 h-12 mb-4 text-base-border"
							/>
							<p className="text-sm">
								{currentView === "drafts"
									? t("notes.noDraftsCategory")
									: t("notes.noNotesCategory")}
							</p>
						</div>
					)}
				</div>
			)}
		</div>
	);
}
