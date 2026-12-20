import type { LPContent } from "./types";

export const jaContent: LPContent = {
	lang: "ja",
	meta: {
		title: "sitecue — 「どこにどう書こう」をなくすノートアプリ",
		description:
			"sitecueは、メモをWebサイト（URL）に紐づけ、Info・Alert・Ideaの3種類に分類して保管するノートサービスです。Chrome拡張機能とWebサイト版「sitecue Basecamp」で、メモの保存から整理・記事や日記の執筆まで行えます。",
		ogLocale: "ja_JP",
	},
	nav: {
		concept: "特徴",
		features: "機能",
		pricing: "料金",
		login: "Basecampを開く",
		getExtension: "拡張機能を見る",
	},
	hero: {
		title: "「どこにどう書こう」をなくすノートアプリ。",
		titleSub: "sitecueが、あなたのメモを書いたその場で預かります。",
		description:
			"sitecueは、メモをWebサイト（URL）に紐づけ、Info・Alert・Ideaの3種類に分類して保管するノートサービスです。ブラウザ作業中のメモや思いつきをその場に残せるほか、開いているページを簡易的なテキスト編集やToDo管理の作業場として使えます。集まったメモをもとに、記事や日記を執筆することもできます。",
		ctaPrimary: "拡張機能を見る",
		ctaSecondary: "仕組みを見る",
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
				{
					id: "hero-3",
					marker: "info",
					title: "PR作成前の確認コマンド",
					body: "bun x @biomejs/biome check を実行してからレビュー依頼を出す。",
				},
			],
			todayTitle: "今日の活動",
			todayMonthYear: "2026年12月",
			todayDay: "12",
			todayWeekday: "土曜日",
			appendDiaryLabel: "+ 今日の日記に追記",
			todayCount: "22",
			todayCountLabel: "件（ノート・ドラフト作成）",
			activitiesLabel: "活動",
			notesCountNum: "39",
			draftsCountNum: "3",
			recentItemsLabel: "最近のアイテム",
			openLabel: "開く",
			extQuickNoteTab: "ノート",
			extQuickCmdTab: "コマンド",
			extScopeTabs: {
				page: "ページ",
				domain: "ドメイン",
				inbox: "インボックス",
			},
		},
	},
	concept: {
		eyebrow: "WHY SITECUE",
		title: "sitecue で変わる 3 つのこと",
		items: [
			{
				step: "01",
				title: "「どこにどう書こう」と迷わなくなる",
				description:
					"保存先は開いているWebサイト（URL）に決まっており、分類も Info（情報）・Alert（注意）・Idea（アイディア）の3種類から選ぶだけです。フォルダ分けや書き方に悩まず、思いついた瞬間にメモの種類を示して書き出せます。",
			},
			{
				step: "02",
				title: "よく使うWebサイトに、簡易的な作業場を持てる",
				description:
					"そのサイト専用のメモやToDoリストを置いておけるため、簡易的なプロジェクト管理のように使えます。広いスペースの「クイックパネル」を使えば、そのサイトでやり取りする文章の下書きも行えます。",
			},
			{
				step: "03",
				title: "集まったメモを活用して、日記や記事を書ける",
				description:
					"各Webサイトで残したメモはすべて一覧にまとまり、日記や記事の執筆にそのまま活用できます。白紙からゼロで書き始めるのではなく、自分が日々残したメモを横に並べながら文章を組み立てられます。",
			},
		],
	},
	twoApps: {
		eyebrow: "TWO TOOLS",
		title: "ブラウザだけで使える、2つの入り口",
		subtitle:
			"sitecueはブラウザだけで使えるサービスです。どの端末のブラウザからでもログインして自分のノートにアクセスできます。（※拡張機能版は現在Chromeブラウザに対応しています）",
		extension: {
			badge: "CHROME EXTENSION",
			title: "Chrome拡張機能",
			description:
				"sitecueのChrome拡張機能をインストールすると、ブラウザのサイドパネルで作業できるようになります。開いているページのメモをその場で読み書きできるほか、返信文やプロンプトなどを広いスペースで考えながら下書きできるパネルや、日記の入力欄も備えています。",
			bullets: [
				"開いているページ・Webサイト単位のメモと、どこからでも見られるInbox",
				"広いスペースで下書きやコマンド控えを扱えるクイックパネル",
				"現在時刻付きの日記追記と、サイト別の関連リンク・ラベル管理",
			],
		},
		basecamp: {
			badge: "WEB APP / SITECUE BASECAMP",
			title: "Webサイト版「sitecue Basecamp」",
			description:
				"Webサイト版は、どの端末のブラウザからでもログインしてメモの管理や執筆ができます。各Webサイトで使うメモの整理や、発信・作業の準備を行うための拠点という意味を込めて「sitecue Basecamp」と呼んでいます。",
			bullets: [
				"Webサイト別の自動一覧と、分類・キーワード・タグでの検索",
				"メモを横に並べて書ける執筆エディタ「Studio」",
				"その日のメモを見ながら1日を振り返る「Diary」",
			],
		},
	},
	featuresExtension: {
		eyebrow: "CHROME EXTENSION",
		title: "ブラウザのサイドパネルで、",
		titleSub: "ページごとのメモと下書きを扱う",
		subtitle:
			"開いているページに紐づくメモの保存から、返信文の下書きや日記の追記まで、画面を離れずに行えます。",
		note: "※公式サポート対象はGoogle Chromeです（Braveなど一部のChromium系ブラウザでも動作する場合があります）。",
		blocks: {
			anchoredNotes: {
				title: "ページ・サイト単位の連動メモと Inbox",
				description:
					"開いているページ単位、またはWebサイト全体単位でメモやToDoリストを保存できます。メモには Info（情報）・Alert（注意）・Idea（アイディア）のマークを付けられるため、あとから見返したときに内容の性質を一目で把握できます。特定のサイトに紐づけたくないメモは「Inbox」に置けます。",
				hint: "タブの切替や、バッジクリックでの完了チェックを試せます",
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
				quickNoteTab: "ノート",
				quickCmdTab: "コマンド",
			},
			quickPanel: {
				title: "広いスペースで考えながら書ける\nクイックパネル",
				description:
					"タブを切り替えても内容が消えないクイックパネルを備えています。右上の拡大ボタンでパネルいっぱいに広げられるため、SNSの返信文やAIへのプロンプトなどを広いスペースで落ち着いて考えながら書けます。よく使うコマンドの控えとしても使えます。",
				hint: "右上の拡大ボタンでの最大表示や、Note / Command の切替を試せます",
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
				scopeTabs: {
					page: "ページ",
					domain: "ドメイン",
					inbox: "インボックス",
				},
			},
			diaryAndLinks: {
				title: "時刻付きの日記追記と関連リンク管理",
				description:
					"ブラウザ作業の合間に思いついたことを、現在時刻付きで今日の日記へそのまま追記できます。そのサイトに関連するURLやラベルもあわせて整理できます。",
				hint: "上のタブで Quick Diary と Links & Label の表示切替を試せます",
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
					scopeLabel: "ページメモ",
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
					cancelLabel: "キャンセル",
					envBadge: "ENV",
				},
			},
		},
	},
	featuresBasecamp: {
		eyebrow: "SITECUE BASECAMP",
		title: "集まったメモを整理し、記事や日記を執筆する",
		subtitle:
			"Chrome拡張機能で保存したメモは sitecue Basecamp に集まり、検索や1日の振り返り、文章の執筆にそのまま使えます。",
		studio: {
			title: "Studio：メモを並べて書ける執筆エディタ",
			description:
				"各サイトで残したメモや見出し構成を画面の横に並べながら、記事や発信用の文章を執筆できます。Ideaのメモを記事の種にしたり、Alertを注意点として確認したりしながら文章を組み立てられ、セルフレビューメモの記録やAIによる推敲補助も使えます。",
			hint: "右パネルの「アウトライン / レビュー / 資料」のタブ切替を試せます",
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
			backLabel: "戻る",
			searchMaterialsPlaceholder: "過去のノート・資料を検索...",
			filterHeadingsPlaceholder: "見出しを絞り込み...",
			addNotesLabel: "ノートを追加",
			aiReviewLabel: "AIレビュー",
			reviewCountLabel: "レビューノート (2)",
			weaveLabel: "AIで作り直す",
		},
		diary: {
			title: "Diary：1日のメモと活動を振り返る",
			description:
				"その日に各サイトで残したメモや追記した日記を一覧で見返しながら、1日の振り返り日記をまとめられます。",
			dateLabel: "2026-12-12",
			highlightsTitle: "今日の主な出来事 (2/10)",
			highlights: [
				"拡張機能のサイドパネル動線を整理",
				"Studioでリリース記事の構成を作成",
			],
			entries: [
				{
					timestamp: "[09:30]",
					text: "朝からAIと仕様の壁打ち。決まった方針はチャットに流さず、その場でサイドパネルにメモしておいた。",
				},
				{
					timestamp: "[14:40]",
					text: "SupabaseのRLSまわりの確認を完了。警告メモをそのページに残してあったおかげで、前回の続きからすぐ再開できた。",
				},
				{
					timestamp: "[19:15]",
					text: "右側に今日のメモが時系列で並んでいるので、思い出す負担なく振り返りが書ける。週末にリリース記事をまとめる材料も揃った。",
				},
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
			headerTitle: "日記",
			saveLabel: "保存",
			addHighlightPlaceholder: "+ 今日の主な出来事を追加...",
			addLabel: "追加",
		},
		management: {
			notes: {
				title: "Webサイト別のメモ一覧と検索",
				description:
					"Chrome拡張機能で保存したメモはWebサイトごとに自動で整理されます。Info・Alert・Ideaの分類やキーワード、タグで過去のメモを検索できます。",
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
				sortMostNotes: "ノート数順",
				sortName: "名前順",
				searchPlaceholder: "ノートを検索...",
				findInNotePlaceholder: "ノート内を検索...",
				editLabel: "Edit",
				sourceUrlLabel: "参照元URL",
			},
			activity: {
				title: "Webサイト別の活動状況と履歴",
				description:
					"どのサイトで多くメモを残しているかの活動状況を確認したり、日々の作成履歴を時系列で見返したりできます。",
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
				capturedNotesLabel: "作成したノート",
			},
		},
	},
	pricing: {
		eyebrow: "PRICING",
		title: "基本機能はすべて無料で使えます",
		subtitle:
			"日々のメモ保存や検索、記事・日記の執筆といった基本機能は無料プランのままお使いいただけます。より多くのメモや長い文章を扱いたい方向けに、保存上限や機能を拡張するProプランも用意しています（ログイン後の設定画面から切り替えられます）。",
		monthlyLabel: "月払い",
		yearlyLabel: "年払い",
		yearlyBadge: "20% OFF",
		free: {
			name: "Free",
			price: "$0",
			period: "/ 月",
			description:
				"日々のメモ管理や記事・日記の執筆など、基本機能を無料でお使いいただけます。",
			features: [
				"メモ保存（最大500件）・3分類（Info / Alert / Idea）",
				"ドラフト保存（最大50件）・日記・検索の基本機能",
				"Chrome拡張機能と sitecue Basecamp の同期",
			],
			cta: "無料で始める",
		},
		pro: {
			name: "Pro",
			monthlyPrice: "$5",
			yearlyPrice: "$4",
			period: "/ 月",
			yearlyNote: "年額 $48 の一括払い",
			monthlyNote: "毎月払い",
			description: "さらに多くのメモや文字数を扱いたい方向けの拡張プランです。",
			features: [
				"メモ / ドラフト保存の無制限化",
				"1件あたりの文字数制限の拡張",
				"AI推敲・レビュー機能の利用枠拡張",
			],
			cta: "ログインして詳細を見る",
		},
		finalCta: {
			title: "「どこにどう書こう」をなくすノート体験を始めませんか？",
			ctaPrimary: "拡張機能を見る",
			ctaSecondary: "sitecue Basecampを開く",
		},
	},
	footer: {
		privacy: "プライバシーポリシー",
		basecamp: "sitecue Basecamp",
		extension: "Chrome Web Store",
		copyright: "© 2026 sitecue. All rights reserved.",
	},
};
