"use client";

import type { Note, NoteType } from "@sitecue/shared";
import { buildNoteContextHref } from "@sitecue/shared";
import { Check, Copy, FileJson, FileText } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { SWRBoundary } from "@/components/ui/swr-boundary";
import { formatNotesAsJson, formatNotesAsText } from "@/lib/noteExport";
import { cn } from "@/lib/utils";
import NoteCard from "./NoteCard";
import StudioSearchInput from "./StudioSearchInput";

interface StudioMaterialsPaneProps {
	searchKeyword: string;
	onSearchKeywordChange: (value: string) => void;
	onSearch: (e?: React.FormEvent) => Promise<void>;
	searchResults: Note[];
	isSearching: boolean;
	onUpdateNote?: (id: string, content: string) => void | Promise<void>;
	onUpdateNoteType?: (id: string, noteType: NoteType) => void | Promise<void>;
	onToggleNoteResolved?: (id: string) => void | Promise<void>;
}

export default function StudioMaterialsPane({
	searchKeyword,
	onSearchKeywordChange,
	onSearch,
	searchResults,
	isSearching,
	onUpdateNote,
	onUpdateNoteType,
	onToggleNoteResolved,
}: StudioMaterialsPaneProps) {
	const { t } = useTranslation();
	const [isCopyOpen, setIsCopyOpen] = useState(false);
	const [copiedType, setCopiedType] = useState<"text" | "json" | null>(null);
	const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		return () => {
			if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
		};
	}, []);

	const handleCopy = async (kind: "text" | "json") => {
		if (searchResults.length === 0) return;
		const payload =
			kind === "text"
				? formatNotesAsText(searchResults)
				: formatNotesAsJson(searchResults);
		await navigator.clipboard.writeText(payload);
		toast(t("toast.copiedToClipboard"));
		setCopiedType(kind);
		if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
		copyTimerRef.current = setTimeout(() => {
			setCopiedType(null);
			setIsCopyOpen(false);
		}, 1000);
	};

	return (
		<div className="flex h-full flex-col bg-base-surface/20 min-w-0 w-full overflow-hidden">
			{/* 1. Search Bar + Bulk Copy: 固定上部ヘッダー (shrink-0) */}
			<div className="p-4 border-b border-base-border bg-base-bg/50 z-10 backdrop-blur-md shrink-0 flex items-center gap-2">
				<div className="flex-1 min-w-0">
					<StudioSearchInput
						searchKeyword={searchKeyword}
						onSearchKeywordChange={onSearchKeywordChange}
						onSearch={() => onSearch()}
					/>
				</div>
				<Popover open={isCopyOpen} onOpenChange={setIsCopyOpen}>
					<PopoverTrigger
						render={
							<Button
								type="button"
								variant="ghost"
								size="icon"
								disabled={searchResults.length === 0}
								aria-label={t("notes.bulkCopy")}
								title={t("notes.bulkCopy")}
								className={cn(
									"size-8 p-0 rounded-full shrink-0 border border-base-border/70 bg-base-bg",
									copiedType !== null
										? "text-note-info border-note-info/40"
										: "text-muted-foreground hover-safe:text-action hover-safe:bg-muted",
								)}
							>
								{copiedType !== null ? (
									<Check className="size-4" aria-hidden="true" />
								) : (
									<Copy className="size-4" aria-hidden="true" />
								)}
							</Button>
						}
					/>
					<PopoverContent align="end" className="w-48 p-2">
						<div className="flex flex-col gap-1">
							<Button
								type="button"
								variant="ghost"
								size="sm"
								onClick={() => void handleCopy("text")}
								className="w-full justify-start gap-2 px-2 py-1.5 font-medium text-muted-foreground hover-safe:text-action"
							>
								{copiedType === "text" ? (
									<Check
										className="size-3.5 text-note-info"
										aria-hidden="true"
									/>
								) : (
									<FileText className="size-3.5" aria-hidden="true" />
								)}
								<span>
									{copiedType === "text"
										? t("common.copied")
										: t("notes.asText")}
								</span>
							</Button>
							<Button
								type="button"
								variant="ghost"
								size="sm"
								onClick={() => void handleCopy("json")}
								className="w-full justify-start gap-2 px-2 py-1.5 font-medium text-muted-foreground hover-safe:text-action"
							>
								{copiedType === "json" ? (
									<Check
										className="size-3.5 text-note-info"
										aria-hidden="true"
									/>
								) : (
									<FileJson className="size-3.5" aria-hidden="true" />
								)}
								<span>
									{copiedType === "json"
										? t("common.copied")
										: t("notes.asJson")}
								</span>
							</Button>
						</div>
					</PopoverContent>
				</Popover>
			</div>

			{/* 2. Search Results: 独立スクロール領域 (flex-1 overflow-y-auto min-h-0) */}
			<div className="flex-1 px-4 pb-4 overflow-y-auto pb-safe w-full min-w-0 min-h-0">
				<SWRBoundary
					data={searchResults}
					isLoading={isSearching}
					fallback={
						<div className="grid grid-cols-[minmax(0,1fr)] gap-3 pt-4 w-full min-w-0 overflow-hidden">
							{["skel-1", "skel-2", "skel-3"].map((skelKey) => (
								<div
									key={skelKey}
									className="h-24 animate-pulse rounded-xl border border-base-border/60 bg-base-surface"
								/>
							))}
						</div>
					}
				>
					{(notes) => (
						<div className="grid grid-cols-[minmax(0,1fr)] gap-3 pt-4 w-full min-w-0">
							{notes.length === 0 ? (
								<div className="flex h-40 flex-col items-center justify-center rounded-xl border border-dashed border-base-border px-4 py-8 text-center text-muted-foreground">
									<p className="text-sm font-medium">
										{t("studio.noMaterialsFound")}
									</p>
									<p className="mt-1 text-[10px] whitespace-pre-line">
										{t("studio.noMaterialsHint")}
									</p>
								</div>
							) : (
								notes.map((note) => (
									<div key={note.id} className="min-w-0 w-full">
										<NoteCard
											note={note}
											hideScopeSelect={true}
											onUpdate={onUpdateNote}
											onUpdateType={onUpdateNoteType}
											onToggleResolved={onToggleNoteResolved}
											openHref={buildNoteContextHref(note)}
											openLabel={t("studio.openNote")}
										/>
									</div>
								))
							)}
						</div>
					)}
				</SWRBoundary>
			</div>
		</div>
	);
}
