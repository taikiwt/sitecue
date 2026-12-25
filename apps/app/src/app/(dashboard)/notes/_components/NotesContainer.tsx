"use client";

import {
	type Diary,
	fetchNoteContents,
	fetchNotesListSlim,
} from "@sitecue/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import {
	Suspense,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { SWRBoundary } from "@/components/ui/swr-boundary";
import { getCachedAuthUser } from "@/hooks/useAuthQuery";
import { useFetchDiaries } from "@/hooks/useDiariesQuery";
import { useFetchDraft, useFetchDrafts } from "@/hooks/useDraftsQuery";
import {
	BULK_COPY_MAX_NOTES,
	NOTES_QUERY_KEY,
	useFetchNote,
	useFetchNoteDomainPages,
	useFetchNoteDomainSummaries,
	useFetchNotesList,
	useSearchNotes,
} from "@/hooks/useNotesQuery";
import { createClient } from "@/utils/supabase/client";
import type {
	Draft,
	Note,
	NotesListScopeType,
	SearchParams,
	SlimNote,
} from "../types";
import type { FilterType } from "./MiddlePaneHeader";
import { MiddlePaneList } from "./MiddlePaneList";
import {
	MiddlePaneListSkeleton,
	NotesContainerSkeleton,
	RightPaneSkeleton,
} from "./NotesSkeletons";
import { ResponsiveNotesLayout } from "./ResponsiveNotesLayout";
import { RightPaneDetail } from "./RightPaneDetail";

export { NotesContainerSkeleton };

export function NotesContainer() {
	const searchParams = useSearchParams();
	const queryClient = useQueryClient();

	const params: SearchParams = useMemo(() => {
		return {
			view: searchParams.get("view") as SearchParams["view"],
			domain: searchParams.get("domain") || undefined,
			exact: searchParams.get("exact") || undefined,
			noteId: searchParams.get("noteId") || undefined,
			draftId: searchParams.get("draftId") || undefined,
			new: searchParams.get("new") || undefined,
			q: searchParams.get("q") || undefined,
			tags: searchParams.get("tags") || undefined,
			year: searchParams.get("year") || undefined,
			month: searchParams.get("month") || undefined,
			date: searchParams.get("date") || undefined,
		};
	}, [searchParams]);

	const { domain, exact } = params;
	const isNewNote = params.new === "note";
	const isSearchActive = Boolean(params.q || params.tags);

	const effectiveView = useMemo(() => {
		const rawView = params.view as string | undefined;
		if (params.domain === "inbox") return "inbox";
		if (
			rawView &&
			["domains", "inbox", "drafts", "diaries"].includes(rawView)
		) {
			return rawView as SearchParams["view"] & string;
		}
		return "domains";
	}, [params.view, params.domain]);

	const [filterType, setFilterType] = useState<FilterType>("all");
	const [showResolved, setShowResolved] = useState(false);
	const [submittedSearch, setSubmittedSearch] = useState("");

	const resolvedContext = useMemo(() => {
		if (effectiveView === "inbox" || domain === "inbox") return "inbox";
		if (effectiveView === "drafts") return "drafts";
		if (effectiveView === "diaries") return "diaries";
		if (domain) return `${domain}:${exact || "root"}`;
		return "domains-root";
	}, [effectiveView, domain, exact]);

	const prevContextRef = useRef(resolvedContext);
	useEffect(() => {
		if (prevContextRef.current !== resolvedContext) {
			setFilterType("all");
			setSubmittedSearch("");
			prevContextRef.current = resolvedContext;
		}
	}, [resolvedContext]);

	const isDomainListView =
		!isSearchActive && effectiveView === "domains" && !domain;
	const isDomainPagesView =
		!isSearchActive && Boolean(domain && domain !== "inbox" && !exact);
	const isNotesListView =
		!isSearchActive &&
		(effectiveView === "inbox" ||
			domain === "inbox" ||
			Boolean(domain && domain !== "inbox" && exact));

	const listScopeType: NotesListScopeType = useMemo(() => {
		if (effectiveView === "inbox" || domain === "inbox") return "inbox";
		if (exact === "all") return "domain_all";
		if (exact === "domain") return "domain_only";
		return "exact";
	}, [effectiveView, domain, exact]);

	const { data: domainSummaries, isLoading: isDomainSummariesLoading } =
		useFetchNoteDomainSummaries({ enabled: isDomainListView });

	const { data: domainPages, isLoading: isDomainPagesLoading } =
		useFetchNoteDomainPages(domain, { enabled: isDomainPagesView });

	const listQueryParams = useMemo(
		() => ({
			scopeType: listScopeType,
			domain: domain ?? null,
			exact: exact ?? null,
			noteType: filterType,
			includeResolved: showResolved,
			search: submittedSearch,
		}),
		[listScopeType, domain, exact, filterType, showResolved, submittedSearch],
	);

	const {
		data: notesListPages,
		isLoading: isNotesListLoading,
		hasNextPage,
		isFetchingNextPage,
		fetchNextPage,
	} = useFetchNotesList(listQueryParams, { enabled: isNotesListView });

	const { data: drafts = [], isLoading: isDraftsLoading } = useFetchDrafts(
		undefined,
		{ enabled: !isSearchActive && effectiveView === "drafts" },
	);

	const { data: diaries = [], isLoading: isDiariesLoading } = useFetchDiaries({
		enabled: !isSearchActive && effectiveView === "diaries",
	});

	const { data: searchResults, isLoading: isUrlSearchLoading } = useSearchNotes(
		params.q,
		params.tags,
		{ enabled: isSearchActive },
	);

	const listNotes: SlimNote[] = useMemo(() => {
		if (isSearchActive) {
			return searchResults?.notes ?? [];
		}
		return notesListPages?.pages.flatMap((page) => page.items) ?? [];
	}, [isSearchActive, searchResults?.notes, notesListPages?.pages]);

	const notesTotalCount = useMemo(() => {
		if (isSearchActive) {
			return (searchResults?.notes ?? []).filter((n) => {
				if (n.is_resolved && !showResolved) return false;
				if (filterType !== "all" && n.note_type !== filterType) return false;
				return true;
			}).length;
		}
		return notesListPages?.pages[0]?.total_count ?? listNotes.length;
	}, [
		isSearchActive,
		searchResults?.notes,
		showResolved,
		filterType,
		notesListPages?.pages,
		listNotes.length,
	]);

	// 右ペイン用ノート解決（短文は0ms表示、長文/一覧未存在は0ms並列取得＋スニペット遮断）
	const cachedListNote = useMemo(() => {
		if (!params.noteId) return undefined;
		return listNotes.find((n) => n.id === params.noteId);
	}, [listNotes, params.noteId]);

	const isShortListNote = Boolean(
		cachedListNote &&
			cachedListNote.content !== undefined &&
			!cachedListNote.is_truncated,
	);

	const shouldFetchSelectedNote = Boolean(params.noteId) && !isShortListNote;

	const { data: fetchedSelectedNote, isLoading: isSelectedNoteLoading } =
		useFetchNote(params.noteId, { enabled: shouldFetchSelectedNote });

	const selectedNote: Note | undefined = useMemo(() => {
		if (!params.noteId) return undefined;
		if (isShortListNote && cachedListNote) return cachedListNote;
		if (fetchedSelectedNote) return fetchedSelectedNote;
		if (cachedListNote) {
			// 長文スニペットをそのまま表示・編集させないよう content を undefined 化してスケルトン保護
			return {
				...cachedListNote,
				content: undefined as unknown as string,
			};
		}
		return undefined;
	}, [params.noteId, isShortListNote, cachedListNote, fetchedSelectedNote]);

	const { data: selectedDraft, isLoading: isSelectedDraftLoading } =
		useFetchDraft(params.draftId);

	const isTabReady = useMemo(() => {
		if (isSearchActive) {
			return searchResults !== undefined || !isUrlSearchLoading;
		}
		if (effectiveView === "drafts") {
			return drafts.length > 0 || !isDraftsLoading;
		}
		if (effectiveView === "diaries") {
			return diaries.length > 0 || !isDiariesLoading;
		}
		if (isDomainListView) {
			return domainSummaries !== undefined || !isDomainSummariesLoading;
		}
		if (isDomainPagesView) {
			return domainPages !== undefined || !isDomainPagesLoading;
		}
		return notesListPages !== undefined || !isNotesListLoading;
	}, [
		isSearchActive,
		searchResults,
		isUrlSearchLoading,
		effectiveView,
		drafts.length,
		isDraftsLoading,
		diaries.length,
		isDiariesLoading,
		isDomainListView,
		domainSummaries,
		isDomainSummariesLoading,
		isDomainPagesView,
		domainPages,
		isDomainPagesLoading,
		notesListPages,
		isNotesListLoading,
	]);

	const filteredItems: (SlimNote | Draft | Diary)[] = useMemo(() => {
		if (!isTabReady) return [];
		if (isSearchActive) {
			return [
				...(searchResults?.notes ?? []),
				...(searchResults?.drafts ?? []),
			];
		}
		if (effectiveView === "drafts") return drafts;
		if (effectiveView === "diaries") return diaries;
		if (isNotesListView) return listNotes;
		return [];
	}, [
		isTabReady,
		isSearchActive,
		searchResults,
		effectiveView,
		drafts,
		diaries,
		isNotesListView,
		listNotes,
	]);

	const handleLoadMoreNotes = useCallback(() => {
		if (isNotesListView && hasNextPage && !isFetchingNextPage) {
			void fetchNextPage();
		}
	}, [isNotesListView, hasNextPage, isFetchingNextPage, fetchNextPage]);

	const handleResolveBulkCopyNotes = useCallback(async (): Promise<Note[]> => {
		const supabase = createClient();
		let targetNotes: SlimNote[] = listNotes;

		if (
			isNotesListView &&
			notesTotalCount > listNotes.length &&
			notesTotalCount <= BULK_COPY_MAX_NOTES
		) {
			const user = await getCachedAuthUser(queryClient, supabase);
			if (user) {
				const fullPage = await fetchNotesListSlim(supabase, {
					userId: user.id,
					scopeType: listQueryParams.scopeType,
					domain: listQueryParams.domain,
					exact: listQueryParams.exact,
					noteType: listQueryParams.noteType,
					includeResolved: listQueryParams.includeResolved,
					search: listQueryParams.search,
					limit: BULK_COPY_MAX_NOTES,
					offset: 0,
				});
				targetNotes = fullPage.items;
			}
		} else if (isSearchActive) {
			targetNotes = listNotes.filter((n) => {
				if (n.is_resolved && !showResolved) return false;
				if (filterType !== "all" && n.note_type !== filterType) return false;
				return true;
			});
		}

		const detailMap = new Map<string, string>();
		const missingIds: string[] = [];
		for (const note of targetNotes) {
			if (!note.is_truncated && note.content !== undefined) continue;
			const cachedDetail = queryClient.getQueryData<Note>([
				...NOTES_QUERY_KEY,
				"detail",
				note.id,
			]);
			if (cachedDetail?.content !== undefined) {
				detailMap.set(note.id, cachedDetail.content);
			} else {
				missingIds.push(note.id);
			}
		}

		if (missingIds.length > 0) {
			const fetchedContents = await fetchNoteContents(supabase, missingIds);
			for (const entry of fetchedContents) {
				detailMap.set(entry.id, entry.content);
			}
		}

		return targetNotes.map((note) => ({
			...note,
			content: detailMap.get(note.id) ?? note.content ?? "",
		}));
	}, [
		listNotes,
		isNotesListView,
		notesTotalCount,
		queryClient,
		listQueryParams,
		isSearchActive,
		showResolved,
		filterType,
	]);

	const isRightPaneLoading = params.draftId
		? isSelectedDraftLoading && !selectedDraft
		: params.noteId
			? isSelectedNoteLoading && selectedNote?.content === undefined
			: false;

	return (
		<ResponsiveNotesLayout
			selectedNoteId={params.noteId ?? null}
			selectedDraftId={params.draftId ?? null}
			selectedDate={params.date ?? null}
			middleNode={
				<Suspense fallback={<MiddlePaneListSkeleton />}>
					<SWRBoundary
						data={isTabReady ? filteredItems : undefined}
						isLoading={!isTabReady}
						fallback={
							<MiddlePaneList
								items={[]}
								domainSummaries={domainSummaries ?? []}
								domainPages={domainPages ?? null}
								currentView={effectiveView}
								currentDomain={domain ?? null}
								currentExact={exact ?? null}
								selectedNoteId={params.noteId ?? null}
								selectedDraftId={params.draftId ?? null}
								filterType={filterType}
								onFilterTypeChange={setFilterType}
								showResolved={showResolved}
								onShowResolvedChange={setShowResolved}
								submittedSearch={submittedSearch}
								onSearchSubmit={setSubmittedSearch}
								totalCount={notesTotalCount}
								hasMore={false}
								onLoadMore={handleLoadMoreNotes}
								onResolveBulkCopyNotes={handleResolveBulkCopyNotes}
								isLoading={true}
							/>
						}
					>
						{(items) => (
							<MiddlePaneList
								items={items}
								domainSummaries={domainSummaries ?? []}
								domainPages={domainPages ?? null}
								currentView={effectiveView}
								currentDomain={domain ?? null}
								currentExact={exact ?? null}
								selectedNoteId={params.noteId ?? null}
								selectedDraftId={params.draftId ?? null}
								filterType={filterType}
								onFilterTypeChange={setFilterType}
								showResolved={showResolved}
								onShowResolvedChange={setShowResolved}
								submittedSearch={submittedSearch}
								onSearchSubmit={setSubmittedSearch}
								totalCount={notesTotalCount}
								hasMore={Boolean(isNotesListView && hasNextPage)}
								onLoadMore={handleLoadMoreNotes}
								onResolveBulkCopyNotes={handleResolveBulkCopyNotes}
								isLoading={false}
							/>
						)}
					</SWRBoundary>
				</Suspense>
			}
			rightNode={
				<Suspense fallback={<RightPaneSkeleton />}>
					<RightPaneDetail
						note={selectedNote}
						draft={selectedDraft}
						isNewNote={isNewNote}
						isLoading={isRightPaneLoading}
					/>
				</Suspense>
			}
		/>
	);
}
