-- Ritterlauf (0230, 0231, 0232): Voraussetzungen. NUR LESEND, direkt vor dem Lauf. Eine Zeile je Prüfpunkt, Sollwert überall ok = true.
-- Prüft dasselbe, woran die drei Migrationen sonst abbrechen. Dazu gehört docs/sql/0230/abgleich.sql (keine Zeile). Ablauf: docs/lauf2-0230-0232.md.
BEGIN TRANSACTION READ ONLY;
SELECT 'Tabellen vorhanden' AS pruefpunkt, count(to_regclass('public.' || t)) = 6 AS ok, count(to_regclass('public.' || t))::text AS ist
  FROM unnest(ARRAY['building_moves', 'civic_sites', 'plantings', 'purchases', 'seeds', 'knighthoods']) t
UNION ALL SELECT 'Wächter gegen UPDATE auf Käufe und Umsetzungen (0195)', count(*) = 2, count(*)::text FROM pg_trigger g
  WHERE NOT g.tgisinternal AND g.tgname = 'economy_input_immutable' AND g.tgenabled = 'O' AND g.tgtype = 17 AND g.tgqual IS NULL AND g.tgattr = ''::int2vector
    AND encode(g.tgargs, 'escape') = 'row\000' AND g.tgfoid = to_regprocedure('public.economy_input_immutable()')
    AND g.tgrelid IN (to_regclass('public.purchases'), to_regclass('public.building_moves'))
UNION ALL SELECT 'Kartentag für die Geschichte', to_regprocedure('public.realm_day_start(uuid)') IS NOT NULL, NULL
UNION ALL SELECT 'Gründungsschutz (0205): Funktionen',
  to_regprocedure('public.founding_lock_key(text)') IS NOT NULL AND to_regprocedure('public.founding_world_sig(text, integer, integer)') IS NOT NULL, NULL
UNION ALL SELECT 'Gründungsschutz (0205): 12 Trigger', count(*) = 12, count(*)::text FROM pg_trigger g
  WHERE g.tgname = 'founding_world_touch' AND g.tgenabled = 'O' AND NOT g.tgisinternal
UNION ALL SELECT 'Publikation supabase_realtime', EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime'), NULL
UNION ALL SELECT 'Noch nichts von 0230, 0231, 0232 vorhanden', count(*) = 0, string_agg(was, ', ') FROM (
  SELECT p.proname::text AS was FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname IN ('mark_blocked', 'mark_guard', 'story_apply', 'sitz_belegt', 'sitz_guard', 'sitz_bauen')
  UNION ALL SELECT g.tgname::text FROM pg_trigger g WHERE NOT g.tgisinternal AND g.tgname IN ('mark_guard', 'sitz_guard')
  UNION ALL SELECT c.relname::text FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relname IN ('story_state', 'ritter_sitze')) o
 ORDER BY 1;
ROLLBACK;
