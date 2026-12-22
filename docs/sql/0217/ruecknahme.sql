-- FT2-3 (Migration 0217) – TECHNISCHE RÜCKNAHME VOR DER ERSTEN UMSTELLUNG (Asien, 2027-01-03 15:00 UTC). Nicht im Journal; nur mit
-- Stephans gesonderter Freigabe als eigene Migration, zusammen mit src/game/ft2-3.ts FT2_3_DAY = null.
-- Stellt market_guard genau auf die Fassung aus 0114 zurück und entfernt ft2_3_since. Ändert keine Zeile.
-- Mit Besitzer-Dörfern verweigert sie sich ab 15 Minuten vor der ersten Umstellung (2027-01-03 14:45 UTC). Danach keine
-- Rücknahme: der Rückwechsel auf den UTC-Tag könnte selbst einen zweiten Verkauf am selben Ortstag öffnen (docs/ft2-3.md).
DO $samenland_0217_ruecknahme$
DECLARE
  erste CONSTANT timestamptz := timestamptz '2027-01-03 15:00:00+00';
  since_body CONSTANT text := $b$ SELECT CASE WHEN _realm IS NULL OR _realm = '' THEN NULL::date ELSE DATE '2027-01-04' END $b$;
  guard_alt CONSTANT text := 'decd54299569358de468af967a63a708';
  guard_neu CONSTANT text := '0b5ce710b4a8d392e389cd9ff6cd3509';
  dekl_alt CONSTANT text := $s$DECLARE r text; tz text;
$s$;
  dekl_neu CONSTANT text := $s$DECLARE r text; tz text; lokal date;
$s$;
  tag_alt CONSTANT text := $s$  NEW.day := (now() AT TIME ZONE 'utc')::date;
$s$;
  tag_neu CONSTANT text := $s$  -- FT2-3 (src/game/ft2-3.ts, 0217): from the map's own midnight on ft2_3_since(realm) the booking day is the map's calendar day
  lokal := (now() AT TIME ZONE tz)::date;
  NEW.day := CASE WHEN lokal >= public.ft2_3_since(r) THEN lokal ELSE (now() AT TIME ZONE 'utc')::date END;
$s$;
  g oid := to_regprocedure('public.market_guard()'); f oid := to_regprocedure('public.ft2_3_since(text)');
  rumpf text; vorher text; nachher text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  SELECT p.prosrc, concat_ws('|', p.proowner, p.prosecdef, p.proconfig::text, p.provolatile, coalesce(p.proacl::text, '')) INTO rumpf, vorher FROM pg_proc p WHERE p.oid = g;
  IF f IS NULL AND md5(rumpf) = guard_alt THEN RAISE NOTICE '0217-Rücknahme: nicht eingespielt – nichts getan'; RETURN; END IF;
  IF f IS NULL OR md5(rumpf) IS DISTINCT FROM guard_neu OR (SELECT p.prosrc FROM pg_proc p WHERE p.oid = f) IS DISTINCT FROM since_body THEN
    RAISE EXCEPTION '0217-Rücknahme: unerwarteter Ausgangszustand – nichts geändert';
  END IF;
  IF clock_timestamp() > erste - interval '15 minutes' AND EXISTS (SELECT 1 FROM public.seeds WHERE user_id IS NOT NULL) THEN
    RAISE EXCEPTION '0217-Rücknahme: die erste Umstellung ist erreicht oder zu nah – nichts geändert';
  END IF;
  EXECUTE replace(replace(pg_get_functiondef(g), dekl_neu, dekl_alt), tag_neu, tag_alt);
  DROP FUNCTION public.ft2_3_since(text);
  SELECT p.prosrc, concat_ws('|', p.proowner, p.prosecdef, p.proconfig::text, p.provolatile, coalesce(p.proacl::text, '')) INTO rumpf, nachher FROM pg_proc p WHERE p.oid = g;
  IF md5(rumpf) <> guard_alt OR nachher IS DISTINCT FROM vorher THEN RAISE EXCEPTION '0217-Rücknahme: market_guard nicht wie aus 0114'; END IF;
END $samenland_0217_ruecknahme$;
