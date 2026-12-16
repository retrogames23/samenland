-- Europa V (0202/0203) – Nachher-Prüfung. Nur lesend.
-- 1) europe-5 ist erlaubt.
SELECT position('''europe-5''' in pg_get_constraintdef(oid)) > 0 AS europe5_erlaubt FROM pg_constraint WHERE conname = 'seeds_realm_check';
-- 2) europe-4 wird ab 60 Dörfern geschützt, europe-5 nicht (letzte Karte der Kette).
SELECT position('''europe-4''' in pg_get_functiondef('public.realm_full_guard()'::regprocedure)) > 0 AS europe4_geschuetzt,
       position('''europe-5''' in pg_get_functiondef('public.realm_full_guard()'::regprocedure)) = 0 AS europe5_offen;
-- 3) Dörfer je Karte unverändert (kein Dorf wurde angelegt oder verschoben).
SELECT realm, count(*) AS doerfer FROM public.seeds GROUP BY realm ORDER BY realm;
-- 4) Naturwunder: höchstens 81 mehr als vorher (bereits vorhandene Schlüssel werden übersprungen).
SELECT count(*) AS wonder_sites FROM public.wonder_sites;
-- 5) Die Wirtschaftsschalter gelten für die neue Karte wie für jede öffentliche Karte.
SELECT public.resources_since('europe-5') = public.resources_since('europe-4') AS rohstoffe_gleich,
       public.stift_since('europe-5') = public.stift_since('europe-4') AS stiftungen_gleich,
       public.encounter_pack_since('europe-5') = public.encounter_pack_since('europe-4') AS begegnungen_gleich;
