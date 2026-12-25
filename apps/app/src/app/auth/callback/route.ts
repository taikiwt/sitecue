import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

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

export async function GET(request: Request) {
	const requestUrl = new URL(request.url);
	const host =
		request.headers.get("x-forwarded-host") || request.headers.get("host");
	if (host) {
		requestUrl.host = host;
	}
	if (requestUrl.hostname === "localhost") {
		requestUrl.hostname = "127.0.0.1";
	}
	const code = requestUrl.searchParams.get("code");
	const safeNext = sanitizeNextPath(
		requestUrl.searchParams.get("next"),
		requestUrl.origin,
	);
	if (code) {
		const supabase = await createClient();
		const { error } = await supabase.auth.exchangeCodeForSession(code);
		if (!error) {
			return NextResponse.redirect(new URL(safeNext, requestUrl.origin));
		}
		console.error(
			"Auth error in callback:",
			error.message,
			error.name,
			error.status,
		);
	}
	return NextResponse.redirect(new URL("/login?error=auth", requestUrl.origin));
}
