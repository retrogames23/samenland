-- FT2-4 Stichtag, Migration 0213 – lesende Zustandsprüfung (vor und nach dem Lovable-Lauf, vor der Veröffentlichung des Codes).
-- code_soll = FT2_4_SINCE im Code dieses Stands (1797897600000 = 2026-12-22 00:00:00+00); passt = true heißt: Datenbank und Code
-- schalten im selben Augenblick. Erwartet nach dem Lauf: zustand = 'Stichtag 2026-12-22 00:00 UTC', mechanik_0211,
-- kaufsperre_0212 und passt = true. Vor dem Lauf: 'kein Stichtag', passt = false. Alles andere → nicht veröffentlichen.
-- Ändert nichts (READ ONLY, ROLLBACK). zustand:
--   'kein Stichtag'      ft2_4_since liefert NULL (0211 eingespielt, nicht aktiviert)
--   'Stichtag <T>'       jede Karte mit Namen liefert denselben UTC-Tagesbeginn T, ohne Karte NULL
--   'abweichend'         alles andere (Karten mit verschiedenen Werten, kein Tagesbeginn, Funktion fehlt) → anhalten, Stephan
-- mechanik_0211: resource_cap ist genau die Fassung aus 0211. kaufsperre_0212: purchase_guard verkauft Speicher 3 erst ab T. code_muss: den Wert, den src/game/ft2-4.ts FT2_4_SINCE im zu
-- veröffentlichenden Code tragen muss (ms seit 1970), damit Text und Mechanik denselben Zeitpunkt haben.
BEGIN TRANSACTION READ ONLY;
WITH k AS (SELECT DISTINCT realm AS r FROM public.seeds UNION SELECT 'lab' UNION SELECT 'europe'),
f AS (SELECT to_regprocedure('public.ft2_4_since(text)') AS fn),
v AS (
  SELECT r, CASE WHEN (SELECT fn FROM f) IS NULL THEN NULL
    ELSE (xpath('/row/s/text()', query_to_xml(format('SELECT public.ft2_4_since(%L)::timestamptz AS s', r), false, true, '')))[1]::text END AS s
  FROM k
), w AS (
  SELECT count(DISTINCT s) AS werte, count(*) FILTER (WHERE s IS NULL) AS leer, count(*) AS karten, min(s)::timestamptz AS t FROM v
)
SELECT w.*, (SELECT fn FROM f) IS NOT NULL AS hat_schalter,
  (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.resource_cap(uuid, text, timestamptz)')) = '2aafe8b68dc3928de125375cfa9d2d6b' AS mechanik_0211,
  position($s$IF NEW.item = 'granary3' AND NOT coalesce(now() >= public.ft2_4_since($s$ in pg_get_functiondef('public.purchase_guard()'::regprocedure)) > 0 AS kaufsperre_0212,
  CASE WHEN (SELECT fn FROM f) IS NULL THEN 'abweichend'
       WHEN leer = karten THEN 'kein Stichtag'
       WHEN leer = 0 AND werte = 1 AND t = date_trunc('day', t AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' THEN 'Stichtag ' || to_char(t AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC'
       ELSE 'abweichend' END AS zustand,
  CASE WHEN leer = 0 AND werte = 1 THEN (extract(epoch FROM t) * 1000)::bigint END AS code_muss,
  1797897600000::bigint AS code_soll,
  coalesce(CASE WHEN leer = 0 AND werte = 1 THEN (extract(epoch FROM t) * 1000)::bigint END = 1797897600000, false) AS passt,
  clock_timestamp() AS jetzt
FROM w;
ROLLBACK;
