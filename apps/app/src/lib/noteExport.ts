import type { Note } from "@sitecue/shared";

export function formatNotesAsText(notes: Note[]): string {
	return notes.map((n) => n.content || "").join("\n\n---\n\n");
}

export function formatNotesAsJson(notes: Note[]): string {
	const simplified = notes.map((n) => ({
		type: n.note_type || "info",
		content: n.content || "",
	}));
	return JSON.stringify(simplified, null, 2);
}

export function formatDraftWithReviewNotes(
	title: string,
	draftContent: string,
	notes: Note[],
): string {
	const sections: string[] = [];
	const trimmedTitle = title.trim();
	if (trimmedTitle) {
		sections.push(`# ${trimmedTitle}`);
	}
	sections.push(`## Draft\n\n${draftContent.trim()}`);
	if (notes.length > 0) {
		const notesBody = notes
			.map(
				(n) =>
					`### [${(n.note_type || "info").toUpperCase()}]\n${n.content || ""}`,
			)
			.join("\n\n---\n\n");
		sections.push(`## Review Notes\n\n${notesBody}`);
	}
	return sections.join("\n\n");
}
