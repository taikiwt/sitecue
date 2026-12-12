export type Locale = "en" | "ja";

export type NoteMarker = "info" | "alert" | "idea";

export interface DemoNote {
	id: string;
	marker: NoteMarker;
	title: string;
	body: string;
	pinned?: boolean;
	meta?: string;
}

export interface LPContent {
	lang: Locale;
	meta: {
		title: string;
		description: string;
		ogLocale: "en_US" | "ja_JP";
	};
	nav: {
		concept: string;
		features: string;
		pricing: string;
		login: string;
		getExtension: string;
	};
	hero: {
		title: string;
		description: string;
		ctaPrimary: string;
		ctaSecondary: string;
		visual: {
			weeklyTitle: string;
			weeklyCount: string;
			notesStatLabel: string;
			draftsStatLabel: string;
			domainSectionTitle: string;
			domains: ReadonlyArray<{
				domain: string;
				count: string;
				items: ReadonlyArray<string>;
			}>;
			extPageTitle: string;
			extPageUrl: string;
			extNotes: ReadonlyArray<DemoNote>;
		};
	};
	concept: {
		eyebrow: string;
		title: string;
		items: ReadonlyArray<{
			step: string;
			title: string;
			description: string;
		}>;
	};
	twoApps: {
		eyebrow: string;
		title: string;
		extension: {
			badge: string;
			title: string;
			description: string;
			bullets: ReadonlyArray<string>;
		};
		basecamp: {
			badge: string;
			title: string;
			description: string;
			bullets: ReadonlyArray<string>;
		};
	};
	featuresExtension: {
		eyebrow: string;
		title: string;
		subtitle: string;
		blocks: {
			anchoredNotes: {
				title: string;
				description: string;
				hint: string;
				mockUrl: string;
				mockPageTitle: string;
				tabs: {
					page: string;
					domain: string;
					inbox: string;
				};
				notesByScope: {
					page: ReadonlyArray<DemoNote>;
					domain: ReadonlyArray<DemoNote>;
					inbox: ReadonlyArray<DemoNote>;
				};
			};
			quickPanel: {
				title: string;
				description: string;
				tabs: {
					note: string;
					command: string;
				};
				sendToNote: string;
				sendToDiary: string;
				expandLabel: string;
				collapseLabel: string;
				copyLabel: string;
				copiedLabel: string;
				localSavedNote: string;
				noteLines: ReadonlyArray<string>;
				commandLabel: string;
				commandText: string;
			};
			diaryAndLinks: {
				title: string;
				description: string;
				tabs: {
					diary: string;
					links: string;
				};
				diaryModal: {
					pageNotePlaceholder: string;
					todayDiaryLabel: string;
					diaryDraft: string;
					timestampExample: string;
				};
				linksPanel: {
					siteTitle: string;
					siteDomain: string;
					linksHeading: string;
					links: ReadonlyArray<{ label: string; url: string }>;
					addLink: string;
					labelHeading: string;
					labelValue: string;
					colorHeading: string;
					saveLabel: string;
				};
			};
		};
	};
	featuresBasecamp: {
		eyebrow: string;
		title: string;
		subtitle: string;
		studio: {
			title: string;
			description: string;
			saveLabel: string;
			draftTitle: string;
			draftHeading: string;
			draftParagraphs: ReadonlyArray<string>;
			tabs: {
				materials: string;
				outline: string;
				review: string;
			};
			materials: ReadonlyArray<DemoNote>;
			outlineItems: ReadonlyArray<{ level: 1 | 2; text: string }>;
			reviewItems: ReadonlyArray<{ tag: string; text: string }>;
		};
		diary: {
			title: string;
			description: string;
			dateLabel: string;
			highlightsTitle: string;
			highlights: ReadonlyArray<string>;
			entryTimestamp: string;
			entryLines: ReadonlyArray<string>;
			sideTitle: string;
			sideNotes: ReadonlyArray<DemoNote>;
		};
		management: {
			notes: {
				title: string;
				description: string;
				tabs: ReadonlyArray<string>;
				domains: ReadonlyArray<{
					name: string;
					count: string;
					active?: boolean;
				}>;
				selectedNote: {
					marker: NoteMarker;
					url: string;
					title: string;
					bullets: ReadonlyArray<string>;
				};
			};
			activity: {
				title: string;
				description: string;
				heading: string;
				todayLabel: string;
				entries: ReadonlyArray<{
					domain: string;
					marker: NoteMarker;
					summary: string;
				}>;
			};
		};
	};
	pricing: {
		eyebrow: string;
		title: string;
		subtitle: string;
		monthlyLabel: string;
		yearlyLabel: string;
		yearlyBadge: string;
		free: {
			name: string;
			price: string;
			period: string;
			description: string;
			features: ReadonlyArray<string>;
			cta: string;
		};
		pro: {
			name: string;
			monthlyPrice: string;
			yearlyPrice: string;
			period: string;
			yearlyNote: string;
			monthlyNote: string;
			description: string;
			features: ReadonlyArray<string>;
			cta: string;
		};
		finalCta: {
			title: string;
			ctaPrimary: string;
			ctaSecondary: string;
		};
	};
	footer: {
		privacy: string;
		basecamp: string;
		extension: string;
		copyright: string;
	};
}
