-- Rücknahme von 0239. Kein Teil des Journals, nur mit eigener Freigabe. Löscht das am Konto gespeicherte Gedächtnis aller Spieler;
-- die Kopien in den Browsern bleiben, und der Code läuft ohne die Tabelle weiter wie vorher.
DO $ruecknahme_0239$
BEGIN
  PERFORM set_config('lock_timeout', '5s', true);
  DROP FUNCTION public.stroll_memory_keep(jsonb, integer);
  DROP TABLE public.stroll_memory;
END
$ruecknahme_0239$;
