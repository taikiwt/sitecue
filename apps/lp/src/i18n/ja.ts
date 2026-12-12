import type { LPContent } from "./types";

export const jaContent: LPContent = {
	lang: "ja",
	meta: {
		title: "sitecue — 小さなメモを埋もれさせず、文章へつなげるノートアプリ",
		description:
			"閲覧中のページにメモを残せるChrome拡張機能と、記録の管理・振り返り・執筆を行うWebアプリ（Basecamp）。書いたメモを死なせず、日々の記録から文章作成までを支えます。",
		ogLocale: "ja_JP",
	},
	nav: {
		concept: "コンセプト",
		features: "機能",
		pricing: "料金",
		login: "Basecampを開く",
		getExtension: "拡張機能を追加",
	},
	hero: {
		title: "小さなメモを埋もれさせず、文章へつなげる。",
		description:
			"閲覧中のページにメモを残せる「Chrome拡張機能」と、記録を一覧・執筆できる「Webアプリ（Basecamp）」。2つのアプリが連携し、日々のメモから振り返りや文章作成までを支えます。",
		ctaPrimary: "Chrome拡張機能を追加（無料）",
		ctaSecondary: "Webアプリを開く",
		visual: {
			weeklyTitle: "過去7日間の活動",
			weeklyCount: "42",
			notesStatLabel: "作成したノート",
			draftsStatLabel: "作成したドラフト",
			domainSectionTitle: "ドメイン別の活動",
			domains: [
				{
					domain: "github.com",
					count: "14件のノート",
					items: [
						"PR作成時は Biome のフォーマットチェック通過を必須とする",
						"キャッシュ無効化のタイミング調整メモ",
					],
				},
				{
					domain: "docs.astro.build",
					count: "8件のノート",
					items: [
						"prefixDefaultLocale: false での静的i18nルーティング",
						"sitemap と双方向 hreflang の設定確認",
					],
				},
			],
			extPageTitle: "Issues · project/repo",
			extPageUrl: "github.com/team/project/issues",
			extNotes: [
				{
					id: "hero-1",
					marker: "alert",
					title: "キャッシュ無効化のタイミング",
					body: "Server Actions 実行後に revalidatePath を呼び出し再検証する。",
					pinned: true,
				},
				{
					id: "hero-2",
					marker: "idea",
					title: "キーボード操作の強化",
					body: "j / k でノート一覧の上下移動、/ で検索バーにフォーカス。",
				},
			],
		},
	},
	concept: {
		eyebrow: "CONCEPT",
		title: "小さなメモを、生きたまま使い切る。",
		items: [
			{
				step: "01",
				title: "気軽に生み出す",
				description:
					"書く場所に迷って作業を止めない。今いる場所（ブラウザ）のすぐ横で、思いつきや走り書きを気楽に書き出せます。",
			},
			{
				step: "02",
				title: "埋もれさせず生かす",
				description:
					"閲覧中のURLやドメインに紐づけて残すため、次にそのページを開いた瞬間に過去のメモと自動で再会できます。",
			},
			{
				step: "03",
				title: "成果へ育てる",
				description:
					"ゼロから文章を書く心理的なハードルを下げる。日々残した小さなメモを横に並べながら、日記や記事・SNSへ仕上げられます。",
			},
		],
	},
	twoApps: {
		eyebrow: "WORKFLOW",
		title: "2つのアプリが連携するワークフロー",
		extension: {
			badge: "CHROME EXTENSION",
			title: "現場での記録と簡易作業台",
			description:
				"ブラウザのサイドパネルに常駐し、調べものや作業を止めずにメモやコマンド控え、日記を残せます。",
			bullets: [
				"URL / ドメイン連動ノートとグローバルなInbox",
				"Quick Panel（一時メモ・コマンド控え）",
				"タイムスタンプ付き日記追記とサイト別リンク・ラベル",
			],
		},
		basecamp: {
			badge: "WEB APP / BASECAMP",
			title: "記録の管理と執筆スタジオ",
			description:
				"大きな画面で全記録を見渡し、検索・タグ絞り込み・振り返り・長文執筆を行うための拠点です。",
			bullets: [
				"ドメイン別ノート管理とキーワード検索・タグ絞り込み",
				"資料を並べながら書ける執筆エディタ「Studio」",
				"1日を振り返る「Diary Studio」と活動ダッシュボード",
			],
		},
	},
	featuresExtension: {
		eyebrow: "CHROME EXTENSION",
		title: "見ているその場で書き、再訪時に自動で呼び出す",
		subtitle:
			"タブを切り替えずに思考を外へ逃がし、必要な瞬間に取り出せるサイドパネル環境。",
		blocks: {
			anchoredNotes: {
				title: "開いているページ・サイトごとに自動で切り替わるノート",
				description:
					"Page / Domain / Inbox の3スコープで管理。Info・Alert・Idea の3色マーカー、ピン留め、完了チェック（Resolve）、Markdown記述に対応しています。",
				hint: "タブ切替や完了チェックを試せます",
				mockUrl: "docs.example.com/guide/architecture",
				mockPageTitle: "アーキテクチャ設計ガイド",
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
							title: "キャッシュ設定の確認",
							body: "静的ルート配信前に Cache-Control ヘッダーを検証する。",
							pinned: true,
						},
						{
							id: "p-2",
							marker: "idea",
							title: "現行ルーティングとの比較",
							body: "i18n セクションを社内ガイド用に抜粋してまとめる。",
						},
					],
					domain: [
						{
							id: "d-1",
							marker: "info",
							title: "運用・ショートカット共通ルール",
							body: "PR作成時は Biome チェック通過と Issue 番号の記載を必須にする。",
							pinned: true,
						},
						{
							id: "d-2",
							marker: "info",
							title: "リポジトリ横断検索コマンド",
							body: "path:package.json でワークスペースの依存バージョンを一括確認。",
						},
					],
					inbox: [
						{
							id: "i-1",
							marker: "idea",
							title: "週末に書く記事ネタ候補",
							body: "1. フォルダ整理に頼らないメモ運用 2. 引き算のUI設計メモ",
							pinned: true,
						},
						{
							id: "i-2",
							marker: "info",
							title: "どこからでも見るグローバルメモ",
							body: "特定サイトに属さない共通の控えをタブをまたいで参照。",
						},
					],
				},
			},
			quickPanel: {
				title: "一時メモとコマンド控えをすぐ呼び出せる Quick Panel",
				description:
					"ローカルに即時保存されタブを移動しても消えない一時メモ（Note）は、全画面表示や Note / Diary へのワンクリック転送に対応。よく使うコマンド（Command）もすぐコピーできます。",
				tabs: {
					note: "Note",
					command: "Command",
				},
				sendToNote: "Note",
				sendToDiary: "Diary",
				expandLabel: "全画面",
				collapseLabel: "戻す",
				copyLabel: "コピー",
				copiedLabel: "コピー済",
				localSavedNote:
					"ローカルに即時保存されるため、タブを移動しても消えません。",
				noteLines: [
					"- AIチャットに投げる前のプロンプト下書き",
					"- ページを見ながらのちょっとした計算やメモ",
					"- 送信前の返信文の推敲",
				],
				commandLabel: "COMMAND / CODE",
				commandText: "bunx @biomejs/biome check --write .",
			},
			diaryAndLinks: {
				title: "タイムスタンプ付き日記追記とサイト別リンク",
				description:
					"作業の合間の気づきを新規追加モーダルから当日の日記（Today's Diary）へ即座に追記。ヘッダーには関連URLやカラーラベルも紐づけておけます。",
				tabs: {
					diary: "Quick Diary",
					links: "Links & Label",
				},
				diaryModal: {
					pageNotePlaceholder: "このページにメモを追加...",
					todayDiaryLabel: "Today's Diary",
					diaryDraft:
						"LPのカラーテーマを実際のUIと同じライトテーマに統一する方針に決定。",
					timestampExample: "[14:40]",
				},
				linksPanel: {
					siteTitle: "開発ドキュメント",
					siteDomain: "docs.example.com",
					linksHeading: "Links",
					links: [
						{ label: "GitHub リポジトリ", url: "github.com/..." },
						{ label: "デザイン仕様", url: "figma.com/..." },
					],
					addLink: "+ リンクを追加",
					labelHeading: "Label",
					labelValue: "PROD",
					colorHeading: "Color",
					saveLabel: "保存",
				},
			},
		},
	},
	featuresBasecamp: {
		eyebrow: "WEB APP / BASECAMP",
		title: "集まった記録を俯瞰し、自分の言葉にまとめる",
		subtitle:
			"拡張機能で書き溜めたメモはすべてBasecampに同期。検索・振り返り・文章執筆まで一貫して行えます。",
		studio: {
			title: "Studio：過去のメモを横に並べながら執筆する",
			description:
				"Markdown対応のクリーンな執筆エディタ。右パネルで各サイトから集めたメモ（資料）や見出し構造（アウトライン）を参照でき、ドラフトに対するセルフレビューメモ（レビュー）も残せます。",
			saveLabel: "保存済",
			draftTitle: "ブラウジングと執筆を直結させる設計思想",
			draftHeading: "# なぜページにメモを残すのか？",
			draftParagraphs: [
				"調べものや開発をしているとき、「このメモをどこに書こうか？」と迷って思考が途切れたことはありませんか？ 別アプリに溜め込んだメモは作業現場から離れるほど見返されなくなります。",
				"見ているWebサイト（URL・ドメイン）自体にメモを紐づけておくことで、再訪時に自動で呼び出され、Studioを開けばそのまま執筆の素材として活かせます。",
			],
			tabs: {
				materials: "資料",
				outline: "アウトライン",
				review: "レビュー",
			},
			materials: [
				{
					id: "m-1",
					marker: "alert",
					title: "キャッシュ無効化のタイミング",
					body: "Server Actions 実行後に revalidatePath を呼び出す。",
					meta: "github.com",
				},
				{
					id: "m-2",
					marker: "idea",
					title: "現場と基地の往復サイクル",
					body: "平日に拡張機能でメモを拾い、週末にStudioで記事にまとめる。",
					meta: "インボックス",
				},
				{
					id: "m-3",
					marker: "info",
					title: "引き算のUI設計方針",
					body: "白ベース＋濃紺アクセントに絞り、3色マーカーで重要度を示す。",
					meta: "docs.example.com",
				},
			],
			outlineItems: [
				{ level: 1, text: "なぜページにメモを残すのか？" },
				{ level: 2, text: "1. Webクリッパーの逆アプローチ" },
				{ level: 2, text: "2. 現場（拡張機能）と基地（Basecamp）" },
				{ level: 2, text: "3. 小さなメモを文章へ育てる" },
			],
			reviewItems: [
				{
					tag: "構成",
					text: "冒頭は具体的な作業中の迷いから入ると共感しやすい。",
				},
				{
					tag: "確認",
					text: "Inboxが「未整理箱」ではなくグローバルメモである点を明記する。",
				},
			],
		},
		diary: {
			title: "Diary Studio：その日のメモを眺めながら1日を振り返る",
			description:
				"右サイドに「その日に各サイトで作成したノート・ドラフト」が時系列で自動表示。今日の主な出来事とタイムスタンプ付き本文で、無理なく日記を続けられます。",
			dateLabel: "2026-12-12",
			highlightsTitle: "今日の主な出来事 (3/10)",
			highlights: [
				"LPのライトテーマ方針を確定",
				"拡張機能のサイドパネル動線を整理",
				"Studioでリリース記事の構成を作成",
			],
			entryTimestamp: "[14:40]",
			entryLines: [
				"拡張機能とBasecampが「小さなメモを生かして育てる」という一本の線でつながってスッキリ。",
				"右側にその日のメモが自動で並ぶので、思い出す負担なく振り返りが書ける。",
			],
			sideTitle: "この日のノート・ドラフト (6)",
			sideNotes: [
				{
					id: "dn-1",
					marker: "info",
					title: "AI壁打ち時のメモ運用ルール",
					body: "決まった仕様はチャット履歴に埋めず即座にサイドパネルへ抜き出す。",
					meta: "09:20 · claude.ai",
				},
				{
					id: "dn-2",
					marker: "alert",
					title: "RLS条件式でのインデックス活用",
					body: "user_id に B-tree インデックスが貼られていることを確認。",
					meta: "11:05 · supabase.com",
				},
				{
					id: "dn-3",
					marker: "idea",
					title: "リリース記事の構成案",
					body: "機能一覧ではなく日常のワークフロー例から先に伝える。",
					meta: "13:50 · インボックス",
				},
			],
		},
		management: {
			notes: {
				title: "ドメイン別ノート管理・検索・タグ",
				description:
					"複雑なフォルダ階層を設計する手間は不要。URL・ドメイン・日付ごとに自動でまとまり、キーワード検索やタグでサイトをまたいで素早く引き出せます。",
				tabs: ["ドメイン", "インボックス", "ドラフト", "日記"],
				domains: [
					{ name: "github.com", count: "14", active: true },
					{ name: "docs.astro.build", count: "8" },
					{ name: "supabase.com", count: "5" },
					{ name: "figma.com", count: "3" },
				],
				selectedNote: {
					marker: "info",
					url: "github.com",
					title: "GitHub 運用・ショートカット共通ルール",
					bullets: [
						"PR作成時は Biome のフォーマットチェック通過を必須とする",
						"Issue 番号をコミットメッセージに含めて自動リンクさせる",
					],
				},
			},
			activity: {
				title: "ドメイン別の活動 ＆ 活動記録",
				description:
					"よく活動するサイトが上位に並びそのまま開ける「ドメイン別の活動」と、日々の記録を時系列で追える「活動記録」を備えています。",
				heading: "活動記録",
				todayLabel: "今日 (6件の活動)",
				entries: [
					{
						domain: "github.com",
						marker: "info",
						summary: "GitHub 運用ルール — Biome チェックとコミット規約",
					},
					{
						domain: "インボックス",
						marker: "idea",
						summary: "週末の記事ネタ候補と公開チェックリスト",
					},
					{
						domain: "supabase.com",
						marker: "alert",
						summary: "RLS user_id 条件式のインデックス確認",
					},
					{
						domain: "docs.astro.build",
						marker: "info",
						summary: "静的 i18n ルーティングと hreflang 設定メモ",
					},
				],
			},
		},
	},
	pricing: {
		eyebrow: "PRICING",
		title: "シンプルで始めやすい料金",
		subtitle: "まずは無料で使い始め、必要に応じてアップグレードできます。",
		monthlyLabel: "月払い",
		yearlyLabel: "年払い",
		yearlyBadge: "20% OFF",
		free: {
			name: "Free",
			price: "$0",
			period: "/ 月",
			description: "日々のブラウジングメモとBasecampの基本機能を無料で。",
			features: [
				"ノート保存（最大500件）",
				"ドラフト保存（最大50件）",
				"Chrome拡張機能 / Basecamp連携",
			],
			cta: "無料で使い始める",
		},
		pro: {
			name: "Pro",
			monthlyPrice: "$5",
			yearlyPrice: "$4",
			period: "/ 月",
			yearlyNote: "年額 $48 の一括払い",
			monthlyNote: "毎月払い",
			description: "制限を気にせず長く使い続けたい方に。",
			features: [
				"ノート / ドラフト保存 無制限",
				"文字数制限の拡張",
				"AI機能の利用枠拡張",
			],
			cta: "Proプランを見る",
		},
		finalCta: {
			title: "小さなメモを、生きたまま残しませんか？",
			ctaPrimary: "Chrome拡張機能を追加",
			ctaSecondary: "Basecampを開く",
		},
	},
	footer: {
		privacy: "Privacy Policy",
		basecamp: "Basecamp",
		extension: "Chrome Web Store",
		copyright: "© 2026 sitecue. All rights reserved.",
	},
};
