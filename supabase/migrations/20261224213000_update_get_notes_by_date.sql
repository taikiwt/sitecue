CREATE OR REPLACE FUNCTION "public"."get_notes_by_date"("p_user_id" "uuid", "p_date" "text") RETURNS SETOF "public"."sitecue_notes"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
    RETURN QUERY
    SELECT * FROM public.sitecue_notes
    WHERE user_id = p_user_id
      AND deleted_at IS NULL
      AND scope <> 'draft'
      AND draft_id IS NULL
      AND (
        (timezone('Asia/Tokyo', created_at)::date)::text = p_date
        OR (timezone('Asia/Tokyo', updated_at)::date)::text = p_date
      )
    ORDER BY updated_at ASC;
END;
$$;
