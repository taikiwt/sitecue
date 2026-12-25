---
trigger: always_on
description: Supabase、RLS、マイグレーション、およびデータ操作に関する専門ルール
---

# Database Operations & Rules

※最優先遵守事項（DALの強制、Additive Changesのみ等の絶対ルール）については必ず `.agent/rules/core-rules.md` を参照すること。

## 1. SSOT (Single Source of Truth) とデータ型規約
- **型定義の参照**: スキーマ構造やEnum値は、手動コードやドキュメントを推測せず、必ず `packages/shared/src/types/` 配下を参照すること。
- **日付SSOT**: 時差ズレを防ぐため、日付（`date`）は常にブラウザローカルタイムゾーンに基づく `YYYY-MM-DD` 形式のプレーン文字列としてDALへ渡し、完全一致で保存・判定すること。
- **Diaries アトミック追記仕様**: 初回入力は `[HH:MM]\n本文`、同一日の追記時は既存本文の末尾に改行2つ（`\n\n`）を挟んで `[HH:MM]\n本文` をアトミック結合し `upsert` すること。
- **Slim Fetching**: ノート一覧等は本文を除いた `NoteMetadata` 型で軽量フェッチし、詳細・編集時に完全な `Note` 型へハイドレーションすること。
  - Basecamp `/notes` の一覧取得は全件メタ丸抱えを禁止し、ドメイン・ページ集計（`RETURNS json` で `max_rows = 1000` 回避）とコンテキスト別ページング（`left(content, 200)` ＋ `is_truncated`）の 3 本 RPC 構成を維持すること。
  - 新設する `SECURITY DEFINER` RPC には必ず `auth.uid() = p_user_id` 検証、`SET search_path TO 'public'`、`REVOKE ALL ... FROM PUBLIC` および `GRANT EXECUTE ... TO authenticated, service_role` を付与すること。
  - **拡張機能向け RPC 設計規約:** 拡張機能のスコープ別メタデータ取得（`get_extension_note_metadatas`）およびドメイン別リンク取得（`get_quick_links_for_domain`）は `RETURNS json`（`max_rows = 1000` 回避）の `SECURITY DEFINER` RPC で実装し、`SET search_path TO 'public'`・`auth.uid()` 検証・`REVOKE ALL ... FROM PUBLIC, anon;`・`GRANT EXECUTE ... TO authenticated, service_role;` およびノート系は `deleted_at IS NULL AND scope <> 'draft' AND draft_id IS NULL` を必須とすること。

## 2. データ操作のベストプラクティス
- **Fractional Indexing**: 順序管理（`sort_order`）は double precision を用いた Fractional Indexing を標準とし、単一レコードの `update` のみで完結させること（配列の一括更新禁止）。
- **N+1 クエリ排除と RPC 活用**: ダッシュボード等の複雑な階層データ取得は、PostgreSQL の `JSON_AGG` 等を活用した単一 RPC 関数を作成して一括取得すること。
- **楽観的UIの採番対称性**: 新規作成時の仮 `sort_order` は、DB側の採番（最上部挿入なら `Math.min(...) - 1.0`）と完全に一致させ、ワープ現象を物理排除すること。

## 3. マイグレーション ＆ セキュリティ (RLS)
- **マイグレーション手順と命名規約**:
  - マイグレーションファイルを手動のファイル名（`YYYYMMDD000000_...` 等のダミー時刻）で直接新規作成してはならない。必ず `bun x supabase migration new <snake_case_name>` を実行し、実行時点の UTC タイムスタンプ（`YYYYMMDDHHMMSS_<name>.sql`）を自動採番させてから SQL を記述すること。
  - ローカルで変更テスト後、`bun x supabase gen types typescript --local > packages/shared/src/types/supabase.ts` および `bun x supabase db dump --local > supabase/schema.sql` を実行して型とスキーマを最新化すること。
- **RLS (Row Level Security)**: 全テーブルで RLS を有効化し、`auth.uid() = user_id` によるアクセスポリシーを必須とすること。
- **PostgREST インジェクション対策**: `.or('column.eq."${val}"')` などの文字列連結クエリはパースエラーや脆弱性の原因となるため禁止。複雑な OR 条件は DB 側に RPC を作成してパラメータ渡しすること。
- **PostgrestError の型判定**: `catch (err: unknown)` 内では `typeof err === 'object' && err !== null && 'message' in err` のプロパティチェックでメッセージを取得すること（`instanceof Error` 単体判定は不可）。
