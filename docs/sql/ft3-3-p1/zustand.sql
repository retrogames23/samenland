-- FT3-3 P1 (Migration 0215) – lesende Zustandsprüfung, vor und nach einem späteren, einzeln freigegebenen Lauf.
-- zustand: 'davor' (kein Objekt vorhanden), 'danach' (Fingerabdruck von Tabelle, Regeln, Indizes, Wächtern, Zeilenschutz, Rechten und
-- Funktionsrümpfen stimmt), 'abweichend' (alles andere) → anhalten, Stephan. karten_mit_stichtag muss 0 sein, solange nichts
-- aktiviert ist; zeilen ebenso. Beide sind NULL, solange die Objekte fehlen. Ändert nichts (READ ONLY, ROLLBACK).
BEGIN TRANSACTION READ ONLY;
SET LOCAL search_path TO public;
WITH a AS (
  SELECT (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE 'versorgung\_%')
       + (to_regclass('public.versorgung_tage') IS NOT NULL)::integer AS objekte,
    (SELECT md5(coalesce(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C"), '')) FROM (
      SELECT 'spalte ' || a.attname || ' ' || format_type(a.atttypid, a.atttypmod) || ' ' || a.attnotnull || ' ' || coalesce(pg_get_expr(d.adbin, d.adrelid), '-') AS z
        FROM pg_attribute a LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
       WHERE a.attrelid = to_regclass('public.versorgung_tage') AND a.attnum > 0 AND NOT a.attisdropped
      UNION ALL SELECT 'regel ' || k.conname || ' ' || pg_get_constraintdef(k.oid) || ' ' || k.convalidated
        FROM pg_constraint k WHERE k.conrelid = to_regclass('public.versorgung_tage') AND k.contype <> 'n' AND k.contype <> 't'
      UNION ALL SELECT 'index ' || pg_get_indexdef(i.indexrelid) FROM pg_index i WHERE i.indrelid = to_regclass('public.versorgung_tage')
      UNION ALL SELECT 'trigger ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t WHERE t.tgrelid = to_regclass('public.versorgung_tage') AND NOT t.tgisinternal
      UNION ALL SELECT 'zeilenschutz ' || c.relrowsecurity FROM pg_class c WHERE c.oid = to_regclass('public.versorgung_tage')
      UNION ALL SELECT 'policy ' || p.polname || ' ' || p.polcmd::text || ' ' || (SELECT string_agg(r.rolname, ',' ORDER BY r.rolname) FROM pg_roles r WHERE r.oid = ANY (p.polroles)) || ' ' || pg_get_expr(p.polqual, p.polrelid)
        FROM pg_policy p WHERE p.polrelid = to_regclass('public.versorgung_tage')
      UNION ALL SELECT 'recht ' || r.rolle || ' ' || v.recht || ' ' || has_table_privilege(r.rolle, c.oid, v.recht)
        FROM pg_class c, (VALUES ('anon'), ('authenticated'), ('service_role')) r(rolle), (VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) v(recht)
       WHERE c.oid = to_regclass('public.versorgung_tage')
      UNION ALL SELECT 'funktion ' || p.oid::regprocedure || ' ' || pg_get_function_result(p.oid) || ' ' || p.prosecdef || ' ' || p.provolatile::text || ' ' || coalesce(array_to_string(p.proconfig, ','), '-')
          || ' ' || CASE WHEN p.proname = 'versorgung_since' THEN 'schalter' ELSE md5(p.prosrc) END
          || ' ' || has_function_privilege('anon', p.oid, 'EXECUTE') || ' ' || has_function_privilege('authenticated', p.oid, 'EXECUTE') || ' ' || has_function_privilege('service_role', p.oid, 'EXECUTE')
        FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE 'versorgung\_%') q) AS fingerabdruck)
SELECT CASE WHEN a.objekte = 0 THEN 'davor' WHEN a.fingerabdruck = 'f34dd6f881473f014c276698aefd3ef7' THEN 'danach' ELSE 'abweichend' END AS zustand,
  a.objekte, a.fingerabdruck, 'f34dd6f881473f014c276698aefd3ef7' AS fingerabdruck_soll,
  CASE WHEN to_regprocedure('public.versorgung_since(text)') IS NOT NULL THEN
    (xpath('/row/n/text()', query_to_xml('SELECT count(*) AS n FROM (SELECT DISTINCT realm FROM public.seeds) k WHERE public.versorgung_since(k.realm) IS NOT NULL', false, true, '')))[1]::text::integer END AS karten_mit_stichtag,
  CASE WHEN to_regclass('public.versorgung_tage') IS NOT NULL THEN
    (xpath('/row/n/text()', query_to_xml('SELECT count(*) AS n FROM public.versorgung_tage', false, true, '')))[1]::text::bigint END AS zeilen,
  clock_timestamp() AS jetzt
FROM a;
ROLLBACK;
