"use client";

import { type Diary, SHARED_LIMITS } from "@sitecue/shared";
import {
	ArrowLeft,
	Check,
	ChevronLeft,
	ChevronRight,
	Eye,
	MoreHorizontal,
	PanelRight,
	Trash2,
	X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
	Panel,
	Group as PanelGroup,
	Separator as PanelResizeHandle,
} from "react-resizable-panels";
import {
	StudioEditor,
	type StudioEditorHandle,
} from "@/components/editor/StudioEditor";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { CustomLink } from "@/components/ui/custom-link";
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerHeader,
	DrawerTitle,
	DrawerTrigger,
} from "@/components/ui/drawer";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { SWRBoundary } from "@/components/ui/swr-boundary";
import { useMediaQuery } from "@/hooks/use-media-query";
import {
	useDeleteDiary,
	useFetchDiaryByDate,
	useUpdateDiary,
} from "@/hooks/useDiariesQuery";
import {
	findOutlineElement,
	type OutlineItem,
	parseOutlineItems,
} from "@/lib/markdownHeadings";
import { cn } from "@/lib/utils";
import { useLayoutStore } from "@/store/useLayoutStore";
import { useUserStore } from "@/store/useUserStore";
import StudioOutlinePane from "../../../studio/_components/StudioOutlinePane";
import { DiaryMaterialsPane } from "./DiaryMaterialsPane";

interface Props {
	initialDiary?: Diary | null;
	date: string;
}

export function DiaryStudioClient({ initialDiary, date }: Props) {
	const { t } = useTranslation();
	const { data: fetchedDiary, isLoading: isDiaryLoading } = useFetchDiaryByDate(
		date,
		initialDiary,
	);
	const activeDiary = fetchedDiary ?? initialDiary ?? null;

	const router = useRouter();
	const { plan, openPaywall } = useUserStore();
	const [isPanelOpen, setIsPanelOpen] = useState(false);
	const [isPreview, setIsPreview] = useState(false);
	const [activePane, setActivePane] = useState<"outline" | "materials">(
		"materials",
	);
	const editorRef = useRef<StudioEditorHandle>(null);
	const mobileEditorRef = useRef<StudioEditorHandle>(null);
	const previewRef = useRef<HTMLDivElement>(null);
	const mobilePreviewRef = useRef<HTMLDivElement>(null);

	const togglePanel = () => {
		setIsPanelOpen(!isPanelOpen);
	};

	const _isSidebarOpen = useLayoutStore((state) => state.isSidebarOpen);
	const isDesktop = useMediaQuery("(min-width: 768px)");
	const isLargeDesktop = useMediaQuery("(min-width: 1024px)");
	const isTabletPortrait = useMediaQuery(
		"(min-width: 768px) and (max-width: 1023px)",
	);
	const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
	const [status, setStatus] = useState<"idle" | "saving" | "success" | "error">(
		"idle",
	);

	const [savedContent, setSavedContent] = useState(activeDiary?.content || "");
	const [savedTopics, setSavedTopics] = useState<string[]>(
		activeDiary?.topics || [],
	);

	const [content, setContent] = useState(savedContent);
	const [topics, setTopics] = useState<string[]>(savedTopics);

	useEffect(() => {
		if (activeDiary) {
			setSavedContent(activeDiary.content || "");
			setSavedTopics(activeDiary.topics || []);
			setContent((prev) => (!prev ? activeDiary.content || "" : prev));
			setTopics((prev) =>
				prev.length === 0 ? activeDiary.topics || [] : prev,
			);
		}
	}, [activeDiary]);

	const [newTopic, setNewTopic] = useState("");
	const [editingIndex, setEditingIndex] = useState<number | null>(null);
	const [editingText, setEditingText] = useState("");

	const handleStartEdit = (index: number, text: string) => {
		setEditingIndex(index);
		setEditingText(text);
	};

	const handleSaveEdit = (index: number) => {
		const trimmed = editingText.trim();
		if (!trimmed) {
			handleRemoveTopic(index);
			return;
		}
		if (trimmed.length > 50) {
			alert(t("diaryStudio.topicMaxLengthError"));
			return;
		}
		const updated = [...topics];
		updated[index] = trimmed;
		setTopics(updated);
		setEditingIndex(null);
	};
	const updateDiaryMutation = useUpdateDiary();
	const deleteDiaryMutation = useDeleteDiary();
	const [isPcMoreMenuOpen, setIsPcMoreMenuOpen] = useState(false);
	const [isMobileMoreMenuOpen, setIsMobileMoreMenuOpen] = useState(false);
	const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
	const [isDeleting, setIsDeleting] = useState(false);

	const handleDeleteDiary = async () => {
		setIsDeleting(true);
		try {
			await deleteDiaryMutation.mutateAsync(date);
			setIsDeleteDialogOpen(false);
			router.push("/notes?view=diaries");
		} catch (err) {
			console.error("Failed to delete diary:", err);
			toast.error(t("toast.deleteDiaryFailed"));
		} finally {
			setIsDeleting(false);
		}
	};

	const isDirty =
		content !== savedContent ||
		JSON.stringify(topics) !== JSON.stringify(savedTopics);

	const handleAddTopic = (e: React.FormEvent) => {
		e.preventDefault();
		const trimmed = newTopic.trim();
		if (!trimmed) return;
		if (trimmed.length > 50) {
			alert(t("diaryStudio.topicMaxLengthError"));
			return;
		}
		if (topics.length >= 10) {
			alert(t("diaryStudio.topicMaxCountError"));
			return;
		}
		if (!topics.includes(trimmed)) {
			setTopics([...topics, trimmed]);
		}
		setNewTopic("");
	};

	const handleRemoveTopic = (indexToRemove: number) => {
		setTopics(topics.filter((_, i) => i !== indexToRemove));
	};

	const handleSave = async () => {
		if (isOverLimit) return;
		setStatus("saving");
		try {
			await updateDiaryMutation.mutateAsync({ date, text: content, topics });
			setSavedContent(content);
			setSavedTopics(topics);
			setStatus("success");
			setTimeout(() => setStatus("idle"), 2000);
		} catch (err: unknown) {
			console.error("Failed to save diary:", err);
			const errorMessage =
				err instanceof Error
					? err.message.toLowerCase()
					: typeof err === "object" && err !== null && "message" in err
						? String((err as { message: unknown }).message).toLowerCase()
						: String(err).toLowerCase();

			if (
				errorMessage.includes("limit reached") ||
				errorMessage.includes("exceeds")
			) {
				openPaywall("notes");
			} else {
				toast.error(t("toast.saveDiaryFailed"));
			}
			setStatus("error");
		}
	};

	const _handleBack = () => {
		if (window.history.length > 2) router.back();
		else router.push("/notes?view=diaries");
	};

	const handleInsertMaterial = (text: string) => {
		setContent((prev) => (prev ? `${prev}\n\n${text}` : text));
	};

	const handleSelectOutlineItem = (item: OutlineItem) => {
		const performScroll = () => {
			if (isPreview) {
				const container = isLargeDesktop
					? previewRef.current
					: mobilePreviewRef.current;
				const allItems = parseOutlineItems(content, {
					includeTimestamps: true,
				});
				const target = findOutlineElement(container, item, allItems);
				if (target && typeof target.scrollIntoView === "function") {
					target.scrollIntoView({ behavior: "smooth", block: "start" });
				}
			} else {
				editorRef.current?.scrollToPos(item.pos);
				mobileEditorRef.current?.scrollToPos(item.pos);
			}
		};

		if (!isDesktop) {
			setIsMobileDrawerOpen(false);
			requestAnimationFrame(performScroll);
		} else {
			performScroll();
		}
	};

	const renderPaneTabs = () => (
		<div className="flex rounded-full bg-base-surface p-1">
			<button
				type="button"
				onClick={() => setActivePane("outline")}
				className={cn(
					"flex-1 rounded-full py-1.5 text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
					activePane === "outline"
						? "bg-action text-action-text shadow-sm"
						: "text-muted-foreground hover-safe:text-action",
				)}
			>
				{t("studio.outline")}
			</button>
			<button
				type="button"
				onClick={() => setActivePane("materials")}
				className={cn(
					"flex-1 rounded-full py-1.5 text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
					activePane === "materials"
						? "bg-action text-action-text shadow-sm"
						: "text-muted-foreground hover-safe:text-action",
				)}
			>
				{t("studio.materials")}
			</button>
		</div>
	);

	const renderPaneContent = () =>
		activePane === "outline" ? (
			<StudioOutlinePane
				content={content}
				includeTimestamps={true}
				onSelectItem={handleSelectOutlineItem}
			/>
		) : (
			<DiaryMaterialsPane date={date} onInsert={handleInsertMaterial} />
		);

	const charCount = content.length;
	const maxDiaryLimit =
		plan === "pro"
			? SHARED_LIMITS.DIARY_LENGTH.PRO
			: SHARED_LIMITS.DIARY_LENGTH.FREE;
	const isNearLimit = charCount >= maxDiaryLimit * 0.9;
	const isOverLimit = charCount > maxDiaryLimit;

	return (
		<div className="flex-1 h-full w-full flex flex-col min-h-0 relative">
			{/* PC Layout (1024px+): useMediaQuery + CSS helper guard */}
			<div
				className={cn(
					"w-full h-full min-h-0 hidden lg:flex",
					isLargeDesktop ? "flex" : "hidden",
				)}
			>
				<PanelGroup
					className="flex-1 w-full h-full overflow-hidden bg-base-bg text-action"
					orientation="horizontal"
				>
					<Panel
						className="flex h-full flex-col overflow-hidden border-r border-base-border bg-base-bg min-w-0"
						defaultSize="65%"
						minSize="30%"
					>
						<header className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-base-border bg-base-surface/50 h-14">
							<div className="flex items-center gap-3">
								<CustomLink
									href="/notes?view=diaries"
									className="text-gray-400 hover:text-action cursor-pointer inline-flex items-center justify-center p-2 rounded-md hover:bg-neutral-100 transition-colors"
								>
									<ArrowLeft className="w-4 h-4" />
								</CustomLink>
								<div className="flex flex-col">
									<h1 className="text-sm font-bold tracking-tight text-action">
										{t("diaryStudio.title")}
									</h1>
									<span className="text-[10px] font-mono text-gray-400 font-bold">
										{date}
									</span>
								</div>
							</div>
							<div className="flex items-center gap-2">
								<Button
									type="button"
									variant="ghost"
									size="icon"
									onClick={() => setIsPreview((prev) => !prev)}
									aria-pressed={isPreview}
									aria-label={
										isPreview ? t("studio.exitPreview") : t("studio.preview")
									}
									title={
										isPreview ? t("studio.exitPreview") : t("studio.preview")
									}
									className={cn(
										"rounded-full cursor-pointer transition-colors",
										isPreview
											? "bg-action text-action-text hover-safe:bg-action-hover hover-safe:text-action-text"
											: "text-muted-foreground hover-safe:bg-muted hover-safe:text-action",
									)}
								>
									<Eye className="size-5 md:size-4" aria-hidden="true" />
								</Button>
								<Button
									className="w-24 rounded-full shadow-sm font-bold cursor-pointer"
									disabled={status === "saving" || !isDirty || isOverLimit}
									onClick={handleSave}
									size="sm"
									variant="default"
								>
									{status === "saving" ? (
										t("common.saving")
									) : status === "success" ? (
										<span className="flex items-center gap-1">
											<Check
												aria-hidden="true"
												className="w-4 h-4 text-note-info"
											/>
											{t("common.saved")}
										</span>
									) : (
										t("common.save")
									)}
								</Button>
								<Popover
									open={isPcMoreMenuOpen}
									onOpenChange={setIsPcMoreMenuOpen}
								>
									<PopoverTrigger
										render={
											<Button
												type="button"
												variant="ghost"
												size="icon"
												className="text-neutral-400 hover:text-neutral-900 cursor-pointer"
												aria-label={t("studio.moreOptions")}
											>
												<MoreHorizontal
													className="w-4 h-4"
													aria-hidden="true"
												/>
											</Button>
										}
									/>
									<PopoverContent className="w-48 p-2" align="end">
										<div className="space-y-3">
											<div className="pt-2 border-t border-neutral-100">
												<div className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-2 px-2">
													{t("notes.actions")}
												</div>
												<div className="flex flex-col gap-1">
													<Button
														type="button"
														variant="ghost"
														size="sm"
														onClick={() => {
															setIsPcMoreMenuOpen(false);
															setTimeout(() => {
																setIsDeleteDialogOpen(true);
															}, 150);
														}}
														className="flex items-center justify-start gap-2 w-full px-2 py-1.5 font-medium rounded-lg text-note-alert hover:bg-note-alert/10 cursor-pointer"
													>
														<Trash2 className="w-4 h-4" aria-hidden="true" />
														{t("diaryStudio.deleteDiary")}
													</Button>
												</div>
											</div>
										</div>
									</PopoverContent>
								</Popover>
							</div>
						</header>

						<div className="flex-1 overflow-y-auto px-4 py-8 md:px-8 md:py-10 bg-base-bg min-w-0">
							<div className="relative max-w-4xl mx-auto w-full flex flex-col gap-6 min-w-0">
								{/* Topics Section */}
								<div className="flex flex-col gap-3 w-full border border-base-border bg-base-surface/30 p-4 rounded-xl mb-4">
									<span className="text-[10px] font-bold font-mono text-neutral-400 uppercase tracking-wider">
										{t("diaryStudio.keyEventsCount", { count: topics.length })}
									</span>
									<div className="flex flex-col gap-2 w-full">
										{topics.map((topic, index) => (
											<div
												key={topic}
												className="w-full rounded-full bg-base-surface border border-base-border text-xs px-4 py-1.5 flex items-center justify-between text-neutral-700 font-medium min-h-[36px]"
											>
												{editingIndex === index ? (
													<input
														type="text"
														value={editingText}
														onChange={(e) => setEditingText(e.target.value)}
														onBlur={() => handleSaveEdit(index)}
														onKeyDown={(e) => {
															if (e.key === "Enter") {
																if (e.nativeEvent.isComposing) return;
																e.preventDefault();
																handleSaveEdit(index);
															}
															if (e.key === "Escape") {
																setEditingIndex(null);
															}
														}}
														className="flex-1 bg-transparent focus:outline-none text-xs text-neutral-900 font-semibold"
														// biome-ignore lint/a11y/noAutofocus: Focus input immediately on start editing
														autoFocus
														maxLength={50}
													/>
												) : (
													// biome-ignore lint/a11y/noStaticElementInteractions: Click span to start editing topic
													// biome-ignore lint/a11y/useKeyWithClickEvents: Trigger edit mode via click
													<span
														className="truncate pr-4 flex-1 cursor-pointer hover:text-action transition-colors"
														onClick={() => handleStartEdit(index, topic)}
														title={t("diaryStudio.clickToEditTopic")}
													>
														{topic}
													</span>
												)}

												<div className="flex items-center gap-1.5 shrink-0">
													{editingIndex !== index && (
														<button
															type="button"
															onClick={() => handleRemoveTopic(index)}
															className="text-neutral-400 hover:text-note-alert p-1 rounded-full hover:bg-neutral-100 transition-colors cursor-pointer"
															aria-label={t("diaryStudio.removeTopic")}
														>
															<X className="w-3 h-3" aria-hidden="true" />
														</button>
													)}
												</div>
											</div>
										))}
									</div>
									{topics.length < 10 && (
										<form
											onSubmit={handleAddTopic}
											className="flex items-center gap-2 mt-1"
										>
											<input
												type="text"
												value={newTopic}
												onChange={(e) => setNewTopic(e.target.value)}
												onKeyDown={(e) => {
													if (e.key === "Enter" && e.nativeEvent.isComposing) {
														e.stopPropagation();
													}
												}}
												placeholder={t("diaryStudio.addTopicPlaceholder")}
												className="flex-1 bg-transparent border-b border-dashed border-neutral-300 focus:border-action focus:outline-none text-base md:text-xs py-1 px-1 text-neutral-600"
												maxLength={50}
											/>
											<Button
												type="submit"
												size="sm"
												variant="ghost"
												className="text-[10px] uppercase font-mono tracking-wider font-bold h-7 rounded-full"
											>
												{t("diaryStudio.add")}
											</Button>
										</form>
									)}
								</div>

								<div className="relative w-full text-base md:text-sm min-w-0">
									<div className={cn(isPreview && "hidden")}>
										<Suspense
											fallback={
												<div className="h-64 animate-pulse rounded-xl bg-neutral-100/50 border border-neutral-200" />
											}
										>
											<SWRBoundary
												data={activeDiary}
												isLoading={isDiaryLoading && !activeDiary}
												fallback={
													<div className="h-64 animate-pulse rounded-xl bg-neutral-100/50 border border-neutral-200" />
												}
											>
												{() => (
													<StudioEditor
														ref={editorRef}
														onChange={(val) => setContent(val)}
														value={content}
														placeholder={t("diaryStudio.diaryPlaceholder")}
														isDirty={isDirty}
														onGenerateHint={async () => null}
														enableTimestampHighlight={true}
													/>
												)}
											</SWRBoundary>
										</Suspense>
									</div>
									{isPreview && (
										<div
											ref={previewRef}
											className="min-h-[200px] rounded-xl bg-base-surface/30 border border-base-border/50 p-4 md:p-6"
										>
											{content.trim() ? (
												<MarkdownRenderer
													content={content}
													formatTimestamps={true}
												/>
											) : (
												<p className="text-sm text-muted-foreground italic">
													{t("studio.nothingToPreview")}
												</p>
											)}
										</div>
									)}
									<div className="flex justify-end pt-2 text-[10px] font-mono font-bold text-neutral-400">
										{isNearLimit ? (
											<span
												className={cn(
													isOverLimit ? "text-note-alert" : "text-note-idea",
												)}
											>
												{charCount.toLocaleString()} /{" "}
												{maxDiaryLimit.toLocaleString()} {t("common.chars")}
											</span>
										) : (
											<span>
												{charCount.toLocaleString()} {t("common.chars")}
											</span>
										)}
									</div>
								</div>
							</div>
						</div>
					</Panel>
					<PanelResizeHandle className="w-1 bg-transparent hover:bg-neutral-200 active:bg-neutral-300 transition-colors cursor-col-resize" />
					<Panel
						className="flex h-full flex-col overflow-hidden bg-base-surface border-l border-base-border"
						defaultSize="35%"
						maxSize="50%"
						minSize="20%"
					>
						<header className="border-b border-base-border p-2 shrink-0">
							{renderPaneTabs()}
						</header>
						<div className="flex-1 overflow-hidden">{renderPaneContent()}</div>
					</Panel>
				</PanelGroup>
			</div>

			{/* Mobile/Tablet Layout (<1024px): useMediaQuery + CSS helper guard */}
			<div
				className={cn(
					"w-full h-full min-h-0 lg:hidden",
					!isLargeDesktop ? "flex flex-col" : "hidden",
				)}
			>
				<div className="flex-grow w-full h-full flex relative overflow-hidden bg-base-bg text-action">
					<div className="h-full w-full flex flex-col overflow-hidden min-w-0 bg-base-bg">
						<header className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-base-border bg-base-surface/50 h-14">
							<div className="flex items-center gap-3">
								<CustomLink
									href="/notes?view=diaries"
									className="text-gray-400 hover:text-action cursor-pointer inline-flex items-center justify-center p-2 rounded-md hover:bg-neutral-100 transition-colors"
								>
									<ArrowLeft className="w-4 h-4" />
								</CustomLink>
								<div className="flex flex-col">
									<h1 className="text-sm font-bold tracking-tight text-action">
										{t("diaryStudio.title")}
									</h1>
									<span className="text-[10px] font-mono text-gray-400 font-bold">
										{date}
									</span>
								</div>
							</div>
							<div className="flex items-center gap-2">
								<Button
									type="button"
									variant="ghost"
									size="icon"
									onClick={() => setIsPreview((prev) => !prev)}
									aria-pressed={isPreview}
									aria-label={
										isPreview ? t("studio.exitPreview") : t("studio.preview")
									}
									title={
										isPreview ? t("studio.exitPreview") : t("studio.preview")
									}
									className={cn(
										"rounded-full cursor-pointer transition-colors",
										isPreview
											? "bg-action text-action-text hover-safe:bg-action-hover hover-safe:text-action-text"
											: "text-muted-foreground hover-safe:bg-muted hover-safe:text-action",
									)}
								>
									<Eye className="size-5 md:size-4" aria-hidden="true" />
								</Button>
								<Button
									className="w-24 rounded-full shadow-sm font-bold cursor-pointer"
									disabled={status === "saving" || !isDirty || isOverLimit}
									onClick={handleSave}
									size="sm"
									variant="default"
								>
									{status === "saving" ? (
										t("common.saving")
									) : status === "success" ? (
										<span className="flex items-center gap-1">
											<Check
												aria-hidden="true"
												className="w-4 h-4 text-note-info"
											/>
											{t("common.saved")}
										</span>
									) : (
										t("common.save")
									)}
								</Button>
								<Popover
									open={isMobileMoreMenuOpen}
									onOpenChange={setIsMobileMoreMenuOpen}
								>
									<PopoverTrigger
										render={
											<Button
												type="button"
												variant="ghost"
												size="icon"
												className="text-neutral-400 hover:text-neutral-900 cursor-pointer"
												aria-label={t("studio.moreOptions")}
											>
												<MoreHorizontal
													className="w-4 h-4"
													aria-hidden="true"
												/>
											</Button>
										}
									/>
									<PopoverContent className="w-48 p-2" align="end">
										<div className="space-y-3">
											<div className="pt-2 border-t border-neutral-100">
												<div className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-2 px-2">
													{t("notes.actions")}
												</div>
												<div className="flex flex-col gap-1">
													<Button
														type="button"
														variant="ghost"
														size="sm"
														onClick={() => {
															setIsMobileMoreMenuOpen(false);
															setTimeout(() => {
																setIsDeleteDialogOpen(true);
															}, 150);
														}}
														className="flex items-center justify-start gap-2 w-full px-2 py-1.5 font-medium rounded-lg text-note-alert hover:bg-note-alert/10 cursor-pointer"
													>
														<Trash2 className="w-4 h-4" aria-hidden="true" />
														{t("diaryStudio.deleteDiary")}
													</Button>
												</div>
											</div>
										</div>
									</PopoverContent>
								</Popover>
							</div>
						</header>

						<div className="flex-1 overflow-y-auto px-4 py-8 md:px-8 md:py-10 bg-base-bg min-w-0">
							<div className="relative max-w-4xl mx-auto w-full flex flex-col gap-6 min-w-0">
								{/* Topics Section */}
								<div className="flex flex-col gap-3 w-full border border-base-border bg-base-surface/30 p-4 rounded-xl mb-4">
									<span className="text-[10px] font-bold font-mono text-neutral-400 uppercase tracking-wider">
										{t("diaryStudio.keyEventsCount", { count: topics.length })}
									</span>
									<div className="flex flex-col gap-2 w-full">
										{topics.map((topic, index) => (
											<div
												key={topic}
												className="w-full rounded-full bg-base-surface border border-base-border text-xs px-4 py-1.5 flex items-center justify-between text-neutral-700 font-medium min-h-[36px]"
											>
												{editingIndex === index ? (
													<input
														type="text"
														value={editingText}
														onChange={(e) => setEditingText(e.target.value)}
														onBlur={() => handleSaveEdit(index)}
														onKeyDown={(e) => {
															if (e.key === "Enter") {
																if (e.nativeEvent.isComposing) return;
																e.preventDefault();
																handleSaveEdit(index);
															}
															if (e.key === "Escape") {
																setEditingIndex(null);
															}
														}}
														className="flex-1 bg-transparent focus:outline-none text-xs text-neutral-900 font-semibold"
														// biome-ignore lint/a11y/noAutofocus: Focus input immediately on start editing
														autoFocus
														maxLength={50}
													/>
												) : (
													// biome-ignore lint/a11y/noStaticElementInteractions: Click span to start editing topic
													// biome-ignore lint/a11y/useKeyWithClickEvents: Trigger edit mode via click
													<span
														className="truncate pr-4 flex-1 cursor-pointer hover:text-action transition-colors"
														onClick={() => handleStartEdit(index, topic)}
														title={t("diaryStudio.clickToEditTopic")}
													>
														{topic}
													</span>
												)}

												<div className="flex items-center gap-1.5 shrink-0">
													{editingIndex !== index && (
														<button
															type="button"
															onClick={() => handleRemoveTopic(index)}
															className="text-neutral-400 hover:text-note-alert p-1 rounded-full hover:bg-neutral-100 transition-colors cursor-pointer"
															aria-label={t("diaryStudio.removeTopic")}
														>
															<X className="w-3 h-3" aria-hidden="true" />
														</button>
													)}
												</div>
											</div>
										))}
									</div>
									{topics.length < 10 && (
										<form
											onSubmit={handleAddTopic}
											className="flex items-center gap-2 mt-1"
										>
											<input
												type="text"
												value={newTopic}
												onChange={(e) => setNewTopic(e.target.value)}
												onKeyDown={(e) => {
													if (e.key === "Enter" && e.nativeEvent.isComposing) {
														e.stopPropagation();
													}
												}}
												placeholder={t("diaryStudio.addTopicPlaceholder")}
												className="flex-1 bg-transparent border-b border-dashed border-neutral-300 focus:border-action focus:outline-none text-base md:text-xs py-1 px-1 text-neutral-600"
												maxLength={50}
											/>
											<Button
												type="submit"
												size="sm"
												variant="ghost"
												className="text-[10px] uppercase font-mono tracking-wider font-bold h-7 rounded-full"
											>
												{t("diaryStudio.add")}
											</Button>
										</form>
									)}
								</div>

								<div className="relative w-full text-base md:text-sm min-w-0">
									<div className={cn(isPreview && "hidden")}>
										<Suspense
											fallback={
												<div className="h-64 animate-pulse rounded-xl bg-neutral-100/50 border border-neutral-200" />
											}
										>
											<SWRBoundary
												data={activeDiary}
												isLoading={isDiaryLoading && !activeDiary}
												fallback={
													<div className="h-64 animate-pulse rounded-xl bg-neutral-100/50 border border-neutral-200" />
												}
											>
												{() => (
													<StudioEditor
														ref={mobileEditorRef}
														onChange={(val) => setContent(val)}
														value={content}
														placeholder={t("diaryStudio.diaryPlaceholder")}
														isDirty={isDirty}
														onGenerateHint={async () => null}
														enableTimestampHighlight={true}
													/>
												)}
											</SWRBoundary>
										</Suspense>
									</div>
									{isPreview && (
										<div
											ref={mobilePreviewRef}
											className="min-h-[200px] rounded-xl bg-base-surface/30 border border-base-border/50 p-4 md:p-6"
										>
											{content.trim() ? (
												<MarkdownRenderer
													content={content}
													formatTimestamps={true}
												/>
											) : (
												<p className="text-sm text-muted-foreground italic">
													{t("studio.nothingToPreview")}
												</p>
											)}
										</div>
									)}
									<div className="flex justify-end pt-2 text-[10px] font-mono font-bold text-neutral-400">
										{isNearLimit ? (
											<span
												className={cn(
													isOverLimit ? "text-note-alert" : "text-note-idea",
												)}
											>
												{charCount.toLocaleString()} /{" "}
												{maxDiaryLimit.toLocaleString()} {t("common.chars")}
											</span>
										) : (
											<span>
												{charCount.toLocaleString()} {t("common.chars")}
											</span>
										)}
									</div>
								</div>
							</div>
						</div>
					</div>

					{isTabletPortrait &&
						(isPanelOpen ? (
							/* 展開時：邪魔にならないよう文字を排除し、アイコン単体の物理的正円（size-10）を死守 */
							<button
								type="button"
								onClick={togglePanel}
								className="fixed right-[380px] md:right-[400px] -mr-5 top-1/2 -translate-y-1/2 z-40 size-10 rounded-full bg-base-surface border border-base-border shadow-md text-neutral-400 hover:text-action transition-all flex items-center justify-center select-none cursor-pointer active:bg-action active:text-action-text active:border-action"
								title={t("studio.closeRightPanel")}
							>
								<ChevronRight className="w-5 h-5 shrink-0" aria-hidden="true" />
							</button>
						) : (
							/* 閉鎖時：横幅を w-[80px] に拡張、フォントサイズを text-xs (12px) に引き上げて視認性を最大化 */
							<button
								type="button"
								onClick={togglePanel}
								className="fixed right-0 top-1/2 -translate-y-1/2 z-40 w-[80px] h-[160px] rounded-l-full bg-base-surface border border-base-border border-r-0 shadow-md text-neutral-400 hover:text-action transition-all flex items-center justify-center gap-1 pl-2 select-none cursor-pointer group/knob active:bg-action active:text-action-text active:border-action"
								title={t("studio.openPanel")}
							>
								<ChevronLeft
									className="w-5 h-5 shrink-0 transition-transform group-hover/knob:-translate-x-0.5"
									aria-hidden="true"
								/>
								<div className="flex flex-col text-left font-mono text-xs font-black uppercase tracking-tight leading-none text-neutral-500 group-active:text-action-text">
									<span>{t("studio.openPanelShort")}</span>
								</div>
							</button>
						))}

					{/* 右側パネル: iPad縦持ちで開いている場合のフロートパネル */}
					{isTabletPortrait && (
						<div
							className={cn(
								"absolute right-0 top-0 bottom-0 z-30 w-[380px] md:w-[400px] bg-base-surface border-l border-base-border shadow-2xl transition-transform duration-300 ease-in-out flex flex-col overflow-hidden",
								isPanelOpen
									? "translate-x-0"
									: "translate-x-full pointer-events-none",
							)}
						>
							<header className="border-b border-base-border p-2 shrink-0">
								{renderPaneTabs()}
							</header>
							<div className="flex-1 overflow-hidden">
								{renderPaneContent()}
							</div>
						</div>
					)}
				</div>

				{/* Floating Mobile Trigger */}
				{!isDesktop && (
					<div className="fixed bottom-6 right-6 z-50">
						<Drawer
							onOpenChange={setIsMobileDrawerOpen}
							open={isMobileDrawerOpen}
						>
							<DrawerTrigger asChild>
								<button
									type="button"
									className="flex h-14 items-center justify-center gap-2 rounded-full bg-action px-6 text-action-text shadow-xl transition-transform hover:scale-105 active:scale-95 cursor-pointer"
								>
									<PanelRight aria-hidden="true" className="h-5 w-5" />
									<span className="text-sm font-bold">{t("studio.panel")}</span>
								</button>
							</DrawerTrigger>
							<DrawerContent className="!mt-0 !h-[100dvh] !max-h-none rounded-t-2xl rounded-b-none p-0 flex flex-col overflow-hidden bg-base-bg border-none">
								<DrawerHeader className="sr-only">
									<DrawerTitle>Materials Timeline</DrawerTitle>
									<DrawerDescription>
										Review your footprints for today
									</DrawerDescription>
								</DrawerHeader>
								<div className="shrink-0 flex flex-col px-4 pt-2 pb-3 border-b border-base-border mt-2 bg-base-bg">
									<div className="flex items-center mb-3">
										<Button
											onClick={() => setIsMobileDrawerOpen(false)}
											type="button"
											variant="ghost"
											className="gap-2 px-2 -ml-2 text-action cursor-pointer text-xs font-bold"
										>
											<ArrowLeft aria-hidden="true" className="w-4 h-4" />
											{t("diaryStudio.editorWorkspace")}
										</Button>
									</div>
									{renderPaneTabs()}
								</div>
								<div className="flex-1 overflow-hidden">
									{renderPaneContent()}
								</div>
							</DrawerContent>
						</Drawer>
					</div>
				)}
			</div>
			<AlertDialog
				open={isDeleteDialogOpen}
				onOpenChange={setIsDeleteDialogOpen}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>
							{t("diaryStudio.deleteConfirmTitle")}
						</AlertDialogTitle>
						<AlertDialogDescription>
							{t("diaryStudio.deleteConfirmDesc")}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={isDeleting}>
							{t("common.cancel")}
						</AlertDialogCancel>
						<AlertDialogAction
							onClick={(e) => {
								e.preventDefault();
								handleDeleteDiary();
							}}
							className="bg-note-alert hover:bg-note-alert/80 text-white"
							disabled={isDeleting}
						>
							{isDeleting ? t("notes.deleting") : t("common.delete")}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
