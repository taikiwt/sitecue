"use client";

import { Bot, Loader2, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ReviewAiActionBarProps {
	hasActiveReviewNotes: boolean;
	onGenerateReview: () => Promise<void>;
	isGeneratingReview: boolean;
	onWeave: () => void;
	isWeaving: boolean;
}

export default function ReviewAiActionBar({
	hasActiveReviewNotes,
	onGenerateReview,
	isGeneratingReview,
	onWeave,
	isWeaving,
}: ReviewAiActionBarProps) {
	const { t } = useTranslation();

	return (
		<div className="shrink-0 p-4 border-t border-base-border/60 bg-base-bg/80 backdrop-blur-md pb-safe">
			<div
				className={cn(
					"flex items-center transition-all duration-300",
					hasActiveReviewNotes ? "gap-2" : "gap-0",
				)}
			>
				{/* AIレビューボタン（0件時は全幅、1件以上時は左側に正円アイコンボタンへスムーズ縮小） */}
				<Button
					type="button"
					variant="ghost"
					onClick={() => void onGenerateReview()}
					disabled={isGeneratingReview}
					aria-label={t("studio.aiReview")}
					title={t("studio.aiReview")}
					className={cn(
						"h-11 rounded-full font-bold cursor-pointer transition-all duration-300 select-none text-action border border-base-border/60 shadow-xs shrink-0",
						"bg-gradient-to-r from-purple-500/10 via-blue-500/10 to-pink-500/10",
						"hover-safe:from-purple-500/20 hover-safe:to-pink-500/20 active:scale-95",
						hasActiveReviewNotes
							? "size-11 p-0 justify-center"
							: "flex-1 px-4 gap-2 justify-center",
					)}
				>
					{isGeneratingReview ? (
						<Loader2 className="size-4 animate-spin" aria-hidden="true" />
					) : (
						<Bot className="size-4 shrink-0" aria-hidden="true" />
					)}
					{!hasActiveReviewNotes && (
						<span className="text-sm font-bold tracking-tight whitespace-nowrap">
							{t("studio.aiReview")}
						</span>
					)}
				</Button>

				{/* AIで作り直すスロット（CSS Grid でスムーズ展開・0件時は完全にフォーカス遮断） */}
				<div
					aria-hidden={!hasActiveReviewNotes}
					className={cn(
						"grid transition-all duration-300 ease-out min-w-0",
						hasActiveReviewNotes
							? "flex-1 grid-cols-[1fr] opacity-100"
							: "w-0 grid-cols-[0fr] opacity-0 pointer-events-none",
					)}
				>
					<div className="overflow-hidden min-w-0">
						<div className="p-1 rounded-full bg-base-bg shadow-[0_8px_30px_rgb(0,0,0,0.08)] border border-base-border/60">
							<Button
								type="button"
								onClick={onWeave}
								disabled={isWeaving || !hasActiveReviewNotes}
								tabIndex={hasActiveReviewNotes ? 0 : -1}
								className={cn(
									"relative w-full flex items-center justify-center p-3 rounded-full font-bold cursor-pointer transition-all duration-300 active:scale-[0.98]",
									isWeaving
										? "bg-base-surface text-muted-foreground cursor-not-allowed"
										: "bg-action shadow-md hover-safe:opacity-90 hover-safe:scale-[1.005]",
								)}
							>
								<div className="flex items-center gap-2.5 pl-0.5 select-none min-w-0">
									{isWeaving ? (
										<Loader2
											className="size-5 animate-spin text-muted-foreground shrink-0"
											aria-hidden="true"
										/>
									) : (
										<Sparkles
											className="size-5 text-indigo-200 shrink-0"
											aria-hidden="true"
										/>
									)}
									<span
										className={cn(
											"text-sm tracking-tight font-black transition-all truncate",
											isWeaving
												? "text-muted-foreground"
												: "bg-gradient-to-r from-purple-200 via-indigo-200 to-blue-200 bg-clip-text text-transparent",
										)}
									>
										{isWeaving ? t("studio.weaving") : t("studio.weaveWithAi")}
									</span>
								</div>
							</Button>
						</div>
					</div>
				</div>
			</div>

			<p className="mt-2 text-center text-[11px] text-muted-foreground leading-snug">
				{hasActiveReviewNotes
					? t("studio.weaveDescription")
					: t("studio.aiReviewDescription")}
			</p>
		</div>
	);
}
