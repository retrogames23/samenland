-- Migration 0234 (Stiftung mit Wachstum) – lesende Zustandsprüfung, vor und nach einem einzeln freigegebenen Lauf. Ändert nichts, nennt kein Dorf.
-- zustand: 'davor', 'danach', 'abweichend' -> anhalten, Stephan. schalter: nach dem Lauf genau
-- SELECT CASE WHEN coalesce(_realm, '') <> '' THEN timestamptz '2027-01-09 00:00:00+00' END
-- katalog: vorher aufheben, nachher muss er gleich sein (alles in public außer den vier Funktionen und village_balance_walk, das 0235 im selben Lauf ändert).
BEGIN TRANSACTION READ ONLY;
SET LOCAL search_path TO public;
SELECT CASE WHEN x.o = '48cca9fa3134c2232ada32adc6a73062' AND x.u = '3c76cc46d640d5abcb887742ae0854a6' AND x.s IS NULL THEN 'davor' WHEN x.o = 'da101ef8797feaaaf5f1107a1811d630' AND x.u = 'a11d7afee8c3e005657d13df17beaab5' AND x.s = $s$SELECT CASE WHEN coalesce(_realm, '') <> '' THEN timestamptz '2027-01-09 00:00:00+00' END$s$ THEN 'danach' ELSE 'abweichend' END AS zustand, x.s AS schalter,
  (SELECT md5(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C")) FROM (
      SELECT 'funktion ' || p.oid::regprocedure || ' ' || p.proowner || ' ' || md5(CASE WHEN p.prokind = 'a' THEN '' ELSE pg_get_functiondef(p.oid) END) || ' ' || coalesce(p.proacl::text, '-') AS z FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname NOT IN ('stift_open', 'stift_overview', 'stift_neu_since', 'stift_neu', 'village_balance_walk')
      UNION ALL SELECT 'objekt ' || c.oid || ' ' || c.relname || ' ' || c.relkind::text || ' ' || c.relowner || ' ' || c.relrowsecurity || ' ' || c.relforcerowsecurity || ' ' || coalesce(c.relacl::text, '-') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'spalte ' || a.attrelid || ' ' || a.attnum || ' ' || a.attname || ' ' || a.atttypid || ' ' || a.attnotnull || ' ' || coalesce(a.attacl::text, '-') FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relnamespace = 'public'::regnamespace AND a.attnum > 0
      UNION ALL SELECT 'regel ' || k.oid || ' ' || pg_get_constraintdef(k.oid) FROM pg_constraint k WHERE k.connamespace = 'public'::regnamespace
      UNION ALL SELECT 'trigger ' || t.oid || ' ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'policy ' || p.oid || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'standardrecht ' || d.defaclrole || ' ' || d.defaclnamespace || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text FROM pg_default_acl d) q) AS katalog, clock_timestamp() AS jetzt
FROM (SELECT (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.stift_open(uuid, text, integer)')) AS o, (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.stift_overview(uuid, integer)')) AS u,
  (SELECT btrim(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.stift_neu_since(text)')) AS s) x;
ROLLBACK;
