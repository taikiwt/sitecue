export type Locale = "en" | "ja";

export type NoteMarker = "info" | "alert" | "idea";

export type IconName =
	| "home"
	| "search"
	| "library"
	| "lock"
	| "unlock"
	| "link"
	| "chevron-down"
	| "chevron-right"
	| "calendar"
	| "file-text"
	| "terminal"
	| "eye"
	| "maximize"
	| "minimize"
	| "eraser"
	| "copy"
	| "check"
	| "send"
	| "info"
	| "alert-triangle"
	| "lightbulb"
	| "grip-vertical"
	| "pencil"
	| "trash"
	| "star"
	| "pin"
	| "sliders"
	| "plus"
	| "arrow-left"
	| "undo"
	| "redo"
	| "more-horizontal"
	| "sparkles"
	| "layers"
	| "activity"
	| "folder-open"
	| "globe"
	| "x"
	| "arrow-right-left"
	| "circle-off"
	| "zap"
	| "edit-3"
	| "square-check"
	| "list-checks"
	| "external-link"
	| "rotate-ccw"
	| "panel-right";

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
		titleSub: string;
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
			todayTitle: string;
			todayMonthYear: string;
			todayDay: string;
			todayWeekday: string;
			appendDiaryLabel: string;
			todayCount: string;
			todayCountLabel: string;
			activitiesLabel: string;
			notesCountNum: string;
			draftsCountNum: string;
			recentItemsLabel: string;
			openLabel: string;
			extQuickNoteTab: string;
			extQuickCmdTab: string;
			extScopeTabs: {
				page: string;
				domain: string;
				inbox: string;
			};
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
		subtitle: string;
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
		titleSub: string;
		subtitle: string;
		note: string;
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
				quickNoteTab: string;
				quickCmdTab: string;
			};
			quickPanel: {
				title: string;
				description: string;
				hint: string;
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
				scopeTabs: {
					page: string;
					domain: string;
					inbox: string;
				};
			};
			diaryAndLinks: {
				title: string;
				description: string;
				hint: string;
				tabs: {
					diary: string;
					links: string;
				};
				diaryModal: {
					pageNotePlaceholder: string;
					todayDiaryLabel: string;
					diaryDraft: string;
					timestampExample: string;
					scopeLabel: string;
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
					cancelLabel: string;
					envBadge: string;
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
			hint: string;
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
			backLabel: string;
			searchMaterialsPlaceholder: string;
			filterHeadingsPlaceholder: string;
			addNotesLabel: string;
			aiReviewLabel: string;
			reviewCountLabel: string;
			weaveLabel: string;
		};
		diary: {
			title: string;
			description: string;
			dateLabel: string;
			highlightsTitle: string;
			highlights: ReadonlyArray<string>;
			entries: ReadonlyArray<{
				timestamp: string;
				text: string;
			}>;
			sideTitle: string;
			sideNotes: ReadonlyArray<DemoNote>;
			headerTitle: string;
			saveLabel: string;
			addHighlightPlaceholder: string;
			addLabel: string;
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
				sortMostNotes: string;
				sortName: string;
				searchPlaceholder: string;
				findInNotePlaceholder: string;
				editLabel: string;
				sourceUrlLabel: string;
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
				capturedNotesLabel: string;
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
