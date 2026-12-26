-- Migration 0223 – Rücknahme des Stichtags für `lab`. VORLAGE für eine eigene Migration mit eigener Freigabe, NICHT eingespielt.
-- Nur VOR dem Stichtag und nur, solange kein Versorgungstag gebucht ist; sonst Abbruch ohne Änderung. Danach ist kein Weg zurück
-- vorgesehen: Gebuchte Tage sind unveränderlich, ein gekoppeltes Dorf lässt sich nicht entkoppeln.
DO $ruecknahme_0223$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  LOCK TABLE public.versorgung_tage IN SHARE ROW EXCLUSIVE MODE;
  IF (SELECT btrim(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.versorgung_since(text)')) IS DISTINCT FROM $b$SELECT CASE WHEN _realm = 'lab' THEN timestamptz '2027-01-05 00:00:00+00' END$b$ THEN
    RAISE EXCEPTION 'Rücknahme 0223: versorgung_since steht nicht auf dem Stand von 0223. Nichts geändert';
  END IF;
  IF clock_timestamp() >= public.versorgung_since('lab') THEN RAISE EXCEPTION 'Rücknahme 0223: der Stichtag ist erreicht. Nichts geändert'; END IF;
  IF EXISTS (SELECT 1 FROM public.versorgung_tage) THEN RAISE EXCEPTION 'Rücknahme 0223: es sind Versorgungstage gebucht. Nichts geändert'; END IF;
  CREATE OR REPLACE FUNCTION public.versorgung_since(_realm text)
   RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO 'public'
  AS $fn$ SELECT NULL::timestamptz $fn$;
END $ruecknahme_0223$;
