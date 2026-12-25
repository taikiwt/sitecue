import type { Note, ViewScope as NoteScope } from "@sitecue/shared";
import {
	createNoteEntity,
	fetchExtensionFavoriteMetadatas,
	fetchExtensionInboxMetadatas,
	fetchExtensionNoteMetadatas,
	fetchNoteContents,
	getScopeUrls,
	resolveNotePayload,
	restoreNoteEntity,
	SHARED_LIMITS,
	softDeleteNoteEntity,
	updateNoteEntity,
} from "@sitecue/shared";
import {
	createElement,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import toast from "react-hot-toast";
import i18n from "../locales/i18n";
import { localClient, supabase } from "../supabaseClient";
import type { AuthStatus } from "./useAuth";

export type NoteType = Note["note_type"];
export type { Note, NoteScope };

const sortNotesConsistent = (a: Note, b: Note) => {
	if ((a.sort_order ?? 0) !== (b.sort_order ?? 0)) {
		return (a.sort_order ?? 0) - (b.sort_order ?? 0);
	}
	return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
};

export function useNotes(
	authStatus: AuthStatus,
	currentFullUrl: string,
	setTotalNoteCount: React.Dispatch<React.SetStateAction<number>>,
	viewScope: "exact" | "domain" | "inbox",
	totalNoteCount = 0,
) {
	const [pageNotes, setPageNotes] = useState<Note[]>([]);
	const [inboxNotes, setInboxNotes] = useState<Note[]>([]);
	const [favoriteNotes, setFavoriteNotes] = useState<Note[]>([]);
	const [loading, setLoading] = useState(false);
	const [isInboxLoading, setIsInboxLoading] = useState(false);
	const [processingNoteIds, setProcessingNoteIds] = useState<Set<string>>(
		new Set(),
	);

	const session =
		authStatus.mode === "authenticated" ? authStatus.session : null;
	const client = authStatus.mode === "guest" ? localClient : supabase;

	const hasInitialPageFetchRef = useRef(false);
	const hasFetchedFavoritesRef = useRef(false);
	const hasFetchedInboxRef = useRef(false);
	const isFetchingInboxRef = useRef(false);
	const hydratedContentMapRef = useRef<Map<string, string>>(new Map());
	const inFlightIdsRef = useRef<Set<string>>(new Set());
	const prevUserIdRef = useRef<string | null | undefined>(authStatus.userId);

	useEffect(() => {
		if (prevUserIdRef.current !== authStatus.userId) {
			prevUserIdRef.current = authStatus.userId;
			hydratedContentMapRef.current.clear();
			inFlightIdsRef.current.clear();
			hasFetchedFavoritesRef.current = false;
			hasFetchedInboxRef.current = false;
			hasInitialPageFetchRef.current = false;
		}
	}, [authStatus.userId]);

	const mergeExistingContent = useCallback(
		(incoming: Note[], prevNotes: Note[]): Note[] => {
			return incoming.map((newNote) => {
				if (newNote.content !== undefined) {
					hydratedContentMapRef.current.set(newNote.id, newNote.content);
					return newNote;
				}
				const cached = hydratedContentMapRef.current.get(newNote.id);
				if (cached !== undefined) {
					return { ...newNote, content: cached } as Note;
				}
				const existing = prevNotes.find((n) => n.id === newNote.id);
				if (existing?.content !== undefined) {
					hydratedContentMapRef.current.set(newNote.id, existing.content);
					return { ...newNote, content: existing.content } as Note;
				}
				return newNote;
			});
		},
		[],
	);

	// お気に入りノートのフェッチ（初期ロード時に1回のみ。URL移動では再フェッチしない）
	const fetchFavoriteNotes = useCallback(async () => {
		if (authStatus.mode === "loading" || hasFetchedFavoritesRef.current) return;
		try {
			const data = await fetchExtensionFavoriteMetadatas(
				client as unknown as typeof supabase,
			);
			setFavoriteNotes((prevNotes) =>
				mergeExistingContent(data || [], prevNotes),
			);
			hasFetchedFavoritesRef.current = true;
		} catch (error) {
			console.error("Failed to fetch favorite notes", error);
		}
	}, [authStatus.mode, client, mergeExistingContent]);

	useEffect(() => {
		fetchFavoriteNotes();
	}, [fetchFavoriteNotes]);

	// Page/Domain ノートのフェッチ（URL変更でトリガー）
	const fetchPageNotes = useCallback(async () => {
		if (!currentFullUrl || authStatus.mode === "loading") return;

		if (authStatus.mode !== "guest" && !hasInitialPageFetchRef.current) {
			setLoading(true);
		}

		try {
			const scopeUrls = getScopeUrls(currentFullUrl);
			const data = await fetchExtensionNoteMetadatas(
				client as unknown as typeof supabase,
				scopeUrls,
				{ includeInbox: false },
			);

			setPageNotes((prevNotes) => mergeExistingContent(data || [], prevNotes));
		} catch (error) {
			console.error("Failed to fetch page notes", error);
		} finally {
			hasInitialPageFetchRef.current = true;
			setLoading(false);
		}
	}, [currentFullUrl, authStatus.mode, client, mergeExistingContent]);

	// Inbox ノートのオンデマンドフェッチ
	const fetchInboxNotes = useCallback(async () => {
		if (authStatus.mode === "loading" || isFetchingInboxRef.current) return;
		isFetchingInboxRef.current = true;
		setIsInboxLoading(true);

		try {
			const metadatas = await fetchExtensionInboxMetadatas(
				client as unknown as typeof supabase,
			);
			setInboxNotes((prevNotes) =>
				mergeExistingContent(metadatas || [], prevNotes),
			);
			hasFetchedInboxRef.current = true;
		} catch (error) {
			console.error("Failed to fetch inbox notes", error);
		} finally {
			isFetchingInboxRef.current = false;
			setIsInboxLoading(false);
		}
	}, [authStatus.mode, client, mergeExistingContent]);

	// URL変更監視: Pageノートのみ再フェッチ。Inboxとお気に入りキャッシュは温存。
	useEffect(() => {
		fetchPageNotes();
	}, [fetchPageNotes]);

	// viewScope 監視: Inbox 初回アクセス時にオンデマンドフェッチ
	useEffect(() => {
		if (viewScope === "inbox" && !hasFetchedInboxRef.current) {
			fetchInboxNotes();
		}
	}, [viewScope, fetchInboxNotes]);

	// 💡 Map による厳密なID重複排除マージ (お気に入り ➔ Inbox ➔ Page の順で上書きし最新状態を担保)
	const notes = useMemo(() => {
		const noteMap = new Map<string, Note>();
		for (const n of favoriteNotes) noteMap.set(n.id, n);
		for (const n of inboxNotes) noteMap.set(n.id, n);
		for (const n of pageNotes) noteMap.set(n.id, n);
		return Array.from(noteMap.values()).sort(sortNotesConsistent);
	}, [favoriteNotes, inboxNotes, pageNotes]);

	const notesRef = useRef<Note[]>(notes);
	notesRef.current = notes;

	const hydrateNotesByIds = useCallback(
		async (ids: string[]): Promise<Map<string, string>> => {
			const resultMap = new Map<string, string>();
			if (authStatus.mode === "loading" || ids.length === 0) {
				return resultMap;
			}

			const missingIds: string[] = [];
			for (const id of new Set(ids)) {
				const cached = hydratedContentMapRef.current.get(id);
				if (cached !== undefined) {
					resultMap.set(id, cached);
					continue;
				}
				const existingInMemory = notesRef.current.find((n) => n.id === id);
				if (existingInMemory && existingInMemory.content !== undefined) {
					hydratedContentMapRef.current.set(id, existingInMemory.content);
					resultMap.set(id, existingInMemory.content);
					continue;
				}
				if (!inFlightIdsRef.current.has(id)) {
					missingIds.push(id);
				}
			}

			if (missingIds.length === 0) {
				return resultMap;
			}

			for (const id of missingIds) {
				inFlightIdsRef.current.add(id);
			}

			try {
				const fetched = await fetchNoteContents(
					client as unknown as typeof supabase,
					missingIds,
				);
				const fetchedMap = new Map<string, string>();
				for (const entry of fetched) {
					hydratedContentMapRef.current.set(entry.id, entry.content);
					fetchedMap.set(entry.id, entry.content);
					resultMap.set(entry.id, entry.content);
				}
				if (fetchedMap.size > 0) {
					const applyContents = (prev: Note[]) => {
						let changed = false;
						const next = prev.map((note) => {
							const body = fetchedMap.get(note.id);
							if (body !== undefined && note.content !== body) {
								changed = true;
								return { ...note, content: body };
							}
							return note;
						});
						return changed ? next : prev;
					};
					setPageNotes(applyContents);
					setInboxNotes(applyContents);
					setFavoriteNotes(applyContents);
				}
			} catch (error) {
				console.error("Failed to hydrate note contents", error);
			} finally {
				for (const id of missingIds) {
					inFlightIdsRef.current.delete(id);
				}
			}
			return resultMap;
		},
		[authStatus.mode, client],
	);

	// CRUD ヘルパー
	const updateLocalNoteState = useCallback(
		(updater: (prev: Note[]) => Note[], scope: NoteScope) => {
			if (scope === "inbox") {
				setInboxNotes(updater);
			} else {
				setPageNotes(updater);
			}
			setFavoriteNotes((prev) => updater(prev).filter((n) => n.is_favorite));
		},
		[],
	);

	const addNote = async (
		content: string,
		selectedScope: NoteScope,
		selectedType: NoteType,
	) => {
		if (authStatus.mode === "loading" || !content.trim()) return false;

		if (
			authStatus.mode === "guest" &&
			totalNoteCount >= SHARED_LIMITS.GUEST_NOTES_LIMIT.MAX
		) {
			toast.error(i18n.t("toast.guestNoteLimitReached"));
			return false;
		}

		const currentUserId =
			authStatus.mode === "guest" ? "guest-user" : session?.user?.id;
		if (!currentUserId) return false;

		const resolved = resolveNotePayload({
			content,
			note_type: selectedType,
			scope: selectedScope,
			currentUrl: currentFullUrl,
		});

		const targetList = selectedScope === "inbox" ? inboxNotes : pageNotes;
		const newSortOrder =
			targetList.length > 0
				? Math.min(...targetList.map((n) => n.sort_order || 0)) - 1.0
				: 0.0;

		const tempId = crypto.randomUUID();
		const tempNote = {
			id: tempId,
			user_id: currentUserId,
			url_pattern: resolved.url_pattern,
			content: resolved.content,
			scope: resolved.scope,
			note_type: resolved.note_type,
			sort_order: newSortOrder,
			created_at: new Date().toISOString(),
			is_expanded: false,
			is_favorite: false,
			is_pinned: false,
			is_resolved: false,
			tags: resolved.tags,
		} as Note;

		updateLocalNoteState(
			(prev) => [...prev, tempNote].sort(sortNotesConsistent),
			selectedScope,
		);

		try {
			let data: Note;
			if (authStatus.mode === "guest") {
				const guestClient = client as unknown as typeof localClient;
				if (typeof guestClient.from === "function") {
					try {
						await (guestClient
							.from("sitecue_notes")
							.insert(tempNote) as unknown as Promise<unknown>);
					} catch (e) {
						console.warn("localClient insertion fell back", e);
					}
				}
				data = tempNote;
			} else {
				data = await createNoteEntity(
					client as unknown as typeof supabase,
					currentUserId,
					{
						content,
						note_type: selectedType,
						scope: selectedScope,
						currentUrl: currentFullUrl,
					},
				);
			}

			if (data.content !== undefined) {
				hydratedContentMapRef.current.set(data.id, data.content);
			}

			updateLocalNoteState(
				(prev) =>
					prev
						.map((n) => (n.id === tempId ? data : n))
						.sort(sortNotesConsistent),
				selectedScope,
			);

			setTotalNoteCount((prev) => prev + 1);
			chrome.runtime.sendMessage({ type: "REFRESH_BADGE" });
			return true;
		} catch (error: unknown) {
			console.error("Failed to create note", error);
			updateLocalNoteState(
				(prev) => prev.filter((n) => n.id !== tempId),
				selectedScope,
			);
			const msg =
				typeof error === "object" && error !== null && "message" in error
					? String((error as { message: unknown }).message)
					: "";
			if (msg.includes("limit reached")) {
				toast.error(i18n.t("toast.noteLimitReached"));
			} else {
				toast.error(i18n.t("toast.createNoteFailed"));
			}
			return false;
		}
	};

	const updateNote = async (
		id: string,
		editContent: string,
		editType: NoteType,
		editScope?: NoteScope,
	) => {
		if (!editContent.trim()) return false;
		const existingNote = notes.find((n) => n.id === id);
		if (!existingNote) return false;

		const targetScope = editScope ?? existingNote.scope;
		const currentUserId =
			authStatus.mode === "guest" ? "guest-user" : session?.user?.id;
		if (!currentUserId) return false;

		const resolved = resolveNotePayload({
			content: editContent,
			note_type: editType,
			scope: targetScope,
			currentUrl: currentFullUrl,
		});

		const optimisticNote: Note = {
			...existingNote,
			content: resolved.content,
			note_type: resolved.note_type,
			scope: resolved.scope,
			url_pattern: resolved.url_pattern,
			tags: resolved.tags,
			updated_at: new Date().toISOString(),
		};

		// 🛡️ ロールバック用バックアップ
		const previousPageNotes = pageNotes;
		const previousInboxNotes = inboxNotes;
		const previousFavoriteNotes = favoriteNotes;

		// 🌟 1. 0ms 楽観的State更新
		if (existingNote.scope !== targetScope) {
			if (existingNote.scope === "inbox") {
				setInboxNotes((prev) => prev.filter((n) => n.id !== id));
				setPageNotes((prev) =>
					[...prev, optimisticNote].sort(sortNotesConsistent),
				);
			} else {
				setPageNotes((prev) => prev.filter((n) => n.id !== id));
				setInboxNotes((prev) =>
					[...prev, optimisticNote].sort(sortNotesConsistent),
				);
			}
		} else {
			updateLocalNoteState(
				(prev) => prev.map((n) => (n.id === id ? optimisticNote : n)),
				targetScope,
			);
		}

		setFavoriteNotes((prev) =>
			prev.map((n) => (n.id === id ? { ...n, ...optimisticNote } : n)),
		);
		hydratedContentMapRef.current.set(id, optimisticNote.content);

		// 🌟 2. 非同期永続化
		try {
			let data: Note;
			if (authStatus.mode === "guest") {
				const guestClient = client as unknown as typeof localClient;
				if (typeof guestClient.from === "function") {
					try {
						await (guestClient
							.from("sitecue_notes")
							.update(optimisticNote)
							.eq("id", id) as unknown as Promise<unknown>);
					} catch (e) {
						console.warn("localClient update fell back", e);
					}
				}
				data = optimisticNote;
			} else {
				data = await updateNoteEntity(
					client as unknown as typeof supabase,
					id,
					{
						content: editContent,
						note_type: editType,
						scope: editScope,
						currentUrl: currentFullUrl,
					},
				);
			}

			// DBレスポンスで確実に最新確定
			if (existingNote.scope !== data.scope) {
				if (existingNote.scope === "inbox") {
					setInboxNotes((prev) => prev.filter((n) => n.id !== id));
					setPageNotes((prev) => [...prev, data].sort(sortNotesConsistent));
				} else {
					setPageNotes((prev) => prev.filter((n) => n.id !== id));
					setInboxNotes((prev) => [...prev, data].sort(sortNotesConsistent));
				}
			} else {
				updateLocalNoteState(
					(prev) => prev.map((n) => (n.id === id ? data : n)),
					data.scope,
				);
			}

			setFavoriteNotes((prev) =>
				prev.map((n) => (n.id === id ? { ...n, ...data } : n)),
			);
			if (data.content !== undefined) {
				hydratedContentMapRef.current.set(id, data.content);
			}

			chrome.runtime.sendMessage({ type: "REFRESH_BADGE" });
			return true;
		} catch (error: unknown) {
			console.error("Failed to update note", error);

			// 🛡️ ロールバック実行
			setPageNotes(previousPageNotes);
			setInboxNotes(previousInboxNotes);
			setFavoriteNotes(previousFavoriteNotes);
			if (existingNote.content !== undefined) {
				hydratedContentMapRef.current.set(id, existingNote.content);
			}

			let errorMsg = i18n.t("toast.updateNoteFailed");
			if (typeof error === "object" && error !== null && "message" in error) {
				const msg = String((error as { message: unknown }).message);
				if (
					msg.includes("sitecue_notes_content_len_check") ||
					msg.includes("length") ||
					msg.includes("limit")
				) {
					errorMsg = i18n.t("toast.noteLengthExceeded", { max: "10,000" });
				}
			}
			toast.error(errorMsg);
			return false;
		}
	};

	const restoreNote = useCallback(
		async (noteToRestore: Note) => {
			if (authStatus.mode === "loading") return false;

			if (
				authStatus.mode === "guest" &&
				totalNoteCount >= SHARED_LIMITS.GUEST_NOTES_LIMIT.MAX
			) {
				toast.error(i18n.t("toast.guestNoteLimitReached"));
				return false;
			}

			const restoredNote: Note = {
				...noteToRestore,
				deleted_at: null,
			};
			if (restoredNote.content !== undefined) {
				hydratedContentMapRef.current.set(
					restoredNote.id,
					restoredNote.content,
				);
			}

			// 0ms 楽観的復元
			updateLocalNoteState(
				(prev) =>
					prev.some((n) => n.id === restoredNote.id)
						? prev
						: [...prev, restoredNote].sort(sortNotesConsistent),
				restoredNote.scope,
			);
			if (restoredNote.is_favorite) {
				setFavoriteNotes((prev) =>
					prev.some((n) => n.id === restoredNote.id)
						? prev
						: [...prev, restoredNote].sort(sortNotesConsistent),
				);
			}
			setTotalNoteCount((prev) => prev + 1);

			try {
				if (authStatus.mode === "guest") {
					const guestClient = client as unknown as typeof localClient;
					if (typeof guestClient.from === "function") {
						await (guestClient
							.from("sitecue_notes")
							.update({ deleted_at: null })
							.eq("id", restoredNote.id) as unknown as Promise<unknown>);
					}
				} else {
					await restoreNoteEntity(
						client as unknown as typeof supabase,
						restoredNote.id,
					);
				}
				chrome.runtime.sendMessage({ type: "REFRESH_BADGE" });
				return true;
			} catch (error: unknown) {
				console.error("Failed to restore note", error);
				// ロールバック
				updateLocalNoteState(
					(prev) => prev.filter((n) => n.id !== restoredNote.id),
					restoredNote.scope,
				);
				setFavoriteNotes((prev) =>
					prev.filter((n) => n.id !== restoredNote.id),
				);
				setTotalNoteCount((prev) => Math.max(0, prev - 1));

				const msg =
					typeof error === "object" && error !== null && "message" in error
						? String((error as { message: unknown }).message)
						: "";
				if (msg.includes("limit reached")) {
					toast.error(i18n.t("toast.restoreLimitReached"));
				} else {
					toast.error(i18n.t("toast.restoreNoteFailed"));
				}
				return false;
			}
		},
		[
			authStatus.mode,
			client,
			totalNoteCount,
			setTotalNoteCount,
			updateLocalNoteState,
		],
	);

	const deleteNote = async (id: string) => {
		const noteToDelete = notes.find((n) => n.id === id);
		if (!noteToDelete) return false;

		const nowIso = new Date().toISOString();

		// 0ms 楽観的除外
		updateLocalNoteState(
			(prev) => prev.filter((note) => note.id !== id),
			noteToDelete.scope,
		);
		setFavoriteNotes((prev) => prev.filter((n) => n.id !== id));

		setTotalNoteCount((prev) => Math.max(0, prev - 1));

		try {
			if (authStatus.mode === "guest") {
				const guestClient = client as unknown as typeof localClient;
				if (typeof guestClient.from === "function") {
					await (guestClient
						.from("sitecue_notes")
						.update({ deleted_at: nowIso })
						.eq("id", id) as unknown as Promise<unknown>);
				}
			} else {
				await softDeleteNoteEntity(client as unknown as typeof supabase, id);
			}

			chrome.runtime.sendMessage({ type: "REFRESH_BADGE" });

			toast.custom(
				(tObj) =>
					createElement(
						"div",
						{
							className:
								"flex items-center gap-3 bg-action text-action-text text-xs px-3 py-2 rounded-full shadow-lg border border-base-border/20",
						},
						createElement("span", null, i18n.t("toast.movedToTrash")),
						createElement(
							"button",
							{
								type: "button",
								onClick: () => {
									toast.dismiss(tObj.id);
									void restoreNote(noteToDelete);
								},
								className:
									"cursor-pointer px-2.5 py-0.5 rounded-full bg-base-bg text-action font-bold hover:bg-muted transition-colors",
							},
							i18n.t("toast.restore"),
						),
					),
				{ duration: 5000 },
			);
			return true;
		} catch (error) {
			console.error("Failed to move note to trash", error);
			// ロールバック
			updateLocalNoteState(
				(prev) => [...prev, noteToDelete].sort(sortNotesConsistent),
				noteToDelete.scope,
			);
			if (noteToDelete.is_favorite) {
				setFavoriteNotes((prev) =>
					[...prev, noteToDelete].sort(sortNotesConsistent),
				);
			}
			setTotalNoteCount((prev) => prev + 1);
			toast.error(i18n.t("toast.deleteNoteFailed"));
			return false;
		}
	};

	const toggleResolved = async (
		id: string,
		currentStatus: boolean | undefined,
	) => {
		const nextStatus = !currentStatus;
		const targetNote = notes.find((n) => n.id === id);
		if (!targetNote) return false;
		// 🛡️ ロールバック用バックアップ
		const previousPageNotes = pageNotes;
		const previousInboxNotes = inboxNotes;
		const previousFavoriteNotes = favoriteNotes;
		// 🌟 1. 0ms 楽観的State更新
		updateLocalNoteState(
			(prev) =>
				prev.map((n) => (n.id === id ? { ...n, is_resolved: nextStatus } : n)),
			targetNote.scope,
		);
		setFavoriteNotes((prev) =>
			prev.map((n) => (n.id === id ? { ...n, is_resolved: nextStatus } : n)),
		);
		// 🌟 2. 非同期永続化
		try {
			if (authStatus.mode === "guest") {
				const guestClient = client as unknown as typeof localClient;
				if (typeof guestClient.from === "function") {
					try {
						await (guestClient
							.from("sitecue_notes")
							.update({ is_resolved: nextStatus })
							.eq("id", id) as unknown as Promise<unknown>);
					} catch (e) {
						console.warn("localClient toggleResolved fell back", e);
					}
				}
			} else {
				await updateNoteEntity(client as unknown as typeof supabase, id, {
					is_resolved: nextStatus,
				});
			}
			if (
				typeof chrome !== "undefined" &&
				chrome.runtime &&
				chrome.runtime.sendMessage
			) {
				chrome.runtime.sendMessage({ type: "REFRESH_BADGE" });
			}
			return true;
		} catch (error) {
			console.error("Failed to toggle resolved status", error);
			// 🛡️ ロールバック実行
			setPageNotes(previousPageNotes);
			setInboxNotes(previousInboxNotes);
			setFavoriteNotes(previousFavoriteNotes);
			toast.error(i18n.t("toast.updateStatusFailed"));
			return false;
		}
	};

	const toggleFavorite = async (note: Note) => {
		const nextStatus = !note.is_favorite;
		const updatedNote = { ...note, is_favorite: nextStatus };

		// 0ms 楽観的UI更新
		setFavoriteNotes((prev) => {
			if (nextStatus) {
				const exists = prev.some((n) => n.id === note.id);
				return exists
					? prev.map((n) => (n.id === note.id ? updatedNote : n))
					: [...prev, updatedNote];
			}
			return prev.filter((n) => n.id !== note.id);
		});

		if (note.scope === "inbox") {
			setInboxNotes((prev) =>
				prev.map((n) => (n.id === note.id ? updatedNote : n)),
			);
		} else {
			setPageNotes((prev) =>
				prev.map((n) => (n.id === note.id ? updatedNote : n)),
			);
		}

		try {
			if (authStatus.mode === "guest") {
				const guestClient = client as unknown as typeof localClient;
				if (typeof guestClient.from === "function") {
					try {
						await (guestClient
							.from("sitecue_notes")
							.update({ is_favorite: nextStatus })
							.eq("id", note.id) as unknown as Promise<unknown>);
					} catch (e) {
						console.warn("localClient toggleFavorite fell back", e);
					}
				}
			} else {
				await updateNoteEntity(client as unknown as typeof supabase, note.id, {
					is_favorite: nextStatus,
				});
			}
			return true;
		} catch (error) {
			console.error("Failed to toggle favorite status", error);
			// ロールバック
			setFavoriteNotes((prev) => {
				if (note.is_favorite) {
					return prev.some((n) => n.id === note.id) ? prev : [...prev, note];
				}
				return prev.filter((n) => n.id !== note.id);
			});
			if (note.scope === "inbox") {
				setInboxNotes((prev) => prev.map((n) => (n.id === note.id ? note : n)));
			} else {
				setPageNotes((prev) => prev.map((n) => (n.id === note.id ? note : n)));
			}
			toast.error(i18n.t("toast.updateStatusFailed"));
			return false;
		}
	};

	const togglePinned = async (note: Note) => {
		const nextStatus = !note.is_pinned;
		try {
			if (authStatus.mode === "guest") {
				const guestClient = client as unknown as typeof localClient;
				if (typeof guestClient.from === "function") {
					try {
						await (guestClient
							.from("sitecue_notes")
							.update({ is_pinned: nextStatus })
							.eq("id", note.id) as unknown as Promise<unknown>);
					} catch (e) {
						console.warn("localClient togglePinned fell back", e);
					}
				}
			} else {
				await updateNoteEntity(client as unknown as typeof supabase, note.id, {
					is_pinned: nextStatus,
				});
			}

			updateLocalNoteState(
				(prev) =>
					prev.map((n) =>
						n.id === note.id ? { ...n, is_pinned: nextStatus } : n,
					),
				note.scope,
			);
			setFavoriteNotes((prev) =>
				prev.map((n) =>
					n.id === note.id ? { ...n, is_pinned: nextStatus } : n,
				),
			);
			return true;
		} catch (error) {
			console.error("Failed to toggle pinned status", error);
			toast.error(i18n.t("toast.updateStatusFailed"));
			return false;
		}
	};

	const updateNoteOrder = async (id: string, newOrder: number) => {
		if (processingNoteIds.has(id)) return false;
		const targetNote = notes.find((n) => n.id === id);
		if (!targetNote) return false;

		setProcessingNoteIds((prev) => new Set(prev).add(id));

		updateLocalNoteState(
			(prev) =>
				prev
					.map((n) => (n.id === id ? { ...n, sort_order: newOrder } : n))
					.sort(sortNotesConsistent),
			targetNote.scope,
		);
		setFavoriteNotes((prev) =>
			prev
				.map((n) => (n.id === id ? { ...n, sort_order: newOrder } : n))
				.sort(sortNotesConsistent),
		);

		try {
			if (authStatus.mode === "guest") {
				const guestClient = client as unknown as typeof localClient;
				if (typeof guestClient.from === "function") {
					try {
						await (guestClient
							.from("sitecue_notes")
							.update({ sort_order: newOrder })
							.eq("id", id) as unknown as Promise<unknown>);
					} catch (e) {
						console.warn("localClient updateNoteOrder fell back", e);
					}
				}
			} else {
				await updateNoteEntity(client as unknown as typeof supabase, id, {
					sort_order: newOrder,
				});
			}
			return true;
		} catch (error) {
			console.error("Failed to update note order", error);
			toast.error(i18n.t("toast.reorderFailed"));
			if (targetNote.scope === "inbox") {
				fetchInboxNotes();
			} else {
				fetchPageNotes();
			}
			fetchFavoriteNotes();
			return false;
		} finally {
			setProcessingNoteIds((prev) => {
				const next = new Set(prev);
				next.delete(id);
				return next;
			});
		}
	};

	const toggleNoteExpansion = async (id: string, currentValue: boolean) => {
		const nextValue = !currentValue;
		const targetNote = notes.find((n) => n.id === id);
		if (!targetNote) return false;

		updateLocalNoteState(
			(prev) =>
				prev.map((n) => (n.id === id ? { ...n, is_expanded: nextValue } : n)),
			targetNote.scope,
		);
		setFavoriteNotes((prev) =>
			prev.map((n) => (n.id === id ? { ...n, is_expanded: nextValue } : n)),
		);

		try {
			if (authStatus.mode === "guest") {
				const guestClient = client as unknown as typeof localClient;
				if (typeof guestClient.from === "function") {
					try {
						await (guestClient
							.from("sitecue_notes")
							.update({ is_expanded: nextValue })
							.eq("id", id) as unknown as Promise<unknown>);
					} catch (e) {
						console.warn("localClient toggleNoteExpansion fell back", e);
					}
				}
			} else {
				await updateNoteEntity(client as unknown as typeof supabase, id, {
					is_expanded: nextValue,
				});
			}
			return true;
		} catch (error) {
			console.error("Failed to toggle expansion", error);
			updateLocalNoteState(
				(prev) =>
					prev.map((n) =>
						n.id === id ? { ...n, is_expanded: currentValue } : n,
					),
				targetNote.scope,
			);
			setFavoriteNotes((prev) =>
				prev.map((n) =>
					n.id === id ? { ...n, is_expanded: currentValue } : n,
				),
			);
			toast.error(i18n.t("toast.updateStatusFailed"));
			return false;
		}
	};

	return {
		notes,
		loading,
		isInboxLoading,
		fetchNotes: fetchPageNotes,
		fetchInboxNotes,
		hydrateNotesByIds,
		addNote,
		updateNote,
		deleteNote,
		restoreNote,
		toggleResolved,
		toggleFavorite,
		togglePinned,
		updateNoteOrder,
		toggleNoteExpansion,
	};
}
