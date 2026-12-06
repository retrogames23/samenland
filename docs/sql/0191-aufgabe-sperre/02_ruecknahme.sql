-- Migration 0191 (Dorfaufgaben nacheinander) – 02 RÜCKNAHME. SCHREIBT. Nur auf ausdrückliche Anweisung von Stephan.
-- EINE Anweisung, unteilbar. Entfernt aus abandon_village(uuid) und purge_user_data(uuid) genau die zwei von 0191
-- eingefügten Zeilen; sonst nichts. Wiederholbar: sind beide Funktionen schon im Stand davor, geschieht nichts.
-- Das Migrationsregister (drizzle.__drizzle_migrations) wird nicht angefasst.
DO $samenland_0191_ruecknahme$
DECLARE
  alt_abandon CONSTANT text := '3aa3da229510209f95dc32b508f7b496';
  alt_purge   CONSTANT text := 'a802db8f3116a11c2a5bef49b1b835e9';
  neu_abandon CONSTANT text := 'df878dbca9ff93e52005e56470666bc6';
  neu_purge   CONSTANT text := '8789098f0e18d424a78c782b6d6707da';
  sperre CONSTANT text := E'  -- 0191: Dorfaufgaben laufen nacheinander (gemeinsame Transaktionssperre vor der ersten Zeilensperre)\n  PERFORM pg_advisory_xact_lock(hashtextextended(''samenland.abandon'', 0));\n';
  ist_abandon text; ist_purge text; fn text; def text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  SELECT md5(p.prosrc) INTO ist_abandon FROM pg_catalog.pg_proc p WHERE p.oid = pg_catalog.to_regprocedure('public.abandon_village(uuid)');
  SELECT md5(p.prosrc) INTO ist_purge FROM pg_catalog.pg_proc p WHERE p.oid = pg_catalog.to_regprocedure('public.purge_user_data(uuid)');
  IF ist_abandon = alt_abandon AND ist_purge = alt_purge THEN
    RAISE NOTICE '0191-Rücknahme: beide Funktionen sind bereits im Stand davor – nichts zu tun';
    RETURN;
  END IF;
  IF ist_abandon IS DISTINCT FROM neu_abandon OR ist_purge IS DISTINCT FROM neu_purge THEN
    RAISE EXCEPTION '0191-Rücknahme: ABWEICHUNG – die Funktionen liegen weder beide im Stand danach noch beide im Stand davor vor (md5 abandon_village %, purge_user_data %). Nichts ausgeführt, melden', coalesce(ist_abandon, 'fehlt'), coalesce(ist_purge, 'fehlt');
  END IF;
  FOREACH fn IN ARRAY ARRAY['public.abandon_village(uuid)', 'public.purge_user_data(uuid)'] LOOP
    def := pg_catalog.pg_get_functiondef(fn::regprocedure);
    IF (length(def) - length(replace(def, sperre, ''))) / length(sperre) <> 1 THEN
      RAISE EXCEPTION '0191-Rücknahme: % – die eingefügten Zeilen nicht genau einmal gefunden', fn;
    END IF;
    EXECUTE replace(def, sperre, '');
  END LOOP;
  SELECT md5(p.prosrc) INTO ist_abandon FROM pg_catalog.pg_proc p WHERE p.oid = pg_catalog.to_regprocedure('public.abandon_village(uuid)');
  SELECT md5(p.prosrc) INTO ist_purge FROM pg_catalog.pg_proc p WHERE p.oid = pg_catalog.to_regprocedure('public.purge_user_data(uuid)');
  IF ist_abandon IS DISTINCT FROM alt_abandon OR ist_purge IS DISTINCT FROM alt_purge THEN
    RAISE EXCEPTION '0191-Rücknahme: Nachprüfung fehlgeschlagen (md5 abandon_village %, purge_user_data %)', ist_abandon, ist_purge;
  END IF;
END $samenland_0191_ruecknahme$;
