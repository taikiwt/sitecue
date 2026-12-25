---
trigger: always_on
description: Chrome拡張機能（WXT/Manifest V3）、OAuth認証、ゲストモード、および日記統合の専門ルール
---

# Extension Architecture & Integration Rules

※最優先遵守事項（Supabase直接通信、DAL利用、ホスト権限最小化等）については必ず `.agent/rules/core-rules.md` を参照すること。

## 1. Shared Logic & Service Worker Rules
- **DOM 依存の警戒**: `background.ts` (Service Worker) から DOM API (`window`, `document`) 依存コードを呼び出すとクラッシュする。URL正規化やタグ抽出は必ず純粋な `@sitecue/shared` からインポートすること。
- **Dynamic Permissions**: `<all_urls>` の一括要求は禁止。必要時は `optional_host_permissions` に定義し `browser.permissions.request` で動的要求すること。
- **WXT Entrypoints テスト隔離規約:** WXT の自動スキャン衝突（Duplicate Entrypoints）を防ぐため、`apps/extension/entrypoints/` 配下にはテストファイル（`*.test.ts`）を配置せず、`apps/extension/src/` 配下へ配置すること。

## 2. Authentication & Isolation
- **OAuth (WebAuthFlow)**: 拡張機能内の認証は `chrome.identity.launchWebAuthFlow` を使用すること。`options.redirectTo` には `chrome.identity.getRedirectURL()` を指定し、Google ログイン時は `prompt: 'select_account'` を付与すること。
- **タブスコープの隔離**: お気に入りノートであっても他タブへ無条件侵入させてはならない。現在の `viewScope` および `url_pattern` と照合して描画決定すること。
- **ゲストモード**: ゲストのデータは `chrome.storage.local` に隔離し上限50件とする。初期化ハング防止のため、認証チェックには 200ms サーキットブレーカーを配備すること。

## 3. Diary Integration & Input UX
- **アトミック保存 ＆ サイレント更新**: 日記の作成・追記は共通 DAL (`appendDiaryLog` 等) を使用すること。保存は 3秒デバウンス / onBlur による完全サイレント保存とし、保存成功時は 0ms 楽観的 UI で閲覧モードへ移行すること。
- **Pill-Input 構造**: 入力ブロックは `grid grid-cols-[auto_1fr_auto] items-center gap-3` のカプセル型構造とし、Textarea には `max-h-24 overflow-y-auto` を指定すること。
- **極上エディタ入力補助**: リスト行（`- `, `1. `）での Tab は行頭インデント、空バレットでの Enter はクリーンな改行（`\n`）スライド着地とすること。バッククォート（` ` `）の自動閉じはコードブロック保護のため除外すること。
- **IMEキーダウン防壁:** 日本語環境での記号自動補完暴発を防ぐため、`useMarkdownAssist` のキー判定先頭には必ず `if (e.nativeEvent.isComposing || e.keyCode === 229 || e.key === "Process") return;` を配置すること。
- **記号自動閉じの引き算原則:** バッククォート（`）に加えてアンダースコア（`_`）も自動補完・自動削除の対象から除外すること。

## 4. Quick Note & Storage Isolation Rules
- **Quick Storage 分離原則:** `quick_note_text_${userId}`, `quick_code_text_${userId}`, `quick_note_view_mode_${userId}` の各ストレージキーは完全に独立して管理し、相互に上書きしてはならない。
- **URL非依存キャッシュ原則:** `inbox` スコープのノートはURLに依存しないグローバルリソースである。URL変更イベント（`currentFullUrl` の変更）で Inbox キャッシュを破棄・再フェッチしてはならない。
- **D&D ドラッグ中マウントロック原則:** リストのドラッグソート実行中（`activeDragNote !== null`）は、スクロール等によるDOM要素の動的追加マウントを一時的に物理ロックすること。
- **Quickタブ命名規約:** タブ表示名は原則として `Note` / `Command` / `Links` の名詞1語で統一し、接頭辞 `Quick` の重複を避ける。
- **Command専用入力補助規約:** コマンド・コード入力領域の入力補助は「スペース2つのインデント・アウトデント」および「前行インデント深さの継承」に限定し、Markdown記号補完を混入させてはならない。
- **お気に入り独立キャッシュ規約 (Favorite Isolation Principle):** お気に入り（Favorites）ノートは、Inboxと同様にURLに依存しないグローバルリソースである。URL変更イベント（`currentFullUrl` の変更）でお気に入りキャッシュを破棄・再フェッチしてはならない。初期ロード時に1回フェッチし、以後は手元操作時の0ms楽観的UIおよびバックグラウンドのサイレント・リフェッチで同期すること。
- **シングルスクロール統合規約 (Single Scroll Viewport Rule):** サイドパネル内のノート編集画面（`NoteItem`）は、内部スクロールバーを発生させてはならず、コンテナ全体のスクロールバー1本で完結するよう高さを自動追従させること。
- **無限スクロール Sentinel 監視規約 (Callback Ref Sentinel Rule):** リストの無限スクロールを司る `IntersectionObserver` の監視対象要素（sentinel）は、マウント遅延や非同期データ着信による登録漏れを防ぐため、`useEffect` + `useRef` ではなく必ず Callback Ref (`useCallback`) を用いて要素の出現時にアトミックに監視登録を行うこと。
- **可視性連動サイズ測定規約 (ResizeObserver Collapsible Rule):** アコーディオンやタブ等で初期非表示（`display: none`）になり得るカードのテキスト溢れ・省略判定（`isOverflowing`）は、初期マウント時の一発測定（`scrollHeight`）に依存せず、`ResizeObserver` を用いて要素が可視化された瞬間のサイズ変化に自動追従させること。
- **URLロックコンテキスト分離規約 (Context Lock Isolation Rule):** サイドパネル内でURL固定（Lock）が有効化されている場合、タブ切り替え（`onActivated`）やURL更新（`onUpdated`）イベントによる下位コンポーネントへのコンテキスト更新を遮断し、ロック中のURL・ドメイン・タイトルを唯一のSSOTとして分配すること。
- **ノート保存0ms楽観的更新規約 (Optimistic Note Save Rule):** ノート編集（`updateNote`）の保存処理は、フロント側での文字数制限事前ガードを通過後、通信の完了を待たずに直ちにローカルStateを更新して編集モードを閉じ、非同期で永続化およびエラー時ロールバックを行うこと。
- **QuickPanel 開閉状態永続化規約:** `QuickPanel` の初期表示状態（ストレージ未保存時）は `"note"` オープンとし、ユーザーのタブ選択・開閉状態（`"none" | "note" | "command"`）を `quick_panel_tab_${userId}` キーで `chrome.storage.local` に永続化すること。
- **エリア単位最大化規約 (Pane-Level Maximization Rule):** サイドパネル内の最大化は `maximizedPane: "none" | "quick" | "notes"` の単一ステートで管理し、対象エリアのコンテナ全体（タブバーやスコープバーを含む）を全画面展開すること。最大化中もエリア内のタブ切替やフィルタ操作が可能でなければならない。
- **ドメイン設定・QuickLinks 統合規約:** ドメインに紐づくDB設定リソース（ドメインラベル・カラーおよび `sitecue_links`）は `Header` の展開パネル内へ集約し、`QuickPanel` にはローカルストレージ完結の一時作業機能（`Note` / `Command`）のみを配置すること。
- **論理削除フィルタリング規約:** `sitecue_notes` を取得・集計・検索する全クエリおよび RPC 関数は、ゴミ箱専用クエリを除き必ず `deleted_at IS NULL` を条件に含めること。
- **Markdown 空行維持 SSOT 規約:** Markdown 閲覧・プレビュー描画時は `@sitecue/shared` の `preserveBlankLines` を通して連続空行（コードブロック内は保護）をそのまま表現すること。
- **完了アニメーション Grid 収縮 ＆ Sticky 保護規約:** ノート完了時の退場アニメーションは `@dnd-kit` の sortable ラッパー内側に独立配置した CSS Grid ラッパー（`grid-template-rows: 1fr -> 0fr` と `pb-3 -> pb-0` の同時遷移）で行い、通常表示時は `sticky` ヘッダー保護のため親ラッパーに `overflow-hidden` を付与しないこと。
- **Service Worker バッジ更新最適化規約:** `background.ts` では未ログイン（非ゲスト・セッションなし）時の RPC 呼び出しをスキップし、同一タブ・同一 URL の短時間連続イベント（`onUpdated` の `url` + `complete`）は in-flight 重複排除と TTL キャッシュでバッジ再描画し重複 RPC を抑止すること。
- **ストレージ上限カウント統一規約:** Free プラン（500件）およびゲストモード（50件）のノート上限カウントは、表示中タブや `scope !== 'inbox'` で絞らず、認証時は `fetchActiveStorageCounts`、ゲスト時は `sitecue_guest_notes` 全体の未削除件数（Inbox 含む）で判定すること。
- **本文段階ハイドレーション ＆ Enter 確定検索規約:** 拡張機能のノート本文は全件一括取得せず、可視範囲（先頭 `visibleLimit` 件＋ピン留め、および展開済み Favorites）のみ `fetchNoteContents`（100件チャンク）で段階取得すること。本文未取得（`content === undefined`）のカードはスケルトンを表示し編集・コピーを抑止すること。検索窓は Enter 確定（IME ガード必須）で未取得本文を補完してからフィルタリングし、一括コピーは `SHARED_LIMITS.BULK_COPY_MAX`（100件）上限ガードを適用すること。



