"use client";
import { useEffect, useRef } from "react";

export const SW_UPDATE_COOLDOWN_MS = 10 * 60 * 1000;

export function ServiceWorkerRegister() {
	const lastCheckedAtRef = useRef<number>(Date.now());

	useEffect(() => {
		if (
			!("serviceWorker" in navigator) ||
			process.env.NODE_ENV !== "production"
		) {
			return;
		}
		lastCheckedAtRef.current = Date.now();
		navigator.serviceWorker
			.register("/sw.js")
			.catch((error) => console.error("SW registration failed:", error));

		const handleVisibilityChange = async () => {
			if (document.visibilityState !== "visible") return;
			const now = Date.now();
			if (now - lastCheckedAtRef.current < SW_UPDATE_COOLDOWN_MS) {
				return;
			}
			lastCheckedAtRef.current = now;
			try {
				const registration = await navigator.serviceWorker.ready;
				await registration.update();
			} catch (e) {
				console.error("SW update failed:", e);
			}
		};

		document.addEventListener("visibilitychange", handleVisibilityChange);
		return () => {
			document.removeEventListener("visibilitychange", handleVisibilityChange);
		};
	}, []);

	return null;
}
