"use client";

import type { Draft, Note, Template } from "@sitecue/shared";
import { APP_LIMITS, extractTags, searchMaterialNotes } from "@sitecue/shared";
import { ArrowLeft, ChevronLeft, ChevronRight, PanelRight } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
	Panel,
	Group as PanelGroup,
	Separator as PanelResizeHandle,
} from "react-resizable-panels";
import TextareaAutosize from "react-textarea-autosize";
import {
	StudioEditor,
	type StudioEditorHandle,
} from "@/components/editor/StudioEditor";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import { Button } from "@/components/ui/button";
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerHeader,
	DrawerTitle,
	DrawerTrigger,
} from "@/components/ui/drawer";
import { InlineCopyButton } from "@/components/ui/inline-copy-button";
import { SWRBoundary } from "@/components/ui/swr-boundary";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useDraftHistory } from "@/hooks/useDraftHistory";
import {
	useCreateDraft,
	useDeleteDraft,
	useFetchDraft,
	useUpdateDraft,
} from "@/hooks/useDraftsQuery";
import {
	useDeleteNotes,
	useUpdateNote,
	useUpsertNotes,
} from "@/hooks/useNotesQuery";
import { useStudioAI } from "@/hooks/useStudioAI";
import { useFetchTemplates } from "@/hooks/useTemplatesQuery";
import {
	findOutlineHeadingElement,
	parseHeadings,
} from "@/lib/markdownHeadings";
import { cn } from "@/lib/utils";
import { useEditorStore } from "@/store/useEditorStore";
import { useLayoutStore } from "@/store/useLayoutStore";
import { useUserStore } from "@/store/useUserStore";
import { createClient } from "@/utils/supabase/client";
import { DraftEditorHeader } from "../studio/_components/DraftEditorHeader";
import StudioMaterialsPane from "../studio/_components/StudioMaterialsPane";
import StudioOutlinePane, {
	type HeadingItem,
} from "../studio/_components/StudioOutlinePane";
import StudioReviewPane from "../studio/_components/StudioReviewPane";
import { StudioEditorSkeleton } from "../studio/_components/StudioSkeletons";
import { SaveAsTemplateDialog } from "./SaveAsTemplateDialog";

type NoteType = "info" | "alert" | "idea";

interface DraftEditorProps {
	draftId?: string;
	templateId?: string;
	initialDraft?: Draft;
	template?: Template | null;
}

export default function DraftEditor({
	draftId,
	templateId,
	initialDraft,
	template,
}: DraftEditorProps) {
	const { t } = useTranslation();
	const { data: fetchedDraft, isLoading: isDraftLoading } = useFetchDraft(
		draftId,
		initialDraft,
	);
	const activeDraft = fetchedDraft || initialDraft;

	const searchParams = useSearchParams();
	const effectiveTemplateId =
		templateId ?? searchParams.get("template_id") ?? undefined;
	const { data: templates } = useFetchTemplates();
	const fetchedTemplate = effectiveTemplateId
		? templates?.find((t) => t.id === effectiveTemplateId)
		: null;

	const [selectedTemplate, setSelectedTemplate] = useState<
		Template | null | undefined
	>(template);
	const activeTemplate =
		selectedTemplate ?? (fetchedTemplate || activeDraft?.sitecue_templates);
	const isSidebarOpen = useLayoutStore((state) => state.isSidebarOpen);
	const router = useRouter();
	const supabase = createClient();
	const editorRef = useRef<StudioEditorHandle>(null);
	const mobileEditorRef = useRef<StudioEditorHandle>(null);
	const previewRef = useRef<HTMLDivElement>(null);
	const mobilePreviewRef = useRef<HTMLDivElement>(null);
	const [isPreview, setIsPreview] = useState(false);

	const initialTab = searchParams.get("tab");
	const initialPane: "outline" | "review" | "materials" =
		initialTab === "outline" || initialTab === "materials"
			? initialTab
			: "review";
	const [activePane, setActivePane] = useState<
		"outline" | "review" | "materials"
	>(initialPane);
	const [isPanelOpen, setIsPanelOpen] = useState(false);

	const handleSelectHeading = (item: HeadingItem) => {
		const performScroll = () => {
			if (isPreview) {
				const container = isLargeDesktop
					? previewRef.current
					: mobilePreviewRef.current;
				const target = findOutlineHeadingElement(
					container,
					item,
					parseHeadings(content),
				);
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

	const togglePanel = () => {
		setIsPanelOpen(!isPanelOpen);
	};
	const isDesktop = useMediaQuery("(min-width: 768px)");
	const isLargeDesktop = useMediaQuery("(min-width: 1024px)");
	const isTabletPortrait = useMediaQuery(
		"(min-width: 768px) and (max-width: 1023px)",
	);
	const _isMobile = useMediaQuery("(max-width: 767px)");
	const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

	const [status, setStatus] = useState<"idle" | "saving" | "success" | "error">(
		"idle",
	);
	const [isSaveTemplateDialogOpen, setIsSaveTemplateDialogOpen] =
		useState(false);
	const [savedState, setSavedState] = useState({
		content: activeDraft?.content || activeTemplate?.boilerplate || "",
		title: activeDraft?.title || "",
		slug: (activeDraft?.metadata?.slug as string) || "",
	});
	const [content, setContent] = useState(savedState.content);
	const [title, setTitle] = useState(savedState.title);
	const [slug, setSlug] = useState(savedState.slug);

	const [savedDraftId, setSavedDraftId] = useState<string | undefined>(draftId);
	const [savedDraftMeta, setSavedDraftMeta] = useState<{
		createdAt: string | null;
		updatedAt: string | null;
	}>({
		createdAt: activeDraft?.created_at ?? null,
		updatedAt: activeDraft?.updated_at ?? null,
	});
	useEffect(() => {
		if (draftId) {
			setSavedDraftId(draftId);
		}
	}, [draftId]);
	const targetDraftId = savedDraftId || activeDraft?.id;

	const hasHydratedInitialRef = useRef(Boolean(activeDraft || activeTemplate));

	useEffect(() => {
		if (savedDraftId || hasHydratedInitialRef.current) {
			return;
		}
		if (activeDraft || activeTemplate) {
			hasHydratedInitialRef.current = true;
			const initialContent =
				activeDraft?.content || activeTemplate?.boilerplate || "";
			const initialTitle = activeDraft?.title || "";
			const initialSlug = (activeDraft?.metadata?.slug as string) || "";

			setSavedState({
				content: initialContent,
				title: initialTitle,
				slug: initialSlug,
			});
			setContent((prev) => (!prev ? initialContent : prev));
			setTitle((prev) => (!prev ? initialTitle : prev));
			setSlug((prev) => (!prev ? initialSlug : prev));
		}
	}, [activeDraft, activeTemplate, savedDraftId]);

	const [hasUnsavedNotesChanges, setHasUnsavedNotesChanges] = useState(false);

	// State for Self Review
	const [reviewNotes, setReviewNotes] = useState<Note[]>([]);
	const [isLoadingReview, setIsLoadingReview] = useState(true);
	const [deletedNoteIds, setDeletedNoteIds] = useState<string[]>([]);

	// State for Global Materials
	const [searchKeyword, setSearchKeyword] = useState("");
	const [searchResults, setSearchResults] = useState<Note[]>([]);
	const [isSearching, setIsSearching] = useState(false);

	const openPaywall = useUserStore((state) => state.openPaywall);
	const pendingContent = useEditorStore((state) => state.pendingContent);
	const setPendingContent = useEditorStore((state) => state.setPendingContent);

	// Custom Hooks
	const {
		historyIndex,
		historyLength,
		pushToHistory,
		handleUndo: undoHistory,
		handleRedo: redoHistory,
	} = useDraftHistory(
		activeDraft?.content || activeTemplate?.boilerplate || "",
	);

	const {
		isWeaving,
		isGeneratingReview,
		generateWeave,
		generateReview,
		generateHint,
	} = useStudioAI();

	const createDraftMutation = useCreateDraft();
	const updateDraftMutation = useUpdateDraft();
	const deleteDraftMutation = useDeleteDraft();
	const upsertNotesMutation = useUpsertNotes();
	const deleteNotesMutation = useDeleteNotes();
	const updateNoteMutation = useUpdateNote();

	const isDirty =
		content !== savedState.content ||
		title !== savedState.title ||
		slug !== savedState.slug ||
		hasUnsavedNotesChanges;

	const handleBack = () => {
		if (isDirty) {
			const confirmLeave = window.confirm(t("common.unsavedLeaveConfirm"));
			if (!confirmLeave) return;
		}

		if (typeof window !== "undefined" && window.history.length > 1) {
			router.back();
		} else {
			router.push("/notes?view=drafts");
		}
	};

	const handleDeleteDraft = async () => {
		if (!targetDraftId) return;
		if (!window.confirm(t("studio.deleteDraftConfirm"))) return;
		try {
			await deleteDraftMutation.mutateAsync(targetDraftId);
			toast.success(t("toast.movedToTrash"));
			router.push("/notes?view=drafts");
		} catch (err) {
			console.error("Failed to delete draft:", err);
			toast.error(t("toast.deleteDraftFailed"));
		}
	};

	const _handleBack = () => {
		// 履歴が十分に存在する場合はブラウザバック、それ以外はNotesビューのDraftsタブへフォールバック
		if (window.history.length > 2) {
			router.back();
		} else {
			router.push("/notes?view=drafts");
		}
	};

	// Fetch notes for Self Review (based on draft_id)
	useEffect(() => {
		if (!targetDraftId) {
			setIsLoadingReview(false);
			return;
		}

		const fetchReviewNotes = async () => {
			try {
				const { data, error } = await supabase
					.from("sitecue_notes")
					.select("*")
					.eq("draft_id", targetDraftId)
					.order("created_at", { ascending: false });

				if (error) throw error;
				if (data) {
					setReviewNotes(data as Note[]);
				}
			} catch (error) {
				console.error("Failed to fetch review notes:", error);
			} finally {
				setIsLoadingReview(false);
			}
		};

		fetchReviewNotes();
	}, [supabase, targetDraftId]);

	// Initialize state from pending content if available
	useEffect(() => {
		if (pendingContent) {
			setContent(pendingContent);
			setSavedState((prev) => ({ ...prev, content: pendingContent }));
			pushToHistory(pendingContent);
			setPendingContent(null);
		}
	}, [pendingContent, pushToHistory, setPendingContent]);

	// Initialize state from profile if needed (handled by AppShell/Store)

	const handleUndo = useCallback(() => {
		const previousContent = undoHistory();
		if (previousContent !== null) setContent(previousContent);
	}, [undoHistory]);

	const handleRedo = useCallback(() => {
		const previousContent = redoHistory();
		if (previousContent !== null) setContent(previousContent);
	}, [redoHistory]);

	const handleSearch = async (e?: React.FormEvent) => {
		e?.preventDefault();
		if (!searchKeyword.trim()) return;

		setIsSearching(true);
		try {
			const data = await searchMaterialNotes(supabase, searchKeyword);
			setSearchResults(data);
		} catch (error) {
			console.error("Failed to search materials:", error);
		} finally {
			setIsSearching(false);
		}
	};

	const handleUpdateMaterialNote = async (id: string, newContent: string) => {
		try {
			const updated = await updateNoteMutation.mutateAsync({
				id,
				updates: { content: newContent },
			});
			setSearchResults((prev) =>
				prev.map((n) => (n.id === updated.id ? updated : n)),
			);
		} catch (err) {
			console.error("Failed to update material note:", err);
			toast.error(t("toast.saveNoteFailed"));
			throw err;
		}
	};

	const handleUpdateMaterialNoteType = async (
		id: string,
		newType: NoteType,
	) => {
		try {
			const updated = await updateNoteMutation.mutateAsync({
				id,
				updates: { note_type: newType },
			});
			setSearchResults((prev) =>
				prev.map((n) => (n.id === updated.id ? updated : n)),
			);
		} catch (err) {
			console.error("Failed to update material note type:", err);
			toast.error(t("toast.saveNoteFailed"));
			throw err;
		}
	};

	const handleToggleMaterialNoteResolved = async (id: string) => {
		const target = searchResults.find((n) => n.id === id);
		if (!target) return;
		try {
			const updated = await updateNoteMutation.mutateAsync({
				id,
				updates: { is_resolved: !target.is_resolved },
			});
			setSearchResults((prev) =>
				prev.map((n) => (n.id === updated.id ? updated : n)),
			);
		} catch (err) {
			console.error("Failed to toggle material note resolved:", err);
			toast.error(t("toast.saveNoteFailed"));
			throw err;
		}
	};

	const handleAddNote = async (content: string, type: NoteType) => {
		try {
			const {
				data: { user },
			} = await supabase.auth.getUser();

			if (!user) throw new Error("User not authenticated");

			// Always keep in-memory for both New and Existing drafts (In-Memory First Pattern)
			const now = new Date().toISOString();
			const tempNote: Note = {
				id: crypto.randomUUID(),
				content,
				note_type: type,
				draft_id: targetDraftId || null,
				scope: "draft",
				url_pattern: targetDraftId ? `sitecue://draft/${targetDraftId}` : "",
				user_id: user.id,
				created_at: now,
				updated_at: now,
				is_expanded: false,
				is_favorite: false,
				is_pinned: false,
				is_resolved: false,
				sort_order: reviewNotes.length,
				tags: extractTags(content),
				deleted_at: null,
			};
			setReviewNotes((prev) => [tempNote, ...prev]);
			setHasUnsavedNotesChanges(true);
		} catch (error) {
			console.error("Failed to add note:", error);
			throw error;
		}
	};

	const handleUpdateNote = (id: string, newContent: string) => {
		setReviewNotes((prev) =>
			prev.map((n) =>
				n.id === id
					? { ...n, content: newContent, tags: extractTags(newContent) }
					: n,
			),
		);
		setHasUnsavedNotesChanges(true);
	};

	const handleUpdateNoteType = (id: string, newType: NoteType) => {
		setReviewNotes((prev) =>
			prev.map((n) => (n.id === id ? { ...n, note_type: newType } : n)),
		);
		setHasUnsavedNotesChanges(true);
	};

	const handleToggleNoteResolved = (id: string) => {
		setReviewNotes((prev) =>
			prev.map((n) =>
				n.id === id ? { ...n, is_resolved: !n.is_resolved } : n,
			),
		);
		setHasUnsavedNotesChanges(true);
	};

	const handleDeleteNote = (id: string) => {
		const noteToDelete = reviewNotes.find((n) => n.id === id);
		if (noteToDelete?.draft_id) {
			setDeletedNoteIds((prev) => [...prev, id]);
		}
		setReviewNotes((prev) => prev.filter((n) => n.id !== id));
		setHasUnsavedNotesChanges(true);
	};

	const handleDeleteAllNotes = () => {
		const dbNotesIds = reviewNotes.filter((n) => n.draft_id).map((n) => n.id);
		if (dbNotesIds.length > 0) {
			setDeletedNoteIds((prev) => [...prev, ...dbNotesIds]);
		}
		setReviewNotes([]);
		setHasUnsavedNotesChanges(true);
	};

	const handleReorderNotes = (newOrder: Note[]) => {
		setReviewNotes(newOrder);
		setHasUnsavedNotesChanges(true);
	};

	const handleInsertToEditor = (noteContent: string) => {
		pushToHistory(content);
		const activeEditor = isLargeDesktop
			? editorRef.current
			: mobileEditorRef.current;
		const insertedContent = activeEditor?.insertAtCursor(noteContent, {
			shouldFocus: !isPreview,
		});
		const nextContent =
			insertedContent !== null && insertedContent !== undefined
				? insertedContent
				: content
					? `${content}\n\n${noteContent}`
					: noteContent;
		setContent(nextContent);
		pushToHistory(nextContent);
		if (!isDesktop) {
			setIsMobileDrawerOpen(false);
		}
	};

	const handleWeave = async () => {
		if (isWeaving) return;

		// Save current state before weave
		pushToHistory(content);

		// 未解決のノート（!is_resolved）のみを Weave の対象とする
		const activeReviewNotes = reviewNotes.filter((n) => !n.is_resolved);

		const { newContent, planError, error } = await generateWeave(
			content,
			activeReviewNotes,
			activeTemplate,
		);

		if (planError) {
			openPaywall("ai");
			return;
		}

		if (error) {
			return;
		}

		if (newContent) {
			setContent(newContent);
			pushToHistory(newContent);

			// Auto-Consume only active review notes used in Weave
			const noteIdsToDelete = activeReviewNotes.map((note) => note.id);
			if (noteIdsToDelete.length > 0) {
				deleteNotesMutation.mutate(noteIdsToDelete);
			}
			setReviewNotes((prev) => prev.filter((n) => n.is_resolved));
		}
	};

	const handleGenerateReview = async () => {
		if (isGeneratingReview) return;

		const { newNotes, planError, error } = await generateReview(
			content,
			targetDraftId,
		);

		if (planError) {
			openPaywall("ai");
			return;
		}

		if (error) {
			return;
		}

		if (newNotes) {
			setReviewNotes((prev) => [...newNotes, ...prev]);
			setHasUnsavedNotesChanges(true);
		}
	};

	const handleGenerateHint = async (
		contextText: string,
		isExplicit: boolean = false,
	): Promise<string | null> => {
		return generateHint(contextText, isExplicit);
	};

	const charCount = content.length;
	const templateLimit = activeTemplate?.max_length;
	const absoluteLimit = APP_LIMITS.MAX_DRAFT_LENGTH;
	const effectiveLimit = templateLimit ?? absoluteLimit;

	const isNearLimit = charCount >= effectiveLimit * 0.9;
	const isOverLimit = charCount > effectiveLimit;

	const handleSave = async () => {
		if (isOverLimit) return;
		setStatus("saving");
		try {
			const {
				data: { user },
			} = await supabase.auth.getUser();
			if (!user) throw new Error("Not authenticated");

			const metadata =
				activeTemplate?.name === "Zenn"
					? { slug }
					: activeDraft?.metadata || {};

			const extractedTags = extractTags(content);
			let currentDraftId = targetDraftId;

			let savedDraftData: Draft;

			if (currentDraftId) {
				savedDraftData = await updateDraftMutation.mutateAsync({
					id: currentDraftId,
					updates: {
						title,
						content,
						template_id: activeTemplate?.id || null,
						metadata,
						tags: extractedTags,
						updated_at: new Date().toISOString(),
					},
				});
			} else {
				savedDraftData = await createDraftMutation.mutateAsync({
					title,
					content,
					template_id: activeTemplate?.id || null,
					metadata,
					tags: extractedTags,
					updated_at: new Date().toISOString(),
				});
				currentDraftId = savedDraftData.id;
			}

			if (currentDraftId) {
				// 1. Handle Deletions
				if (deletedNoteIds.length > 0) {
					await deleteNotesMutation.mutateAsync(deletedNoteIds);
				}

				// 2. Handle Upserts (Additions & Updates)
				if (reviewNotes.length >= 0) {
					// biome-ignore lint/suspicious/noExplicitAny: Supabase upsert payload
					const notesToUpsert: any[] = reviewNotes.map((n, index) => ({
						id: n.id,
						content: n.content,
						note_type: n.note_type,
						draft_id: currentDraftId,
						scope: n.scope,
						url_pattern: n.draft_id
							? n.url_pattern
							: `sitecue://draft/${currentDraftId}`,
						user_id: user.id,
						sort_order: index,
						is_expanded: n.is_expanded || false,
						is_favorite: n.is_favorite || false,
						is_pinned: n.is_pinned || false,
						is_resolved: n.is_resolved || false,
						tags: extractTags(n.content),
					}));

					if (notesToUpsert.length > 0) {
						await upsertNotesMutation.mutateAsync(notesToUpsert);
					}
				}

				setDeletedNoteIds([]);
				setSavedState({ content, title, slug });
				setSavedDraftMeta((prev) => ({
					createdAt: savedDraftData.created_at ?? prev.createdAt,
					updatedAt: savedDraftData.updated_at ?? new Date().toISOString(),
				}));
				setHasUnsavedNotesChanges(false);

				if (!targetDraftId) {
					setSavedDraftId(currentDraftId);
					const search =
						typeof window !== "undefined" ? window.location.search : "";
					window.history.replaceState(
						null,
						"",
						`/studio/${currentDraftId}${search}`,
					);
				}
			}

			setStatus("success");
			setTimeout(() => {
				setStatus("idle");
			}, 2000);
		} catch (err: unknown) {
			console.error("Failed to save draft:", err);
			const errorMessage =
				err instanceof Error
					? err.message.toLowerCase()
					: typeof err === "object" && err !== null && "message" in err
						? String((err as { message: unknown }).message).toLowerCase()
						: String(err).toLowerCase();

			if (errorMessage.includes("limit reached")) {
				openPaywall(errorMessage.includes("draft") ? "drafts" : "notes");
			} else {
				const rawMsg =
					err instanceof Error
						? err.message
						: typeof err === "object" && err !== null && "message" in err
							? String((err as { message: unknown }).message)
							: "";
				toast.error(
					rawMsg
						? `${t("toast.saveDraftFailed")}: ${rawMsg}`
						: t("toast.saveDraftFailed"),
				);
			}
			setStatus("error");
		}
	};

	const updatePane = (pane: "outline" | "review" | "materials") => {
		setActivePane(pane);
		setIsPanelOpen(true);
		// Passive URL sync without trigger router re-render
		const params = new URLSearchParams(window.location.search);
		params.set("tab", pane);
		window.history.replaceState(null, "", `?${params.toString()}`);
	};

	const handleTemplateSaved = async (newTemplate: Template) => {
		setSelectedTemplate(newTemplate);
		setIsSaveTemplateDialogOpen(false);
		// If draft is already saved in DB, update its template_id immediately
		if (targetDraftId) {
			await updateDraftMutation.mutateAsync({
				id: targetDraftId,
				updates: { template_id: newTemplate.id },
			});
		}
	};

	const handleTogglePreview = () => {
		setIsPreview((prev) => !prev);
	};

	const renderTitleArea = () => {
		if (isPreview) {
			const hasTitle = title.trim().length > 0;
			const hasZennSlug =
				activeTemplate?.name === "Zenn" && slug.trim().length > 0;
			if (!hasTitle && !hasZennSlug) return null;
			return (
				<div className="flex flex-col gap-4">
					<div className="grid gap-4">
						{hasTitle && (
							<div className="flex items-start gap-2 group/title">
								<h1 className="w-full text-3xl md:text-4xl font-extrabold leading-tight break-words text-action">
									{title}
								</h1>
								<InlineCopyButton
									text={title}
									className="mt-2 opacity-100 md:opacity-0 md:group-hover/title:opacity-100 transition-opacity"
								/>
							</div>
						)}
						{hasZennSlug && (
							<div className="flex items-center gap-2 text-sm text-neutral-400 group/slug">
								<span>slug:</span>
								<span className="flex-1 font-mono truncate">{slug}</span>
								<InlineCopyButton
									text={slug}
									className="opacity-100 md:opacity-0 md:group-hover/slug:opacity-100 transition-opacity"
								/>
							</div>
						)}
					</div>
				</div>
			);
		}

		return (
			<div className="flex flex-col gap-4">
				<div className="grid gap-4">
					<div className="flex items-start gap-2 group/title">
						<TextareaAutosize
							placeholder={
								activeTemplate?.name === "Zenn"
									? t("studio.enterArticleTitle")
									: t("studio.titleOptional")
							}
							value={title}
							onChange={(e) => setTitle(e.target.value)}
							className="w-full bg-transparent text-3xl md:text-4xl font-extrabold placeholder:text-neutral-300 focus:outline-none resize-none leading-tight"
						/>
						<InlineCopyButton
							text={title}
							className="mt-2 opacity-100 md:opacity-0 md:group-hover/title:opacity-100 transition-opacity"
						/>
					</div>
					{activeTemplate?.name === "Zenn" && (
						<div className="flex items-center gap-2 text-sm text-neutral-400 group/slug">
							<span>slug:</span>
							<input
								type="text"
								placeholder="example-article-slug"
								value={slug}
								onChange={(e) => setSlug(e.target.value)}
								className="flex-1 bg-transparent font-mono focus:outline-none"
							/>
							<InlineCopyButton
								text={slug}
								className="opacity-100 md:opacity-0 md:group-hover/slug:opacity-100 transition-opacity"
							/>
						</div>
					)}
				</div>
			</div>
		);
	};

	const renderPreviewContainer = (
		ref: React.RefObject<HTMLDivElement | null>,
	) => (
		<div
			ref={ref}
			className="min-h-[200px] rounded-xl bg-base-surface/30 border border-base-border/50 p-4 md:p-6"
		>
			{content.trim() ? (
				<MarkdownRenderer content={content} />
			) : (
				<p className="text-sm text-muted-foreground italic">
					{t("studio.nothingToPreview")}
				</p>
			)}
		</div>
	);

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
						className="flex h-full flex-col overflow-hidden border-r border-base-border bg-base-bg"
						defaultSize="65%"
						minSize="30%"
					>
						<DraftEditorHeader
							isSidebarOpen={isSidebarOpen}
							canUndo={historyIndex > 0}
							canRedo={historyIndex < historyLength - 1}
							onUndo={handleUndo}
							onRedo={handleRedo}
							onSave={handleSave}
							status={status}
							hasDraftId={!!targetDraftId}
							onSaveAsTemplate={() => setIsSaveTemplateDialogOpen(true)}
							onDeleteDraft={handleDeleteDraft}
							isOverLimit={isOverLimit}
							isDirty={isDirty}
							backHref="/notes?view=drafts"
							onBack={handleBack}
							createdAt={
								savedDraftMeta.createdAt ?? activeDraft?.created_at ?? null
							}
							updatedAt={
								savedDraftMeta.updatedAt ?? activeDraft?.updated_at ?? null
							}
							isPreview={isPreview}
							onTogglePreview={handleTogglePreview}
						/>

						<div className="flex-1 overflow-y-auto px-4 py-8 md:px-8 md:py-10">
							<div className="relative max-w-4xl mx-auto w-full flex flex-col gap-8">
								{/* Metadata & Title Area */}
								{renderTitleArea()}

								{/* Editor Area */}
								<div className="relative w-full pb-32">
									<div className={cn(isPreview && "hidden")}>
										<div className="absolute top-4 right-4 z-10">
											<InlineCopyButton
												text={content}
												className="bg-white/80 backdrop-blur shadow-sm border border-neutral-100"
											/>
										</div>
										<Suspense
											fallback={
												<StudioEditorSkeleton hasDraftId={!!targetDraftId} />
											}
										>
											<SWRBoundary
												data={draftId ? activeDraft : activeTemplate || content}
												isLoading={!!draftId && isDraftLoading && !activeDraft}
												fallback={
													<StudioEditorSkeleton hasDraftId={!!targetDraftId} />
												}
											>
												{() => (
													<StudioEditor
														ref={editorRef}
														value={content}
														onChange={(val) => setContent(val)}
														placeholder={t("studio.writeThoughts")}
														isDirty={isDirty}
														onGenerateHint={handleGenerateHint}
													/>
												)}
											</SWRBoundary>
										</Suspense>
									</div>
									{isPreview && renderPreviewContainer(previewRef)}
									<div className="flex justify-between items-center pt-2 text-[10px] font-mono font-bold text-neutral-400">
										<span className="text-sm font-medium text-neutral-500 uppercase tracking-widest">
											{activeTemplate
												? `${t("studio.templateLabel")}: ${activeTemplate.name}`
												: ""}
										</span>
										{isNearLimit ? (
											<span
												className={cn(
													isOverLimit ? "text-note-alert" : "text-note-idea",
												)}
											>
												{charCount.toLocaleString()} /{" "}
												{effectiveLimit.toLocaleString()} {t("common.chars")}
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
						minSize="360px"
					>
						<header className="border-b border-base-border p-2">
							<div className="flex rounded-full bg-base-surface p-1">
								<button
									type="button"
									onClick={() => updatePane("outline")}
									className={cn(
										"flex-1 rounded-full py-1.5 text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
										activePane === "outline"
											? "bg-action text-action-text shadow-sm"
											: "text-neutral-500 hover-safe:text-action",
									)}
								>
									{t("studio.outline")}
								</button>
								<button
									type="button"
									onClick={() => updatePane("review")}
									className={cn(
										"flex-1 rounded-full py-1.5 text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
										activePane === "review"
											? "bg-action text-action-text shadow-sm"
											: "text-neutral-500 hover-safe:text-action",
									)}
								>
									{t("studio.review")}
								</button>
								<button
									type="button"
									onClick={() => updatePane("materials")}
									className={cn(
										"flex-1 rounded-full py-1.5 text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
										activePane === "materials"
											? "bg-action text-action-text shadow-sm"
											: "text-neutral-500 hover-safe:text-action",
									)}
								>
									{t("studio.materials")}
								</button>
							</div>
						</header>

						{/* Tab Content */}
						<div className="flex-1 overflow-hidden">
							{activePane === "outline" ? (
								<StudioOutlinePane
									content={content}
									onSelectHeading={handleSelectHeading}
								/>
							) : activePane === "review" ? (
								<StudioReviewPane
									reviewNotes={reviewNotes}
									isLoadingReview={isLoadingReview}
									draftTitle={title}
									draftContent={content}
									onAddNote={handleAddNote}
									onUpdateNote={handleUpdateNote}
									onUpdateNoteType={handleUpdateNoteType}
									onToggleNoteResolved={handleToggleNoteResolved}
									onDeleteNote={handleDeleteNote}
									onDeleteAllNotes={handleDeleteAllNotes}
									onReorderNotes={handleReorderNotes}
									onInsertToEditor={handleInsertToEditor}
									onWeave={handleWeave}
									isWeaving={isWeaving}
									onGenerateReview={handleGenerateReview}
									isGeneratingReview={isGeneratingReview}
								/>
							) : (
								<StudioMaterialsPane
									searchKeyword={searchKeyword}
									onSearchKeywordChange={setSearchKeyword}
									onSearch={handleSearch}
									searchResults={searchResults}
									isSearching={isSearching}
									onUpdateNote={handleUpdateMaterialNote}
									onUpdateNoteType={handleUpdateMaterialNoteType}
									onToggleNoteResolved={handleToggleMaterialNoteResolved}
								/>
							)}
						</div>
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
					{/* 左ペイン: メインエディタ */}
					<div className="h-full w-full flex flex-col overflow-hidden min-w-0 bg-base-bg">
						<DraftEditorHeader
							isSidebarOpen={isSidebarOpen}
							canUndo={historyIndex > 0}
							canRedo={historyIndex < historyLength - 1}
							onUndo={handleUndo}
							onRedo={handleRedo}
							onSave={handleSave}
							status={status}
							hasDraftId={!!targetDraftId}
							onSaveAsTemplate={() => setIsSaveTemplateDialogOpen(true)}
							onDeleteDraft={handleDeleteDraft}
							isOverLimit={isOverLimit}
							isDirty={isDirty}
							backHref="/notes?view=drafts"
							onBack={handleBack}
							createdAt={
								savedDraftMeta.createdAt ?? activeDraft?.created_at ?? null
							}
							updatedAt={
								savedDraftMeta.updatedAt ?? activeDraft?.updated_at ?? null
							}
							isPreview={isPreview}
							onTogglePreview={handleTogglePreview}
						/>

						<div className="flex-1 overflow-y-auto px-4 py-8 md:px-8 md:py-10">
							<div className="relative max-w-4xl mx-auto w-full flex flex-col gap-8">
								{/* Metadata & Title Area */}
								{renderTitleArea()}

								{/* Editor Area */}
								<div className="relative w-full pb-32">
									<div className={cn(isPreview && "hidden")}>
										<div className="absolute top-4 right-4 z-10">
											<InlineCopyButton
												text={content}
												className="bg-white/80 backdrop-blur shadow-sm border border-neutral-100"
											/>
										</div>
										<Suspense
											fallback={
												<StudioEditorSkeleton hasDraftId={!!targetDraftId} />
											}
										>
											<SWRBoundary
												data={draftId ? activeDraft : activeTemplate || content}
												isLoading={!!draftId && isDraftLoading && !activeDraft}
												fallback={
													<StudioEditorSkeleton hasDraftId={!!targetDraftId} />
												}
											>
												{() => (
													<StudioEditor
														ref={mobileEditorRef}
														value={content}
														onChange={(val) => setContent(val)}
														placeholder="Write down your thoughts..."
														isDirty={isDirty}
														onGenerateHint={handleGenerateHint}
													/>
												)}
											</SWRBoundary>
										</Suspense>
									</div>
									{isPreview && renderPreviewContainer(mobilePreviewRef)}
									<div className="flex justify-between items-center pt-2 text-[10px] font-mono font-bold text-neutral-400">
										<span className="text-sm font-medium text-neutral-500 uppercase tracking-widest">
											{activeTemplate
												? `${t("studio.templateLabel")}: ${activeTemplate.name}`
												: ""}
										</span>
										{isNearLimit ? (
											<span
												className={cn(
													isOverLimit ? "text-note-alert" : "text-note-idea",
												)}
											>
												{charCount.toLocaleString()} /{" "}
												{effectiveLimit.toLocaleString()} chars
											</span>
										) : (
											<span>{charCount.toLocaleString()} chars</span>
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

					{/* 右ペイン (Tablet width = 380px/400px, absolute overlay) */}
					{isTabletPortrait && (
						<div
							className={cn(
								"absolute right-0 top-0 bottom-0 z-30 w-[380px] md:w-[400px] bg-base-surface border-l border-base-border shadow-2xl transition-transform duration-300 ease-in-out flex flex-col overflow-hidden",
								isPanelOpen
									? "translate-x-0"
									: "translate-x-full pointer-events-none",
							)}
						>
							<header className="border-b border-base-border p-2">
								<div className="flex rounded-full bg-base-surface p-1">
									<button
										type="button"
										onClick={() => updatePane("outline")}
										className={cn(
											"flex-1 rounded-full py-1.5 text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
											activePane === "outline"
												? "bg-action text-action-text shadow-sm"
												: "text-neutral-500 hover-safe:text-action",
										)}
									>
										{t("studio.outline")}
									</button>
									<button
										type="button"
										onClick={() => updatePane("review")}
										className={cn(
											"flex-1 rounded-full py-1.5 text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
											activePane === "review"
												? "bg-action text-action-text shadow-sm"
												: "text-neutral-500 hover-safe:text-action",
										)}
									>
										{t("studio.review")}
									</button>
									<button
										type="button"
										onClick={() => updatePane("materials")}
										className={cn(
											"flex-1 rounded-full py-1.5 text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
											activePane === "materials"
												? "bg-action text-action-text shadow-sm"
												: "text-neutral-500 hover-safe:text-action",
										)}
									>
										{t("studio.materials")}
									</button>
								</div>
							</header>

							{/* Tab Content */}
							<div className="flex-1 overflow-hidden">
								{activePane === "outline" ? (
									<StudioOutlinePane
										content={content}
										onSelectHeading={handleSelectHeading}
									/>
								) : activePane === "review" ? (
									<StudioReviewPane
										reviewNotes={reviewNotes}
										isLoadingReview={isLoadingReview}
										draftTitle={title}
										draftContent={content}
										onAddNote={handleAddNote}
										onUpdateNote={handleUpdateNote}
										onUpdateNoteType={handleUpdateNoteType}
										onToggleNoteResolved={handleToggleNoteResolved}
										onDeleteNote={handleDeleteNote}
										onDeleteAllNotes={handleDeleteAllNotes}
										onReorderNotes={handleReorderNotes}
										onInsertToEditor={handleInsertToEditor}
										onWeave={handleWeave}
										isWeaving={isWeaving}
										onGenerateReview={handleGenerateReview}
										isGeneratingReview={isGeneratingReview}
									/>
								) : (
									<StudioMaterialsPane
										searchKeyword={searchKeyword}
										onSearchKeywordChange={setSearchKeyword}
										onSearch={handleSearch}
										searchResults={searchResults}
										isSearching={isSearching}
										onUpdateNote={handleUpdateMaterialNote}
										onUpdateNoteType={handleUpdateMaterialNoteType}
										onToggleNoteResolved={handleToggleMaterialNoteResolved}
									/>
								)}
							</div>
						</div>
					)}
				</div>

				{/* Floating Mobile Trigger */}
				{!isDesktop && (
					<div className="fixed bottom-6 right-6 z-50">
						<Drawer
							open={isMobileDrawerOpen}
							onOpenChange={setIsMobileDrawerOpen}
						>
							<DrawerTrigger asChild>
								<button
									type="button"
									className="flex h-14 items-center justify-center gap-2 rounded-full bg-action px-6 text-action-text shadow-xl transition-transform hover:scale-105 active:scale-95 cursor-pointer"
								>
									<PanelRight className="h-5 w-5" aria-hidden="true" />
									<span className="text-sm font-bold">{t("studio.panel")}</span>
								</button>
							</DrawerTrigger>
							<DrawerContent className="!mt-0 !h-[100dvh] !max-h-none rounded-t-2xl rounded-b-none p-0 flex flex-col overflow-hidden bg-base-bg border-none">
								<DrawerHeader className="sr-only">
									<DrawerTitle>Weave Studio</DrawerTitle>
									<DrawerDescription>
										Access AI Weave and Materials
									</DrawerDescription>
								</DrawerHeader>

								{/* Mobile Header with Back Button */}
								<div className="shrink-0 flex flex-col px-4 pt-2 pb-3 border-b border-base-border mt-2 bg-base-bg">
									<div className="flex items-center mb-3">
										<Button
											onClick={() => setIsMobileDrawerOpen(false)}
											type="button"
											variant="ghost"
											className="gap-2 px-2 -ml-2 text-action hover-safe:bg-base-surface cursor-pointer"
										>
											<ArrowLeft aria-hidden="true" className="w-5 h-5" />
											{t("studio.editor")}
										</Button>
									</div>
									{/* Tab Navigation */}
									<div className="flex rounded-full bg-base-surface p-1">
										<button
											type="button"
											onClick={() => updatePane("outline")}
											className={cn(
												"flex-1 rounded-full py-1.5 text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
												activePane === "outline"
													? "bg-action text-action-text shadow-sm"
													: "text-neutral-500 hover-safe:text-action",
											)}
										>
											{t("studio.outline")}
										</button>
										<button
											type="button"
											onClick={() => updatePane("review")}
											className={cn(
												"flex-1 rounded-full py-1.5 text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
												activePane === "review"
													? "bg-action text-action-text shadow-sm"
													: "text-neutral-500 hover-safe:text-action",
											)}
										>
											{t("studio.review")}
										</button>
										<button
											type="button"
											onClick={() => updatePane("materials")}
											className={cn(
												"flex-1 rounded-full py-1.5 text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
												activePane === "materials"
													? "bg-action text-action-text shadow-sm"
													: "text-neutral-500 hover-safe:text-action",
											)}
										>
											{t("studio.materials")}
										</button>
									</div>
								</div>

								<div className="flex-1 overflow-hidden">
									{activePane === "outline" ? (
										<StudioOutlinePane
											content={content}
											onSelectHeading={handleSelectHeading}
										/>
									) : activePane === "review" ? (
										<StudioReviewPane
											reviewNotes={reviewNotes}
											isLoadingReview={isLoadingReview}
											draftTitle={title}
											draftContent={content}
											onAddNote={handleAddNote}
											onUpdateNote={handleUpdateNote}
											onUpdateNoteType={handleUpdateNoteType}
											onToggleNoteResolved={handleToggleNoteResolved}
											onDeleteNote={handleDeleteNote}
											onDeleteAllNotes={handleDeleteAllNotes}
											onReorderNotes={handleReorderNotes}
											onInsertToEditor={handleInsertToEditor}
											onWeave={handleWeave}
											isWeaving={isWeaving}
											onGenerateReview={handleGenerateReview}
											isGeneratingReview={isGeneratingReview}
										/>
									) : (
										<StudioMaterialsPane
											searchKeyword={searchKeyword}
											onSearchKeywordChange={setSearchKeyword}
											onSearch={handleSearch}
											searchResults={searchResults}
											isSearching={isSearching}
											onUpdateNote={handleUpdateMaterialNote}
											onUpdateNoteType={handleUpdateMaterialNoteType}
											onToggleNoteResolved={handleToggleMaterialNoteResolved}
										/>
									)}
								</div>
							</DrawerContent>
						</Drawer>
					</div>
				)}
			</div>

			<SaveAsTemplateDialog
				isOpen={isSaveTemplateDialogOpen}
				onOpenChange={setIsSaveTemplateDialogOpen}
				initialTitle={title}
				initialContent={content}
				onSuccess={handleTemplateSaved}
			/>
		</div>
	);
}
