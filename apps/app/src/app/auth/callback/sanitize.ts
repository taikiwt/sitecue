export function sanitizeNextPath(
	rawNext: string | null,
	origin: string,
): string {
	if (!rawNext) return "/";
	const trimmed = rawNext.trim();
	if (
		!trimmed.startsWith("/") ||
		trimmed.startsWith("//") ||
		trimmed.startsWith("/\\")
	) {
		return "/";
	}
	try {
		const resolved = new URL(trimmed, origin);
		if (resolved.origin !== origin) {
			return "/";
		}
		return `${resolved.pathname}${resolved.search}${resolved.hash}`;
	} catch {
		return "/";
	}
}
