-- P6, Migration 0182 – RÜCKNAHME. Kein Teil des Journals. NUR auf ausdrückliche Anweisung von Stephan ausführen und
-- NUR VOR dem Stichtag 03.12.2026 00:00 UTC: Sie setzt die drei Schalter der öffentlichen Karten auf den Platzhalter
-- zurück; lab bleibt, wie es ist. Nach dem Stichtag bricht sie ab – dann existieren Startvorräte und Buchungen, die
-- eine Rücknahme nicht mehr ungeschehen macht. Der Anwendungscode (ECONOMY_PUBLIC_SINCE) muss in diesem Fall ebenfalls
-- zurückgenommen und neu veröffentlicht werden.
BEGIN;
DO $do$
DECLARE ak_lab timestamptz := public.ankauf_since('lab');
BEGIN
  IF now() >= timestamptz '2026-12-03 00:00:00+00' THEN RAISE EXCEPTION 'Rücknahme 0182: Stichtag erreicht – nicht mehr zurücknehmen'; END IF;
  EXECUTE format($f$CREATE OR REPLACE FUNCTION public.ankauf_since(_realm text)
 RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO 'public'
AS $b$ SELECT CASE WHEN _realm = 'lab' THEN %L::timestamptz ELSE '2100-01-04 00:00:00+00'::timestamptz END $b$$f$, to_char(ak_lab AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS') || '+00');
END $do$;
CREATE OR REPLACE FUNCTION public.resources_since(_realm text)
 RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO 'public'
AS $function$ SELECT CASE WHEN _realm = 'lab' THEN '2026-11-23 00:00:00+00'::timestamptz
  ELSE '2100-01-04 00:00:00+00'::timestamptz END $function$;
CREATE OR REPLACE FUNCTION public.stift_since(_realm text) RETURNS timestamptz
 LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $$ SELECT CASE WHEN _realm = 'lab' THEN timestamptz '2026-11-28 00:00:00+00' ELSE timestamptz '2100-01-04 00:00:00+00' END $$;
COMMIT;
