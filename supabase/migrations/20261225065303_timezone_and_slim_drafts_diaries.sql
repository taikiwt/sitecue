-- 1. get_notes_by_date: オーバーロード回避のため旧2引数版をDROPし、UTC範囲対応の4引数版を作成（後方互換維持）
DROP FUNCTION IF EXISTS public.get_notes_by_date(uuid, text);

CREATE OR REPLACE FUNCTION public.get_notes_by_date(
  p_user_id uuid,
  p_date text,
  p_start_at timestamptz DEFAULT NULL,
  p_end_at timestamptz DEFAULT NULL
) RETURNS SETOF public.sitecue_notes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  RETURN QUERY
  SELECT * FROM public.sitecue_notes
  WHERE user_id = p_user_id
    AND deleted_at IS NULL
    AND scope <> 'draft'
    AND draft_id IS NULL
    AND (
      (
        p_start_at IS NOT NULL
        AND p_end_at IS NOT NULL
        AND (
          (created_at >= p_start_at AND created_at < p_end_at)
          OR (updated_at >= p_start_at AND updated_at < p_end_at)
        )
      )
      OR (
        (p_start_at IS NULL OR p_end_at IS NULL)
        AND (
          (timezone('Asia/Tokyo', created_at)::date)::text = p_date
          OR (timezone('Asia/Tokyo', updated_at)::date)::text = p_date
        )
      )
    )
  ORDER BY updated_at ASC;
END;
$$;

-- 2. get_drafts_by_date: オーバーロード回避のため旧2引数版をDROPし、UTC範囲対応の4引数版を作成（後方互換維持）
DROP FUNCTION IF EXISTS public.get_drafts_by_date(uuid, text);

CREATE OR REPLACE FUNCTION public.get_drafts_by_date(
  p_user_id uuid,
  p_date text,
  p_start_at timestamptz DEFAULT NULL,
  p_end_at timestamptz DEFAULT NULL
) RETURNS SETOF public.sitecue_drafts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  RETURN QUERY
  SELECT * FROM public.sitecue_drafts
  WHERE user_id = p_user_id
    AND deleted_at IS NULL
    AND (
      (
        p_start_at IS NOT NULL
        AND p_end_at IS NOT NULL
        AND updated_at >= p_start_at
        AND updated_at < p_end_at
      )
      OR (
        (p_start_at IS NULL OR p_end_at IS NULL)
        AND (timezone('Asia/Tokyo', updated_at)::date)::text = p_date
      )
    )
  ORDER BY updated_at ASC;
END;
$$;

-- 3. 新設 RPC get_drafts_list_slim: 一覧用に本文先頭200文字のみ返す（RETURNS TABLE で物理カラム順非依存）
CREATE OR REPLACE FUNCTION public.get_drafts_list_slim(
  p_user_id uuid
) RETURNS TABLE (
  id uuid,
  user_id uuid,
  title text,
  content text,
  created_at timestamptz,
  updated_at timestamptz,
  metadata jsonb,
  template_id uuid,
  tags text[],
  deleted_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  RETURN QUERY
  SELECT
    d.id,
    d.user_id,
    d.title,
    left(d.content, 200) AS content,
    d.created_at,
    d.updated_at,
    d.metadata,
    d.template_id,
    d.tags,
    d.deleted_at
  FROM public.sitecue_drafts d
  WHERE d.user_id = p_user_id
    AND d.deleted_at IS NULL
  ORDER BY d.updated_at DESC;
END;
$$;

-- 4. 新設 RPC get_diaries_list_slim: 一覧用に本文先頭200文字のみ返す（RETURNS TABLE で物理カラム順非依存）
CREATE OR REPLACE FUNCTION public.get_diaries_list_slim(
  p_user_id uuid
) RETURNS TABLE (
  user_id uuid,
  date date,
  content text,
  topics text[],
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  RETURN QUERY
  SELECT
    di.user_id,
    di.date,
    left(di.content, 200) AS content,
    di.topics,
    di.created_at,
    di.updated_at
  FROM public.sitecue_diaries di
  WHERE di.user_id = p_user_id
  ORDER BY di.date DESC;
END;
$$;

-- 5. 新設 RPC search_diaries: RLS 自動適用（SECURITY INVOKER）で本文全文・日付・トピックをサーバー検索し、先頭200文字を返す
CREATE OR REPLACE FUNCTION public.search_diaries(
  search_query text
) RETURNS TABLE (
  user_id uuid,
  date date,
  content text,
  topics text[],
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    di.user_id,
    di.date,
    left(di.content, 200) AS content,
    di.topics,
    di.created_at,
    di.updated_at
  FROM public.sitecue_diaries di
  WHERE di.content ILIKE '%' || search_query || '%'
    OR di.date::text ILIKE '%' || search_query || '%'
    OR EXISTS (
      SELECT 1
      FROM unnest(di.topics) AS topic
      WHERE topic ILIKE '%' || search_query || '%'
    )
  ORDER BY di.date DESC
  LIMIT 50;
END;
$$;

-- 6. 権限の最小化（PUBLIC / anon からの実行権限剥奪）
REVOKE ALL ON FUNCTION public.get_notes_by_date(uuid, text, timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_notes_by_date(uuid, text, timestamptz, timestamptz) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_drafts_by_date(uuid, text, timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_drafts_by_date(uuid, text, timestamptz, timestamptz) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_drafts_list_slim(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_drafts_list_slim(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_diaries_list_slim(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_diaries_list_slim(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.search_diaries(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_diaries(text) TO authenticated, service_role;
