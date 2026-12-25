import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "@/locales/i18n";
import { UserMenu } from "./UserMenu";

// Supabase クライアントのモック
const mockGetUser = vi.fn();
const mockSignOut = vi.fn().mockResolvedValue({});
vi.mock("@/utils/supabase/client", () => ({
	createClient: () => ({
		auth: {
			getUser: mockGetUser,
			signOut: mockSignOut,
		},
	}),
}));

// DAL のモック
const mockFetchOrResetUserProfile = vi.fn();
const mockFetchActiveStorageCounts = vi.fn();
vi.mock("@sitecue/shared", () => ({
	SHARED_LIMITS: {
		AI_LIMIT: {
			MAX_FREE: 3,
			MAX_PRO: 100,
			WARNING_THRESHOLD_FREE: 3,
			WARNING_THRESHOLD_PRO: 90,
		},
		NOTES_LIMIT: {
			MAX_FREE: 500,
			WARNING_THRESHOLD: 450,
		},
		DRAFTS_LIMIT: {
			MAX_FREE: 50,
			WARNING_THRESHOLD: 45,
		},
	},
	fetchOrResetUserProfile: (...args: unknown[]) =>
		mockFetchOrResetUserProfile(...args),
	fetchActiveStorageCounts: (...args: unknown[]) =>
		mockFetchActiveStorageCounts(...args),
}));

// ルーターのモック
const mockPush = vi.fn();
const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({
	useRouter: () => ({
		push: mockPush,
		refresh: mockRefresh,
	}),
}));

// Zustand ストアのモック状態管理
let currentStoreState = {
	aiUsageCount: 0,
	plan: "free" as "free" | "pro",
	setUserData: vi.fn((count: number, plan: "free" | "pro") => {
		currentStoreState.aiUsageCount = count;
		currentStoreState.plan = plan;
	}),
	openPaywall: vi.fn(),
};

vi.mock("@/store/useUserStore", () => ({
	useUserStore: Object.assign(() => currentStoreState, {
		getState: () => currentStoreState,
	}),
}));

function renderWithQuery(ui: ReactNode) {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return render(
		<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
	);
}

describe("UserMenu", () => {
	beforeEach(async () => {
		vi.clearAllMocks();
		window.localStorage.clear();
		await i18n.changeLanguage("en");
		currentStoreState = {
			aiUsageCount: 0,
			plan: "free",
			setUserData: vi.fn((count: number, plan: "free" | "pro") => {
				currentStoreState.aiUsageCount = count;
				currentStoreState.plan = plan;
			}),
			openPaywall: vi.fn(),
		};
		mockGetUser.mockResolvedValue({
			data: {
				user: {
					id: "test-user-id",
					email: "test@sitecue.app",
					user_metadata: {},
				},
			},
		});
		mockFetchOrResetUserProfile.mockResolvedValue({
			ai_usage_count: 0,
			plan: "free",
		});
		mockFetchActiveStorageCounts.mockResolvedValue({
			notesCount: 0,
			draftsCount: 0,
		});
	});

	afterEach(() => {
		cleanup();
	});

	it("Free プランのとき、Upgrade to Pro が表示され、Manage Subscription は表示されないこと", async () => {
		currentStoreState.plan = "free";
		renderWithQuery(<UserMenu />);

		// ユーザー情報ロード待ち
		await waitFor(() => {
			expect(screen.getByRole("button", { name: "User menu" })).toBeDefined();
		});

		// メニューを開く
		fireEvent.click(screen.getByRole("button", { name: "User menu" }));

		expect(screen.getByText("Upgrade to Pro")).toBeDefined();
		expect(screen.queryByText("Pro Plan Active")).toBeNull();
		expect(screen.queryByText("Manage Subscription")).toBeNull();
	});

	it("Pro プランのとき、Pro Plan Active と Manage Subscription リンクが表示され、正しい属性を持つこと", async () => {
		currentStoreState.plan = "pro";
		mockFetchOrResetUserProfile.mockResolvedValue({
			ai_usage_count: 5,
			plan: "pro",
		});

		renderWithQuery(<UserMenu />);

		await waitFor(() => {
			expect(screen.getByRole("button", { name: "User menu" })).toBeDefined();
		});

		fireEvent.click(screen.getByRole("button", { name: "User menu" }));

		expect(screen.getByText("Pro Plan Active")).toBeDefined();
		expect(screen.queryByText("Upgrade to Pro")).toBeNull();

		const portalLink = screen.getByRole("link", {
			name: /Manage Subscription/i,
		});
		expect(portalLink).toBeDefined();
		expect(portalLink.getAttribute("href")).toBe(
			"https://polar.sh/sitecue/portal",
		);
		expect(portalLink.getAttribute("target")).toBe("_blank");
		expect(portalLink.getAttribute("rel")).toBe("noopener noreferrer");
	});

	it("Privacy Policy リンクが表示され、正しい属性を持つこと", async () => {
		renderWithQuery(<UserMenu />);

		await waitFor(() => {
			expect(screen.getByRole("button", { name: "User menu" })).toBeDefined();
		});

		fireEvent.click(screen.getByRole("button", { name: "User menu" }));

		const privacyLink = screen.getByRole("link", { name: /Privacy Policy/i });
		expect(privacyLink).toBeDefined();
		expect(privacyLink.getAttribute("href")).toBe(
			"https://sitecue.app/privacy",
		);
		expect(privacyLink.getAttribute("target")).toBe("_blank");
		expect(privacyLink.getAttribute("rel")).toBe("noopener noreferrer");
	});

	it("Free プランのとき、Upgrade to Pro とサブテキストが表示され、クリックで openPaywall('menu') が呼ばれること", async () => {
		currentStoreState.plan = "free";
		renderWithQuery(<UserMenu />);

		await waitFor(() => {
			expect(screen.getByRole("button", { name: "User menu" })).toBeDefined();
		});

		fireEvent.click(screen.getByRole("button", { name: "User menu" }));

		expect(screen.getByText("Upgrade to Pro")).toBeDefined();
		expect(screen.getByText("See what Pro offers")).toBeDefined();

		const upgradeBtn = screen.getByRole("button", { name: /Upgrade to Pro/i });
		fireEvent.click(upgradeBtn);

		expect(currentStoreState.openPaywall).toHaveBeenCalledWith("menu");
	});

	it("Trash リンクが表示され、/trash への href を持つこと", async () => {
		renderWithQuery(<UserMenu />);

		await waitFor(() => {
			expect(screen.getByRole("button", { name: "User menu" })).toBeDefined();
		});

		fireEvent.click(screen.getByRole("button", { name: "User menu" }));

		const trashLink = screen.getByRole("link", { name: /Trash/i });
		expect(trashLink).toBeDefined();
		expect(trashLink.getAttribute("href")).toBe("/trash");
	});

	it("Guide & Shortcuts リンクが表示され、/guide への href を持つこと", async () => {
		renderWithQuery(<UserMenu />);

		await waitFor(() => {
			expect(screen.getByRole("button", { name: "User menu" })).toBeDefined();
		});

		fireEvent.click(screen.getByRole("button", { name: "User menu" }));

		const guideLink = screen.getByRole("link", {
			name: /Guide & Shortcuts/i,
		});
		expect(guideLink).toBeDefined();
		expect(guideLink.getAttribute("href")).toBe("/guide");
	});

	it("言語切替ボタン（JA / EN）をクリックすると、メニュー内の表示言語が即座に切り替わること", async () => {
		renderWithQuery(<UserMenu />);
		await waitFor(() => {
			expect(screen.getByRole("button", { name: "User menu" })).toBeDefined();
		});
		fireEvent.click(screen.getByRole("button", { name: "User menu" }));

		expect(screen.getByText("Language")).toBeDefined();
		fireEvent.click(screen.getByRole("button", { name: "JA" }));

		await waitFor(() => {
			expect(screen.getByText("言語")).toBeDefined();
			expect(screen.getByText("ゴミ箱")).toBeDefined();
			expect(screen.getByText("ログアウト")).toBeDefined();
		});

		fireEvent.click(screen.getByRole("button", { name: "EN" }));
		await waitFor(() => {
			expect(screen.getByText("Language")).toBeDefined();
			expect(screen.getByText("Trash")).toBeDefined();
		});
	});

	it("メニュー閉鎖時は保存数カウントを取得せず、メニューを開いたときのみ取得して上限警告を表示すること", async () => {
		mockFetchActiveStorageCounts.mockResolvedValue({
			notesCount: 460,
			draftsCount: 46,
		});
		renderWithQuery(<UserMenu />);
		await waitFor(() => {
			expect(screen.getByRole("button", { name: "User menu" })).toBeDefined();
		});
		expect(mockFetchActiveStorageCounts).not.toHaveBeenCalled();

		fireEvent.click(screen.getByRole("button", { name: "User menu" }));
		await waitFor(() => {
			expect(mockFetchActiveStorageCounts).toHaveBeenCalledTimes(1);
			expect(screen.getByText(/460 \/ 500/)).toBeDefined();
			expect(screen.getByText(/46 \/ 50/)).toBeDefined();
		});
	});
});
