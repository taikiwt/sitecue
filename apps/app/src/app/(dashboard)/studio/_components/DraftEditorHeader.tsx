"use client";

import {
	ArrowLeft,
	Check,
	Eye,
	LayoutTemplate,
	MoreHorizontal,
	Trash2,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { CustomLink } from "@/components/ui/custom-link";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { formatLongDateTime } from "@/lib/dateFormat";
import { cn } from "@/lib/utils";
import UndoRedoControls from "./UndoRedoControls";

interface DraftEditorHeaderProps {
	isSidebarOpen: boolean;
	canUndo: boolean;
	canRedo: boolean;
	onUndo: () => void;
	onRedo: () => void;
	onSave: () => void;
	status: "idle" | "saving" | "success" | "error";
	hasDraftId: boolean;
	onSaveAsTemplate: () => void;
	onDeleteDraft: () => void;
	isOverLimit?: boolean;
	isDirty?: boolean;
	backHref: string;
	onBack?: () => void;
	createdAt?: string | null;
	updatedAt?: string | null;
	isPreview?: boolean;
	onTogglePreview?: () => void;
}

export function DraftEditorHeader({
	isSidebarOpen,
	canUndo,
	canRedo,
	onUndo,
	onRedo,
	onSave,
	status,
	hasDraftId,
	onSaveAsTemplate,
	onDeleteDraft,
	isOverLimit = false,
	isDirty = false,
	backHref,
	onBack,
	createdAt,
	updatedAt,
	isPreview = false,
	onTogglePreview,
}: DraftEditorHeaderProps) {
	const { t, i18n } = useTranslation();
	const infoItems = [
		createdAt
			? {
					key: "created",
					label: t("notes.created"),
					value: formatLongDateTime(createdAt, i18n.language),
				}
			: null,
		updatedAt
			? {
					key: "updated",
					label: t("notes.lastUpdated"),
					value: formatLongDateTime(updatedAt, i18n.language),
				}
			: null,
	].filter(
		(item): item is { key: string; label: string; value: string } =>
			item !== null,
	);
	return (
		<header
			className={cn(
				"flex items-center justify-between border-b border-neutral-100 px-3 py-3 md:px-6 md:py-4 transition-all duration-300",
				!isSidebarOpen && "md:pl-16",
			)}
		>
			<div className="flex items-center gap-4">
				{onBack ? (
					<button
						type="button"
						onClick={onBack}
						className="text-neutral-500 hover:text-neutral-900 -ml-2 gap-1.5 cursor-pointer inline-flex items-center text-sm font-medium"
					>
						<ArrowLeft aria-hidden="true" className="w-4 h-4" />
						{hasDraftId ? t("common.back") : t("common.cancel")}
					</button>
				) : (
					<CustomLink
						href={backHref}
						className="text-neutral-500 hover:text-neutral-900 -ml-2 gap-1.5 cursor-pointer inline-flex items-center text-sm font-medium"
					>
						<ArrowLeft className="w-4 h-4" aria-hidden="true" />
						{hasDraftId ? t("common.back") : t("common.cancel")}
					</CustomLink>
				)}
			</div>

			<div className="flex items-center gap-1.5 md:gap-4">
				{onTogglePreview && (
					<Button
						type="button"
						variant="ghost"
						size="icon"
						onClick={onTogglePreview}
						aria-pressed={isPreview}
						aria-label={
							isPreview ? t("studio.exitPreview") : t("studio.preview")
						}
						title={isPreview ? t("studio.exitPreview") : t("studio.preview")}
						className={cn(
							"rounded-full cursor-pointer transition-colors",
							isPreview
								? "bg-action text-action-text hover-safe:bg-action-hover hover-safe:text-action-text"
								: "text-muted-foreground hover-safe:bg-muted hover-safe:text-action",
						)}
					>
						<Eye className="size-5 md:size-4" aria-hidden="true" />
					</Button>
				)}

				<UndoRedoControls
					canUndo={canUndo}
					canRedo={canRedo}
					onUndo={onUndo}
					onRedo={onRedo}
				/>

				<Button
					onClick={onSave}
					disabled={
						status === "saving" ||
						status === "success" ||
						isOverLimit ||
						!isDirty
					}
					size="sm"
					className="px-3 min-w-[64px] md:w-24 rounded-full"
					type="button"
				>
					{status === "saving" ? (
						t("common.saving")
					) : status === "success" ? (
						<span className="flex items-center gap-1">
							<Check className="w-4 h-4 text-note-info" aria-hidden="true" />
							{t("common.saved")}
						</span>
					) : (
						t("common.save")
					)}
				</Button>

				<Popover>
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
									className="size-5 md:size-4"
									aria-hidden="true"
								/>
							</Button>
						}
					/>
					<PopoverContent align="end" className="w-60 p-2 overflow-hidden">
						<div className="flex flex-col gap-1">
							<Button
								type="button"
								variant="ghost"
								className="w-full justify-start gap-2 text-sm font-medium text-muted-foreground hover-safe:text-action cursor-pointer"
								onClick={onSaveAsTemplate}
							>
								<LayoutTemplate
									className="size-4 shrink-0"
									aria-hidden="true"
								/>
								<span>{t("studio.saveAsTemplate")}</span>
							</Button>
							{hasDraftId && (
								<Button
									type="button"
									variant="ghost"
									className="w-full justify-start gap-2 text-sm font-medium text-note-alert hover-safe:bg-note-alert/10 cursor-pointer"
									onClick={onDeleteDraft}
								>
									<Trash2 className="size-4 shrink-0" aria-hidden="true" />
									<span>{t("notes.deleteDraft")}</span>
								</Button>
							)}
						</div>
						{hasDraftId && infoItems.length > 0 && (
							<div className="-mx-2 -mb-2 mt-2 px-4 py-3 bg-base-surface border-t border-base-border/60 rounded-b-xl">
								<div className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1.5">
									{t("studio.info")}
								</div>
								<dl className="space-y-1.5 text-xs">
									{infoItems.map((item) => (
										<div key={item.key} className="flex flex-col gap-0.5">
											<dt className="text-[10px] text-muted-foreground">
												{item.label}
											</dt>
											<dd className="text-action/80 font-mono text-[11px]">
												{item.value}
											</dd>
										</div>
									))}
								</dl>
							</div>
						)}
					</PopoverContent>
				</Popover>
			</div>
		</header>
	);
}
