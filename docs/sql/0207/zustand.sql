-- FT2-1, Migration 0207 – lesende Zustandsprüfung (docs/ft2-1.md). Vor und nach dem Einspielen ausführen.
-- Ändert nichts (READ ONLY, endet mit ROLLBACK). Erwartung:
--   vorher : zustand = 'davor'   (ft2_1_since fehlt, Anker 1/1/2, Marken 0/0/0)
--   nachher: zustand = 'danach'  (ft2_1_since vorhanden, liefert NULL für jede Karte, Marken 1/1/2, nur service_role)
-- Jeder andere Wert ('abweichend') heißt: nicht einspielen bzw. Stephan vorlegen.
BEGIN TRANSACTION READ ONLY;
WITH a AS (
  SELECT $s$  NEW.cost := price; NEW.created_at := CASE WHEN current_setting('samenland.civic', true) = 'on'$s$ AS pg_a,
         'public.ft2_1_since('::text AS pg_m,
         $s$ AND item !~ '^[a-z]+[1-9]:r[1-9][0-9]*$'$s$ AS c_a,
         $s$'^title[1-3]$' AND cost = 0$s$ AS c_m
), d AS (
  SELECT pg_get_functiondef('public.purchase_guard()'::regprocedure) AS pg,
         pg_get_functiondef('public.quest_guard()'::regprocedure) AS qg,
         pg_get_functiondef('public.princely_task_met(uuid, text, timestamptz)'::regprocedure) AS pt,
         to_regprocedure('public.ft2_1_since(text)') AS fn
), z AS (
  SELECT fn IS NOT NULL AS hat_schalter,
    (length(pg) - length(replace(pg, pg_a, ''))) / length(pg_a) AS pg_anker,
    (length(pg) - length(replace(pg, pg_m, ''))) / length(pg_m) AS pg_marke,
    (length(qg) - length(replace(qg, c_a, ''))) / length(c_a) AS qg_anker,
    (length(qg) - length(replace(qg, c_m, ''))) / length(c_m) AS qg_marke,
    (length(pt) - length(replace(pt, c_a, ''))) / length(c_a) AS pt_anker,
    (length(pt) - length(replace(pt, c_m, ''))) / length(c_m) AS pt_marke,
    CASE WHEN fn IS NULL THEN NULL ELSE has_function_privilege('anon', fn, 'EXECUTE') OR has_function_privilege('authenticated', fn, 'EXECUTE') END AS client_darf,
    CASE WHEN fn IS NULL THEN NULL ELSE has_function_privilege('service_role', fn, 'EXECUTE') END AS server_darf
  FROM d, a
)
SELECT z.*,
  CASE WHEN NOT hat_schalter AND pg_anker = 1 AND pg_marke = 0 AND qg_anker = 1 AND qg_marke = 0 AND pt_anker = 2 AND pt_marke = 0 THEN 'davor'
       WHEN hat_schalter AND pg_anker = 1 AND pg_marke = 1 AND qg_anker = 1 AND qg_marke = 1 AND pt_anker = 2 AND pt_marke = 2
            AND NOT client_darf AND server_darf THEN 'danach'
       ELSE 'abweichend' END AS zustand
FROM z;
-- Stichtag je Karte (nur nach dem Einspielen; NULL = nicht gesetzt, FT2-1 aus)
-- (query_to_xml löst den Aufruf erst zur Laufzeit auf: vor dem Einspielen fehlt die Funktion, das Skript läuft trotzdem)
SELECT r AS karte, CASE WHEN to_regprocedure('public.ft2_1_since(text)') IS NULL THEN 'fehlt'
  ELSE coalesce((xpath('/row/s/text()', query_to_xml(format('SELECT public.ft2_1_since(%L)::text AS s', r), false, false, '')))[1]::text, 'NULL') END AS ft2_1_since
FROM (SELECT DISTINCT realm AS r FROM public.seeds) k ORDER BY 1;
-- Bestehende Zeilen (unverändert durch 0207): bezahlte Titel und Herbergsstufen
SELECT item, count(*) AS zeilen, sum(cost) AS kosten, min(cost) AS min_kosten FROM public.purchases
WHERE item IN ('title1','title2','title3','herberge2','herberge3') GROUP BY item ORDER BY item;
ROLLBACK;
