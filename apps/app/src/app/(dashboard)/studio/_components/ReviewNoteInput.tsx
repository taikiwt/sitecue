"use client";

import type { NoteType } from "@sitecue/shared";
import { SHARED_LIMITS } from "@sitecue/shared";
import { AlertTriangle, Info, Lightbulb, Send, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import TextareaAutosize from "react-textarea-autosize";
import { useMarkdownAssist } from "@/hooks/useMarkdownAssist";
import { cn } from "@/lib/utils";
import { useUserStore } from "@/store/useUserStore";

interface ReviewNoteInputProps {
	initialType: "all" | NoteType;
	onSubmit: (content: string, type: NoteType) => Promise<void>;
	onClose: () => void;
}

export default function ReviewNoteInput({
	initialType,
	onSubmit,
	onClose,
}: ReviewNoteInputProps) {
	const { t } = useTranslation();
	const planState = useUserStore((state) => state.plan);
	const userPlan = typeof planState === "string" ? planState : "free";
	const openPaywall = useUserStore((state) => state.openPaywall);

	const [selectedType, setSelectedType] = useState<NoteType>(
		initialType === "all" ? "info" : initialType,
	);
	const [content, setContent] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [isSliding, setIsSliding] = useState(false);
	const textareaRef = useRef<HTMLTextAreaElement>(null);
	const slideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const { onKeyDown: handleMarkdownKeyDown, onPaste: handleMarkdownPaste } =
		useMarkdownAssist();

	const maxNoteLength =
		SHARED_LIMITS.NOTE_LENGTH[userPlan.toUpperCase() as "FREE" | "PRO"] ||
		SHARED_LIMITS.NOTE_LENGTH.FREE;
	const charCount = content.length;
	const isNearLimit = charCount >= maxNoteLength * 0.9;
	const isOverLimit = charCount > maxNoteLength;

	useEffect(() => {
		textareaRef.current?.focus();
		return () => {
			if (slideTimerRef.current) clearTimeout(slideTimerRef.current);
		};
	}, []);

	useEffect(() => {
		const handleEscape = (e: KeyboardEvent) => {
			if (e.isComposing || e.keyCode === 229) return;
			if (e.key === "Escape") {
				e.preventDefault();
				onClose();
			}
		};
		window.addEventListener("keydown", handleEscape);
		return () => window.removeEventListener("keydown", handleEscape);
	}, [onClose]);

	const handleSubmit = async () => {
		const trimmed = content.trim();
		if (!trimmed || isSubmitting || isOverLimit) return;
		setIsSubmitting(true);
		setIsSliding(true);
		try {
			await onSubmit(trimmed, selectedType);
			slideTimerRef.current = setTimeout(() => {
				setContent("");
				setIsSliding(false);
				setIsSubmitting(false);
				textareaRef.current?.focus();
			}, 250);
		} catch (err: unknown) {
			console.error("Failed to save review note:", err);
			setIsSliding(false);
			setIsSubmitting(false);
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
		}
	};

	const renderTypeIcon = () => {
		if (selectedType === "alert") {
			return (
				<AlertTriangle className="size-4 text-note-alert" aria-hidden="true" />
			);
		}
		if (selectedType === "idea") {
			return <Lightbulb className="size-4 text-note-idea" aria-hidden="true" />;
		}
		return <Info className="size-4 text-note-info" aria-hidden="true" />;
	};

	return (
		<div className="bg-base-surface border border-base-border rounded-2xl shadow-2xl p-4 pt-8 relative flex flex-col gap-2 w-full min-w-0">
			<button
				type="button"
				onClick={onClose}
				aria-label={t("studio.closeInput")}
				title={t("studio.closeInput")}
				className="absolute top-2 right-2 p-1.5 rounded-full text-muted-foreground hover-safe:bg-muted hover-safe:text-action transition-colors cursor-pointer"
			>
				<X className="size-3.5" aria-hidden="true" />
			</button>

			<div className="bg-base-bg border border-base-border rounded-2xl p-3 flex flex-col gap-2.5">
				<div className="flex items-center justify-between gap-2">
					<div className="flex items-center gap-2 min-w-0">
						<div className="shrink-0 size-7 flex items-center justify-center bg-base-surface rounded-full border border-base-border/50">
							{renderTypeIcon()}
						</div>
						<span className="text-xs font-bold text-action truncate">
							{t("studio.addNotes")}
						</span>
					</div>

					<div className="flex items-center gap-0.5 p-0.5 rounded-full bg-base-surface border border-base-border/60 shrink-0">
						<button
							type="button"
							onClick={() => setSelectedType("info")}
							aria-pressed={selectedType === "info"}
							title={t("notes.typeInfo")}
							aria-label={t("notes.typeInfo")}
							className={cn(
								"cursor-pointer size-6 p-0 rounded-full flex items-center justify-center transition-colors",
								selectedType === "info"
									? "bg-note-info text-action-text shadow-xs"
									: "text-muted-foreground hover-safe:text-note-info hover-safe:bg-muted",
							)}
						>
							<Info className="size-3.5" aria-hidden="true" />
						</button>
						<button
							type="button"
							onClick={() => setSelectedType("alert")}
							aria-pressed={selectedType === "alert"}
							title={t("notes.typeAlert")}
							aria-label={t("notes.typeAlert")}
							className={cn(
								"cursor-pointer size-6 p-0 rounded-full flex items-center justify-center transition-colors",
								selectedType === "alert"
									? "bg-note-alert text-action-text shadow-xs"
									: "text-muted-foreground hover-safe:text-note-alert hover-safe:bg-muted",
							)}
						>
							<AlertTriangle className="size-3.5" aria-hidden="true" />
						</button>
						<button
							type="button"
							onClick={() => setSelectedType("idea")}
							aria-pressed={selectedType === "idea"}
							title={t("notes.typeIdea")}
							aria-label={t("notes.typeIdea")}
							className={cn(
								"cursor-pointer size-6 p-0 rounded-full flex items-center justify-center transition-colors",
								selectedType === "idea"
									? "bg-note-idea text-action-text shadow-xs"
									: "text-muted-foreground hover-safe:text-note-idea hover-safe:bg-muted",
							)}
						>
							<Lightbulb className="size-3.5" aria-hidden="true" />
						</button>
					</div>
				</div>

				<div className="relative w-full overflow-hidden">
					<div
						className={
							isSliding
								? "transition-all duration-250 ease-out translate-x-full opacity-0 pointer-events-none"
								: "transition-none"
						}
					>
						<TextareaAutosize
							ref={textareaRef}
							value={content}
							onChange={(e) => setContent(e.target.value)}
							onPaste={handleMarkdownPaste}
							onKeyDown={(e) => {
								if (e.nativeEvent.isComposing || e.keyCode === 229) return;
								if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
									e.preventDefault();
									void handleSubmit();
									return;
								}
								handleMarkdownKeyDown(e);
							}}
							placeholder={t("studio.writeThoughts")}
							minRows={3}
							className="w-full resize-none border-none p-0 text-base md:text-sm bg-transparent text-action focus:outline-none focus:ring-0 placeholder:text-muted-foreground max-h-48 overflow-y-auto leading-relaxed"
						/>
					</div>
				</div>

				<div className="flex items-center justify-between gap-2 pt-1 border-t border-base-border/40">
					<div className="flex items-center gap-2 min-w-0">
						<span className="text-[10px] text-muted-foreground truncate">
							{t("notes.markdownSupported")}
						</span>
						{isNearLimit && (
							<span
								className={cn(
									"text-[10px] font-mono font-bold shrink-0",
									isOverLimit ? "text-note-alert" : "text-note-idea",
								)}
							>
								{charCount.toLocaleString()} / {maxNoteLength.toLocaleString()}
							</span>
						)}
					</div>
					<button
						type="button"
						onClick={() => void handleSubmit()}
						disabled={!content.trim() || isSubmitting || isOverLimit}
						aria-label={t("capture.saveNote")}
						title={`${t("capture.saveNote")} (Ctrl+Enter)`}
						className="cursor-pointer size-8 p-0 rounded-full bg-action text-action-text flex items-center justify-center hover-safe:bg-action-hover disabled:opacity-30 disabled:cursor-not-allowed transition-colors shadow-xs shrink-0"
					>
						<Send className="size-3.5" aria-hidden="true" />
					</button>
				</div>
			</div>
		</div>
	);
}
