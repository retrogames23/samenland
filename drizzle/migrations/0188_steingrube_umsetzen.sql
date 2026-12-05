-- Migration 0188 in der Form EINER Anweisung (atomare Fassung).
--
-- Zwischen den beiden Textmarken der EXECUTE-Zeile steht die bisherige Fassung dieser Datei unverändert, Byte für Byte
-- (SHA-256 des eingebetteten Textes: ba156e20d79a4c7bece0bc26b151dead413bd8cda94e430b770310d7e41b5614).
-- Eine DO-Anweisung ist in PostgreSQL unteilbar: Jeder Fehler – auch ein Zeitlimit oder ein beendetes Backend – nimmt
-- alles zurück, was sie getan hat, unabhängig davon, ob das ausführende Werkzeug eine Transaktion öffnet. Der Block hat
-- bewusst keinen EXCEPTION-Teil: Fehler der eingebetteten Migration werden unverändert weitergegeben.
-- Diese Datei NICHT in mehrere Anweisungen teilen und keine Trennmarke des Migrationswerkzeugs einfügen.
-- Die Registrierung im Migrationsregister übernimmt das Werkzeug wie bei jeder Migration.
DO $samenland_0188_atomar$
DECLARE da integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  -- Wiederholung: schon eingespielt → nichts tun (die eingebettete Fassung prüft alle anderen Fälle selbst)
  IF public.move_price('steingrube') = 50 THEN
    RAISE NOTICE '0188: bereits eingespielt – nichts zu tun';
    RETURN;
  END IF;
  EXECUTE $samenland_0188_text$-- Steingrube umsetzbar machen (Entscheidung Stephan, 04.12.2026): Umsetzen für 50 Lübische Mark.
--
-- Bisher fehlte 'steingrube' in move_price (0118), also lehnte building_move_guard jede Umsetzung mit 'unknown item' ab.
-- Einen fachlichen Grund gab es nicht: Der Steinertrag hängt am Standort des Dorfes (village_sites), nicht am Platz der
-- Grube; sie hat keine Arbeitsplätze, Wohnungen, keinen Wohlstand und keine Steuer.
--
-- Geändert wird nur move_price: 'steingrube' kommt in die Gruppe zu 50 Mark. Alle anderen Preise bleiben, wie sie sind.
-- building_move_guard, Sperrfristen (7 Tage je Gebäude, 12 Stunden je Dorf), Reichweite und Kassenprüfung gelten für
-- die Steingrube wie für jedes andere Gebäude. Keine Datenänderung. Wiederholbar.
DO $do$
BEGIN
  -- Vorprüfung: die Funktion steht auf dem Stand von 0118 (oder diese Migration ist schon eingespielt)
  IF public.move_price('steingrube') IS NOT NULL AND public.move_price('steingrube') <> 50 THEN
    RAISE EXCEPTION '0188: move_price(steingrube) steht unerwartet auf %', public.move_price('steingrube');
  END IF;
  IF public.move_price('herbs') IS DISTINCT FROM 20 OR public.move_price('backhaus') IS DISTINCT FROM 50
     OR public.move_price('school') IS DISTINCT FROM 100 OR public.move_price('belfry1') IS DISTINCT FROM 150
     OR public.move_price('rank2') IS NOT NULL THEN
    RAISE EXCEPTION '0188: move_price entspricht nicht dem erwarteten Stand von 0118';
  END IF;
END $do$;

CREATE OR REPLACE FUNCTION public.move_price(_item text) RETURNS integer LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT CASE
    WHEN _item IN ('herbs','hunter','fisher','fireorder','woodcamp') THEN 20
    WHEN _item IN ('backhaus','herberge','granary','healer','badestube','firehouse','guard','dairy','library','bigstore','stonemason','smokehouse','steingrube') THEN 50
    WHEN _item IN ('beginen','school','markethall','guildhall','millrow','hammerworks','saltquay') THEN 100
    WHEN _item ~ '^(belfry|theater|cathedral|university|exchange|orangery|opera|harvest|guildtower|lighthouse)1$' THEN 150
    ELSE NULL END
$$;

DO $do$
BEGIN
  IF public.move_price('steingrube') IS DISTINCT FROM 50 OR public.move_price('herbs') IS DISTINCT FROM 20
     OR public.move_price('backhaus') IS DISTINCT FROM 50 OR public.move_price('school') IS DISTINCT FROM 100
     OR public.move_price('belfry1') IS DISTINCT FROM 150 OR public.move_price('rank2') IS NOT NULL THEN
    RAISE EXCEPTION '0188: Nachprüfung von move_price fehlgeschlagen';
  END IF;
END $do$;
$samenland_0188_text$;
  IF public.move_price('steingrube') IS DISTINCT FROM 50 THEN RAISE EXCEPTION '0188: Nachprüfung fehlgeschlagen'; END IF;
END $samenland_0188_atomar$;
