-- Nur lesen: Ist grunddorfstand da, mit den richtigen Rechten, und wie viele Tage sind nach Regelfassung 3 gebucht? (docs/ft4-e1-grunddorf.md)
SELECT to_regprocedure('public.grunddorfstand(uuid)') IS NOT NULL AS vorhanden,
       (SELECT p.prosecdef AND p.provolatile = 's' FROM pg_proc p WHERE p.oid = to_regprocedure('public.grunddorfstand(uuid)')) AS nur_lesend_definer,
       coalesce(has_function_privilege('service_role', to_regprocedure('public.grunddorfstand(uuid)'), 'EXECUTE'), false) AS server_darf,
       coalesce(has_function_privilege('anon', to_regprocedure('public.grunddorfstand(uuid)'), 'EXECUTE'), false)
         OR coalesce(has_function_privilege('authenticated', to_regprocedure('public.grunddorfstand(uuid)'), 'EXECUTE'), false) AS spieler_duerfen,
       (SELECT count(*) FROM public.versorgung_tage WHERE regel = 3) AS tage_regel_3,
       (SELECT count(*) FROM public.versorgung_tage WHERE art = 'tag' AND (regel = 3) <> (beleg ? 'grund')) AS tage_ohne_passenden_beleg;
