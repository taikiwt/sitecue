


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


CREATE EXTENSION IF NOT EXISTS "pg_cron" WITH SCHEMA "pg_catalog";






COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE OR REPLACE FUNCTION "public"."check_array_elements_length"("arr" "text"[], "max_len" integer) RETURNS boolean
    LANGUAGE "plpgsql" IMMUTABLE
    AS $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY arr LOOP
        IF length(t) > max_len THEN
            RETURN false;
        END IF;
    END LOOP;
    RETURN true;
END;
$$;


ALTER FUNCTION "public"."check_array_elements_length"("arr" "text"[], "max_len" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_diary_content_length"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
declare
  user_plan text;
begin
  select plan into user_plan from public.sitecue_profiles where id = auth.uid();
  if (user_plan = 'free' or user_plan is null) and char_length(NEW.content) > 50000 then
    raise exception 'content length exceeds free plan limit (50000 chars)';
  end if;
  return new;
end;
$$;


ALTER FUNCTION "public"."check_diary_content_length"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_draft_limit"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
declare
  user_plan text;
  draft_count int;
begin
  IF TG_OP = 'UPDATE' AND NOT (OLD.deleted_at IS NOT NULL AND NEW.deleted_at IS NULL) THEN
    RETURN NEW;
  END IF;

  select plan into user_plan
  from public.sitecue_profiles
  where id = auth.uid();

  if user_plan = 'free' or user_plan is null then
    select count(*) into draft_count
    from public.sitecue_drafts
    where user_id = auth.uid()
      and deleted_at is null;

    if draft_count >= 50 then
      raise exception 'draft storage limit reached';
    end if;
  end if;

  return new;
end;
$$;


ALTER FUNCTION "public"."check_draft_limit"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_note_content_length"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
declare
  user_plan text;
begin
  select plan into user_plan from public.sitecue_profiles where id = auth.uid();
  if (user_plan = 'free' or user_plan is null) and char_length(NEW.content) > 10000 then
    raise exception 'content length exceeds free plan limit (10000 chars)';
  end if;
  return new;
end;
$$;


ALTER FUNCTION "public"."check_note_content_length"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_note_limit"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
declare
  user_plan text;
  note_count int;
begin
  IF TG_OP = 'UPDATE' AND NOT (OLD.deleted_at IS NOT NULL AND NEW.deleted_at IS NULL) THEN
    RETURN NEW;
  END IF;

  select plan into user_plan
  from public.sitecue_profiles
  where id = auth.uid();

  if user_plan = 'free' or user_plan is null then
    select count(*) into note_count
    from public.sitecue_notes
    where user_id = auth.uid()
      and deleted_at is null;

    if note_count >= 500 then
      raise exception 'note storage limit reached';
    end if;
  end if;

  return new;
end;
$$;


ALTER FUNCTION "public"."check_note_limit"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."cleanup_expired_trash_notes"() RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  DELETE FROM public.sitecue_notes n
  USING public.sitecue_profiles p
  WHERE n.user_id = p.id
    AND n.deleted_at IS NOT NULL
    AND (
      (p.plan = 'pro' AND n.deleted_at < now() - interval '30 days')
      OR (p.plan <> 'pro' AND n.deleted_at < now() - interval '7 days')
    );

  DELETE FROM public.sitecue_notes n
  WHERE n.deleted_at IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM public.sitecue_profiles p WHERE p.id = n.user_id)
    AND n.deleted_at < now() - interval '7 days';

  DELETE FROM public.sitecue_drafts d
  USING public.sitecue_profiles p
  WHERE d.user_id = p.id
    AND d.deleted_at IS NOT NULL
    AND (
      (p.plan = 'pro' AND d.deleted_at < now() - interval '30 days')
      OR (p.plan <> 'pro' AND d.deleted_at < now() - interval '7 days')
    );

  DELETE FROM public.sitecue_drafts d
  WHERE d.deleted_at IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM public.sitecue_profiles p WHERE p.id = d.user_id)
    AND d.deleted_at < now() - interval '7 days';
END;
$$;


ALTER FUNCTION "public"."cleanup_expired_trash_notes"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_dashboard_activity"("p_user_id" "uuid", "p_since" timestamp with time zone, "p_start_of_day" timestamp with time zone) RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_notes_7d json;
  v_drafts_7d json;
  v_recent_notes json;
  v_recent_drafts json;
  v_note_count_7d integer;
  v_draft_count_7d integer;
  v_today_notes integer;
  v_today_drafts integer;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  SELECT
    COALESCE(
      json_agg(
        json_build_object(
          'id', n.id,
          'content', left(n.content, 160),
          'is_resolved', n.is_resolved,
          'scope', n.scope,
          'url_pattern', n.url_pattern,
          'created_at', n.created_at,
          'note_type', n.note_type
        )
        ORDER BY n.created_at DESC
      ),
      '[]'::json
    ),
    count(*)::integer,
    count(*) FILTER (WHERE n.created_at >= p_start_of_day)::integer
  INTO v_notes_7d, v_note_count_7d, v_today_notes
  FROM public.sitecue_notes n
  WHERE n.user_id = p_user_id
    AND n.deleted_at IS NULL
    AND n.scope <> 'draft'
    AND n.draft_id IS NULL
    AND n.created_at >= p_since;

  SELECT
    COALESCE(
      json_agg(
        json_build_object(
          'id', d.id,
          'title', d.title,
          'content', left(d.content, 160),
          'created_at', d.created_at
        )
        ORDER BY d.created_at DESC
      ),
      '[]'::json
    ),
    count(*)::integer,
    count(*) FILTER (WHERE d.created_at >= p_start_of_day)::integer
  INTO v_drafts_7d, v_draft_count_7d, v_today_drafts
  FROM public.sitecue_drafts d
  WHERE d.user_id = p_user_id
    AND d.deleted_at IS NULL
    AND d.created_at >= p_since;

  SELECT COALESCE(
    json_agg(
      json_build_object(
        'id', rn.id,
        'content', left(rn.content, 160),
        'is_resolved', rn.is_resolved,
        'scope', rn.scope,
        'url_pattern', rn.url_pattern,
        'created_at', rn.created_at
      )
      ORDER BY rn.created_at DESC
    ),
    '[]'::json
  )
  INTO v_recent_notes
  FROM (
    SELECT id, content, is_resolved, scope, url_pattern, created_at
    FROM public.sitecue_notes
    WHERE user_id = p_user_id
      AND deleted_at IS NULL
      AND scope <> 'draft'
      AND draft_id IS NULL
    ORDER BY created_at DESC
    LIMIT 5
  ) rn;

  SELECT COALESCE(
    json_agg(
      json_build_object(
        'id', rd.id,
        'title', rd.title,
        'content', left(rd.content, 160),
        'created_at', rd.created_at
      )
      ORDER BY rd.created_at DESC
    ),
    '[]'::json
  )
  INTO v_recent_drafts
  FROM (
    SELECT id, title, content, created_at
    FROM public.sitecue_drafts
    WHERE user_id = p_user_id
      AND deleted_at IS NULL
    ORDER BY created_at DESC
    LIMIT 5
  ) rd;

  RETURN json_build_object(
    'todayTotal', COALESCE(v_today_notes, 0) + COALESCE(v_today_drafts, 0),
    'noteCount7d', COALESCE(v_note_count_7d, 0),
    'draftCount7d', COALESCE(v_draft_count_7d, 0),
    'notes7d', v_notes_7d,
    'drafts7d', v_drafts_7d,
    'recentNotes', v_recent_notes,
    'recentDrafts', v_recent_drafts
  );
END;
$$;


ALTER FUNCTION "public"."get_dashboard_activity"("p_user_id" "uuid", "p_since" timestamp with time zone, "p_start_of_day" timestamp with time zone) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_dashboard_domain_activity"("p_user_id" "uuid", "p_limit" integer DEFAULT 6) RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $_$
DECLARE
  result json;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  WITH note_with_domain AS (
    SELECT
      *,
      regexp_replace(url_pattern, '^(?:https?://)?(?:www\.)?([^/]+).*$', '\1') AS domain_name
    FROM public.sitecue_notes
    WHERE user_id = p_user_id
      AND deleted_at IS NULL
      AND scope IN ('domain', 'exact')
  ),
  top_domains AS (
    SELECT
      domain_name,
      count(*) AS total_count
    FROM note_with_domain
    GROUP BY domain_name
    ORDER BY total_count DESC, domain_name ASC
    LIMIT p_limit
  ),
  domain_latest_notes AS (
    SELECT
      td.domain_name,
      COALESCE(
        json_agg(
          json_build_object(
            'id', ln.id,
            'content', left(ln.content, 160),
            'is_resolved', ln.is_resolved
          )
          ORDER BY ln.created_at DESC
        ) FILTER (WHERE ln.id IS NOT NULL),
        '[]'::json
      ) AS domain_notes
    FROM top_domains td
    LEFT JOIN LATERAL (
      SELECT id, content, is_resolved, created_at
      FROM note_with_domain n2
      WHERE n2.domain_name = td.domain_name AND n2.scope = 'domain'
      ORDER BY n2.created_at DESC
      LIMIT 2
    ) ln ON TRUE
    GROUP BY td.domain_name
  ),
  page_ranking AS (
    SELECT
      n.domain_name,
      n.url_pattern AS page_url,
      count(*) AS page_count,
      row_number() OVER (PARTITION BY n.domain_name ORDER BY count(*) DESC, n.url_pattern ASC) AS rank
    FROM note_with_domain n
    WHERE n.scope = 'exact'
    GROUP BY n.domain_name, n.url_pattern
  ),
  top_pages_filtered AS (
    SELECT domain_name, page_url, page_count
    FROM page_ranking
    WHERE rank <= 3
  ),
  page_latest_notes AS (
    SELECT
      tp.domain_name,
      tp.page_url,
      COALESCE(
        json_agg(
          json_build_object(
            'id', lpn.id,
            'content', left(lpn.content, 160),
            'is_resolved', lpn.is_resolved
          )
          ORDER BY lpn.created_at DESC
        ) FILTER (WHERE lpn.id IS NOT NULL),
        '[]'::json
      ) AS page_notes
    FROM top_pages_filtered tp
    LEFT JOIN LATERAL (
      SELECT id, content, is_resolved, created_at
      FROM note_with_domain n2
      WHERE n2.domain_name = tp.domain_name
        AND n2.url_pattern = tp.page_url
        AND n2.scope = 'exact'
      ORDER BY n2.created_at DESC
      LIMIT 2
    ) lpn ON TRUE
    GROUP BY tp.domain_name, tp.page_url
  ),
  domain_pages_json AS (
    SELECT
      tp.domain_name,
      json_agg(
        json_build_object(
          'page_url', tp.page_url,
          'page_title', NULL,
          'page_count', tp.page_count,
          'page_notes', COALESCE(pn.page_notes, '[]'::json)
        )
        ORDER BY tp.page_count DESC, tp.page_url ASC
      ) AS top_pages
    FROM top_pages_filtered tp
    LEFT JOIN page_latest_notes pn
      ON pn.domain_name = tp.domain_name
      AND pn.page_url = tp.page_url
    GROUP BY tp.domain_name
  )
  SELECT json_agg(
    json_build_object(
      'domain', td.domain_name,
      'total_count', td.total_count,
      'domain_notes', COALESCE(dn.domain_notes, '[]'::json),
      'top_pages', COALESCE(dp.top_pages, '[]'::json)
    )
    ORDER BY td.total_count DESC, td.domain_name ASC
  ) INTO result
  FROM top_domains td
  LEFT JOIN domain_latest_notes dn ON dn.domain_name = td.domain_name
  LEFT JOIN domain_pages_json dp ON dp.domain_name = td.domain_name;

  RETURN COALESCE(result, '[]'::json);
END;
$_$;


ALTER FUNCTION "public"."get_dashboard_domain_activity"("p_user_id" "uuid", "p_limit" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_diaries_list_slim"("p_user_id" "uuid") RETURNS TABLE("user_id" "uuid", "date" "date", "content" "text", "topics" "text"[], "created_at" timestamp with time zone, "updated_at" timestamp with time zone)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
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


ALTER FUNCTION "public"."get_diaries_list_slim"("p_user_id" "uuid") OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."sitecue_drafts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "title" "text",
    "content" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "metadata" "jsonb" DEFAULT '{}'::"jsonb",
    "template_id" "uuid",
    "tags" "text"[] DEFAULT '{}'::"text"[],
    "deleted_at" timestamp with time zone,
    CONSTRAINT "sitecue_drafts_content_len_check" CHECK (("char_length"("content") <= 100000))
);


ALTER TABLE "public"."sitecue_drafts" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_drafts_by_date"("p_user_id" "uuid", "p_date" "text", "p_start_at" timestamp with time zone DEFAULT NULL::timestamp with time zone, "p_end_at" timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS SETOF "public"."sitecue_drafts"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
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


ALTER FUNCTION "public"."get_drafts_by_date"("p_user_id" "uuid", "p_date" "text", "p_start_at" timestamp with time zone, "p_end_at" timestamp with time zone) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_drafts_list_slim"("p_user_id" "uuid") RETURNS TABLE("id" "uuid", "user_id" "uuid", "title" "text", "content" "text", "created_at" timestamp with time zone, "updated_at" timestamp with time zone, "metadata" "jsonb", "template_id" "uuid", "tags" "text"[], "deleted_at" timestamp with time zone)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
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


ALTER FUNCTION "public"."get_drafts_list_slim"("p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_extension_note_metadatas"("p_domain" "text", "p_exact" "text", "p_include_inbox" boolean DEFAULT false) RETURNS json
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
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


ALTER FUNCTION "public"."get_extension_note_metadatas"("p_domain" "text", "p_exact" "text", "p_include_inbox" boolean) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_matching_active_note_count"("p_domain" "text", "p_exact" "text") RETURNS integer
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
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


ALTER FUNCTION "public"."get_matching_active_note_count"("p_domain" "text", "p_exact" "text") OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."sitecue_notes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "url_pattern" "text" NOT NULL,
    "content" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "scope" "text" DEFAULT 'domain'::"text" NOT NULL,
    "note_type" "text" DEFAULT 'info'::"text" NOT NULL,
    "is_resolved" boolean DEFAULT false NOT NULL,
    "is_pinned" boolean DEFAULT false NOT NULL,
    "is_favorite" boolean DEFAULT false NOT NULL,
    "sort_order" double precision DEFAULT 0 NOT NULL,
    "is_expanded" boolean DEFAULT false NOT NULL,
    "draft_id" "uuid",
    "tags" "text"[] DEFAULT '{}'::"text"[],
    "deleted_at" timestamp with time zone,
    CONSTRAINT "sitecue_notes_content_len_check" CHECK (("char_length"("content") <= 30000)),
    CONSTRAINT "sitecue_notes_note_type_check" CHECK (("note_type" = ANY (ARRAY['info'::"text", 'alert'::"text", 'idea'::"text"]))),
    CONSTRAINT "sitecue_notes_scope_check" CHECK (("scope" = ANY (ARRAY['domain'::"text", 'exact'::"text", 'inbox'::"text", 'draft'::"text"])))
);


ALTER TABLE "public"."sitecue_notes" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_matching_notes"("p_domain" "text", "p_exact" "text") RETURNS SETOF "public"."sitecue_notes"
    LANGUAGE "plpgsql"
    AS $$
begin
  return query
  select * from sitecue_notes
  where deleted_at is null
    and ((scope = 'domain' and url_pattern = p_domain)
      or (scope = 'exact' and url_pattern = p_exact));
end;
$$;


ALTER FUNCTION "public"."get_matching_notes"("p_domain" "text", "p_exact" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_notes_by_date"("p_user_id" "uuid", "p_date" "text", "p_start_at" timestamp with time zone DEFAULT NULL::timestamp with time zone, "p_end_at" timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS SETOF "public"."sitecue_notes"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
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


ALTER FUNCTION "public"."get_notes_by_date"("p_user_id" "uuid", "p_date" "text", "p_start_at" timestamp with time zone, "p_end_at" timestamp with time zone) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_notes_domain_pages"("p_user_id" "uuid", "p_domain" "text") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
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


ALTER FUNCTION "public"."get_notes_domain_pages"("p_user_id" "uuid", "p_domain" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_notes_domain_summaries"("p_user_id" "uuid") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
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


ALTER FUNCTION "public"."get_notes_domain_summaries"("p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_notes_list_slim"("p_user_id" "uuid", "p_scope_type" "text", "p_domain" "text" DEFAULT NULL::"text", "p_exact" "text" DEFAULT NULL::"text", "p_note_type" "text" DEFAULT NULL::"text", "p_include_resolved" boolean DEFAULT false, "p_search" "text" DEFAULT NULL::"text", "p_limit" integer DEFAULT 50, "p_offset" integer DEFAULT 0) RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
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
          ORDER BY
            CASE WHEN p_scope_type = 'domain_all' THEN 0 ELSE CASE WHEN p.is_pinned THEN 0 ELSE 1 END END ASC,
            CASE WHEN p_scope_type = 'domain_all' THEN 0.0::double precision ELSE p.sort_order END ASC,
            p.created_at DESC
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


ALTER FUNCTION "public"."get_notes_list_slim"("p_user_id" "uuid", "p_scope_type" "text", "p_domain" "text", "p_exact" "text", "p_note_type" "text", "p_include_resolved" boolean, "p_search" "text", "p_limit" integer, "p_offset" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_quick_links_for_domain"("p_domain" "text") RETURNS json
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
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


ALTER FUNCTION "public"."get_quick_links_for_domain"("p_domain" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
begin
  insert into public.sitecue_profiles (id, plan)
  values (new.id, 'free');
  return new;
end;
$$;


ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_new_user_todo01"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
begin
  insert into public.todo01_profiles (id, display_name)
  values (new.id, new.raw_user_meta_data->>'full_name');
  return new;
end;
$$;


ALTER FUNCTION "public"."handle_new_user_todo01"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_sitecue_notes_inbox_consistency"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    IF NEW.scope = 'inbox' THEN
        NEW.url_pattern := 'inbox';
    END IF;
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."handle_sitecue_notes_inbox_consistency"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."search_diaries"("search_query" "text") RETURNS TABLE("user_id" "uuid", "date" "date", "content" "text", "topics" "text"[], "created_at" timestamp with time zone, "updated_at" timestamp with time zone)
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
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


ALTER FUNCTION "public"."search_diaries"("search_query" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."search_drafts"("search_query" "text") RETURNS SETOF "public"."sitecue_drafts"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  RETURN QUERY
  SELECT * FROM public.sitecue_drafts
  WHERE deleted_at IS NULL
    AND (content ILIKE '%' || search_query || '%'
      OR title ILIKE '%' || search_query || '%');
END;
$$;


ALTER FUNCTION "public"."search_drafts"("search_query" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."search_notes"("search_query" "text") RETURNS SETOF "public"."sitecue_notes"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  RETURN QUERY
  SELECT * FROM public.sitecue_notes
  WHERE deleted_at IS NULL
    AND (content ILIKE '%' || search_query || '%'
      OR url_pattern ILIKE '%' || search_query || '%');
END;
$$;


ALTER FUNCTION "public"."search_notes"("search_query" "text") OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."sitecue_diaries" (
    "user_id" "uuid" NOT NULL,
    "date" "date" NOT NULL,
    "content" "text" DEFAULT ''::"text" NOT NULL,
    "topics" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    CONSTRAINT "sitecue_diaries_content_len_check" CHECK (("char_length"("content") <= 100000)),
    CONSTRAINT "sitecue_diaries_topics_count_check" CHECK (("cardinality"("topics") <= 10)),
    CONSTRAINT "sitecue_diaries_topics_length_check" CHECK ("public"."check_array_elements_length"("topics", 50))
);


ALTER TABLE "public"."sitecue_diaries" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."sitecue_domain_settings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "domain" "text" NOT NULL,
    "label" "text",
    "color" "text",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL
);


ALTER TABLE "public"."sitecue_domain_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."sitecue_links" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "domain" "text" NOT NULL,
    "target_url" "text" NOT NULL,
    "label" "text" NOT NULL,
    "type" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "sitecue_links_type_check" CHECK (("type" = ANY (ARRAY['related'::"text", 'env'::"text"])))
);


ALTER TABLE "public"."sitecue_links" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."sitecue_pinned_sites" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "title" "text" NOT NULL,
    "url" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."sitecue_pinned_sites" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."sitecue_profiles" (
    "id" "uuid" NOT NULL,
    "plan" "text" DEFAULT 'free'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "ai_usage_count" integer DEFAULT 0 NOT NULL,
    "ai_usage_reset_at" timestamp with time zone DEFAULT ("now"() + '1 mon'::interval),
    "polar_customer_id" "text",
    "polar_subscription_id" "text",
    CONSTRAINT "sitecue_profiles_plan_check" CHECK (("plan" = ANY (ARRAY['free'::"text", 'pro'::"text"])))
);


ALTER TABLE "public"."sitecue_profiles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."sitecue_templates" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "icon" "text",
    "max_length" integer,
    "boilerplate" "text",
    "weave_prompt" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "sitecue_templates_boilerplate_len_check" CHECK (("char_length"("boilerplate") <= 5000)),
    CONSTRAINT "sitecue_templates_weave_prompt_len_check" CHECK (("char_length"("weave_prompt") <= 5000))
);


ALTER TABLE "public"."sitecue_templates" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."todo01_profiles" (
    "id" "uuid" NOT NULL,
    "display_name" "text",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL
);


ALTER TABLE "public"."todo01_profiles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."todo01_tasks" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "is_complete" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL
);


ALTER TABLE "public"."todo01_tasks" OWNER TO "postgres";


ALTER TABLE ONLY "public"."sitecue_diaries"
    ADD CONSTRAINT "sitecue_diaries_pkey" PRIMARY KEY ("user_id", "date");



ALTER TABLE ONLY "public"."sitecue_domain_settings"
    ADD CONSTRAINT "sitecue_domain_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sitecue_domain_settings"
    ADD CONSTRAINT "sitecue_domain_settings_user_id_domain_key" UNIQUE ("user_id", "domain");



ALTER TABLE ONLY "public"."sitecue_drafts"
    ADD CONSTRAINT "sitecue_drafts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sitecue_links"
    ADD CONSTRAINT "sitecue_links_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sitecue_notes"
    ADD CONSTRAINT "sitecue_notes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sitecue_pinned_sites"
    ADD CONSTRAINT "sitecue_pinned_sites_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sitecue_profiles"
    ADD CONSTRAINT "sitecue_profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sitecue_templates"
    ADD CONSTRAINT "sitecue_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."todo01_profiles"
    ADD CONSTRAINT "todo01_profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."todo01_tasks"
    ADD CONSTRAINT "todo01_tasks_pkey" PRIMARY KEY ("id");



CREATE INDEX "idx_sitecue_drafts_template_id" ON "public"."sitecue_drafts" USING "btree" ("template_id");



CREATE INDEX "idx_sitecue_notes_user_scope_order" ON "public"."sitecue_notes" USING "btree" ("user_id", "scope", "is_pinned" DESC, "sort_order", "created_at" DESC) WHERE (("deleted_at" IS NULL) AND ("draft_id" IS NULL));



CREATE INDEX "sitecue_drafts_deleted_at_idx" ON "public"."sitecue_drafts" USING "btree" ("user_id", "deleted_at");



CREATE INDEX "sitecue_links_domain_idx" ON "public"."sitecue_links" USING "btree" ("domain");



CREATE INDEX "sitecue_links_target_url_idx" ON "public"."sitecue_links" USING "btree" ("target_url");



CREATE INDEX "sitecue_notes_deleted_at_idx" ON "public"."sitecue_notes" USING "btree" ("user_id", "deleted_at");



CREATE INDEX "sitecue_notes_url_idx" ON "public"."sitecue_notes" USING "btree" ("url_pattern");



CREATE INDEX "sitecue_notes_user_idx" ON "public"."sitecue_notes" USING "btree" ("user_id");



CREATE OR REPLACE TRIGGER "on_diary_content_length_check" BEFORE INSERT OR UPDATE ON "public"."sitecue_diaries" FOR EACH ROW EXECUTE FUNCTION "public"."check_diary_content_length"();



CREATE OR REPLACE TRIGGER "on_draft_created_check_limit" BEFORE INSERT OR UPDATE OF "deleted_at" ON "public"."sitecue_drafts" FOR EACH ROW EXECUTE FUNCTION "public"."check_draft_limit"();



CREATE OR REPLACE TRIGGER "on_note_content_length_check" BEFORE INSERT OR UPDATE ON "public"."sitecue_notes" FOR EACH ROW EXECUTE FUNCTION "public"."check_note_content_length"();



CREATE OR REPLACE TRIGGER "on_note_created_check_limit" BEFORE INSERT OR UPDATE OF "deleted_at" ON "public"."sitecue_notes" FOR EACH ROW EXECUTE FUNCTION "public"."check_note_limit"();



CREATE OR REPLACE TRIGGER "sitecue_notes_inbox_consistency_trigger" BEFORE INSERT OR UPDATE ON "public"."sitecue_notes" FOR EACH ROW EXECUTE FUNCTION "public"."handle_sitecue_notes_inbox_consistency"();



ALTER TABLE ONLY "public"."sitecue_diaries"
    ADD CONSTRAINT "sitecue_diaries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."sitecue_domain_settings"
    ADD CONSTRAINT "sitecue_domain_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."sitecue_drafts"
    ADD CONSTRAINT "sitecue_drafts_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "public"."sitecue_templates"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."sitecue_drafts"
    ADD CONSTRAINT "sitecue_drafts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."sitecue_links"
    ADD CONSTRAINT "sitecue_links_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."sitecue_notes"
    ADD CONSTRAINT "sitecue_notes_draft_id_fkey" FOREIGN KEY ("draft_id") REFERENCES "public"."sitecue_drafts"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."sitecue_notes"
    ADD CONSTRAINT "sitecue_notes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."sitecue_pinned_sites"
    ADD CONSTRAINT "sitecue_pinned_sites_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."sitecue_profiles"
    ADD CONSTRAINT "sitecue_profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."sitecue_templates"
    ADD CONSTRAINT "sitecue_templates_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."todo01_profiles"
    ADD CONSTRAINT "todo01_profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."todo01_tasks"
    ADD CONSTRAINT "todo01_tasks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."todo01_profiles"("id") ON DELETE CASCADE;



CREATE POLICY "Enable update for users based on user_id" ON "public"."sitecue_notes" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can delete their own domain settings" ON "public"."sitecue_domain_settings" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can delete their own notes" ON "public"."sitecue_notes" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can delete their own pinned sites" ON "public"."sitecue_pinned_sites" FOR DELETE TO "authenticated" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can insert own profile" ON "public"."todo01_profiles" FOR INSERT WITH CHECK (("auth"."uid"() = "id"));



CREATE POLICY "Users can insert their own domain settings" ON "public"."sitecue_domain_settings" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can insert their own notes" ON "public"."sitecue_notes" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can insert their own pinned sites" ON "public"."sitecue_pinned_sites" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can manage their own diaries" ON "public"."sitecue_diaries" TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can manage their own templates" ON "public"."sitecue_templates" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can perform all actions on their own drafts" ON "public"."sitecue_drafts" TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can perform all actions on their own links" ON "public"."sitecue_links" TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can perform all operations on own tasks" ON "public"."todo01_tasks" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can update own profile" ON "public"."todo01_profiles" FOR UPDATE USING (("auth"."uid"() = "id"));



CREATE POLICY "Users can update their own domain settings" ON "public"."sitecue_domain_settings" FOR UPDATE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can update their own notes" ON "public"."sitecue_notes" FOR UPDATE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can update their own profile." ON "public"."sitecue_profiles" FOR UPDATE USING (("auth"."uid"() = "id"));



CREATE POLICY "Users can view own profile" ON "public"."todo01_profiles" FOR SELECT USING (("auth"."uid"() = "id"));



CREATE POLICY "Users can view their own domain settings" ON "public"."sitecue_domain_settings" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can view their own notes" ON "public"."sitecue_notes" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can view their own pinned sites" ON "public"."sitecue_pinned_sites" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can view their own profile." ON "public"."sitecue_profiles" FOR SELECT USING (("auth"."uid"() = "id"));



ALTER TABLE "public"."sitecue_diaries" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."sitecue_domain_settings" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."sitecue_drafts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."sitecue_links" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."sitecue_notes" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."sitecue_pinned_sites" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."sitecue_profiles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."sitecue_templates" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."todo01_profiles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."todo01_tasks" ENABLE ROW LEVEL SECURITY;




ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";





GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";











































































































































































GRANT ALL ON FUNCTION "public"."check_array_elements_length"("arr" "text"[], "max_len" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."check_array_elements_length"("arr" "text"[], "max_len" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_array_elements_length"("arr" "text"[], "max_len" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."check_diary_content_length"() TO "anon";
GRANT ALL ON FUNCTION "public"."check_diary_content_length"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_diary_content_length"() TO "service_role";



GRANT ALL ON FUNCTION "public"."check_draft_limit"() TO "anon";
GRANT ALL ON FUNCTION "public"."check_draft_limit"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_draft_limit"() TO "service_role";



GRANT ALL ON FUNCTION "public"."check_note_content_length"() TO "anon";
GRANT ALL ON FUNCTION "public"."check_note_content_length"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_note_content_length"() TO "service_role";



GRANT ALL ON FUNCTION "public"."check_note_limit"() TO "anon";
GRANT ALL ON FUNCTION "public"."check_note_limit"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_note_limit"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."cleanup_expired_trash_notes"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."cleanup_expired_trash_notes"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_dashboard_activity"("p_user_id" "uuid", "p_since" timestamp with time zone, "p_start_of_day" timestamp with time zone) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_dashboard_activity"("p_user_id" "uuid", "p_since" timestamp with time zone, "p_start_of_day" timestamp with time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_dashboard_activity"("p_user_id" "uuid", "p_since" timestamp with time zone, "p_start_of_day" timestamp with time zone) TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_dashboard_domain_activity"("p_user_id" "uuid", "p_limit" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_dashboard_domain_activity"("p_user_id" "uuid", "p_limit" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_dashboard_domain_activity"("p_user_id" "uuid", "p_limit" integer) TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_diaries_list_slim"("p_user_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_diaries_list_slim"("p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_diaries_list_slim"("p_user_id" "uuid") TO "service_role";



GRANT ALL ON TABLE "public"."sitecue_drafts" TO "anon";
GRANT ALL ON TABLE "public"."sitecue_drafts" TO "authenticated";
GRANT ALL ON TABLE "public"."sitecue_drafts" TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_drafts_by_date"("p_user_id" "uuid", "p_date" "text", "p_start_at" timestamp with time zone, "p_end_at" timestamp with time zone) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_drafts_by_date"("p_user_id" "uuid", "p_date" "text", "p_start_at" timestamp with time zone, "p_end_at" timestamp with time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_drafts_by_date"("p_user_id" "uuid", "p_date" "text", "p_start_at" timestamp with time zone, "p_end_at" timestamp with time zone) TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_drafts_list_slim"("p_user_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_drafts_list_slim"("p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_drafts_list_slim"("p_user_id" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_extension_note_metadatas"("p_domain" "text", "p_exact" "text", "p_include_inbox" boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_extension_note_metadatas"("p_domain" "text", "p_exact" "text", "p_include_inbox" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_extension_note_metadatas"("p_domain" "text", "p_exact" "text", "p_include_inbox" boolean) TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_matching_active_note_count"("p_domain" "text", "p_exact" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_matching_active_note_count"("p_domain" "text", "p_exact" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_matching_active_note_count"("p_domain" "text", "p_exact" "text") TO "service_role";



GRANT ALL ON TABLE "public"."sitecue_notes" TO "anon";
GRANT ALL ON TABLE "public"."sitecue_notes" TO "authenticated";
GRANT ALL ON TABLE "public"."sitecue_notes" TO "service_role";



GRANT ALL ON FUNCTION "public"."get_matching_notes"("p_domain" "text", "p_exact" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_matching_notes"("p_domain" "text", "p_exact" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_matching_notes"("p_domain" "text", "p_exact" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_notes_by_date"("p_user_id" "uuid", "p_date" "text", "p_start_at" timestamp with time zone, "p_end_at" timestamp with time zone) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_notes_by_date"("p_user_id" "uuid", "p_date" "text", "p_start_at" timestamp with time zone, "p_end_at" timestamp with time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_notes_by_date"("p_user_id" "uuid", "p_date" "text", "p_start_at" timestamp with time zone, "p_end_at" timestamp with time zone) TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_notes_domain_pages"("p_user_id" "uuid", "p_domain" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_notes_domain_pages"("p_user_id" "uuid", "p_domain" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_notes_domain_pages"("p_user_id" "uuid", "p_domain" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_notes_domain_summaries"("p_user_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_notes_domain_summaries"("p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_notes_domain_summaries"("p_user_id" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_notes_list_slim"("p_user_id" "uuid", "p_scope_type" "text", "p_domain" "text", "p_exact" "text", "p_note_type" "text", "p_include_resolved" boolean, "p_search" "text", "p_limit" integer, "p_offset" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_notes_list_slim"("p_user_id" "uuid", "p_scope_type" "text", "p_domain" "text", "p_exact" "text", "p_note_type" "text", "p_include_resolved" boolean, "p_search" "text", "p_limit" integer, "p_offset" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_notes_list_slim"("p_user_id" "uuid", "p_scope_type" "text", "p_domain" "text", "p_exact" "text", "p_note_type" "text", "p_include_resolved" boolean, "p_search" "text", "p_limit" integer, "p_offset" integer) TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_quick_links_for_domain"("p_domain" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_quick_links_for_domain"("p_domain" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_quick_links_for_domain"("p_domain" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";



GRANT ALL ON FUNCTION "public"."handle_new_user_todo01"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_user_todo01"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_user_todo01"() TO "service_role";



GRANT ALL ON FUNCTION "public"."handle_sitecue_notes_inbox_consistency"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_sitecue_notes_inbox_consistency"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_sitecue_notes_inbox_consistency"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."search_diaries"("search_query" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."search_diaries"("search_query" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."search_diaries"("search_query" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."search_drafts"("search_query" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."search_drafts"("search_query" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."search_drafts"("search_query" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."search_notes"("search_query" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."search_notes"("search_query" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."search_notes"("search_query" "text") TO "service_role";
























GRANT ALL ON TABLE "public"."sitecue_diaries" TO "anon";
GRANT ALL ON TABLE "public"."sitecue_diaries" TO "authenticated";
GRANT ALL ON TABLE "public"."sitecue_diaries" TO "service_role";



GRANT ALL ON TABLE "public"."sitecue_domain_settings" TO "anon";
GRANT ALL ON TABLE "public"."sitecue_domain_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."sitecue_domain_settings" TO "service_role";



GRANT ALL ON TABLE "public"."sitecue_links" TO "anon";
GRANT ALL ON TABLE "public"."sitecue_links" TO "authenticated";
GRANT ALL ON TABLE "public"."sitecue_links" TO "service_role";



GRANT ALL ON TABLE "public"."sitecue_pinned_sites" TO "anon";
GRANT ALL ON TABLE "public"."sitecue_pinned_sites" TO "authenticated";
GRANT ALL ON TABLE "public"."sitecue_pinned_sites" TO "service_role";



GRANT ALL ON TABLE "public"."sitecue_profiles" TO "anon";
GRANT ALL ON TABLE "public"."sitecue_profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."sitecue_profiles" TO "service_role";



GRANT ALL ON TABLE "public"."sitecue_templates" TO "anon";
GRANT ALL ON TABLE "public"."sitecue_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."sitecue_templates" TO "service_role";



GRANT ALL ON TABLE "public"."todo01_profiles" TO "anon";
GRANT ALL ON TABLE "public"."todo01_profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."todo01_profiles" TO "service_role";



GRANT ALL ON TABLE "public"."todo01_tasks" TO "anon";
GRANT ALL ON TABLE "public"."todo01_tasks" TO "authenticated";
GRANT ALL ON TABLE "public"."todo01_tasks" TO "service_role";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";































