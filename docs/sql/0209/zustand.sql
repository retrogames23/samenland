-- FT2-1 Stichtag, Migration 0209 – lesende Zustandsprüfung (vorher/nachher). Ändert nichts (READ ONLY, ROLLBACK).
-- Erwartung: vorher zustand = 'kein Stichtag' (Rumpf aus 0207, NULL für jede Karte);
--            nachher zustand = 'Stichtag 2026-12-21' (jede Karte mit Namen liefert 2026-12-21 00:00 UTC, ohne Karte NULL).
-- 'abweichend' heißt: anhalten und Stephan vorlegen.
BEGIN TRANSACTION READ ONLY;
SELECT p.prosrc AS rumpf,
  CASE WHEN p.prosrc = $b$ SELECT NULL::timestamptz $b$ THEN 'kein Stichtag'
       WHEN p.prosrc = $b$ SELECT CASE WHEN _realm IS NULL OR _realm = '' THEN NULL::timestamptz ELSE timestamptz '2026-12-21 00:00:00+00' END $b$ THEN 'Stichtag 2026-12-21'
       ELSE 'abweichend' END AS zustand,
  has_function_privilege('anon', p.oid, 'EXECUTE') OR has_function_privilege('authenticated', p.oid, 'EXECUTE') AS client_darf,
  has_function_privilege('service_role', p.oid, 'EXECUTE') AS server_darf,
  clock_timestamp() AS jetzt
FROM pg_proc p WHERE p.oid = to_regprocedure('public.ft2_1_since(text)');
-- je Karte mit Dörfern (über query_to_xml, damit das Skript auch ohne die Funktion läuft)
SELECT r AS karte, count(*) FILTER (WHERE user_id IS NOT NULL) AS doerfer_mit_besitzer,
  CASE WHEN to_regprocedure('public.ft2_1_since(text)') IS NULL THEN 'fehlt'
       ELSE coalesce((xpath('/row/s/text()', query_to_xml(format('SELECT public.ft2_1_since(%L)::text AS s', r), false, false, '')))[1]::text, 'NULL') END AS ft2_1_since
FROM (SELECT realm AS r, user_id FROM public.seeds) k GROUP BY r ORDER BY 1;
-- Kontrolle nach T: Titelkäufe ab T (Kosten 0) und abgelehnte Herberge-Käufe gibt es nur als fehlende Zeilen
SELECT item, count(*) FILTER (WHERE created_at <  timestamptz '2026-12-21 00:00:00+00') AS vor_t,
             count(*) FILTER (WHERE created_at >= timestamptz '2026-12-21 00:00:00+00') AS ab_t,
             count(*) FILTER (WHERE created_at >= timestamptz '2026-12-21 00:00:00+00' AND cost <> 0 AND item LIKE 'title%') AS titel_ab_t_mit_kosten
FROM public.purchases WHERE item IN ('title1','title2','title3','herberge2','herberge3') GROUP BY item ORDER BY item;
ROLLBACK;
