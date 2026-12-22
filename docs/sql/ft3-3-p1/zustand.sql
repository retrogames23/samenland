-- FT3-3 P1 (Migration 0215) – lesende Zustandsprüfung, vor und nach einem späteren, einzeln freigegebenen Lauf.
-- Läuft mit eingeschränkten Rechten: liest nur Systemkataloge, führt keine Funktion der Versorgung aus und liest keine Zeile
-- von versorgung_tage. Ändert nichts (READ ONLY, ROLLBACK).
-- zustand: 'davor' (kein Objekt vorhanden), 'danach' (Fingerabdruck von Tabelle, Regeln, Indizes, Wächtern, Zeilenschutz,
--   Funktionsrümpfen und den Rechten ALLER Rollen stimmt), 'abweichend' (alles andere) → anhalten, Stephan.
-- schalter: 'kein Stichtag', solange versorgung_since im Funktionstext NULL liefert; sonst der Funktionstext selbst.
-- fremde_rechte: jedes direkte Tabellenrecht außer dem Lesen der Dorfbesitzer – muss leer sein.
-- indirekt: Rollen ohne eigenes Recht, die trotzdem lesen oder schreiben könnten (Mitgliedschaft im Eigentümer, in
--   pg_read_all_data o. Ä.; ohne Superuser). Das regelt die Plattform, nicht diese Tabelle: prüfen und melden.
-- Die Zahl der Zeilen liefert der Server: versorgung_pruefung(), Zeile 'zeilen'.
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
      UNION ALL SELECT 'tabellenrecht ' || CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.privilege_type || ' ' || a.is_grantable
        FROM pg_class c, aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a WHERE c.oid = to_regclass('public.versorgung_tage') AND a.grantee <> c.relowner
      UNION ALL SELECT 'spaltenrecht ' || s.attname || ' ' || CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.privilege_type
        FROM pg_attribute s, aclexplode(s.attacl) a WHERE s.attrelid = to_regclass('public.versorgung_tage') AND s.attacl IS NOT NULL
      UNION ALL SELECT 'funktionsrecht ' || p.oid::regprocedure || ' ' || CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.is_grantable
        FROM pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE 'versorgung\_%' AND a.grantee <> p.proowner
      UNION ALL SELECT 'funktion ' || p.oid::regprocedure || ' ' || pg_get_function_result(p.oid) || ' ' || p.prosecdef || ' ' || p.provolatile::text || ' ' || coalesce(array_to_string(p.proconfig, ','), '-')
          || ' ' || CASE WHEN p.proname = 'versorgung_since' THEN 'schalter' ELSE md5(p.prosrc) END
        FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE 'versorgung\_%') q) AS fingerabdruck)
SELECT CASE WHEN a.objekte = 0 THEN 'davor' WHEN a.fingerabdruck = '43c7daaa893d2b9cf62f4ae9973bb5c9' THEN 'danach' ELSE 'abweichend' END AS zustand,
  a.objekte, a.fingerabdruck, '43c7daaa893d2b9cf62f4ae9973bb5c9' AS fingerabdruck_soll,
  (SELECT CASE WHEN btrim(p.prosrc) = 'SELECT NULL::timestamptz' THEN 'kein Stichtag' ELSE btrim(p.prosrc) END
     FROM pg_proc p WHERE p.oid = to_regprocedure('public.versorgung_since(text)')) AS schalter,
  (SELECT string_agg(z, ', ' ORDER BY z) FROM (
     SELECT CASE x.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(x.grantee)::text END || ' ' || x.privilege_type AS z
       FROM pg_class c, aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) x
      WHERE c.oid = to_regclass('public.versorgung_tage') AND x.grantee <> c.relowner
        AND (x.grantee = 0 OR pg_get_userbyid(x.grantee) <> 'authenticated' OR x.privilege_type <> 'SELECT' OR x.is_grantable)
     UNION ALL SELECT CASE x.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(x.grantee)::text END || ' ' || x.privilege_type || ' (' || s.attname || ')'
       FROM pg_attribute s, aclexplode(s.attacl) x WHERE s.attrelid = to_regclass('public.versorgung_tage') AND s.attacl IS NOT NULL) f) AS fremde_rechte,
  (SELECT string_agg(r.rolname, ', ' ORDER BY r.rolname) FROM pg_roles r, pg_class c
    WHERE c.oid = to_regclass('public.versorgung_tage') AND NOT r.rolsuper AND r.oid <> c.relowner AND r.rolname !~ '^pg_' AND r.rolname <> 'authenticated'
      AND NOT EXISTS (SELECT 1 FROM aclexplode(c.relacl) x WHERE x.grantee = r.oid)
      AND (has_table_privilege(r.oid, c.oid, 'SELECT') OR has_table_privilege(r.oid, c.oid, 'INSERT'))) AS indirekt,
  clock_timestamp() AS jetzt
FROM a;
ROLLBACK;
