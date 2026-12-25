-- 1. コンテキスト別ノート一覧取得・ソート高速化用の部分複合インデックス
CREATE INDEX IF NOT EXISTS idx_sitecue_notes_user_scope_order
  ON public.sitecue_notes (user_id, scope, is_pinned DESC, sort_order ASC, created_at DESC)
  WHERE deleted_at IS NULL AND draft_id IS NULL;

-- 2. ドメイン一覧集計 RPC（RETURNS json で max_rows = 1000 を回避）
CREATE OR REPLACE FUNCTION public.get_notes_domain_summaries(
  p_user_id uuid
) RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $_$
DECLARE
  v_result json;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  WITH domain_notes AS (
    SELECT
      regexp_replace(url_pattern, '^(?:https?://)?(?:www\.)?([^/]+).*$', '\1') AS domain_name,
      is_resolved
    FROM public.sitecue_notes
    WHERE user_id = p_user_id
      AND deleted_at IS NULL
      AND draft_id IS NULL
      AND scope IN ('domain', 'exact')
  ),
  aggregated AS (
    SELECT
      domain_name,
      count(*) FILTER (WHERE is_resolved = false)::integer AS unresolved_count,
      count(*)::integer AS total_count
    FROM domain_notes
    WHERE domain_name IS NOT NULL
      AND domain_name <> ''
      AND domain_name <> 'inbox'
    GROUP BY domain_name
  )
  SELECT COALESCE(
    json_agg(
      json_build_object(
        'domain', a.domain_name,
        'unresolved_count', a.unresolved_count,
        'total_count', a.total_count
      )
      ORDER BY a.unresolved_count DESC, a.domain_name ASC
    ),
    '[]'::json
  )
  INTO v_result
  FROM aggregated a;

  RETURN v_result;
END;
$_$;

REVOKE ALL ON FUNCTION public.get_notes_domain_summaries(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_notes_domain_summaries(uuid) TO authenticated, service_role;

-- 3. 指定ドメイン配下のページ一覧集計 RPC（RETURNS json で max_rows = 1000 を回避）
CREATE OR REPLACE FUNCTION public.get_notes_domain_pages(
  p_user_id uuid,
  p_domain text
) RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $_$
DECLARE
  v_all_unresolved integer;
  v_domain_unresolved integer;
  v_pages json;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  WITH target_notes AS (
    SELECT
      scope,
      url_pattern,
      is_resolved
    FROM public.sitecue_notes
    WHERE user_id = p_user_id
      AND deleted_at IS NULL
      AND draft_id IS NULL
      AND scope IN ('domain', 'exact')
      AND regexp_replace(url_pattern, '^(?:https?://)?(?:www\.)?([^/]+).*$', '\1') = p_domain
  ),
  page_counts AS (
    SELECT
      url_pattern,
      count(*) FILTER (WHERE is_resolved = false)::integer AS unresolved_count
    FROM target_notes
    WHERE scope = 'exact'
    GROUP BY url_pattern
  )
  SELECT
    COALESCE((SELECT count(*) FILTER (WHERE is_resolved = false)::integer FROM target_notes), 0),
    COALESCE((SELECT count(*) FILTER (WHERE scope = 'domain' AND is_resolved = false)::integer FROM target_notes), 0),
    COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'url_pattern', pc.url_pattern,
            'unresolved_count', pc.unresolved_count
          )
          ORDER BY pc.url_pattern ASC
        )
        FROM page_counts pc
      ),
      '[]'::json
    )
  INTO v_all_unresolved, v_domain_unresolved, v_pages;

  RETURN json_build_object(
    'all_unresolved_count', v_all_unresolved,
    'domain_unresolved_count', v_domain_unresolved,
    'pages', v_pages
  );
END;
$_$;

REVOKE ALL ON FUNCTION public.get_notes_domain_pages(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_notes_domain_pages(uuid, text) TO authenticated, service_role;

-- 4. コンテキスト別スリムノート一覧取得 RPC（50件ページング・200文字スニペット・フォルダ内全文検索）
CREATE OR REPLACE FUNCTION public.get_notes_list_slim(
  p_user_id uuid,
  p_scope_type text,
  p_domain text DEFAULT NULL,
  p_exact text DEFAULT NULL,
  p_note_type text DEFAULT NULL,
  p_include_resolved boolean DEFAULT false,
  p_search text DEFAULT NULL,
  p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0
) RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $_$
DECLARE
  v_limit integer;
  v_offset integer;
  v_search text;
  v_total_count integer;
  v_items json;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  v_limit := LEAST(GREATEST(COALESCE(p_limit, 50), 1), 100);
  v_offset := GREATEST(COALESCE(p_offset, 0), 0);
  v_search := NULLIF(btrim(COALESCE(p_search, '')), '');

  WITH filtered AS (
    SELECT
      n.id,
      n.user_id,
      n.url_pattern,
      n.scope,
      n.note_type,
      n.is_pinned,
      n.is_resolved,
      n.is_favorite,
      n.is_expanded,
      n.sort_order,
      n.created_at,
      n.updated_at,
      n.draft_id,
      n.tags,
      n.deleted_at,
      left(n.content, 200) AS snippet,
      (char_length(n.content) > 200) AS is_truncated
    FROM public.sitecue_notes n
    WHERE n.user_id = p_user_id
      AND n.deleted_at IS NULL
      AND n.draft_id IS NULL
      AND (
        (p_scope_type = 'inbox' AND n.scope = 'inbox')
        OR (
          p_scope_type = 'domain_all'
          AND n.scope IN ('domain', 'exact')
          AND regexp_replace(n.url_pattern, '^(?:https?://)?(?:www\.)?([^/]+).*$', '\1') = p_domain
        )
        OR (
          p_scope_type = 'domain_only'
          AND n.scope = 'domain'
          AND regexp_replace(n.url_pattern, '^(?:https?://)?(?:www\.)?([^/]+).*$', '\1') = p_domain
        )
        OR (
          p_scope_type = 'exact'
          AND n.scope = 'exact'
          AND n.url_pattern = p_exact
        )
      )
      AND (
        p_note_type IS NULL
        OR p_note_type = ''
        OR p_note_type = 'all'
        OR n.note_type = p_note_type
      )
      AND (
        COALESCE(p_include_resolved, false) = true
        OR n.is_resolved = false
      )
      AND (
        v_search IS NULL
        OR n.content ILIKE '%' || v_search || '%'
        OR n.url_pattern ILIKE '%' || v_search || '%'
        OR EXISTS (
          SELECT 1
          FROM unnest(COALESCE(n.tags, '{}'::text[])) AS t
          WHERE t ILIKE '%' || v_search || '%'
        )
      )
  ),
  counted AS (
    SELECT count(*)::integer AS total_count FROM filtered
  ),
  paged AS (
    SELECT *
    FROM filtered
    ORDER BY
      CASE WHEN p_scope_type = 'domain_all' THEN 0 ELSE CASE WHEN is_pinned THEN 0 ELSE 1 END END ASC,
      CASE WHEN p_scope_type = 'domain_all' THEN 0.0::double precision ELSE sort_order END ASC,
      created_at DESC
    LIMIT v_limit
    OFFSET v_offset
  )
  SELECT
    c.total_count,
    COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'id', p.id,
            'user_id', p.user_id,
            'url_pattern', p.url_pattern,
            'scope', p.scope,
            'note_type', p.note_type,
            'is_pinned', p.is_pinned,
            'is_resolved', p.is_resolved,
            'is_favorite', p.is_favorite,
            'is_expanded', p.is_expanded,
            'sort_order', p.sort_order,
            'created_at', p.created_at,
            'updated_at', p.updated_at,
            'draft_id', p.draft_id,
            'tags', p.tags,
            'deleted_at', p.deleted_at,
            'content', p.snippet,
            'is_truncated', p.is_truncated
          )
        )
        FROM paged p
      ),
      '[]'::json
    )
  INTO v_total_count, v_items
  FROM counted c;

  RETURN json_build_object(
    'total_count', COALESCE(v_total_count, 0),
    'has_more', (v_offset + v_limit) < COALESCE(v_total_count, 0),
    'items', COALESCE(v_items, '[]'::json)
  );
END;
$_$;

REVOKE ALL ON FUNCTION public.get_notes_list_slim(uuid, text, text, text, text, boolean, text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_notes_list_slim(uuid, text, text, text, text, boolean, text, integer, integer) TO authenticated, service_role;
