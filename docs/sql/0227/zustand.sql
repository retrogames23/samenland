-- Migration 0227 (FT4 E1, öffentlicher Stichtag) – lesende Zustandsprüfung, vor und nach einem einzeln freigegebenen Lauf.
-- Liest nur Systemkataloge und führt keine Funktion des Spiels aus. Ändert nichts (READ ONLY, ROLLBACK). Eine Abfrage, ein Ergebnis.
-- zustand: 'davor' (Stand von 0223, nur `lab`), 'danach' (genau 0227), 'abweichend' -> anhalten, Stephan. schonfrist_0225: muss true sein.
-- ausfuehren: muss service_role sein. katalog: Prüfsumme aller übrigen Objekte und Rechte in public; vorher aufheben, nachher gleich.
BEGIN TRANSACTION READ ONLY;
SET LOCAL search_path TO public;
SELECT CASE WHEN d.fingerabdruck_0221 IS DISTINCT FROM 'fc6d57bcf4ef09a0d3ede062789f6f52' OR s.ausfuehren IS DISTINCT FROM 'service_role' THEN 'abweichend'
    WHEN s.schalter = $a$SELECT CASE WHEN _realm = 'lab' THEN timestamptz '2027-01-05 00:00:00+00' END$a$ THEN 'davor'
    WHEN s.schalter = $b$SELECT CASE WHEN _realm = 'lab' THEN timestamptz '2027-01-05 00:00:00+00' WHEN _realm IN ('us-west', 'us-west-2', 'us-east', 'us-east-2', 'europe', 'europe-2', 'europe-3', 'europe-4', 'europe-5', 'asia', 'asia-2') THEN timestamptz '2027-01-09 00:00:00+00' END$b$ THEN 'danach' ELSE 'abweichend' END AS zustand,
  s.schalter, s.ausfuehren, d.fingerabdruck_0221,
  (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.versorgung_book(uuid, jsonb, bigint, integer)')) = 'f0ae46c1680b5e9cea1370472e35c2a9' AS schonfrist_0225,
  (SELECT md5(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C")) FROM (
      SELECT 'funktion ' || p.oid::regprocedure || ' ' || p.proowner || ' ' || md5(CASE WHEN p.prokind = 'a' THEN '' ELSE pg_get_functiondef(p.oid) END) || ' ' || coalesce(p.proacl::text, '-') AS z FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname <> 'versorgung_since'
      UNION ALL SELECT 'objekt ' || c.oid || ' ' || c.relname || ' ' || c.relkind::text || ' ' || c.relowner || ' ' || c.relrowsecurity || ' ' || c.relforcerowsecurity || ' ' || coalesce(c.relacl::text, '-') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'spalte ' || a.attrelid || ' ' || a.attnum || ' ' || a.attname || ' ' || a.atttypid || ' ' || a.attnotnull || ' ' || coalesce(a.attacl::text, '-') FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relnamespace = 'public'::regnamespace AND a.attnum > 0
      UNION ALL SELECT 'regel ' || k.oid || ' ' || pg_get_constraintdef(k.oid) FROM pg_constraint k WHERE k.connamespace = 'public'::regnamespace
      UNION ALL SELECT 'trigger ' || t.oid || ' ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'policy ' || p.oid || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'standardrecht ' || d.defaclrole || ' ' || d.defaclnamespace || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text FROM pg_default_acl d) q) AS katalog, clock_timestamp() AS jetzt
FROM (SELECT md5(n.t) AS fingerabdruck_0221 FROM (SELECT string_agg(concat_ws('|', p.proname, pg_get_function_identity_arguments(p.oid), pg_get_function_result(p.oid), l.lanname, p.prosecdef, p.provolatile, p.proretset, p.proconfig, md5(p.prosrc),
        (SELECT string_agg(CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.privilege_type || ' ' || a.is_grantable, ',' ORDER BY a.grantee, a.privilege_type) FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE a.grantee <> p.proowner)), E'\n' ORDER BY p.proname, p.oid)
      AS t FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('dorftag_book', 'zuzug_staende')) n) d
LEFT JOIN (SELECT btrim(p.prosrc) AS schalter, (SELECT string_agg(CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END, ', ' ORDER BY a.grantee)
      FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE a.grantee <> p.proowner) AS ausfuehren
    FROM pg_proc p WHERE p.oid = to_regprocedure('public.versorgung_since(text)')) s ON true;
ROLLBACK;
