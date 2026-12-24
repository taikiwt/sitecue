"use client";
import { Clock, Hash, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	type HeadingItem,
	type OutlineItem,
	parseHeadings,
	parseOutlineItems,
} from "@/lib/markdownHeadings";
import { cn } from "@/lib/utils";

export { type HeadingItem, type OutlineItem, parseHeadings, parseOutlineItems };

interface StudioOutlinePaneProps {
	content: string;
	onSelectHeading?: (item: HeadingItem) => void;
	onSelectItem?: (item: OutlineItem) => void;
	includeTimestamps?: boolean;
}

export default function StudioOutlinePane({
	content,
	onSelectHeading,
	onSelectItem,
	includeTimestamps = false,
}: StudioOutlinePaneProps) {
	const { t } = useTranslation();
	const [searchQuery, setSearchQuery] = useState("");
	const items = useMemo(
		() => parseOutlineItems(content, { includeTimestamps }),
		[content, includeTimestamps],
	);
	const filteredItems = useMemo(() => {
		if (!searchQuery.trim()) return items;
		const query = searchQuery.toLowerCase();
		return items.filter(
			(item) =>
				item.text.toLowerCase().includes(query) ||
				(item.displayTime?.toLowerCase().includes(query) ?? false) ||
				(item.snippet?.toLowerCase().includes(query) ?? false),
		);
	}, [items, searchQuery]);

	const handleSelect = (item: OutlineItem) => {
		if (onSelectItem) {
			onSelectItem(item);
			return;
		}
		if (onSelectHeading && item.kind === "heading") {
			onSelectHeading({
				id: item.id,
				index: item.index,
				level: item.level,
				text: item.text,
				line: item.line,
				pos: item.pos,
			});
		}
	};

	return (
		<div className="flex h-full flex-col bg-base-surface/10 min-w-0 w-full overflow-hidden">
			<div className="p-4 border-b border-base-border bg-base-bg/50 z-10 backdrop-blur-md shrink-0">
				<div className="relative flex items-center w-full">
					<Search
						className="absolute left-3 w-3.5 h-3.5 text-muted-foreground pointer-events-none"
						aria-hidden="true"
					/>
					<input
						type="text"
						value={searchQuery}
						onChange={(e) => setSearchQuery(e.target.value)}
						placeholder={
							includeTimestamps
								? t("studio.filterOutline")
								: t("studio.filterHeadings")
						}
						className="w-full bg-base-surface border border-base-border rounded-full pl-9 pr-8 py-1.5 text-base md:text-xs text-action placeholder:text-muted-foreground focus:outline-none focus:border-action transition-colors"
					/>
					{searchQuery && (
						<button
							type="button"
							onClick={() => setSearchQuery("")}
							className="absolute right-2.5 p-0.5 text-muted-foreground hover-safe:text-action rounded-full cursor-pointer"
							aria-label={t("studio.clearFilter")}
						>
							<X aria-hidden="true" className="w-3.5 h-3.5" />
						</button>
					)}
				</div>
			</div>
			<div className="flex-1 p-4 overflow-y-auto w-full min-w-0 min-h-0">
				{filteredItems.length === 0 ? (
					<div className="flex h-40 flex-col items-center justify-center rounded-xl border border-dashed border-base-border px-4 py-8 text-center text-muted-foreground">
						{includeTimestamps ? (
							<Clock aria-hidden="true" className="w-5 h-5 mb-1.5 opacity-40" />
						) : (
							<Hash aria-hidden="true" className="w-5 h-5 mb-1.5 opacity-40" />
						)}
						<p className="text-xs font-medium">
							{includeTimestamps
								? t("studio.noOutlineFound")
								: t("studio.noHeadingsFound")}
						</p>
						<p className="mt-1 text-[10px]">
							{searchQuery
								? t("studio.noHeadingsSearchHint")
								: includeTimestamps
									? t("studio.noOutlineHint")
									: t("studio.noHeadingsHint")}
						</p>
					</div>
				) : (
					<nav
						aria-label="Table of contents"
						className="flex flex-col gap-1 w-full min-w-0"
					>
						{filteredItems.map((item) => {
							if (item.kind === "timestamp") {
								return (
									<button
										key={item.id}
										type="button"
										onClick={() => handleSelect(item)}
										className="group flex items-center gap-2 w-full py-1.5 px-2 rounded-lg text-left hover-safe:bg-muted hover-safe:text-action transition-colors cursor-pointer select-none min-w-0"
									>
										<span className="inline-flex items-center rounded-full border border-base-border bg-base-bg px-2 py-0.5 font-mono text-[10px] font-bold text-action shrink-0">
											{item.displayTime ?? item.text}
										</span>
										{item.snippet && (
											<span className="truncate flex-1 text-xs text-muted-foreground group-hover-safe:text-action">
												{item.snippet}
											</span>
										)}
									</button>
								);
							}

							const indentClass =
								item.level === 1
									? "pl-2 font-bold text-action text-xs"
									: item.level === 2
										? "pl-5 font-semibold text-action/90 text-xs"
										: item.level === 3
											? "pl-8 text-muted-foreground text-[11px]"
											: "pl-11 text-muted-foreground text-[11px]";
							return (
								<button
									key={item.id}
									type="button"
									onClick={() => handleSelect(item)}
									className={cn(
										"group flex items-center justify-between w-full py-1.5 pr-2 rounded-lg text-left hover-safe:bg-muted hover-safe:text-action transition-colors cursor-pointer select-none min-w-0",
										indentClass,
									)}
								>
									<span className="truncate flex-1 pr-2">{item.text}</span>
									<span className="text-[10px] font-mono text-muted-foreground/60 group-hover-safe:text-action/60 shrink-0 uppercase">
										H{item.level}
									</span>
								</button>
							);
						})}
					</nav>
				)}
			</div>
		</div>
	);
}
