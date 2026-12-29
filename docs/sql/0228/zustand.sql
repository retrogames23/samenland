-- Migration 0228 (FT4 E1, Schonfrist 45 Tage) – lesende Zustandsprüfung, vor und nach einem einzeln freigegebenen Lauf. Ändert nichts, nennt kein Dorf.
-- zustand: 'davor' (Fassung 0225), 'danach' (45 Tage), 'abweichend' -> anhalten, Stephan. frueh: muss 0 sein. katalog: vorher aufheben,
-- nachher muss er gleich sein (alles in public außer versorgung_book). Danach zusätzlich economy_integrity_check().
BEGIN TRANSACTION READ ONLY;
SET LOCAL search_path TO public;
SELECT CASE md5(p.prosrc) WHEN 'f0ae46c1680b5e9cea1370472e35c2a9' THEN 'davor' WHEN 'f7eb52f4031f35fb356a512f9a94c32f' THEN 'danach' ELSE 'abweichend' END AS zustand,
  (SELECT string_agg(pg_get_userbyid(a.grantee)::text, ', ' ORDER BY a.grantee) FROM aclexplode(p.proacl) a WHERE a.grantee <> p.proowner) AS ausfuehren,
  (SELECT count(*) FROM public.versorgung_tage t WHERE t.art = 'start' AND t.tag < 45) AS frueh,
  (SELECT md5(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C")) FROM (
      SELECT 'funktion ' || p.oid::regprocedure || ' ' || p.proowner || ' ' || md5(CASE WHEN p.prokind = 'a' THEN '' ELSE pg_get_functiondef(p.oid) END) || ' ' || coalesce(p.proacl::text, '-') AS z FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname <> 'versorgung_book'
      UNION ALL SELECT 'objekt ' || c.oid || ' ' || c.relname || ' ' || c.relkind::text || ' ' || c.relowner || ' ' || c.relrowsecurity || ' ' || c.relforcerowsecurity || ' ' || coalesce(c.relacl::text, '-') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'spalte ' || a.attrelid || ' ' || a.attnum || ' ' || a.attname || ' ' || a.atttypid || ' ' || a.attnotnull || ' ' || coalesce(a.attacl::text, '-') FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relnamespace = 'public'::regnamespace AND a.attnum > 0
      UNION ALL SELECT 'regel ' || k.oid || ' ' || pg_get_constraintdef(k.oid) FROM pg_constraint k WHERE k.connamespace = 'public'::regnamespace
      UNION ALL SELECT 'trigger ' || t.oid || ' ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'policy ' || p.oid || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'standardrecht ' || d.defaclrole || ' ' || d.defaclnamespace || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text FROM pg_default_acl d) q) AS katalog, clock_timestamp() AS jetzt
FROM pg_proc p WHERE p.oid = to_regprocedure('public.versorgung_book(uuid, jsonb, bigint, integer)');
ROLLBACK;
