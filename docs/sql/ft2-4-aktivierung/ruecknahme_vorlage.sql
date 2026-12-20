-- FT2-4 Stichtag – TECHNISCHE RÜCKNAHME VOR T (nicht im Journal; nur mit Stephans gesonderter Freigabe als eigene
-- Migration). __FT2_4_T__ durch denselben Stichtag wie in der Aktivierung ersetzen (beide Stellen).
-- Setzt ft2_4_since wieder auf NULL für jede Karte (Zustand nach 0211). Ändert keine Zeile. Zwingend zusammen mit dem Code:
-- src/game/ft2-4.ts FT2_4_SINCE = null – dann bietet der veröffentlichte Code Speicher 3 nicht an („Noch nicht erhältlich“),
-- Text und Mechanik bleiben gleich (beide aus).
-- NUR VOR T: mit Dörfern, die einen Besitzer haben, bricht das Skript ab, sobald T nicht mehr mindestens 15 Minuten in der
-- Zukunft liegt. Nach T keine automatische Rücknahme: ab T gekaufte Speicher 3 haben die +150 erhalten; eine Rücknahme
-- wäre eine eigene Produktentscheidung (docs/ft2-4.md „Rücknahme“).
DO $samenland_ft24_ruecknahme$
DECLARE
  t CONSTANT timestamptz := timestamptz '__FT2_4_T__';
  new_body CONSTANT text := $b$ SELECT CASE WHEN _realm IS NULL OR _realm = '' THEN NULL::timestamptz ELSE timestamptz '__FT2_4_T__' END $b$;
  old_body CONSTANT text := $b$ SELECT NULL::timestamptz $b$;
  body text; acl_before text; acl_after text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  SELECT p.prosrc, coalesce(p.proacl::text, '') INTO body, acl_before FROM pg_proc p WHERE p.oid = to_regprocedure('public.ft2_4_since(text)');
  IF body = old_body THEN RAISE NOTICE 'Rücknahme: kein Stichtag gesetzt – nichts getan'; RETURN; END IF;
  IF body IS DISTINCT FROM new_body THEN RAISE EXCEPTION 'Rücknahme: unerwarteter Rumpf von ft2_4_since – nichts geändert: %', body; END IF;
  IF clock_timestamp() > t - interval '15 minutes' AND EXISTS (SELECT 1 FROM public.seeds WHERE user_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Rücknahme: T ist erreicht oder zu nah – keine automatische Rücknahme nach T – nichts geändert';
  END IF;
  EXECUTE format('CREATE OR REPLACE FUNCTION public.ft2_4_since(_realm text) RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO %L AS %L', 'public', old_body);
  IF public.ft2_4_since('europe') IS NOT NULL OR public.ft2_4_since('lab') IS NOT NULL THEN RAISE EXCEPTION 'Rücknahme: ft2_4_since liefert noch ein Datum'; END IF;
  SELECT coalesce(p.proacl::text, '') INTO acl_after FROM pg_proc p WHERE p.oid = 'public.ft2_4_since(text)'::regprocedure;
  IF acl_after IS DISTINCT FROM acl_before THEN RAISE EXCEPTION 'Rücknahme: Rechte an ft2_4_since haben sich verändert'; END IF;
END $samenland_ft24_ruecknahme$;
