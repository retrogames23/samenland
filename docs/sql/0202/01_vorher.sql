-- Europa V (0202/0203) – Vorher-Prüfung. Nur lesend.
-- 1) Erlaubte Karten heute: europe-5 darf noch nicht enthalten sein.
SELECT pg_get_constraintdef(oid) AS seeds_realm_check FROM pg_constraint WHERE conname = 'seeds_realm_check';
-- 2) Schutz voller Karten heute: europe-4 darf noch nicht in der Liste stehen.
SELECT position('''europe-4''' in pg_get_functiondef('public.realm_full_guard()'::regprocedure)) > 0 AS europe4_schon_geschuetzt;
-- 3) Dörfer je Karte (Europa IV sollte unter 60 liegen, Europa V darf keine haben).
SELECT realm, count(*) AS doerfer FROM public.seeds GROUP BY realm ORDER BY realm;
-- 4) Naturwunder heute.
SELECT count(*) AS wonder_sites FROM public.wonder_sites;
