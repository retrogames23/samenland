-- FT2-4, Migration 0211 – lesende Zustandsprüfung (docs/ft2-4.md). Vor und nach dem Einspielen ausführen.
-- Ändert nichts (READ ONLY, endet mit ROLLBACK). Erwartung:
--   vorher : zustand = 'davor'   (ft2_4_since fehlt, resource_cap-Rumpf genau der aus 0155, md5 cbad185e313de87059ffae92ca3cd095)
--   nachher: zustand = 'danach'  (ft2_4_since mit NULL-Rumpf, resource_cap-Rumpf genau der aus 0211, md5 2aafe8b68dc3928de125375cfa9d2d6b,
--                                 anon/authenticated/service_role dürfen ft2_4_since ausführen)
-- Jeder andere Wert ('abweichend') heißt: nicht einspielen bzw. anhalten und Stephan vorlegen.
-- Nur für 0211 selbst: nach der Aktivierung (Stichtag gesetzt) meldet dieses Skript 'abweichend' – dann gilt
-- docs/sql/ft2-4-aktivierung/zustand_aktivierung.sql.
-- Die zweite Abfrage zählt die Käufe der drei Speicherstufen (FT2-4 wirkt nur für granary3; erwartet 0 Käufer).
BEGIN TRANSACTION READ ONLY;
WITH d AS (
  SELECT to_regprocedure('public.ft2_4_since(text)') AS fn,
         (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'ft2_4_since') AS fn_anzahl,
         (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'resource_cap') AS cap_anzahl,
         (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.resource_cap(uuid, text, timestamptz)')) AS cap_md5
), z AS (
  SELECT fn IS NOT NULL AS hat_schalter, fn_anzahl, cap_anzahl, cap_md5,
    CASE WHEN fn IS NULL THEN NULL ELSE (SELECT p.prosrc FROM pg_proc p WHERE p.oid = fn) END AS schalter_rumpf,
    CASE WHEN fn IS NULL THEN NULL ELSE has_function_privilege('anon', fn, 'EXECUTE') AND has_function_privilege('authenticated', fn, 'EXECUTE') END AS client_darf,
    CASE WHEN fn IS NULL THEN NULL ELSE has_function_privilege('service_role', fn, 'EXECUTE') END AS server_darf
  FROM d
)
SELECT z.*,
  CASE WHEN NOT hat_schalter AND fn_anzahl = 0 AND cap_anzahl = 1 AND cap_md5 = 'cbad185e313de87059ffae92ca3cd095' THEN 'davor'
       WHEN hat_schalter AND fn_anzahl = 1 AND cap_anzahl = 1 AND cap_md5 = '2aafe8b68dc3928de125375cfa9d2d6b'
            AND schalter_rumpf = $b$ SELECT NULL::timestamptz $b$ AND client_darf AND server_darf THEN 'danach'
       ELSE 'abweichend' END AS zustand,
  clock_timestamp() AS jetzt
FROM z;
SELECT item, count(*) AS kaeufe, count(DISTINCT seed_id) AS doerfer FROM public.purchases
WHERE item IN ('granary', 'granary2', 'granary3') GROUP BY item ORDER BY item;
ROLLBACK;
