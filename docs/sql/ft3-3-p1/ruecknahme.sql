-- FT3-3 P1 – Rücknahme von Migration 0215. VORLAGE für eine eigene Migration mit eigener Freigabe, NICHT eingespielt.
-- Nur möglich, solange keine Karte einen Stichtag hat und keine Zeile gebucht ist; sonst Abbruch ohne Änderung.
-- Danach ist der Stand von vor 0215 wiederhergestellt (0215 ändert kein bestehendes Objekt).
DO $ruecknahme_0215$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  LOCK TABLE public.versorgung_tage IN ACCESS EXCLUSIVE MODE;
  IF EXISTS (SELECT 1 FROM public.versorgung_tage) THEN RAISE EXCEPTION 'Rücknahme 0215: es sind Versorgungstage gebucht. Nichts geändert'; END IF;
  IF public.versorgung_since(NULL) IS NOT NULL OR EXISTS (SELECT 1 FROM public.seeds s WHERE public.versorgung_since(s.realm) IS NOT NULL) THEN
    RAISE EXCEPTION 'Rücknahme 0215: eine Karte hat einen Stichtag. Nichts geändert';
  END IF;
  DROP FUNCTION public.versorgung_pruefung(uuid);
  DROP FUNCTION public.versorgung_book(uuid, jsonb, bigint, integer);
  DROP FUNCTION public.versorgung_zeile_fehler(jsonb, jsonb);
  DROP FUNCTION public.versorgung_since(text);
  DROP TABLE public.versorgung_tage;
  DROP FUNCTION public.versorgung_schreibschutz();
END $ruecknahme_0215$;
