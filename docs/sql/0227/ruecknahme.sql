-- Migration 0227 – Rücknahme des öffentlichen Stichtags auf den Stand von 0223 (`lab` behält seinen). VORLAGE für eine eigene Migration mit
-- eigener Freigabe, NICHT eingespielt. Nur VOR dem 09.01.2027, 00:00 UTC; danach Abbruch ohne Änderung und kein Weg zurück: Gebuchte Tage
-- sind unveränderlich, ein gekoppeltes Dorf lässt sich nicht entkoppeln. Nachgeholte Steuertage bleiben; sie sind dieselben wie beim Besuch.
DO $ruecknahme_0227$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  LOCK TABLE public.versorgung_tage IN SHARE ROW EXCLUSIVE MODE;
  IF (SELECT btrim(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.versorgung_since(text)')) IS DISTINCT FROM $b$SELECT CASE WHEN _realm = 'lab' THEN timestamptz '2027-01-05 00:00:00+00' WHEN _realm IN ('us-west', 'us-west-2', 'us-east', 'us-east-2', 'europe', 'europe-2', 'europe-3', 'europe-4', 'europe-5', 'asia', 'asia-2') THEN timestamptz '2027-01-09 00:00:00+00' END$b$ THEN
    RAISE EXCEPTION 'Rücknahme 0227: versorgung_since steht nicht auf dem Stand von 0227. Nichts geändert';
  END IF;
  IF clock_timestamp() >= public.versorgung_since('europe') THEN RAISE EXCEPTION 'Rücknahme 0227: der Stichtag ist erreicht. Nichts geändert'; END IF;
  IF EXISTS (SELECT 1 FROM public.versorgung_tage t JOIN public.seeds s ON s.id = t.seed_id WHERE s.realm <> 'lab') THEN RAISE EXCEPTION 'Rücknahme 0227: ein öffentliches Dorf hat schon einen Versorgungstag. Nichts geändert'; END IF;
  CREATE OR REPLACE FUNCTION public.versorgung_since(_realm text)
   RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO 'public'
  AS $fn$ SELECT CASE WHEN _realm = 'lab' THEN timestamptz '2027-01-05 00:00:00+00' END $fn$;
END $ruecknahme_0227$;
