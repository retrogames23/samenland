-- Migration 0197 (Kartenraster 1024) – 01 ZUSTAND. NUR LESEND. Vor und nach dem Einspielen ausführbar.
-- Ergebnis 1 – je Constraint eine Zeile, Spalte "stand":
--   ziel       Definition wie in der Produktion erwartet (0 … 1023)      -> 0197 tut nichts
--   alt        Definition aus 0000/0001 (0 … 511)                        -> 0197 ersetzt das Constraint
--   unbekannt  irgendetwas anderes (auch: fehlt, NOT VALID)              -> 0197 bricht ab und ändert NICHTS.
--              Nichts einspielen, nichts von Hand reparieren, melden.
-- Erwartung in der Produktion, vorher UND nachher: viermal "ziel", Spalte "aktion_0197" viermal "nichts";
-- die Objektkennung (Spalte "oid") ist vorher und nachher dieselbe – das Constraint wurde nicht neu angelegt.
-- Ergebnis 2 – Belegung der Tabellen: Zeilenzahl, Zeilen jenseits von 511 und größte Koordinate (nur Zahlen).
BEGIN TRANSACTION READ ONLY;

WITH soll(tab, col) AS (VALUES ('seeds', 'x'), ('seeds', 'y'), ('plantings', 'x'), ('plantings', 'y')),
lage AS (
  SELECT s.tab, s.col, c.oid, c.contype, c.convalidated, c.condeferrable, c.connoinherit, pg_get_constraintdef(c.oid) AS def,
         format('CHECK (((%1$s >= 0) AND (%1$s <= 511)))', s.col) AS alt,
         format('CHECK (((%1$s >= 0) AND (%1$s < 1024)))', s.col) AS ziel,
         (SELECT array_agg(a.attname::text ORDER BY a.attname) FROM pg_attribute a WHERE a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)) AS spalten
    FROM soll s
    LEFT JOIN pg_class t ON t.relname = s.tab AND t.relnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
    LEFT JOIN pg_constraint c ON c.conrelid = t.oid AND c.conname = s.tab || '_' || s.col || '_check'
), bewertet AS (
  SELECT l.*, CASE WHEN l.oid IS NULL THEN 'unbekannt'
                   WHEN l.contype <> 'c' OR NOT l.convalidated OR l.condeferrable OR l.connoinherit OR l.spalten IS DISTINCT FROM ARRAY[l.col] THEN 'unbekannt'
                   WHEN l.def = l.ziel THEN 'ziel' WHEN l.def = l.alt THEN 'alt' ELSE 'unbekannt' END AS stand
    FROM lage l
)
SELECT b.tab || '_' || b.col || '_check' AS constraint_name, b.stand,
       CASE WHEN EXISTS (SELECT 1 FROM bewertet x WHERE x.stand = 'unbekannt') THEN 'ABBRUCH (nichts wird geändert)'
            WHEN b.stand = 'ziel' THEN 'nichts' ELSE 'ersetzen' END AS aktion_0197,
       b.oid, coalesce(b.def, '(fehlt)') AS definition
  FROM bewertet b ORDER BY 1;

SELECT 'seeds' AS tabelle, count(*) AS zeilen, count(*) FILTER (WHERE x > 511 OR y > 511) AS jenseits_511,
       count(*) FILTER (WHERE x < 0 OR y < 0 OR x > 1023 OR y > 1023) AS ausserhalb_0_1023, max(x) AS max_x, max(y) AS max_y FROM public.seeds
UNION ALL
SELECT 'plantings', count(*), count(*) FILTER (WHERE x > 511 OR y > 511),
       count(*) FILTER (WHERE x < 0 OR y < 0 OR x > 1023 OR y > 1023), max(x), max(y) FROM public.plantings
ORDER BY 1;

ROLLBACK;
