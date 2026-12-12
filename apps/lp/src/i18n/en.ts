import type { LPContent } from "./types";

export const enContent: LPContent = {
	lang: "en",
	meta: {
		title: "sitecue — Notes that never get buried, from browsing to writing",
		description:
			"A Chrome side panel extension and Basecamp web app that keep your notes anchored to the pages you visit, so you can write without hesitation and turn small notes into drafts.",
		ogLocale: "en_US",
	},
	nav: {
		concept: "Concept",
		features: "Features",
		pricing: "Pricing",
		login: "Open Basecamp",
		getExtension: "Add to Chrome",
	},
	hero: {
		title: "Keep small notes alive. Turn them into finished writing.",
		description:
			"sitecue pairs a Chrome side panel extension for capturing notes right where you work with Basecamp, a web workspace for organizing, reviewing, and writing drafts.",
		ctaPrimary: "Add Chrome Extension (Free)",
		ctaSecondary: "Open Basecamp",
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
			],
		},
	},
	concept: {
		eyebrow: "CONCEPT",
		title: "Designed so your notes never get buried",
		items: [
			{
				step: "01",
				title: "Capture without hesitation",
				description:
					"Stop breaking focus to decide which app or folder to use. Jot down quick ideas right next to the page you are working on.",
			},
			{
				step: "02",
				title: "Keep notes alive on site",
				description:
					"Notes stay linked to the URL or domain where they were written and automatically reappear the next time you return.",
			},
			{
				step: "03",
				title: "Grow small notes into writing",
				description:
					"Lower the barrier to writing from scratch. Lay out the small notes you collected side by side to write diaries, posts, or articles.",
			},
		],
	},
	twoApps: {
		eyebrow: "WORKFLOW",
		title: "Two connected apps, one seamless flow",
		extension: {
			badge: "CHROME EXTENSION",
			title: "Capture & scratchpad right where you work",
			description:
				"Lives quietly in your browser side panel so you can take notes, copy commands, and append daily logs without leaving your tab.",
			bullets: [
				"URL, domain, and global Inbox notes",
				"Quick Panel for local scratchpad notes and command snippets",
				"Timestamped Quick Diary entries and per-site links & labels",
			],
		},
		basecamp: {
			badge: "WEB APP / BASECAMP",
			title: "Manage records & write in a focused studio",
			description:
				"A calm full-screen workspace to browse all notes by domain, filter with tags and search, and turn fragments into polished drafts.",
			bullets: [
				"Domain-based note management with search and tags",
				"Studio editor with Materials, Outline, and Review panels",
				"Diary Studio and Domain Activity dashboard",
			],
		},
	},
	featuresExtension: {
		eyebrow: "CHROME EXTENSION",
		title: "Write on the spot, recall automatically",
		subtitle:
			"Everything you need to capture thoughts while browsing, without cluttering your screen.",
		blocks: {
			anchoredNotes: {
				title: "Notes that follow your URL and domain",
				description:
					"Switch cleanly between Page, Domain, and global Inbox scopes. Mark notes with Info, Alert, or Idea badges, pin key reminders, and resolve completed items.",
				hint: "Try switching tabs or clicking a checkmark",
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
			},
			quickPanel: {
				title: "Quick Panel for scratchpad notes & commands",
				description:
					"Draft prompts or replies in a fast local scratchpad that persists across tabs, expand it to full view when needed, or copy saved commands in one click. Send scratchpad text straight to Notes or Diary.",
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
			},
			diaryAndLinks: {
				title: "Quick Diary & per-site Links",
				description:
					"Append timestamped thoughts to Today's Diary straight from the add modal, or attach reference URLs and color labels to any site header for quick navigation.",
				tabs: {
					diary: "Quick Diary",
					links: "Links & Label",
				},
				diaryModal: {
					pageNotePlaceholder: "Add a cue to this page...",
					todayDiaryLabel: "Today's Diary",
					diaryDraft: "Decided to keep the LP aligned with our clean light UI.",
					timestampExample: "[14:40]",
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
				},
			},
		},
	},
	featuresBasecamp: {
		eyebrow: "WEB APP / BASECAMP",
		title: "Review, organize, and write at Basecamp",
		subtitle:
			"Every note you capture in the extension syncs to Basecamp, ready for search, daily reflection, and long-form writing.",
		studio: {
			title: "Studio: draft alongside your collected notes",
			description:
				"Write in a distraction-free Markdown editor while referencing past notes in the Materials panel, checking document structure in Outline, and keeping self-review notes in Review.",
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
		},
		diary: {
			title: "Diary Studio: reflect with the day's notes in sight",
			description:
				"See every note and draft you created that day lined up on the right while capturing key highlights and timestamped reflections.",
			dateLabel: "2026-12-12",
			highlightsTitle: "Today's Highlights (3/10)",
			highlights: [
				"Unified LP visual direction",
				"Refined side panel workflow",
				"Outlined release post in Studio",
			],
			entryTimestamp: "[14:40]",
			entryLines: [
				"Finished structuring the two-app story between the extension and Basecamp.",
				"Seeing today's scattered memos lined up on the right makes writing a short daily recap effortless.",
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
		},
		management: {
			notes: {
				title: "Domain notes, search, and tags",
				description:
					"No complex folder trees required. Notes group automatically by domain and date, and stay easy to find across sites with keyword search and tags.",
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
			},
			activity: {
				title: "Domain Activity & timeline",
				description:
					"Jump back into your most active sites from Domain Activity or scan your recent work chronologically in the Activity Log.",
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
			},
		},
	},
	pricing: {
		eyebrow: "PRICING",
		title: "Simple, transparent pricing",
		subtitle: "Start free and upgrade whenever you need unlimited capacity.",
		monthlyLabel: "Monthly",
		yearlyLabel: "Yearly",
		yearlyBadge: "20% OFF",
		free: {
			name: "Free",
			price: "$0",
			period: "/ month",
			description:
				"Everything you need for daily browsing notes and Basecamp basics.",
			features: [
				"Up to 500 saved notes",
				"Up to 50 saved drafts",
				"Chrome Extension & Basecamp sync",
			],
			cta: "Start for Free",
		},
		pro: {
			name: "Pro",
			monthlyPrice: "$5",
			yearlyPrice: "$4",
			period: "/ month",
			yearlyNote: "Billed $48 yearly",
			monthlyNote: "Billed monthly",
			description: "For heavy writers and researchers who want no limits.",
			features: [
				"Unlimited notes & drafts",
				"Expanded character limits",
				"Higher AI assistance quota",
			],
			cta: "View Pro Plan",
		},
		finalCta: {
			title: "Ready to keep every small note alive?",
			ctaPrimary: "Add Chrome Extension",
			ctaSecondary: "Open Basecamp",
		},
	},
	footer: {
		privacy: "Privacy Policy",
		basecamp: "Basecamp",
		extension: "Chrome Web Store",
		copyright: "© 2026 sitecue. All rights reserved.",
	},
};
