import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";
import { sanitizeNextPath } from "./sanitize";

const mockExchangeCodeForSession = vi.fn();
vi.mock("@/utils/supabase/server", () => ({
	createClient: vi.fn(async () => ({
		auth: {
			exchangeCodeForSession: mockExchangeCodeForSession,
		},
	})),
}));

describe("auth callback sanitizeNextPath & GET", () => {
	const origin = "https://app.sitecue.app";

	beforeEach(() => {
		vi.clearAllMocks();
		mockExchangeCodeForSession.mockResolvedValue({ error: null });
	});

	it("安全な相対パス（クエリパラメータ含む）をそのまま許可すること", () => {
		expect(sanitizeNextPath("/", origin)).toBe("/");
		expect(sanitizeNextPath("/notes?view=drafts&draftId=draft-1", origin)).toBe(
			"/notes?view=drafts&draftId=draft-1",
		);
		expect(sanitizeNextPath("/studio/new?template_id=abc", origin)).toBe(
			"/studio/new?template_id=abc",
		);
	});

	it("プロトコル相対URL・外部URL・バックスラッシュを含む危険なnextを / へフォールバックすること", () => {
		expect(sanitizeNextPath("//evil.com", origin)).toBe("/");
		expect(sanitizeNextPath("//evil.com/phish", origin)).toBe("/");
		expect(sanitizeNextPath("https://evil.com", origin)).toBe("/");
		expect(sanitizeNextPath("/\\evil.com", origin)).toBe("/");
		expect(sanitizeNextPath("javascript:alert(1)", origin)).toBe("/");
		expect(sanitizeNextPath(null, origin)).toBe("/");
	});

	it("GET ハンドラが next=//evil.com を拒否して同一オリジンの / へリダイレクトすること", async () => {
		const req = new Request(
			"https://app.sitecue.app/auth/callback?code=valid-code&next=%2F%2Fevil.com",
		);
		const res = await GET(req);
		expect(res.status).toBe(307);
		expect(res.headers.get("location")).toBe("https://app.sitecue.app/");
	});

	it("GET ハンドラが正常なアプリ内 next パスを維持してリダイレクトすること", async () => {
		const req = new Request(
			"https://app.sitecue.app/auth/callback?code=valid-code&next=%2Fnotes%3Fview%3Dinbox",
		);
		const res = await GET(req);
		expect(res.status).toBe(307);
		expect(res.headers.get("location")).toBe(
			"https://app.sitecue.app/notes?view=inbox",
		);
	});
});
