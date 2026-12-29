-- ENTWURF, außerhalb des Journals: nimmt Migration 0232 zurück, solange kein Rittersitz gebaut ist. Nur mit Stephans eigener Freigabe.
DO $ruecknahme_0232$
BEGIN
  PERFORM set_config('lock_timeout', '5s', true);
  IF to_regclass('public.ritter_sitze') IS NULL THEN
    RAISE EXCEPTION '0232: nicht eingespielt. Nichts geändert';
  END IF;
  LOCK TABLE public.ritter_sitze IN ACCESS EXCLUSIVE MODE;
  IF EXISTS (SELECT 1 FROM public.ritter_sitze) THEN
    RAISE EXCEPTION '0232: Es stehen Rittersitze. Nichts geändert';
  END IF;
  DROP TRIGGER sitz_guard ON public.building_moves;
  DROP TRIGGER sitz_guard ON public.civic_sites;
  DROP TRIGGER sitz_guard ON public.plantings;
  DROP TRIGGER sitz_guard ON public.purchases;
  DROP FUNCTION public.sitz_guard();
  DROP FUNCTION public.sitz_bauen(uuid, uuid, integer, integer, text, timestamptz);
  DROP FUNCTION public.sitz_belegt(text, integer, integer);
  DROP TABLE public.ritter_sitze;
END
$ruecknahme_0232$;
