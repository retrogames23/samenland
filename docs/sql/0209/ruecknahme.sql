-- FT2-1 Stichtag – TECHNISCHE RÜCKNAHME VOR T (nicht im Journal; nur mit Stephans gesonderter Freigabe als eigene Migration).
-- Setzt ft2_1_since wieder auf NULL für jede Karte (Zustand nach 0207). Ändert keine Zeile. Zwingend zusammen mit dem Code:
-- src/game/ft2-1.ts FT2_1_SINCE = null (sonst zeigt die Oberfläche kostenlose Titel an).
-- NUR VOR T: In einer Datenbank mit Dörfern, die einen Besitzer haben (Produktion), bricht das Skript ab, sobald T nicht mehr
-- mindestens 15 Minuten in der Zukunft liegt. Nach T gibt es KEINE automatische Rücknahme – eine Rücknahme würde kostenlose
-- Titel wieder kostenpflichtig machen und Herberge 2/3 erneut freigeben; das ist eine eigene Produktentscheidung
-- (docs/ft2-1.md, Abschnitt „Nach T“).
DO $samenland_ft21_ruecknahme$
DECLARE
  new_body CONSTANT text := $b$ SELECT CASE WHEN _realm IS NULL OR _realm = '' THEN NULL::timestamptz ELSE timestamptz '2026-12-21 00:00:00+00' END $b$;
  old_body CONSTANT text := $b$ SELECT NULL::timestamptz $b$;
  body text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  SELECT p.prosrc INTO body FROM pg_proc p WHERE p.oid = to_regprocedure('public.ft2_1_since(text)');
  IF body = old_body THEN RAISE NOTICE 'Rücknahme: kein Stichtag gesetzt – nichts getan'; RETURN; END IF;
  IF body IS DISTINCT FROM new_body THEN RAISE EXCEPTION 'Rücknahme: unerwarteter Rumpf von ft2_1_since – nichts geändert: %', body; END IF;
  IF clock_timestamp() > timestamptz '2026-12-21 00:00:00+00' - interval '15 minutes' AND EXISTS (SELECT 1 FROM public.seeds WHERE user_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Rücknahme: T ist erreicht oder zu nah – keine automatische Rücknahme nach T (eigene Produktentscheidung) – nichts geändert';
  END IF;
  EXECUTE format('CREATE OR REPLACE FUNCTION public.ft2_1_since(_realm text) RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO %L AS %L', 'public', old_body);
  IF public.ft2_1_since('europe') IS NOT NULL OR public.ft2_1_since('lab') IS NOT NULL THEN RAISE EXCEPTION 'Rücknahme: ft2_1_since liefert noch ein Datum'; END IF;
  IF has_function_privilege('anon', 'public.ft2_1_since(text)', 'EXECUTE') OR has_function_privilege('authenticated', 'public.ft2_1_since(text)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.ft2_1_since(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Rücknahme: Rechte an ft2_1_since haben sich verändert';
  END IF;
END $samenland_ft21_ruecknahme$;
