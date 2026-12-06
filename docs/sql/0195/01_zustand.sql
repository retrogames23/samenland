-- Migration 0195 (Wächter für die Eingangsgrößen der Wirtschaftsrechnung) – 01 ZUSTAND. NUR LESEND.
-- Vor und nach dem Einspielen ausführbar.
-- Ergebnis 1 "stand":
--   davor       kein Wächter-Objekt vorhanden, economy_integrity_check() im Stand von 0189  -> 0195 kann eingespielt werden
--   danach      vier Funktionen, neun Trigger, erweiterte Integritätsprüfung                -> 0195 ist eingespielt
--   abweichend  alles andere -> 0195 bricht ab und ändert nichts. Nicht einspielen, nichts reparieren, melden.
-- Ergebnis 2 "trigger":   jeder Trigger auf den vier Tabellen mit vollständiger Definition und Schaltzustand.
-- Ergebnis 3 "umgehung":  Rollen des Spiels, die Trigger abschalten könnten. Erwartet: keine Zeile. Eine Zeile hier ist
--                         kein Hindernis für 0195, aber ein Befund: Die Wächter wären für diese Rolle umgehbar.
-- Ergebnis 4 "bestand":   Zeilenzahlen der vier Tabellen (0195 ändert keine Zeile: vorher = nachher, soweit niemand spielt).
-- Ergebnis 5 "integritaet": davor 9 Zeilen, danach 14 (dazu waechter_first_roads, _charters, _purchases, _seeds,
--                         _umgehung); alle fehler = 0.
BEGIN TRANSACTION READ ONLY;

WITH z AS (
  SELECT
    (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
       AND p.proname IN ('economy_input_immutable', 'economy_input_no_truncate', 'economy_input_delete_guard', 'economy_guard_check')) AS funktionen,
    (SELECT count(*) FROM pg_trigger t WHERE NOT t.tgisinternal AND t.tgname LIKE 'economy\_input\_%' AND t.tgenabled = 'O'
       AND t.tgrelid IN ('public.first_roads'::regclass, 'public.charters'::regclass, 'public.purchases'::regclass, 'public.seeds'::regclass)) AS trigger_aktiv,
    (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.economy_integrity_check()')) AS integritaet_md5,
    (SELECT position('public.economy_guard_check()' IN p.prosrc) > 0 FROM pg_proc p WHERE p.oid = to_regprocedure('public.economy_integrity_check()')) AS integritaet_erweitert
)
SELECT 'stand' AS art,
  CASE WHEN z.funktionen = 0 AND z.trigger_aktiv = 0 AND z.integritaet_md5 = 'ec13cb939a5132dcef9d9cf356478fd4' THEN 'davor'
       WHEN z.funktionen = 4 AND z.trigger_aktiv = 9 AND z.integritaet_erweitert THEN 'danach'
       ELSE 'abweichend' END AS stand,
  z.funktionen, z.trigger_aktiv, z.integritaet_md5, z.integritaet_erweitert,
  current_setting('server_version') AS postgres
FROM z;

SELECT 'trigger' AS art, t.tgrelid::regclass AS tabelle, t.tgname, t.tgenabled AS schaltzustand, pg_get_triggerdef(t.oid) AS definition
FROM pg_trigger t
WHERE NOT t.tgisinternal
  AND t.tgrelid IN ('public.first_roads'::regclass, 'public.charters'::regclass, 'public.purchases'::regclass, 'public.seeds'::regclass)
ORDER BY 2, 3;

SELECT 'umgehung' AS art, r.rolname, r.rolsuper AS superuser,
       has_parameter_privilege(r.oid, 'session_replication_role', 'SET') AS darf_trigger_abschalten,
       EXISTS (SELECT 1 FROM pg_class c WHERE c.oid IN ('public.first_roads'::regclass, 'public.charters'::regclass, 'public.purchases'::regclass, 'public.seeds'::regclass)
                AND pg_has_role(r.oid, c.relowner, 'MEMBER')) AS eigentuemer_einer_tabelle
FROM pg_roles r
WHERE r.rolname IN ('anon', 'authenticated', 'service_role', 'authenticator')
  AND (r.rolsuper OR has_parameter_privilege(r.oid, 'session_replication_role', 'SET')
       OR EXISTS (SELECT 1 FROM pg_class c WHERE c.oid IN ('public.first_roads'::regclass, 'public.charters'::regclass, 'public.purchases'::regclass, 'public.seeds'::regclass)
                   AND pg_has_role(r.oid, c.relowner, 'MEMBER')));

SELECT 'bestand' AS art,
  (SELECT count(*) FROM public.seeds) AS seeds, (SELECT count(*) FROM public.purchases) AS purchases,
  (SELECT count(*) FROM public.charters) AS charters, (SELECT count(*) FROM public.first_roads) AS first_roads,
  (SELECT string_agg(c.relname || ': ' || pg_get_userbyid(c.relowner), ', ' ORDER BY c.relname) FROM pg_class c
    WHERE c.oid IN ('public.first_roads'::regclass, 'public.charters'::regclass, 'public.purchases'::regclass, 'public.seeds'::regclass)) AS eigentuemer;

SELECT 'integritaet' AS art, c.pruefung, c.fehler FROM public.economy_integrity_check() c;

ROLLBACK;
