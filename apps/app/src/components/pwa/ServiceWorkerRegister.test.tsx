import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	ServiceWorkerRegister,
	SW_UPDATE_COOLDOWN_MS,
} from "./ServiceWorkerRegister";

describe("ServiceWorkerRegister", () => {
	const originalNodeEnv = process.env.NODE_ENV;
	const originalServiceWorker = navigator.serviceWorker;
	const mockUpdate = vi.fn().mockResolvedValue(undefined);
	const mockRegister = vi.fn().mockResolvedValue(undefined);

	beforeEach(() => {
		vi.useFakeTimers();
		vi.clearAllMocks();
		vi.stubEnv("NODE_ENV", "production");
		Object.defineProperty(navigator, "serviceWorker", {
			configurable: true,
			value: {
				register: mockRegister,
				ready: Promise.resolve({ update: mockUpdate }),
			},
		});
		Object.defineProperty(document, "visibilityState", {
			configurable: true,
			value: "visible",
		});
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllEnvs();
		if (originalNodeEnv !== undefined) {
			vi.stubEnv("NODE_ENV", originalNodeEnv);
		}
		Object.defineProperty(navigator, "serviceWorker", {
			configurable: true,
			value: originalServiceWorker,
		});
	});

	it("focus イベントでは update を呼ばず、visibilitychange はクールダウン（10分）経過後のみ update を呼ぶこと", async () => {
		render(<ServiceWorkerRegister />);
		expect(mockRegister).toHaveBeenCalledWith("/sw.js");

		// focus イベントは無視される
		window.dispatchEvent(new Event("focus"));
		await Promise.resolve();
		expect(mockUpdate).not.toHaveBeenCalled();

		// クールダウン内の visibilitychange は無視される
		vi.advanceTimersByTime(SW_UPDATE_COOLDOWN_MS - 1000);
		document.dispatchEvent(new Event("visibilitychange"));
		await Promise.resolve();
		expect(mockUpdate).not.toHaveBeenCalled();

		// クールダウン経過後の visibilitychange で1回だけ update が実行される
		vi.advanceTimersByTime(1000);
		document.dispatchEvent(new Event("visibilitychange"));
		await Promise.resolve();
		await Promise.resolve();
		expect(mockUpdate).toHaveBeenCalledTimes(1);
	});
});
