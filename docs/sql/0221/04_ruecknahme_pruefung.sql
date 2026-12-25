-- Migration 0221 (FT4 E1) – 04 PRÜFUNG ZUR RÜCKNAHME. NUR LESEND, direkt vor und direkt nach 03_ruecknahme.sql.
-- Liest nur Systemkataloge und führt keine Funktion des Spiels aus; läuft daher auch mit Lovables lesendem Zugang. Ändert nichts.
-- Vor der Rücknahme erwartet: zustand = 'danach', stichtag = 'keiner'; dazu 05_zeilen.sql mit zulassungen = 0. Sonst STOPP.
-- Nach der Rücknahme erwartet: zustand = 'davor', katalog unverändert.
BEGIN TRANSACTION READ ONLY;
SET LOCAL search_path TO public;
SELECT CASE WHEN n.t IS NULL THEN 'davor' WHEN md5(n.t) = 'fc6d57bcf4ef09a0d3ede062789f6f52' AND f.t IS NULL THEN 'danach' ELSE 'abweichend' END AS zustand,
  md5(n.t) AS fingerabdruck, 'fc6d57bcf4ef09a0d3ede062789f6f52' AS fingerabdruck_soll, f.t AS ausfuehrbar_fuer, clock_timestamp() AS jetzt
FROM (SELECT string_agg(concat_ws('|', p.proname, pg_get_function_identity_arguments(p.oid), pg_get_function_result(p.oid), l.lanname, p.prosecdef, p.provolatile, p.proretset, p.proconfig, md5(p.prosrc),
        (SELECT string_agg(CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.privilege_type || ' ' || a.is_grantable, ',' ORDER BY a.grantee, a.privilege_type) FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE a.grantee <> p.proowner)), E'\n' ORDER BY p.proname, p.oid)
      AS t FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('dorftag_book', 'zuzug_staende')) n,
  (SELECT string_agg(f.oid::regprocedure::text || ': ' || r.rolname || CASE WHEN i.oid = r.oid THEN '' ELSE ' nach SET ROLE ' || i.rolname END, ', ' ORDER BY f.proname, r.rolname, i.rolname) AS t
      FROM pg_proc f, pg_roles r JOIN pg_roles i ON i.oid = r.oid OR pg_has_role(r.oid, i.oid, 'SET')
     WHERE f.pronamespace = 'public'::regnamespace AND f.proname IN ('dorftag_book', 'zuzug_staende') AND r.rolname IN ('anon', 'authenticated', 'sandbox_exec') AND has_function_privilege(i.oid, f.oid, 'EXECUTE')) f;
SELECT CASE WHEN btrim(p.prosrc) = 'SELECT NULL::timestamptz' THEN 'keiner' ELSE btrim(p.prosrc) END AS stichtag FROM pg_proc p WHERE p.oid = to_regprocedure('public.versorgung_since(text)');
SELECT (SELECT md5(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C")) FROM (
      SELECT 'funktion ' || p.oid::regprocedure || ' ' || p.proowner || ' ' || md5(CASE WHEN p.prokind = 'a' THEN '' ELSE pg_get_functiondef(p.oid) END) || ' ' || coalesce(p.proacl::text, '-') AS z FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname NOT IN ('dorftag_book', 'zuzug_staende')
      UNION ALL SELECT 'objekt ' || c.oid || ' ' || c.relname || ' ' || c.relkind::text || ' ' || c.relowner || ' ' || c.relrowsecurity || ' ' || c.relforcerowsecurity || ' ' || coalesce(c.relacl::text, '-') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'spalte ' || a.attrelid || ' ' || a.attnum || ' ' || a.attname || ' ' || a.atttypid || ' ' || a.attnotnull || ' ' || coalesce(a.attacl::text, '-') FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relnamespace = 'public'::regnamespace AND a.attnum > 0
      UNION ALL SELECT 'regel ' || k.oid || ' ' || pg_get_constraintdef(k.oid) FROM pg_constraint k WHERE k.connamespace = 'public'::regnamespace
      UNION ALL SELECT 'trigger ' || t.oid || ' ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'policy ' || p.oid || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'standardrecht ' || d.defaclrole || ' ' || d.defaclnamespace || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text FROM pg_default_acl d) q) AS katalog;
ROLLBACK;
