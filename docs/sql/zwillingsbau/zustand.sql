-- Nur lesend, vor und nach dem Einspielen von docs/sql/zwillingsbau/migration_vorlage.sql. Eine Zeile je Prüfung.
-- Vorher müssen „vorhandene Teile“ und „bezahlte Hälften“ 0 sein, sonst bricht die Migration ab. Nachher: 16 Teile, 0 Zahlungen ohne Platz.
SELECT 'vorhandene Teile (vorher 0, nachher 16)' AS pruefung,
       ((to_regclass('public.twin_sites') IS NOT NULL)::integer
        + (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('twin_site_since', 'twin_site_required', 'twin_site_guard', 'twin_site_founding', 'twin_work_pay'))
        + (SELECT count(*) FROM pg_trigger g WHERE NOT g.tgisinternal AND g.tgenabled = 'O' AND g.tgname LIKE 'twin\_site%'))::text AS ist
UNION ALL SELECT 'bezahlte Hälften (vorher 0)', (SELECT count(*) FROM public.twin_works)::text
UNION ALL SELECT 'ausführbar für Clients oder PUBLIC (0)',
       (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('twin_site_since', 'twin_site_required', 'twin_site_guard', 'twin_site_founding', 'twin_work_pay')
          AND (has_function_privilege('anon', p.oid, 'EXECUTE') OR has_function_privilege('authenticated', p.oid, 'EXECUTE')))::text
UNION ALL SELECT 'Schreibrechte auf twin_sites für Spielrollen (0)',
       (SELECT count(*) FROM pg_class c, unnest(ARRAY['anon', 'authenticated', 'service_role']) r, unnest(ARRAY['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) q
          WHERE c.oid = to_regclass('public.twin_sites') AND has_table_privilege(r, c.oid, q))::text
UNION ALL SELECT 'Stichtag laut Quelltext (Sekunden seit 1970, wie KOPPLUNGSSTART / 1000)',
       coalesce((SELECT substring(p.prosrc FROM 'to_timestamp\((\d+)\)') FROM pg_proc p WHERE p.oid = to_regprocedure('public.twin_site_since(text)')), '(fehlt)')
UNION ALL SELECT 'Server darf den Stichtag lesen (nachher 1)', coalesce(has_function_privilege('service_role', to_regprocedure('public.twin_site_since(text)'), 'EXECUTE'), false)::integer::text
UNION ALL SELECT 'Inhalt der fünf Funktionen ohne den Stichtag (nachher 21345d6cc29d6afa124f3eb5c517a38b)',
       coalesce((SELECT md5(string_agg(concat_ws('|', p.proname, pg_get_function_identity_arguments(p.oid), pg_get_function_result(p.oid), l.lanname, p.prosecdef, p.proretset, p.proconfig, CASE WHEN p.proname LIKE '%\_since' THEN '' ELSE p.provolatile::text || md5(p.prosrc) END), E'\n' ORDER BY p.proname COLLATE "C", p.oid))
     FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('twin_site_since', 'twin_site_required', 'twin_site_guard', 'twin_site_founding', 'twin_work_pay')), '(fehlt)');
