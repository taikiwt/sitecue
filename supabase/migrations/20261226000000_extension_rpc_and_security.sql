-- 1. 拡張機能向けノートメタデータ取得 RPC（.or() 文字列連結廃止 ＆ max_rows=1000 回避）
CREATE OR REPLACE FUNCTION public.get_extension_note_metadatas(
  p_domain text,
  p_exact text,
  p_include_inbox boolean DEFAULT false
) RETURNS json
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_uid uuid;
  v_result json;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  SELECT COALESCE(
    json_agg(
      json_build_object(
        'id', n.id,
        'user_id', n.user_id,
        'url_pattern', n.url_pattern,
        'scope', n.scope,
        'note_type', n.note_type,
        'sort_order', n.sort_order,
        'created_at', n.created_at,
        'updated_at', n.updated_at,
        'is_expanded', n.is_expanded,
        'is_favorite', n.is_favorite,
        'is_pinned', n.is_pinned,
        'is_resolved', n.is_resolved,
        'tags', n.tags,
        'draft_id', n.draft_id,
        'deleted_at', n.deleted_at
      )
      ORDER BY n.sort_order ASC, n.created_at ASC
    ),
    '[]'::json
  )
  INTO v_result
  FROM public.sitecue_notes n
  WHERE n.user_id = v_uid
    AND n.deleted_at IS NULL
    AND n.scope <> 'draft'
    AND n.draft_id IS NULL
    AND (
      (n.scope = 'domain' AND n.url_pattern = p_domain)
      OR (n.scope = 'exact' AND n.url_pattern = p_exact)
      OR (COALESCE(p_include_inbox, false) = true AND n.scope = 'inbox')
    );

  RETURN v_result;
END;
$$;

ALTER FUNCTION public.get_extension_note_metadatas(text, text, boolean) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_extension_note_metadatas(text, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_extension_note_metadatas(text, text, boolean) TO authenticated, service_role;

-- 2. ドメイン別クイックリンク取得 RPC（.or() 文字列連結廃止 ＆ max_rows=1000 回避）
CREATE OR REPLACE FUNCTION public.get_quick_links_for_domain(
  p_domain text
) RETURNS json
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_uid uuid;
  v_result json;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  SELECT COALESCE(
    json_agg(
      json_build_object(
        'id', l.id,
        'user_id', l.user_id,
        'domain', l.domain,
        'target_url', l.target_url,
        'label', l.label,
        'type', l.type,
        'created_at', l.created_at
      )
      ORDER BY l.created_at ASC
    ),
    '[]'::json
  )
  INTO v_result
  FROM public.sitecue_links l
  WHERE l.user_id = v_uid
    AND (l.domain = p_domain OR l.type = 'env');

  RETURN v_result;
END;
$$;

ALTER FUNCTION public.get_quick_links_for_domain(text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_quick_links_for_domain(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_quick_links_for_domain(text) TO authenticated, service_role;

-- 3. 既存 get_matching_active_note_count のセキュリティ基準統一（search_path・anon剥奪・レビューノート除外）
CREATE OR REPLACE FUNCTION public.get_matching_active_note_count(
  p_domain text,
  p_exact text
) RETURNS integer
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_uid uuid;
  v_count integer;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN 0;
  END IF;

  SELECT count(*)::integer
  INTO v_count
  FROM public.sitecue_notes
  WHERE user_id = v_uid
    AND is_resolved = false
    AND deleted_at IS NULL
    AND scope <> 'draft'
    AND draft_id IS NULL
    AND (
      (scope = 'domain' AND url_pattern = p_domain)
      OR (scope = 'exact' AND url_pattern = p_exact)
    );

  RETURN COALESCE(v_count, 0);
END;
$$;

ALTER FUNCTION public.get_matching_active_note_count(text, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_matching_active_note_count(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_matching_active_note_count(text, text) TO authenticated, service_role;
