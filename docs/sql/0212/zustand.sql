-- FT2-4 Kaufsperre, Migration 0212 – lesende Zustandsprüfung (docs/ft2-4.md). Vor und nach dem Einspielen ausführen.
-- Ändert nichts (READ ONLY, endet mit ROLLBACK). Erwartung:
--   vorher : zustand = 'davor'   (purchase_guard: FT2-1-Anker genau 1, Marke 'public.ft2_4_since(' 0; ft2_4_since vorhanden)
--   nachher: zustand = 'danach'  (Sperrblock unmittelbar vor dem FT2-1-Block, Anker 1, Marke 1; SECURITY DEFINER wie vorher)
-- Jeder andere Wert ('abweichend') heißt: nicht einspielen bzw. anhalten und Stephan vorlegen.
-- Zweite Abfrage: Käufe von Speicher 3 (vor dem Stichtag erwartet 0).
BEGIN TRANSACTION READ ONLY;
WITH a AS (
  SELECT $s$  -- FT2-1 (src/game/ft2-1.ts, 0207): from ft2_1_since(realm) the honorary titles cost nothing and Herberge steps 2/3 are retired
$s$::text AS anker, $s$  -- FT2-4 (src/game/ft2-4.ts, 0212): Speicher 3 is sold only from ft2_4_since(realm) - the instant from which resource_cap counts it
  IF NEW.item = 'granary3' AND NOT coalesce(now() >= public.ft2_4_since((SELECT s.realm FROM public.seeds s WHERE s.id = NEW.seed_id)), false) THEN
    RAISE EXCEPTION 'item not yet';
  END IF;
$s$::text AS block, 'public.ft2_4_since('::text AS marke
), d AS (
  SELECT pg_get_functiondef('public.purchase_guard()'::regprocedure) AS pg,
         (SELECT p.prosecdef FROM pg_proc p WHERE p.oid = 'public.purchase_guard()'::regprocedure) AS definer,
         to_regprocedure('public.ft2_4_since(text)') IS NOT NULL AS hat_schalter
), z AS (
  SELECT hat_schalter, definer,
    (length(pg) - length(replace(pg, anker, ''))) / length(anker) AS anker_n,
    (length(pg) - length(replace(pg, marke, ''))) / length(marke) AS marke_n,
    position(block || anker in pg) > 0 AS block_vor_ft2_1
  FROM d, a
)
SELECT z.*,
  CASE WHEN hat_schalter AND definer AND anker_n = 1 AND marke_n = 0 THEN 'davor'
       WHEN hat_schalter AND definer AND anker_n = 1 AND marke_n = 1 AND block_vor_ft2_1 THEN 'danach'
       ELSE 'abweichend' END AS zustand
FROM z;
SELECT count(*) AS speicher3_kaeufe, min(created_at) AS erster_kauf FROM public.purchases WHERE item = 'granary3';
ROLLBACK;
