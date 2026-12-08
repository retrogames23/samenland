-- Migration 0191: Dorfaufgaben laufen nacheinander (gemeinsame Transaktionssperre). EINE Anweisung (wie seit 0188).
--
-- Fehler im Bestand: Geben zwei Spieler benachbarter Dörfer im selben Augenblick auf, hält jede Aufgabe Zeilen (z. B.
-- den Besuch beim Nachbarn), die die Fremdschlüssel-Folgen der anderen brauchen. PostgreSQL erkennt die Verklemmung
-- (40P01) und bricht eine der beiden Aufgaben ab (bekannt seit PR #117, dort bewusst nicht gehärtet).
--
-- Änderung: abandon_village(uuid) und purge_user_data(uuid) nehmen EINE gemeinsame Transaktionssperre, bevor sie die
-- erste Zeile sperren – abandon_village nach der Eigentumsprüfung (die nur liest), purge_user_data als erste Anweisung.
-- Sonst ändert sich an beiden Funktionen nichts: eingefügt wird je genau eine Kommentarzeile und eine PERFORM-Zeile,
-- Eigentümer, Rechte, SECURITY DEFINER und search_path bleiben (CREATE OR REPLACE). Keine Datenänderung, keine
-- Spielregel, keine Geldbuchung. Die Sperre nimmt sonst niemand; sie endet mit der Transaktion.
--
-- Eine DO-Anweisung ist unteilbar: Jeder Fehler nimmt alles zurück, auch ohne umgebende Transaktion. Kein
-- EXCEPTION-Teil. Diese Datei NICHT teilen und keine Trennmarke des Migrationswerkzeugs einfügen.
--
-- Wiederholungsschutz: Als eingespielt gilt die Migration nur, wenn BEIDE Funktionen den neuen Rumpf haben (md5).
-- Ausgeführt wird sie nur, wenn BEIDE den erwarteten alten Rumpf haben. Jeder andere Stand (auch: eine alt, eine neu):
-- Abbruch, nichts ausgeführt. Zustand jederzeit lesend prüfbar: docs/sql/0191-aufgabe-sperre/01_zustand.sql.
DO $samenland_0191_atomar$
DECLARE
  alt_abandon CONSTANT text := '3aa3da229510209f95dc32b508f7b496';
  alt_purge   CONSTANT text := 'a802db8f3116a11c2a5bef49b1b835e9';
  neu_abandon CONSTANT text := 'df878dbca9ff93e52005e56470666bc6';
  neu_purge   CONSTANT text := '8789098f0e18d424a78c782b6d6707da';
  sperre CONSTANT text := E'  -- 0191: Dorfaufgaben laufen nacheinander (gemeinsame Transaktionssperre vor der ersten Zeilensperre)\n  PERFORM pg_advisory_xact_lock(hashtextextended(''samenland.abandon'', 0));\n';
  anker_abandon CONSTANT text := E'    RAISE EXCEPTION ''not your village'';\n  END IF;\n';
  anker_purge CONSTANT text := E'DECLARE _seed uuid;\nBEGIN\n';
  ist_abandon text; ist_purge text; def text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  SELECT md5(p.prosrc) INTO ist_abandon FROM pg_catalog.pg_proc p WHERE p.oid = pg_catalog.to_regprocedure('public.abandon_village(uuid)');
  SELECT md5(p.prosrc) INTO ist_purge FROM pg_catalog.pg_proc p WHERE p.oid = pg_catalog.to_regprocedure('public.purge_user_data(uuid)');
  IF ist_abandon = neu_abandon AND ist_purge = neu_purge THEN
    RAISE NOTICE '0191: bereits vollständig eingespielt (beide Funktionen haben den neuen Rumpf) – nichts zu tun';
    RETURN;
  END IF;
  IF ist_abandon IS DISTINCT FROM alt_abandon OR ist_purge IS DISTINCT FROM alt_purge THEN
    RAISE EXCEPTION '0191: ABWEICHUNG – abandon_village/purge_user_data liegen weder beide im Stand davor noch beide im Stand danach vor (md5 abandon_village %, purge_user_data %; erwartet davor % und %, danach % und %). Nichts ausgeführt, nichts reparieren, melden',
      coalesce(ist_abandon, 'fehlt'), coalesce(ist_purge, 'fehlt'), alt_abandon, alt_purge, neu_abandon, neu_purge;
  END IF;

  def := pg_catalog.pg_get_functiondef('public.abandon_village(uuid)'::regprocedure);
  IF (length(def) - length(replace(def, anker_abandon, ''))) / length(anker_abandon) <> 1 THEN
    RAISE EXCEPTION '0191: abandon_village – Einfügestelle nicht genau einmal gefunden';
  END IF;
  EXECUTE replace(def, anker_abandon, anker_abandon || sperre);

  def := pg_catalog.pg_get_functiondef('public.purge_user_data(uuid)'::regprocedure);
  IF (length(def) - length(replace(def, anker_purge, ''))) / length(anker_purge) <> 1 THEN
    RAISE EXCEPTION '0191: purge_user_data – Einfügestelle nicht genau einmal gefunden';
  END IF;
  EXECUTE replace(def, anker_purge, anker_purge || sperre);

  SELECT md5(p.prosrc) INTO ist_abandon FROM pg_catalog.pg_proc p WHERE p.oid = pg_catalog.to_regprocedure('public.abandon_village(uuid)');
  SELECT md5(p.prosrc) INTO ist_purge FROM pg_catalog.pg_proc p WHERE p.oid = pg_catalog.to_regprocedure('public.purge_user_data(uuid)');
  IF ist_abandon IS DISTINCT FROM neu_abandon OR ist_purge IS DISTINCT FROM neu_purge THEN
    RAISE EXCEPTION '0191: Nachprüfung fehlgeschlagen (md5 abandon_village %, purge_user_data %; erwartet % und %)', ist_abandon, ist_purge, neu_abandon, neu_purge;
  END IF;
END $samenland_0191_atomar$;
