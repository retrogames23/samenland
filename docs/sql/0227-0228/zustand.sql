-- Gemeinsamer Lauf von 0227 und 0228 (Beschluss Stephan, 29.12.2026) – lesende Zustandsprüfung, vor und nach dem einzeln freigegebenen Lauf.
-- Ersetzt für diesen Lauf docs/sql/0227/zustand.sql und docs/sql/0228/zustand.sql: Deren `katalog` ändert sich hier, weil jede die Funktion der
-- anderen mitzählt. Ändert nichts (READ ONLY, ROLLBACK), nennt kein Dorf. Eine Abfrage, ein Ergebnis.
-- zustand: 'davor' (0223 und 0225), 'danach' (0227 und 0228), alles andere 'abweichend' -> anhalten, Stephan. frueh: muss 0 sein, sonst bricht
-- 0228 ab und der ganze Lauf wird zurückgerollt. rechte_*: service_role. katalog: alles übrige in public; vorher aufheben, nachher gleich.
BEGIN TRANSACTION READ ONLY;
SET LOCAL search_path TO public;
SELECT CASE WHEN d.fingerabdruck_0221 IS DISTINCT FROM 'fc6d57bcf4ef09a0d3ede062789f6f52' THEN 'abweichend'
    WHEN s.stichtag = 'davor' AND s.schonfrist = 'davor' THEN 'davor' WHEN s.stichtag = 'danach' AND s.schonfrist = 'danach' THEN 'danach' ELSE 'abweichend' END AS zustand,
  s.stichtag AS stichtag_0227, s.schonfrist AS schonfrist_0228,
  (SELECT count(*) FROM public.versorgung_tage t WHERE t.art = 'start' AND t.tag < 45) AS frueh,
  (SELECT string_agg(CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END, ', ' ORDER BY a.grantee) FROM pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE p.oid = to_regprocedure('public.versorgung_since(text)') AND a.grantee <> p.proowner) AS rechte_0227,
  (SELECT string_agg(CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END, ', ' ORDER BY a.grantee) FROM pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE p.oid = to_regprocedure('public.versorgung_book(uuid, jsonb, bigint, integer)') AND a.grantee <> p.proowner) AS rechte_0228,
  (SELECT md5(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C")) FROM (
      SELECT 'funktion ' || p.oid::regprocedure || ' ' || p.proowner || ' ' || md5(CASE WHEN p.prokind = 'a' THEN '' ELSE pg_get_functiondef(p.oid) END) || ' ' || coalesce(p.proacl::text, '-') AS z FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname NOT IN ('versorgung_since', 'versorgung_book')
      UNION ALL SELECT 'objekt ' || c.oid || ' ' || c.relname || ' ' || c.relkind::text || ' ' || c.relowner || ' ' || c.relrowsecurity || ' ' || c.relforcerowsecurity || ' ' || coalesce(c.relacl::text, '-') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'spalte ' || a.attrelid || ' ' || a.attnum || ' ' || a.attname || ' ' || a.atttypid || ' ' || a.attnotnull || ' ' || coalesce(a.attacl::text, '-') FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relnamespace = 'public'::regnamespace AND a.attnum > 0
      UNION ALL SELECT 'regel ' || k.oid || ' ' || pg_get_constraintdef(k.oid) FROM pg_constraint k WHERE k.connamespace = 'public'::regnamespace
      UNION ALL SELECT 'trigger ' || t.oid || ' ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'policy ' || p.oid || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'standardrecht ' || d.defaclrole || ' ' || d.defaclnamespace || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text FROM pg_default_acl d) q) AS katalog, clock_timestamp() AS jetzt
FROM (SELECT md5(n.t) AS fingerabdruck_0221 FROM (SELECT string_agg(concat_ws('|', p.proname, pg_get_function_identity_arguments(p.oid), pg_get_function_result(p.oid), l.lanname, p.prosecdef, p.provolatile, p.proretset, p.proconfig, md5(p.prosrc),
        (SELECT string_agg(CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.privilege_type || ' ' || a.is_grantable, ',' ORDER BY a.grantee, a.privilege_type) FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE a.grantee <> p.proowner)), E'\n' ORDER BY p.proname, p.oid)
      AS t FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('dorftag_book', 'zuzug_staende')) n) d
CROSS JOIN (SELECT
    CASE (SELECT btrim(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.versorgung_since(text)'))
      WHEN $a$SELECT CASE WHEN _realm = 'lab' THEN timestamptz '2027-01-05 00:00:00+00' END$a$ THEN 'davor'
      WHEN $b$SELECT CASE WHEN _realm = 'lab' THEN timestamptz '2027-01-05 00:00:00+00' WHEN _realm IN ('us-west', 'us-west-2', 'us-east', 'us-east-2', 'europe', 'europe-2', 'europe-3', 'europe-4', 'europe-5', 'asia', 'asia-2') THEN timestamptz '2027-01-09 00:00:00+00' END$b$ THEN 'danach' ELSE 'abweichend' END AS stichtag,
    CASE (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.versorgung_book(uuid, jsonb, bigint, integer)'))
      WHEN 'f0ae46c1680b5e9cea1370472e35c2a9' THEN 'davor' WHEN 'f7eb52f4031f35fb356a512f9a94c32f' THEN 'danach' ELSE 'abweichend' END AS schonfrist) s;
ROLLBACK;
