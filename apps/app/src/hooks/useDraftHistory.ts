import { useCallback, useRef, useState } from "react";

export function useDraftHistory(initialContent: string) {
	const [history, setHistory] = useState<string[]>([initialContent]);
	const [historyIndex, setHistoryIndex] = useState(0);
	const historyRef = useRef<string[]>([initialContent]);
	const historyIndexRef = useRef(0);

	const pushToHistory = useCallback((newContent: string) => {
		const currentHistory = historyRef.current;
		const currentIndex = historyIndexRef.current;
		if (newContent === currentHistory[currentIndex]) return;
		const nextHistory = currentHistory.slice(0, currentIndex + 1);
		nextHistory.push(newContent);
		if (nextHistory.length > 20) {
			nextHistory.shift();
		}
		const nextIndex = nextHistory.length - 1;
		historyRef.current = nextHistory;
		historyIndexRef.current = nextIndex;
		setHistory(nextHistory);
		setHistoryIndex(nextIndex);
	}, []);

	const handleUndo = useCallback(() => {
		const currentIndex = historyIndexRef.current;
		if (currentIndex > 0) {
			const targetIndex = currentIndex - 1;
			historyIndexRef.current = targetIndex;
			setHistoryIndex(targetIndex);
			return historyRef.current[targetIndex];
		}
		return null;
	}, []);

	const handleRedo = useCallback(() => {
		const currentIndex = historyIndexRef.current;
		if (currentIndex < historyRef.current.length - 1) {
			const targetIndex = currentIndex + 1;
			historyIndexRef.current = targetIndex;
			setHistoryIndex(targetIndex);
			return historyRef.current[targetIndex];
		}
		return null;
	}, []);

	const resetHistory = useCallback((initialValue: string) => {
		const nextHistory = [initialValue];
		historyRef.current = nextHistory;
		historyIndexRef.current = 0;
		setHistory(nextHistory);
		setHistoryIndex(0);
	}, []);

	return {
		historyIndex,
		historyLength: history.length,
		pushToHistory,
		resetHistory,
		handleUndo,
		handleRedo,
	};
}
