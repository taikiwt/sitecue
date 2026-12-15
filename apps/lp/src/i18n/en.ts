import type { LPContent } from "./types";

export const enContent: LPContent = {
	lang: "en",
	meta: {
		title: "sitecue — Stop wondering where and how to take notes",
		description:
			"sitecue is a note service that links your notes to websites (URLs) and organizes them into Info, Alert, and Idea. Capture notes in the Chrome extension and organize or write in sitecue Basecamp.",
		ogLocale: "en_US",
	},
	nav: {
		concept: "Why sitecue",
		features: "Features",
		pricing: "Pricing",
		login: "Open Basecamp",
		getExtension: "View Extension",
	},
	hero: {
		title: "Stop wondering where and how to take notes.",
		titleSub: "sitecue keeps your notes right where you write them.",
		description:
			"sitecue is a note service that links your notes to websites (URLs) and organizes them into three types: Info, Alert, and Idea. You can capture thoughts on the spot while browsing, or turn any open page into a lightweight workspace for text editing and to-dos. You can also turn your collected notes into articles and daily journals.",
		ctaPrimary: "View Chrome Extension",
		ctaSecondary: "See How It Works",
		visual: {
			weeklyTitle: "Last 7 Days",
			weeklyCount: "42",
			notesStatLabel: "Notes created",
			draftsStatLabel: "Drafts written",
			domainSectionTitle: "Domain Activity",
			domains: [
				{
					domain: "github.com",
					count: "14 notes",
					items: [
						"PR review checklist & Biome check command",
						"Cache invalidation timing for Server Actions",
					],
				},
				{
					domain: "docs.astro.build",
					count: "8 notes",
					items: [
						"i18n routing with prefixDefaultLocale: false",
						"Static sitemap hreflang setup notes",
					],
				},
			],
			extPageTitle: "Issues · project/repo",
			extPageUrl: "github.com/team/project/issues",
			extNotes: [
				{
					id: "hero-1",
					marker: "alert",
					title: "Cache invalidation order",
					body: "Run revalidatePath after mutation to avoid stale sidebar state.",
					pinned: true,
				},
				{
					id: "hero-2",
					marker: "idea",
					title: "Keyboard navigation",
					body: "Add j / k list traversal and / shortcut to focus search.",
				},
				{
					id: "hero-3",
					marker: "info",
					title: "PR review checklist",
					body: "Run bun x @biomejs/biome check before requesting review.",
				},
			],
			todayTitle: "Today's Activity",
			todayMonthYear: "DEC 2026",
			todayDay: "12",
			todayWeekday: "SATURDAY",
			appendDiaryLabel: "+ append to today's diary",
			todayCount: "22",
			todayCountLabel: "notes & drafts today",
			activitiesLabel: "Activities",
			notesCountNum: "39",
			draftsCountNum: "3",
			recentItemsLabel: "Recent Items",
			openLabel: "Open",
			extQuickNoteTab: "Note",
			extQuickCmdTab: "Command",
			extScopeTabs: {
				page: "Page",
				domain: "Domain",
				inbox: "Inbox",
			},
		},
	},
	concept: {
		eyebrow: "WHY SITECUE",
		title: "Three ways sitecue changes how you take notes",
		items: [
			{
				step: "01",
				title: "Write without wondering where or how to organize",
				description:
					"Your notes are automatically tied to the website (URL) you have open, and you only choose from three types: Info, Alert, or Idea. Instead of sorting notes into folders, you can capture a thought the moment it comes up with its purpose already marked.",
			},
			{
				step: "02",
				title: "Turn frequently used websites into lightweight workspaces",
				description:
					"Keep site-specific notes and to-do lists right on the pages you visit often, like a simple project space. With the spacious Quick Panel, you can also draft replies and messages directly alongside the site.",
			},
			{
				step: "03",
				title: "Write journals and articles from your collected notes",
				description:
					"All notes saved across websites come together in one place for writing articles and daily entries. Instead of starting from a blank page, you can arrange your existing notes side by side as you write.",
			},
		],
	},
	twoApps: {
		eyebrow: "TWO TOOLS",
		title: "Two entry points that work right in your browser",
		subtitle:
			"sitecue runs entirely in your browser. You can sign in from any device's browser to access your notes. (*The extension is currently built for Google Chrome.)",
		extension: {
			badge: "CHROME EXTENSION",
			title: "Chrome Extension",
			description:
				"Installing the sitecue Chrome extension lets you work in your browser's side panel. You can read and write notes for the current page, draft replies or prompts in a spacious panel, and append timestamped journal entries.",
			bullets: [
				"Page- and site-linked notes plus a global Inbox",
				"Quick Panel for drafting replies, prompts, and command snippets",
				"Timestamped journal entries and per-site links & labels",
			],
		},
		basecamp: {
			badge: "WEB APP / SITECUE BASECAMP",
			title: 'Web App: "sitecue Basecamp"',
			description:
				'The web app lets you sign in from any browser to manage notes and write long-form drafts. We call it "sitecue Basecamp" because it serves as a base for organizing site-specific notes and preparing content before using them on each site.',
			bullets: [
				"Automatic website grouping with type, keyword, and tag search",
				"Studio editor for writing alongside your collected notes",
				"Diary view for daily reflection and activity tracking",
			],
		},
	},
	featuresExtension: {
		eyebrow: "CHROME EXTENSION",
		title: "Manage page notes and drafts",
		titleSub: "in your browser's side panel",
		subtitle:
			"Capture page notes, draft replies or prompts, and append journal entries without leaving your current tab.",
		note: "* Officially supported on Google Chrome (may also work on Brave and other Chromium-based browsers).",
		blocks: {
			anchoredNotes: {
				title: "Page- and site-linked notes plus Inbox",
				description:
					"Save notes and to-do lists tied either to a specific page or an entire website. Tagging each note as Info, Alert, or Idea makes its purpose clear when you return later. Notes that do not belong to a specific site can live in your Inbox, accessible from any page.",
				hint: "Try switching tabs or clicking a badge to mark a note as resolved",
				mockUrl: "docs.example.com/guide/architecture",
				mockPageTitle: "Architecture Guide",
				tabs: {
					page: "Page",
					domain: "Domain",
					inbox: "Inbox",
				},
				notesByScope: {
					page: [
						{
							id: "p-1",
							marker: "alert",
							title: "Verify edge caching headers",
							body: "Confirm Cache-Control before deploying static routes.",
							pinned: true,
						},
						{
							id: "p-2",
							marker: "idea",
							title: "Compare with current routing",
							body: "Extract the i18n section into our internal setup guide.",
						},
					],
					domain: [
						{
							id: "d-1",
							marker: "info",
							title: "Shared team conventions",
							body: "Always run format check and link issue numbers in PRs.",
							pinned: true,
						},
						{
							id: "d-2",
							marker: "info",
							title: "Quick search query",
							body: "path:package.json to audit shared workspace dependencies.",
						},
					],
					inbox: [
						{
							id: "i-1",
							marker: "idea",
							title: "Weekly article topics",
							body: "1. Why URL-anchored notes beat deep folders 2. Minimal UI habits",
							pinned: true,
						},
						{
							id: "i-2",
							marker: "info",
							title: "Global checklist",
							body: "Accessible from any tab as your unlinked personal memo.",
						},
					],
				},
				quickNoteTab: "Note",
				quickCmdTab: "Command",
			},
			quickPanel: {
				title: "Spacious Quick Panel for drafting and commands",
				description:
					"Use the Quick Panel to keep scratch notes visible even when switching tabs. Expand it to full height with the top-right button for plenty of room to compose social media replies or AI prompts, or keep it handy for frequently used commands.",
				hint: "Try the expand button at the top right, or switch between Note and Command",
				tabs: {
					note: "Note",
					command: "Command",
				},
				sendToNote: "Note",
				sendToDiary: "Diary",
				expandLabel: "Expand",
				collapseLabel: "Collapse",
				copyLabel: "Copy",
				copiedLabel: "Copied",
				localSavedNote:
					"Saved locally — stays intact even when you switch tabs.",
				noteLines: [
					"- Draft prompt before sending to AI chat",
					"- Quick calculations while reading docs",
					"- Polish reply text before posting",
				],
				commandLabel: "COMMAND / CODE",
				commandText: "bunx @biomejs/biome check --write .",
				scopeTabs: {
					page: "Page",
					domain: "Domain",
					inbox: "Inbox",
				},
			},
			diaryAndLinks: {
				title: "Timestamped journal entries and related links",
				description:
					"Append quick thoughts directly to today's journal with the current timestamp while browsing. You can also save related URLs and labels for each website.",
				hint: "Try switching between Quick Diary and Links & Label above",
				tabs: {
					diary: "Quick Diary",
					links: "Links & Label",
				},
				diaryModal: {
					pageNotePlaceholder: "Add a cue to this page...",
					todayDiaryLabel: "Today's Diary",
					diaryDraft: "Decided to keep the LP aligned with our clean light UI.",
					timestampExample: "[14:40]",
					scopeLabel: "Page Note",
				},
				linksPanel: {
					siteTitle: "Workspace Docs",
					siteDomain: "docs.example.com",
					linksHeading: "Links",
					links: [
						{ label: "GitHub Repository", url: "github.com/..." },
						{ label: "Design Spec", url: "figma.com/..." },
					],
					addLink: "+ Add Link",
					labelHeading: "Label",
					labelValue: "PROD",
					colorHeading: "Color",
					saveLabel: "Save",
					cancelLabel: "Cancel",
					envBadge: "ENV",
				},
			},
		},
	},
	featuresBasecamp: {
		eyebrow: "SITECUE BASECAMP",
		title: "Organize collected notes and write articles or journals",
		subtitle:
			"Notes saved through the Chrome extension sync to sitecue Basecamp, ready for search, daily reflection, and writing.",
		studio: {
			title: "Studio: write alongside your notes",
			description:
				"Draft articles and posts with your saved notes and outlines displayed right next to the editor. Turn Idea notes into topics, check Alert notes as reminders, add self-review notes, and use optional AI rewrite assistance.",
			hint: "Try switching between Outline, Review, and Materials in the right panel",
			saveLabel: "Saved",
			draftTitle: "Connecting Browsing Notes Directly to Writing",
			draftHeading: "# Why keep notes on the page?",
			draftParagraphs: [
				"When researching or building, stopping to decide where a memo belongs breaks momentum. Notes filed away in distant folders rarely resurface when you need them.",
				"By anchoring notes directly to URLs and domains, your past context greets you automatically — and turns into ready-to-use material when you open Studio.",
			],
			tabs: {
				materials: "Materials",
				outline: "Outline",
				review: "Review",
			},
			materials: [
				{
					id: "m-1",
					marker: "alert",
					title: "Cache invalidation order",
					body: "Run revalidatePath after mutation to keep views fresh.",
					meta: "github.com",
				},
				{
					id: "m-2",
					marker: "idea",
					title: "Browsing-to-writing loop",
					body: "Capture fragments in the side panel, synthesize on weekends.",
					meta: "inbox",
				},
				{
					id: "m-3",
					marker: "info",
					title: "Minimalist UI principles",
					body: "High-contrast monochrome base with semantic badges only.",
					meta: "docs.example.com",
				},
			],
			outlineItems: [
				{ level: 1, text: "Why keep notes on the page?" },
				{ level: 2, text: "1. Reverse web clipper approach" },
				{ level: 2, text: "2. Field (Extension) & Basecamp loop" },
				{ level: 2, text: "3. Turning fragments into drafts" },
			],
			reviewItems: [
				{
					tag: "Tone",
					text: "Keep the opening grounded in concrete daily workflow friction.",
				},
				{
					tag: "Check",
					text: "Clarify how Inbox works as a global space alongside URL notes.",
				},
			],
			backLabel: "Back",
			searchMaterialsPlaceholder: "Search global materials...",
			filterHeadingsPlaceholder: "Filter headings...",
			addNotesLabel: "Add Notes",
			aiReviewLabel: "AI Review",
			reviewCountLabel: "Review Notes (2)",
			weaveLabel: "WEAVE WITH AI",
		},
		diary: {
			title: "Diary: review your day's notes and activity",
			description:
				"Look back at all the notes and timestamped entries you saved across websites during the day to write a daily reflection.",
			dateLabel: "2026-12-12",
			highlightsTitle: "Today's Highlights (2/10)",
			highlights: [
				"Refined side panel workflow",
				"Outlined release post in Studio",
			],
			entries: [
				{
					timestamp: "[09:30]",
					text: "Spent the morning refining specs in an AI chat. Pulled finalized decisions straight into the side panel so they would not get buried.",
				},
				{
					timestamp: "[14:40]",
					text: "Finished verifying the Supabase RLS index. Having the alert note pinned on the dashboard let me pick up right where I left off.",
				},
				{
					timestamp: "[19:15]",
					text: "Seeing today's notes lined up on the right makes writing a daily recap effortless. I now have enough material to draft the release post this weekend.",
				},
			],
			sideTitle: "Notes & Drafts Today (6)",
			sideNotes: [
				{
					id: "dn-1",
					marker: "info",
					title: "AI session memo habit",
					body: "Pull finalized specs out of chat logs straight into the side panel.",
					meta: "09:20 · claude.ai",
				},
				{
					id: "dn-2",
					marker: "alert",
					title: "Verify RLS index",
					body: "Confirm B-tree index on user_id for fast policy checks.",
					meta: "11:05 · supabase.com",
				},
				{
					id: "dn-3",
					marker: "idea",
					title: "Release notes structure",
					body: "Lead with concrete workflow examples instead of feature lists.",
					meta: "13:50 · inbox",
				},
			],
			headerTitle: "Diary",
			saveLabel: "Save",
			addHighlightPlaceholder: "+ Add key event of the day...",
			addLabel: "Add",
		},
		management: {
			notes: {
				title: "Website-based note directory and search",
				description:
					"Notes saved through the Chrome extension are grouped automatically by website. Filter past notes by Info, Alert, Idea, keywords, and tags.",
				tabs: ["Domains", "Inbox", "Drafts", "Diary"],
				domains: [
					{ name: "github.com", count: "14", active: true },
					{ name: "docs.astro.build", count: "8" },
					{ name: "supabase.com", count: "5" },
					{ name: "figma.com", count: "3" },
				],
				selectedNote: {
					marker: "info",
					url: "github.com",
					title: "Repository workflow rules",
					bullets: [
						"Run Biome format check before opening a PR",
						"Reference issue ID in commit messages",
					],
				},
				sortMostNotes: "Most Notes",
				sortName: "Name",
				searchPlaceholder: "Search notes...",
				findInNotePlaceholder: "Find in note...",
				editLabel: "Edit",
				sourceUrlLabel: "Source URL",
			},
			activity: {
				title: "Website activity and chronological log",
				description:
					"Review activity across the sites where you take the most notes, or scan your recent work chronologically.",
				heading: "Activity Log",
				todayLabel: "Today (6 items)",
				entries: [
					{
						domain: "github.com",
						marker: "info",
						summary:
							"Repository workflow rules — Biome check & commit convention",
					},
					{
						domain: "inbox",
						marker: "idea",
						summary: "Weekly writing topics & release checklist",
					},
					{
						domain: "supabase.com",
						marker: "alert",
						summary: "Verify B-tree index on RLS user_id predicate",
					},
					{
						domain: "docs.astro.build",
						marker: "info",
						summary: "Static i18n routing & canonical hreflang checklist",
					},
				],
				capturedNotesLabel: "Captured Notes",
			},
		},
	},
	pricing: {
		eyebrow: "PRICING",
		title: "All core features are free to use",
		subtitle:
			"Core features—including saving notes, search, and writing in Studio and Diary—remain available on the Free plan. If you want to store more notes or work with longer drafts, you can upgrade to the Pro plan from your account settings after signing in.",
		monthlyLabel: "Monthly",
		yearlyLabel: "Yearly",
		yearlyBadge: "20% OFF",
		free: {
			name: "Free",
			price: "$0",
			period: "/ month",
			description:
				"Includes all core features for daily note-taking, search, and writing.",
			features: [
				"Up to 500 saved notes with Info / Alert / Idea tagging",
				"Up to 50 saved drafts, journaling, and search",
				"Sync between Chrome Extension and sitecue Basecamp",
			],
			cta: "Get Started Free",
		},
		pro: {
			name: "Pro",
			monthlyPrice: "$5",
			yearlyPrice: "$4",
			period: "/ month",
			yearlyNote: "Billed $48 yearly",
			monthlyNote: "Billed monthly",
			description:
				"For users who want higher limits for notes, character counts, and AI assistance.",
			features: [
				"Unlimited saved notes and drafts",
				"Expanded character limits per note and draft",
				"Higher AI rewrite and review quota",
			],
			cta: "Sign In to View Pro",
		},
		finalCta: {
			title: "Ready to keep your notes right where you write them?",
			ctaPrimary: "View Chrome Extension",
			ctaSecondary: "Open sitecue Basecamp",
		},
	},
	footer: {
		privacy: "Privacy Policy",
		basecamp: "sitecue Basecamp",
		extension: "Chrome Web Store",
		copyright: "© 2026 sitecue. All rights reserved.",
	},
};
