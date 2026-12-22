-- FT3-3 P1 (Migration 0215) – lesende Zustandsprüfung, vor und nach einem späteren, einzeln freigegebenen Lauf.
-- Läuft mit eingeschränkten Rechten: liest nur Systemkataloge, führt keine Funktion der Versorgung aus und liest keine Zeile
-- von versorgung_tage. Ändert nichts (READ ONLY, ROLLBACK).
-- zustand: 'davor' (kein Objekt vorhanden), 'danach' (Fingerabdruck von Tabelle, Regeln, Indizes, Wächtern, Zeilenschutz,
--   Funktionsrümpfen und den Rechten ALLER Rollen stimmt), 'abweichend' (alles andere) → anhalten, Stephan.
-- schalter: 'kein Stichtag', solange versorgung_since im Funktionstext NULL liefert; sonst der Funktionstext selbst.
-- plattform_leser: supabase_read_only_user (Lovables lesendes Abfragewerkzeug) – ERLAUBT, kein Fehler (Stephan 22.12.2026).
-- sandbox_exec: muss 'kein Zugriff' heißen. sandbox_standardrecht: was die Rolle an neuen Tabellen in public von selbst bekäme – nach dem
--   Lauf leer; vorher 'INSERT, SELECT'.
-- unerwartet: direkte Rechte außer den vorgesehenen und jedes fremde Schreibrecht, auch geerbt oder nach SET ROLE – muss leer sein, sonst 'abweichend'.
-- zugriffe: ALLE Rollen mit wirksamem Zugriff und ihr Weg, mit Einordnung. 'ungeklärt' ist zu klären, aber für sich kein Fehler.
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
         AND NOT (a.grantee <> 0 AND pg_get_userbyid(a.grantee) = 'supabase_read_only_user' AND a.privilege_type = 'SELECT' AND NOT a.is_grantable)
      UNION ALL SELECT 'standardrecht sandbox_exec ' || a.privilege_type FROM pg_class c JOIN pg_default_acl d ON d.defaclrole = c.relowner AND d.defaclobjtype = 'r' AND d.defaclnamespace IN (0, c.relnamespace), aclexplode(d.defaclacl) a
       WHERE c.oid = to_regclass('public.versorgung_tage') AND a.grantee <> 0 AND pg_get_userbyid(a.grantee) = 'sandbox_exec'
      UNION ALL SELECT 'spaltenrecht ' || s.attname || ' ' || CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.privilege_type
        FROM pg_attribute s, aclexplode(s.attacl) a WHERE s.attrelid = to_regclass('public.versorgung_tage') AND s.attacl IS NOT NULL
      UNION ALL SELECT 'funktionsrecht ' || p.oid::regprocedure || ' ' || CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.is_grantable
        FROM pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE 'versorgung\_%' AND a.grantee <> p.proowner
      UNION ALL SELECT 'funktion ' || p.oid::regprocedure || ' ' || pg_get_function_result(p.oid) || ' ' || p.prosecdef || ' ' || p.provolatile::text || ' ' || coalesce(array_to_string(p.proconfig, ','), '-')
          || ' ' || CASE WHEN p.proname = 'versorgung_since' THEN 'schalter' ELSE md5(p.prosrc) END
        FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE 'versorgung\_%') q) AS fingerabdruck),
-- wirksame Rechte: jede Rolle als sie selbst und mit jeder Identität, die sie per SET ROLE annehmen kann; PostgreSQL entscheidet (geerbte Rechte eingeschlossen)
w AS (
  SELECT r.rolname::text AS rolle, r.rolsuper AS superuser, r.oid = c.relowner AS eigentuemer, i.schreibt,
    CASE WHEN i.schreibt THEN 'liest und SCHREIBT' WHEN i.super OR i.bypass OR i.owner THEN 'liest alle Zeilen' ELSE 'liest nur nach Zeilenregel' END AS art,
    '(' || concat_ws(', ', CASE WHEN i.oid <> r.oid THEN 'nach SET ROLE ' || i.name END, CASE WHEN i.super THEN 'Superuser' END, CASE WHEN i.owner AND NOT i.super THEN 'Eigentümerrechte' END,
      CASE WHEN i.liest_alles AND NOT i.super THEN 'pg_read_all_data' END, CASE WHEN i.direkt THEN 'direktes Recht' END, CASE WHEN i.bypass AND NOT i.super THEN 'BYPASSRLS' END) || ')' AS weg
    FROM pg_class c CROSS JOIN pg_roles r CROSS JOIN LATERAL (
      SELECT x.oid, x.rolname AS name, x.rolsuper AS super, x.rolbypassrls AS bypass, pg_has_role(x.oid, c.relowner, 'USAGE') AS owner, pg_has_role(x.oid, 'pg_read_all_data', 'USAGE') AS liest_alles,
        EXISTS (SELECT 1 FROM aclexplode(c.relacl) a WHERE a.grantee = x.oid) AS direkt, has_table_privilege(x.oid, c.oid, 'SELECT') OR has_any_column_privilege(x.oid, c.oid, 'SELECT') AS liest,
        has_table_privilege(x.oid, c.oid, 'INSERT, UPDATE, DELETE, TRUNCATE') OR has_any_column_privilege(x.oid, c.oid, 'INSERT, UPDATE') AS schreibt
        FROM pg_roles x WHERE x.oid = r.oid OR (NOT r.rolsuper AND pg_has_role(r.oid, x.oid, 'SET') AND NOT (x.rolname ~ '^pg_' AND pg_has_role(r.oid, x.oid, 'USAGE')))) i
   WHERE c.oid = to_regclass('public.versorgung_tage') AND r.rolname !~ '^pg_' AND (i.liest OR i.schreibt)),
u AS (
  SELECT CASE x.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(x.grantee)::text END || ' ' || x.privilege_type || ' direkt' AS z FROM pg_class c, aclexplode(c.relacl) x
   WHERE c.oid = to_regclass('public.versorgung_tage') AND x.grantee <> c.relowner
     AND (x.grantee = 0 OR pg_get_userbyid(x.grantee) NOT IN ('authenticated', 'supabase_read_only_user') OR x.privilege_type <> 'SELECT' OR x.is_grantable)
  UNION SELECT CASE x.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(x.grantee)::text END || ' ' || x.privilege_type || ' (' || s.attname || ') direkt' FROM pg_attribute s, aclexplode(s.attacl) x
   WHERE s.attrelid = to_regclass('public.versorgung_tage') AND s.attacl IS NOT NULL
  UNION SELECT w.rolle || ' schreibt ' || w.weg FROM w WHERE w.schreibt AND NOT w.superuser AND NOT w.eigentuemer
  UNION SELECT 'sandbox_exec liest ' || w.weg FROM w WHERE w.rolle = 'sandbox_exec')
SELECT CASE WHEN a.objekte = 0 THEN 'davor' WHEN a.fingerabdruck = 'cd44866e6d2bb937f376916262f49fc8' AND NOT EXISTS (SELECT 1 FROM u) THEN 'danach' ELSE 'abweichend' END AS zustand,
  a.objekte, a.fingerabdruck, 'cd44866e6d2bb937f376916262f49fc8' AS fingerabdruck_soll,
  (SELECT CASE WHEN btrim(p.prosrc) = 'SELECT NULL::timestamptz' THEN 'kein Stichtag' ELSE btrim(p.prosrc) END
     FROM pg_proc p WHERE p.oid = to_regprocedure('public.versorgung_since(text)')) AS schalter,
  (SELECT coalesce(string_agg(w.art || ' ' || w.weg, '; ' ORDER BY w.weg), CASE WHEN a.objekte = 0 THEN 'keine Tabelle' ELSE 'kein Zugriff' END) FROM w WHERE w.rolle = 'supabase_read_only_user')
    || CASE WHEN EXISTS (SELECT 1 FROM pg_roles r WHERE r.rolname = 'supabase_read_only_user') THEN ' – erlaubter Plattform-Leser' ELSE ' – Rolle nicht vorhanden' END AS plattform_leser,
  CASE WHEN EXISTS (SELECT 1 FROM pg_roles r WHERE r.rolname = 'sandbox_exec') THEN (SELECT coalesce('ZUGRIFF: ' || string_agg(w.art || ' ' || w.weg, '; ' ORDER BY w.weg), CASE WHEN a.objekte = 0 THEN 'keine Tabelle' ELSE 'kein Zugriff' END) FROM w WHERE w.rolle = 'sandbox_exec') ELSE 'Rolle nicht vorhanden' END AS sandbox_exec,
  (SELECT string_agg(x.privilege_type || ' (Ersteller ' || pg_get_userbyid(d.defaclrole) || ')', ', ' ORDER BY x.privilege_type) FROM pg_default_acl d, aclexplode(d.defaclacl) x
    WHERE d.defaclobjtype = 'r' AND d.defaclnamespace IN (0, 'public'::regnamespace) AND x.grantee <> 0 AND pg_get_userbyid(x.grantee) = 'sandbox_exec') AS sandbox_standardrecht,
  (SELECT string_agg(u.z, ', ' ORDER BY u.z) FROM u) AS unerwartet,
  (SELECT string_agg(w.rolle || ': ' || w.art || ' ' || w.weg || ' – ' || CASE WHEN w.rolle = 'authenticated' THEN 'Spieler' WHEN w.rolle IN ('service_role', 'authenticator') THEN 'Anwendung'
        WHEN w.eigentuemer THEN 'Eigentümer' WHEN w.rolle = 'supabase_read_only_user' THEN 'erlaubter Plattform-Leser' WHEN w.rolle = 'sandbox_exec' THEN 'NICHT ERLAUBT'
        WHEN w.superuser THEN 'Superuser der Plattform' WHEN w.rolle IN ('supabase_etl_admin', 'supabase_realtime_admin', 'supabase_storage_admin') THEN 'Plattformdienst laut Lovable-Bericht 22.12.2026' ELSE 'ungeklärt' END, E'\n' ORDER BY w.rolle, w.weg) FROM w) AS zugriffe,
  clock_timestamp() AS jetzt
FROM a;
ROLLBACK;
