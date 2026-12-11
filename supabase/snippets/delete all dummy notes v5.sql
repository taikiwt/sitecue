-- デモノートとデモドラフトを安全に一括削除（タグ表示汚染なし）
DELETE FROM public.sitecue_notes
WHERE sort_order = -9999.0
  AND user_id = (SELECT id FROM auth.users WHERE email = 'claudeslogos@gmail.com');

DELETE FROM public.sitecue_drafts
WHERE metadata->>'demo_seed' = 'true'
  AND user_id = (SELECT id FROM auth.users WHERE email = 'claudeslogos@gmail.com');