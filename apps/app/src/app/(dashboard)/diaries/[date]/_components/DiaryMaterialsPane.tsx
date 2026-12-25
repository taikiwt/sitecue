"use client";

import type { Draft, Note, NoteType } from "@sitecue/shared";
import {
	buildNoteContextHref,
	fetchDraftsByDate,
	fetchNotesByDate,
} from "@sitecue/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Calendar } from "lucide-react";
import { Suspense } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { getCachedAuthUser } from "@/hooks/useAuthQuery";
import { useUpdateNote } from "@/hooks/useNotesQuery";
import { createClient } from "@/utils/supabase/client";
import NoteCard from "../../../studio/_components/NoteCard";

interface Props {
	date: string;
	onInsert?: (content: string) => void;
}

export function DiaryMaterialsPane({ date, onInsert }: Props) {
	const { t } = useTranslation();
	const queryClient = useQueryClient();
	const updateNoteMutation = useUpdateNote();
	const { data: materials, isLoading } = useQuery({
		queryKey: ["materials", date],
		queryFn: async () => {
			const supabase = createClient();
			const user = await getCachedAuthUser(queryClient, supabase);
			if (!user) return { notes: [], drafts: [] };

			const [fetchedNotes, fetchedDrafts] = await Promise.all([
				fetchNotesByDate(supabase, user.id, date),
				fetchDraftsByDate(supabase, user.id, date),
			]);
			return { notes: fetchedNotes, drafts: fetchedDrafts };
		},
	});

	const notes = materials?.notes || [];
	const drafts = materials?.drafts || [];
	const hasMaterials = notes.length > 0 || drafts.length > 0;

	const syncMaterialNoteCache = (updatedNote: Note) => {
		queryClient.setQueryData<{ notes: Note[]; drafts: Draft[] }>(
			["materials", date],
			(old) => {
				if (!old) return old;
				return {
					...old,
					notes: old.notes.map((n) =>
						n.id === updatedNote.id ? updatedNote : n,
					),
				};
			},
		);
		void queryClient.invalidateQueries({ queryKey: ["materials", date] });
	};

	const handleUpdateNote = async (id: string, content: string) => {
		try {
			const updated = await updateNoteMutation.mutateAsync({
				id,
				updates: { content },
			});
			syncMaterialNoteCache(updated);
		} catch (err) {
			console.error("Failed to update diary material note:", err);
			toast.error(t("toast.saveNoteFailed"));
			throw err;
		}
	};

	const handleUpdateNoteType = async (id: string, noteType: NoteType) => {
		try {
			const updated = await updateNoteMutation.mutateAsync({
				id,
				updates: { note_type: noteType },
			});
			syncMaterialNoteCache(updated);
		} catch (err) {
			console.error("Failed to update diary material note type:", err);
			toast.error(t("toast.saveNoteFailed"));
			throw err;
		}
	};

	const handleToggleResolved = async (id: string) => {
		const target = notes.find((n) => n.id === id);
		if (!target) return;
		try {
			const updated = await updateNoteMutation.mutateAsync({
				id,
				updates: { is_resolved: !target.is_resolved },
			});
			syncMaterialNoteCache(updated);
		} catch (err) {
			console.error("Failed to toggle diary material note resolved:", err);
			toast.error(t("toast.saveNoteFailed"));
			throw err;
		}
	};

	return (
		<div className="w-full h-full flex flex-col overflow-hidden bg-base-surface">
			{/* 1. 固定ヘッダー (shrink-0) */}
			<div className="p-4 border-b border-base-border shrink-0 bg-base-surface/50 h-14 flex items-center">
				<h2 className="text-xs font-bold text-action uppercase tracking-widest font-mono flex items-center gap-2">
					<Calendar
						className="w-3.5 h-3.5 text-neutral-400"
						aria-hidden="true"
					/>
					{t("diaryStudio.materialsOfDay")} (
					{isLoading ? "..." : notes.length + drafts.length})
				</h2>
			</div>

			{/* 2. 独立スクロール領域 (flex-1 overflow-y-auto min-h-0) */}
			<div className="flex-1 overflow-y-auto px-4 pb-4 space-y-4 min-h-0 custom-scrollbar">
				<div className="pt-4 space-y-4">
					<Suspense
						fallback={
							<div className="space-y-3">
								{["mat-skel-1", "mat-skel-2", "mat-skel-3"].map((key) => (
									<div
										key={key}
										className="h-24 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100/50"
									/>
								))}
							</div>
						}
					>
						{isLoading ? (
							/* 💡 取得中: 枠組みを崩さずリスト領域内のみにスケルトンを表示 */
							<div className="space-y-3">
								{["mat-skel-1", "mat-skel-2", "mat-skel-3"].map((key) => (
									<div
										key={key}
										className="h-24 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100/50"
									/>
								))}
							</div>
						) : !hasMaterials ? (
							<div className="text-center text-neutral-400 py-16 font-mono text-xs">
								{t("diaryStudio.noFootprints")}
							</div>
						) : (
							<>
								{/* Notes Section */}
								{notes.length > 0 && (
									<div className="space-y-2">
										<h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">
											{t("searchModal.notes")} ({notes.length})
										</h3>
										<div className="space-y-2">
											{notes.map((note) => (
												<NoteCard
													key={note.id}
													note={note}
													hideScopeSelect={true}
													onInsert={undefined}
													onUpdate={handleUpdateNote}
													onUpdateType={handleUpdateNoteType}
													onToggleResolved={handleToggleResolved}
													openHref={buildNoteContextHref(note)}
													openLabel={t("studio.openNote")}
													showTimeOnly={true}
												/>
											))}
										</div>
									</div>
								)}

								{/* Drafts Section */}
								{drafts.length > 0 && (
									<div className="space-y-2">
										<h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">
											{t("searchModal.drafts")} ({drafts.length})
										</h3>
										<div className="space-y-2">
											{drafts.map((draft) => (
												<NoteCard
													key={draft.id}
													note={
														{
															id: draft.id,
															content: draft.content || "",
															note_type: "info",
															created_at: draft.updated_at,
															updated_at: draft.updated_at,
															url_pattern: "",
															user_id: draft.user_id,
															is_expanded: false,
															is_favorite: false,
															is_pinned: false,
															is_resolved: false,
															sort_order: 0,
															tags: draft.tags,
															draft_id: null,
														} as Note
													}
													isDraft={true}
													showTimeOnly={true}
													openHref={`/studio/${draft.id}`}
													openLabel={t("studio.openDraft")}
													rightAction={
														onInsert && (
															<Button
																type="button"
																onClick={() => onInsert(draft.content || "")}
																radius="full"
																size="icon-sm"
																variant="ghost"
																title={t("studio.insertToEditor")}
															>
																<ArrowLeft
																	className="w-3.5 h-3.5"
																	aria-hidden="true"
																/>
															</Button>
														)
													}
												/>
											))}
										</div>
									</div>
								)}
							</>
						)}
					</Suspense>
				</div>
			</div>
		</div>
	);
}
