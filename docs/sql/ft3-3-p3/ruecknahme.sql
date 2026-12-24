-- FT3-3 P3 – Rücknahme von Migration 0219. VORLAGE für eine eigene Migration mit eigener Freigabe, NICHT eingespielt.
-- Nur solange keine Karte einen Stichtag hat: danach bricht der Kassenabgleich seine Versorgungsbuchung mit einem protokollierten Fehler ab.
-- Eine Rücknahme von 0215 (docs/sql/ft3-3-p1/ruecknahme.sql) kommt erst nach dieser.
DO $ruecknahme_0219$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  IF public.versorgung_since(NULL) IS NOT NULL OR EXISTS (SELECT 1 FROM public.seeds s WHERE public.versorgung_since(s.realm) IS NOT NULL) THEN
    RAISE EXCEPTION 'Rücknahme 0219: eine Karte hat einen Stichtag. Nichts geändert';
  END IF;
  DROP FUNCTION public.versorgungsstand(uuid);
END $ruecknahme_0219$;
