-- Steingrube umsetzbar machen (Entscheidung Stephan, 04.12.2026): Umsetzen für 50 Lübische Mark.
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
