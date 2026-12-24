-- FT3-3 P3 (Migration 0219) – lesende Zustandsprüfung, vor und nach einem späteren, einzeln freigegebenen Lauf.
-- Liest nur Systemkataloge, führt keine Funktion der Versorgung aus. Ändert nichts (READ ONLY, ROLLBACK).
-- zustand: 'davor' (Funktion fehlt), 'danach' (genau die Funktion und die Rechte aus 0219), 'abweichend' → anhalten, Stephan.
-- ausfuehrbar_fuer: wer von anon, authenticated, sandbox_exec die Funktion wirksam ausführen darf, auch geerbt oder nach SET ROLE; muss leer sein.
-- Dass 0215 unverändert ist, zeigt docs/sql/ft3-3-p1/zustand.sql (vorher und nachher 'danach', schalter 'kein Stichtag').
BEGIN TRANSACTION READ ONLY;
WITH f AS (SELECT string_agg(concat_ws('|', pg_get_function_identity_arguments(p.oid), pg_get_function_result(p.oid), l.lanname, p.prosecdef, p.provolatile, p.proretset, p.proconfig, md5(p.prosrc),
        (SELECT string_agg(CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.privilege_type || ' ' || a.is_grantable, ',' ORDER BY a.grantee, a.privilege_type) FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE a.grantee <> p.proowner)), E'\n')
      AS z FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'versorgungsstand'),
w AS (SELECT string_agg(r.rolname || CASE WHEN i.oid = r.oid THEN '' ELSE ' nach SET ROLE ' || i.rolname END, ', ' ORDER BY r.rolname, i.rolname) AS z FROM pg_roles r JOIN pg_roles i ON i.oid = r.oid OR pg_has_role(r.oid, i.oid, 'SET')
   WHERE r.rolname IN ('anon', 'authenticated', 'sandbox_exec') AND has_function_privilege(i.oid, to_regprocedure('public.versorgungsstand(uuid)'), 'EXECUTE'))
SELECT CASE WHEN f.z IS NULL THEN 'davor' WHEN md5(f.z) = '190c86ad799c5503b5fb9c8e6dd85716' AND w.z IS NULL THEN 'danach' ELSE 'abweichend' END AS zustand,
  md5(f.z) AS fingerabdruck, '190c86ad799c5503b5fb9c8e6dd85716' AS fingerabdruck_soll, w.z AS ausfuehrbar_fuer, clock_timestamp() AS jetzt
FROM f, w;
ROLLBACK;
