-- Migration 0195 (Wächter für die Eingangsgrößen der Wirtschaftsrechnung) – 01 ZUSTAND. NUR LESEND.
-- Vor und nach dem Einspielen ausführbar.
-- Ergebnis 1 "stand":
--   davor       kein Wächter-Objekt vorhanden, economy_integrity_check() im Stand von 0189  -> 0195 kann eingespielt werden
--   danach      vier Funktionen, 47 Trigger auf 16 Tabellen, erweiterte Integritätsprüfung  -> 0195 ist eingespielt
--   abweichend  alles andere -> 0195 bricht ab und ändert nichts. Nicht einspielen, nichts reparieren, melden.
-- Ergebnis 2 "trigger":   jeder Trigger auf den 16 Tabellen mit vollständiger Definition und Schaltzustand.
-- Ergebnis 3 "umgehung":  Rollen des Spiels, die Trigger abschalten könnten. Erwartet: keine Zeile. Eine Zeile hier ist
--                         kein Hindernis für 0195, aber ein Befund: Die Wächter wären für diese Rolle umgehbar.
-- Ergebnis 4 "bestand":   Zeilenzahlen der 16 Tabellen, Eigentümer, und wer ein Dorf löschen darf (0195 ändert keine
--                         Zeile: vorher = nachher, soweit niemand spielt; danach darf keine der drei Rollen DELETE auf seeds).
-- Ergebnis 5 "integritaet": davor 9 Zeilen, danach 26 (dazu je Tabelle waechter_<tabelle> und waechter_umgehung);
--                         alle fehler = 0.
-- Ergebnis 6 "widerspruch": Zeilen, die den neuen Regeln schon heute widersprechen würden. Erwartet: überall 0.
-- Ergebnis 7 "loeschweg": die Funktionen, die Dörfer löschen. 0195 nimmt anon, authenticated und service_role das Recht
--                         DELETE auf seeds; die Funktionen löschen weiter, wenn sie SECURITY DEFINER sind und ihrem
--                         Eigentümer die Tabelle gehört (oder er Superuser ist). Erwartet: zwei Zeilen, beide 'ja'.
--                         Steht irgendwo 'PRÜFEN', 0195 NICHT einspielen: Dorfaufgabe oder Kontolöschung könnte danach scheitern.
BEGIN TRANSACTION READ ONLY;

WITH z AS (
  SELECT
    (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
       AND p.proname IN ('economy_input_immutable', 'economy_input_no_truncate', 'economy_input_delete_guard', 'economy_guard_check')) AS funktionen,
    (SELECT count(*) FROM pg_trigger t WHERE NOT t.tgisinternal AND t.tgname LIKE 'economy\_input\_%' AND t.tgenabled = 'O'
       AND t.tgrelid IN (SELECT k.oid FROM pg_class k WHERE k.relnamespace = 'public'::regnamespace AND k.relname IN ('seeds', 'purchases', 'charters', 'first_roads', 'tax_receipts', 'tax_cutover', 'encounters', 'building_moves', 'quest_claims', 'market_sales', 'wonder_finds', 'twin_works', 'gifts', 'referrals', 'village_visits', 'princely_tasks'))) AS trigger_aktiv,
    (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.economy_integrity_check()')) AS integritaet_md5,
    (SELECT position('public.economy_guard_check()' IN p.prosrc) > 0 FROM pg_proc p WHERE p.oid = to_regprocedure('public.economy_integrity_check()')) AS integritaet_erweitert
)
SELECT 'stand' AS art,
  CASE WHEN z.funktionen = 0 AND z.trigger_aktiv = 0 AND z.integritaet_md5 = 'ec13cb939a5132dcef9d9cf356478fd4' THEN 'davor'
       WHEN z.funktionen = 4 AND z.trigger_aktiv = 47 AND z.integritaet_erweitert THEN 'danach'
       ELSE 'abweichend' END AS stand,
  z.funktionen, z.trigger_aktiv, z.integritaet_md5, z.integritaet_erweitert,
  current_setting('server_version') AS postgres
FROM z;

SELECT 'trigger' AS art, t.tgrelid::regclass AS tabelle, t.tgname, t.tgenabled AS schaltzustand, pg_get_triggerdef(t.oid) AS definition
FROM pg_trigger t
WHERE NOT t.tgisinternal
  AND t.tgrelid IN (SELECT k.oid FROM pg_class k WHERE k.relnamespace = 'public'::regnamespace AND k.relname IN ('seeds', 'purchases', 'charters', 'first_roads', 'tax_receipts', 'tax_cutover', 'encounters', 'building_moves', 'quest_claims', 'market_sales', 'wonder_finds', 'twin_works', 'gifts', 'referrals', 'village_visits', 'princely_tasks'))
ORDER BY 2, 3;

SELECT 'umgehung' AS art, r.rolname, r.rolsuper AS superuser,
       has_parameter_privilege(r.oid, 'session_replication_role', 'SET') AS darf_trigger_abschalten,
       EXISTS (SELECT 1 FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relname IN ('seeds', 'purchases', 'charters', 'first_roads', 'tax_receipts', 'tax_cutover', 'encounters', 'building_moves', 'quest_claims', 'market_sales', 'wonder_finds', 'twin_works', 'gifts', 'referrals', 'village_visits', 'princely_tasks')
                AND pg_has_role(r.oid, c.relowner, 'MEMBER')) AS eigentuemer_einer_tabelle
FROM pg_roles r
WHERE r.rolname IN ('anon', 'authenticated', 'service_role', 'authenticator')
  AND (r.rolsuper OR has_parameter_privilege(r.oid, 'session_replication_role', 'SET')
       OR EXISTS (SELECT 1 FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relname IN ('seeds', 'purchases', 'charters', 'first_roads', 'tax_receipts', 'tax_cutover', 'encounters', 'building_moves', 'quest_claims', 'market_sales', 'wonder_finds', 'twin_works', 'gifts', 'referrals', 'village_visits', 'princely_tasks')
                   AND pg_has_role(r.oid, c.relowner, 'MEMBER')));

SELECT 'bestand' AS art, c.relname AS tabelle, pg_get_userbyid(c.relowner) AS eigentuemer,
       (xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM public.%I', c.relname), false, true, '')))[1]::text::bigint AS zeilen,
       CASE WHEN c.relname = 'seeds' THEN concat_ws(', ', CASE WHEN has_table_privilege('anon', c.oid, 'DELETE') THEN 'anon' END,
              CASE WHEN has_table_privilege('authenticated', c.oid, 'DELETE') THEN 'authenticated' END,
              CASE WHEN has_table_privilege('service_role', c.oid, 'DELETE') THEN 'service_role' END) END AS delete_recht_auf_seeds
FROM pg_class c
WHERE c.relnamespace = 'public'::regnamespace AND c.relname IN ('seeds', 'purchases', 'charters', 'first_roads', 'tax_receipts', 'tax_cutover', 'encounters', 'building_moves', 'quest_claims', 'market_sales', 'wonder_finds', 'twin_works', 'gifts', 'referrals', 'village_visits', 'princely_tasks')
ORDER BY 2;

SELECT 'integritaet' AS art, c.pruefung, c.fehler FROM public.economy_integrity_check() c;

SELECT 'widerspruch' AS art,
  (SELECT count(*) FROM public.gifts g WHERE g.from_seed IS NULL AND g.to_seed IS NULL) AS geschenke_ohne_beide_doerfer,
  (SELECT count(*) FROM public.referrals r WHERE r.referrer_seed IS NULL AND r.referee_seed IS NULL) AS praemien_ohne_beide_doerfer,
  (SELECT count(*) FROM public.seeds s WHERE s.user_id IS NULL) AS doerfer_ohne_besitzer_nur_zur_kenntnis,
  (SELECT count(*) FROM public.tax_cutover) AS zeilen_tax_cutover_erwartet_1;

ROLLBACK;

SELECT 'loeschweg' AS art, p.oid::regprocedure AS funktion, pg_get_userbyid(p.proowner) AS eigentuemer, p.prosecdef AS security_definer,
       CASE WHEN p.prosecdef AND (r.rolsuper OR p.proowner = (SELECT c.relowner FROM pg_class c WHERE c.oid = 'public.seeds'::regclass))
            THEN 'ja' ELSE 'PRÜFEN' END AS loescht_nach_0195_weiter
FROM pg_proc p JOIN pg_roles r ON r.oid = p.proowner
WHERE p.pronamespace = 'public'::regnamespace AND p.prosrc ~* 'delete\s+from\s+(only\s+)?(public\.)?seeds\M'
ORDER BY 2;
