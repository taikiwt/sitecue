import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockGetMatchingNoteCount = vi.fn();
vi.mock("@sitecue/shared", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@sitecue/shared")>();
	return {
		...actual,
		getMatchingNoteCount: (...args: unknown[]) =>
			mockGetMatchingNoteCount(...args),
	};
});

const mockGetSession = vi.fn();
vi.mock("./supabaseClient", () => ({
	supabase: {
		auth: {
			getSession: (...args: unknown[]) => mockGetSession(...args),
		},
	},
}));

describe("background.ts badge optimization", () => {
	type UpdatedListener = (
		tabId: number,
		changeInfo: { url?: string; status?: string },
		tab: { url?: string },
	) => Promise<void>;
	type RemovedListener = (tabId: number) => void;
	type MessageListener = (
		message: { type?: string },
		sender: unknown,
		sendResponse: (res: unknown) => void,
	) => boolean;

	let onUpdatedListener: UpdatedListener | null = null;
	let onRemovedListener: RemovedListener | null = null;
	let onMessageListener: MessageListener | null = null;

	const mockSetBadgeText = vi.fn().mockResolvedValue(undefined);
	const mockSetBadgeBackgroundColor = vi.fn().mockResolvedValue(undefined);
	const mockSetBadgeTextColor = vi.fn().mockResolvedValue(undefined);
	const mockStorageGet = vi.fn().mockResolvedValue({});
	const mockTabsQuery = vi.fn().mockResolvedValue([]);

	beforeEach(async () => {
		vi.resetModules();
		vi.clearAllMocks();
		onUpdatedListener = null;
		onRemovedListener = null;
		onMessageListener = null;

		mockStorageGet.mockResolvedValue({});
		mockGetSession.mockResolvedValue({
			data: { session: { user: { id: "user-1" } } },
			error: null,
		});
		mockGetMatchingNoteCount.mockResolvedValue(3);

		vi.stubGlobal("defineBackground", (cb: () => void) => {
			cb();
			return cb;
		});

		vi.stubGlobal("chrome", {
			sidePanel: {
				setPanelBehavior: vi.fn().mockResolvedValue(undefined),
			},
			action: {
				setBadgeText: mockSetBadgeText,
				setBadgeBackgroundColor: mockSetBadgeBackgroundColor,
				setBadgeTextColor: mockSetBadgeTextColor,
			},
			storage: {
				local: {
					get: mockStorageGet,
				},
			},
			tabs: {
				get: vi.fn(),
				query: mockTabsQuery,
				onActivated: { addListener: vi.fn() },
				onUpdated: {
					addListener: vi.fn((fn: UpdatedListener) => {
						onUpdatedListener = fn;
					}),
				},
				onRemoved: {
					addListener: vi.fn((fn: RemovedListener) => {
						onRemovedListener = fn;
					}),
				},
			},
			runtime: {
				onMessage: {
					addListener: vi.fn((fn: MessageListener) => {
						onMessageListener = fn;
					}),
				},
			},
		});

		await import("../entrypoints/background");
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("未ログイン（非ゲストかつセッションなし）時は RPC を呼び出さずバッジをクリアすること", async () => {
		mockGetSession.mockResolvedValueOnce({
			data: { session: null },
			error: null,
		});

		expect(onUpdatedListener).not.toBeNull();
		await onUpdatedListener?.(
			10,
			{ url: "https://example.com/page" },
			{ url: "https://example.com/page" },
		);

		expect(mockGetMatchingNoteCount).not.toHaveBeenCalled();
		expect(mockSetBadgeText).toHaveBeenCalledWith({ tabId: 10, text: "" });
	});

	it("同一タブ・同一URLで url変更と status:complete が連続発火しても RPC は1回のみ実行され、バッジ再適用は維持されること", async () => {
		expect(onUpdatedListener).not.toBeNull();

		await onUpdatedListener?.(
			20,
			{ url: "https://example.com/docs" },
			{ url: "https://example.com/docs" },
		);
		await onUpdatedListener?.(
			20,
			{ status: "complete" },
			{ url: "https://example.com/docs" },
		);

		expect(mockGetMatchingNoteCount).toHaveBeenCalledTimes(1);
		expect(mockSetBadgeText).toHaveBeenCalledTimes(2);
		expect(mockSetBadgeText).toHaveBeenLastCalledWith({
			tabId: 20,
			text: "3",
		});
	});

	it("REFRESH_BADGE メッセージ受信時は TTL 内でもキャッシュをバイパスして最新件数を再取得すること", async () => {
		mockTabsQuery.mockResolvedValue([
			{ id: 30, url: "https://example.com/app" },
		]);

		await onUpdatedListener?.(
			30,
			{ url: "https://example.com/app" },
			{ url: "https://example.com/app" },
		);
		expect(mockGetMatchingNoteCount).toHaveBeenCalledTimes(1);

		mockGetMatchingNoteCount.mockResolvedValueOnce(5);
		const sendResponse = vi.fn();
		const isAsync = onMessageListener?.(
			{ type: "REFRESH_BADGE" },
			{},
			sendResponse,
		);
		expect(isAsync).toBe(true);

		await vi.waitFor(() => {
			expect(sendResponse).toHaveBeenCalledWith({ status: "ok" });
		});
		expect(mockGetMatchingNoteCount).toHaveBeenCalledTimes(2);
		expect(mockSetBadgeText).toHaveBeenLastCalledWith({
			tabId: 30,
			text: "5",
		});
	});

	it("タブ閉鎖（onRemoved）時にキャッシュが削除されること", async () => {
		await onUpdatedListener?.(
			40,
			{ url: "https://example.com/a" },
			{ url: "https://example.com/a" },
		);
		expect(mockGetMatchingNoteCount).toHaveBeenCalledTimes(1);

		onRemovedListener?.(40);

		await onUpdatedListener?.(
			40,
			{ status: "complete" },
			{ url: "https://example.com/a" },
		);
		expect(mockGetMatchingNoteCount).toHaveBeenCalledTimes(2);
	});
});
