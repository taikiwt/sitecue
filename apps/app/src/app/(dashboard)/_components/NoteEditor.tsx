"use client";

import { SHARED_LIMITS } from "@sitecue/shared";
import { AlertTriangle, Info, Lightbulb, Send } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { NotesEditor } from "@/components/editor/NotesEditor";
import { FilterBadge } from "@/components/ui/filter-badge";
import { cn } from "@/lib/utils";
import { useUserStore } from "@/store/useUserStore";

type NoteType = "info" | "alert" | "idea";

interface NoteEditorProps {
	onSubmit: (content: string, type: NoteType) => Promise<void>;
}

export default function NoteEditor({ onSubmit }: NoteEditorProps) {
	const { t } = useTranslation();
	const planState = useUserStore((state) => state.plan);
	const userPlan = typeof planState === "string" ? planState : "free";
	const openPaywall = useUserStore((state) => state.openPaywall);
	const [content, setContent] = useState("");
	const [noteType, setNoteType] = useState<NoteType>("info");
	const [isSaving, setIsSaving] = useState(false);

	const maxNoteLength =
		SHARED_LIMITS.NOTE_LENGTH[userPlan.toUpperCase() as "FREE" | "PRO"] ||
		SHARED_LIMITS.NOTE_LENGTH.FREE;

	const charCount = content.length;
	const isNearLimit = charCount >= maxNoteLength * 0.9;
	const isOverLimit = charCount > maxNoteLength;

	const handleSave = async (e?: React.FormEvent) => {
		e?.preventDefault();
		if (!content.trim() || isSaving || isOverLimit) return;

		setIsSaving(true);
		try {
			await onSubmit(content.trim(), noteType);
			setContent("");
		} catch (err: unknown) {
			console.error("Failed to save note:", err);
			const errorMessage =
				err instanceof Error
					? err.message.toLowerCase()
					: typeof err === "object" && err !== null && "message" in err
						? String((err as { message: unknown }).message).toLowerCase()
						: String(err).toLowerCase();

			if (errorMessage.includes("limit reached")) {
				openPaywall("notes");
			} else {
				toast.error(t("toast.saveNoteFailed"));
			}
		} finally {
			setIsSaving(false);
		}
	};

	return (
		<div className="flex flex-col gap-3 rounded-xl border border-base-border bg-base-surface p-4 shadow-sm">
			<div className="flex items-center justify-between">
				<div className="flex items-center gap-1.5 rounded-full bg-base-bg p-1">
					<FilterBadge
						isActive={noteType === "info"}
						onClick={() => setNoteType("info")}
						className={cn(
							"px-2.5 py-1 text-[10px] uppercase tracking-wider",
							noteType === "info"
								? "bg-base-surface text-note-info hover-safe:text-note-info hover-safe:bg-base-surface"
								: "text-neutral-400 hover-safe:text-note-info hover-safe:bg-neutral-100/50",
						)}
					>
						<Info aria-hidden="true" className="h-3 w-3" />
						{t("notes.typeInfo")}
					</FilterBadge>
					<FilterBadge
						isActive={noteType === "alert"}
						onClick={() => setNoteType("alert")}
						className={cn(
							"px-2.5 py-1 text-[10px] uppercase tracking-wider",
							noteType === "alert"
								? "bg-base-surface text-note-alert hover-safe:text-note-alert hover-safe:bg-base-surface"
								: "text-neutral-400 hover-safe:text-note-alert hover-safe:bg-neutral-100/50",
						)}
					>
						<AlertTriangle aria-hidden="true" className="h-3 w-3" />
						{t("notes.typeAlert")}
					</FilterBadge>
					<FilterBadge
						isActive={noteType === "idea"}
						onClick={() => setNoteType("idea")}
						className={cn(
							"px-2.5 py-1 text-[10px] uppercase tracking-wider",
							noteType === "idea"
								? "bg-base-surface text-note-idea hover-safe:text-note-idea hover-safe:bg-base-surface"
								: "text-neutral-400 hover-safe:text-note-idea hover-safe:bg-neutral-100/50",
						)}
					>
						<Lightbulb aria-hidden="true" className="h-3 w-3" />
						{t("notes.typeIdea")}
					</FilterBadge>
				</div>
			</div>

			<div className="relative flex gap-2">
				<NotesEditor
					value={content}
					onChange={(val) => setContent(val)}
					placeholder={t("studio.writeThoughts")}
					isDirty={content.length > 0}
					maxHeightClassName="max-h-48 md:max-h-56"
				/>
				<button
					type="button"
					onClick={() => handleSave()}
					disabled={!content.trim() || isSaving || isOverLimit}
					aria-label={t("capture.saveNote")}
					className="absolute right-3 bottom-3 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-action text-action-text shadow-lg transition-all hover:scale-105 active:scale-95 disabled:opacity-30 disabled:hover:scale-100 cursor-pointer"
				>
					<Send aria-hidden="true" className="h-4 w-4" />
				</button>
			</div>
			<div className="flex justify-between items-center">
				<p className="text-[10px] text-gray-400">
					{isSaving ? t("common.saving") : t("notes.markdownSupported")}
				</p>
				<span
					className={cn(
						"text-[10px] font-mono font-bold transition-opacity duration-300",
						isOverLimit
							? "text-note-alert"
							: isNearLimit
								? "text-note-idea"
								: "text-neutral-400",
					)}
				>
					{charCount.toLocaleString()} / {maxNoteLength.toLocaleString()}
				</span>
			</div>
		</div>
	);
}
