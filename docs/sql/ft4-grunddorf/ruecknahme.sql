-- Rücknahme zur Vorlage (docs/ft4-e1-grunddorf.md). Nur solange kein Tag nach Regelfassung 3 gebucht ist: Danach braucht der Server die
-- Funktion, um weiterzubuchen, und gebuchte Tage werden nie geändert.
DO $r$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  IF EXISTS (SELECT 1 FROM public.versorgung_tage WHERE regel = 3 OR beleg ? 'grund') THEN RAISE EXCEPTION 'grunddorf: Es sind Tage nach Regelfassung 3 gebucht. Keine Rücknahme'; END IF;
  DROP FUNCTION IF EXISTS public.grunddorfstand(uuid);
END
$r$;
