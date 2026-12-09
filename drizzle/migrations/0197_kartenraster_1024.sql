-- 0197 Kartenraster 1024 – Repository-Nachtrag der vier Koordinaten-Constraints (Entscheidung Stephan 06.12.2026).
-- Spiegel: src/game/world.ts (MAP = 1024). Test: src/lib/kartenraster-0197.pg.test.ts. Prüfpaket: docs/sql/0197.
-- Notizen: docs/kartenraster-0197.md. Register der Produktionsabweichungen: docs/produktionsabweichungen.md.
--
-- Die Karte ist 1024 × 1024 Felder groß. Die Migrationen 0000 und 0001 haben seeds.x/y und plantings.x/y auf 0 … 511
-- begrenzt; die Produktion trägt seit der Vergrößerung der Karte (zwischen 27.10. und 01.11.2026, außerhalb des
-- Journals) die Grenzen 0 … 1023. Diese Migration bringt jede Datenbank auf genau den Produktionsstand:
--
--   seeds_x_check      CHECK (((x >= 0) AND (x < 1024)))
--   seeds_y_check      CHECK (((y >= 0) AND (y < 1024)))
--   plantings_x_check  CHECK (((x >= 0) AND (x < 1024)))
--   plantings_y_check  CHECK (((y >= 0) AND (y < 1024)))
--
-- Je Constraint:
--   schon im Zielzustand (Produktion)  -> nichts. Die Tabelle wird nur gelesen: das Auslesen der Definition hält die
--                                         schwächste Sperre (ACCESS SHARE, wie jede Abfrage) – kein Schreiber wartet.
--   alter Zustand 0 … 511 (Neuaufbau)   -> Constraint ersetzt. Erweitert nur: jede bisher gültige Zeile bleibt gültig.
--   irgendetwas anderes                 -> Abbruch, BEVOR irgendein Constraint geändert ist (auch kein anderer).
-- Wartet die Migration länger als 5 Sekunden auf eine Sperre (fremde Strukturänderung an seeds/plantings), bricht sie
-- ohne Änderung ab und kann wiederholt werden.
-- Erneutes Ausführen ändert nichts. Keine Zeile, kein Recht, kein Trigger, keine Funktion und kein anderes Constraint
-- wird berührt. Rücknahme: nicht vorgesehen – in der Produktion ändert die Migration nichts, und die alten Grenzen
-- wären mit dem Spiel nicht vereinbar.
DO $do$
DECLARE
  r record; k record; n integer; ist text; alt text; ziel text;
  aendern text[] := '{}'; ersetzt integer := 0; schon integer := 0; lt text;
BEGIN
  lt := current_setting('lock_timeout');
  PERFORM set_config('lock_timeout', '5s', true);

  -- 1) Alle vier prüfen. Erst wenn jeder einzelne bekannt ist, wird etwas geändert.
  FOR r IN SELECT * FROM (VALUES ('seeds', 'x'), ('seeds', 'y'), ('plantings', 'x'), ('plantings', 'y')) v(tab, col) LOOP
    alt  := format('CHECK (((%1$s >= 0) AND (%1$s <= 511)))', r.col);
    ziel := format('CHECK (((%1$s >= 0) AND (%1$s < 1024)))', r.col);
    IF to_regclass(format('public.%I', r.tab)) IS NULL THEN
      RAISE EXCEPTION '0197: Tabelle public.% fehlt – nichts geändert', r.tab; END IF;
    SELECT count(*) INTO n FROM pg_constraint c
     WHERE c.conrelid = format('public.%I', r.tab)::regclass AND c.conname = format('%s_%s_check', r.tab, r.col);
    IF n <> 1 THEN
      RAISE EXCEPTION '0197: Constraint %_%_check fehlt – nichts geändert', r.tab, r.col; END IF;
    SELECT c.contype, c.convalidated, c.condeferrable, c.connoinherit, pg_get_constraintdef(c.oid) AS def,
           (SELECT array_agg(a.attname::text ORDER BY a.attname) FROM pg_attribute a WHERE a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)) AS spalten
      INTO k FROM pg_constraint c
     WHERE c.conrelid = format('public.%I', r.tab)::regclass AND c.conname = format('%s_%s_check', r.tab, r.col);
    ist := k.def;
    IF k.contype <> 'c' OR NOT k.convalidated OR k.condeferrable OR k.connoinherit OR k.spalten IS DISTINCT FROM ARRAY[r.col]
       OR ist NOT IN (alt, ziel) THEN
      RAISE EXCEPTION '0197: Constraint %_%_check hat eine unbekannte Definition – nichts geändert: %', r.tab, r.col, ist; END IF;
    IF ist = alt THEN aendern := aendern || format('%s.%s', r.tab, r.col); ELSE schon := schon + 1; END IF;
  END LOOP;

  -- 2) Nur die Constraints im alten Zustand ersetzen (Entfernen und Anlegen je in EINER Anweisung: nie ohne Grenze).
  IF cardinality(aendern) > 0 THEN
    FOR r IN SELECT split_part(e, '.', 1) AS tab, split_part(e, '.', 2) AS col FROM unnest(aendern) e LOOP
      EXECUTE format('ALTER TABLE public.%1$I DROP CONSTRAINT %2$I, ADD CONSTRAINT %2$I CHECK (%3$I >= 0 AND %3$I < 1024)',
                     r.tab, format('%s_%s_check', r.tab, r.col), r.col);
      ersetzt := ersetzt + 1;
    END LOOP;
  END IF;

  -- 3) Nachprüfung in derselben Transaktion: alle vier genau im Zielzustand.
  SELECT count(*) INTO n FROM (VALUES ('seeds', 'x'), ('seeds', 'y'), ('plantings', 'x'), ('plantings', 'y')) v(tab, col)
    JOIN pg_constraint c ON c.conrelid = format('public.%I', v.tab)::regclass AND c.conname = format('%s_%s_check', v.tab, v.col)
   WHERE c.contype = 'c' AND c.convalidated AND pg_get_constraintdef(c.oid) = format('CHECK (((%1$s >= 0) AND (%1$s < 1024)))', v.col);
  IF n <> 4 THEN RAISE EXCEPTION '0197: Nachprüfung – % von 4 Constraints im Zielzustand', n; END IF;
  PERFORM set_config('lock_timeout', lt, true);
  RAISE NOTICE '0197: % Constraint(s) ersetzt, % bereits im Zielzustand', ersetzt, schon;
END $do$;
