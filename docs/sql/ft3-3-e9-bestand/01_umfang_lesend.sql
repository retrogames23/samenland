-- FT3-3 E9 Bestandsdörfer – Stufe 1: Umfang und Verteilung (docs/ft3-3-e9-bestandspruefung.md). NUR LESEN.
-- Ändert nichts (READ ONLY, endet mit ROLLBACK). Liefert nur Zählungen und Kennzahlen je Karte, keine Spielernamen,
-- keine Konten, keine Zeilen einzelner Dörfer. Bezugszeitpunkt :stichtag ist ein Platzhalter (hier now()); vor der
-- Ausführung durch den geplanten Aktivierungsstichtag ersetzen, sobald Stephan ihn festlegt.
-- Bevölkerung = population der letzten Steuerquittung bis zum Bezugszeitpunkt (Haushaltsgrößen, resident-tax.ts) –
-- eine Näherung für die E9-Esser (Roster mit Gesinde, Waisen); die genaue Zahl liefert Stufe 2.
-- Zwei Abfragen. Zeigt ein Werkzeug nur ein Ergebnis je Aufruf, jede einzeln in BEGIN TRANSACTION READ ONLY; … ROLLBACK; ausführen.
BEGIN TRANSACTION READ ONLY;
WITH p AS (SELECT now() AS stichtag),
d AS (
  SELECT s.id, coalesce(s.realm, '') AS realm,
         floor(extract(epoch FROM (p.stichtag - s.created_at)) / 86400)::int AS alter_tage,
         (SELECT t.population FROM public.tax_receipts t
           WHERE t.seed_id = s.id AND t.assessed_at <= p.stichtag ORDER BY t.day DESC LIMIT 1) AS bevoelkerung
  FROM public.seeds s, p
  WHERE s.created_at < p.stichtag
),
k AS (
  SELECT realm,
    CASE WHEN alter_tage < 30 THEN '1: unter 30 Tage' WHEN alter_tage < 90 THEN '2: 30–89 Tage'
         WHEN alter_tage < 180 THEN '3: 90–179 Tage' WHEN alter_tage < 365 THEN '4: 180–364 Tage' ELSE '5: ab 365 Tage' END AS altersklasse,
    CASE WHEN bevoelkerung IS NULL THEN '0: ohne Quittung' WHEN bevoelkerung < 50 THEN '1: klein (unter 50)'
         WHEN bevoelkerung < 300 THEN '2: mittel (50–299)' WHEN bevoelkerung < 1000 THEN '3: groß (300–999)'
         ELSE '4: sehr groß (ab 1000)' END AS groessenklasse,
    alter_tage, bevoelkerung
  FROM d
)
SELECT realm, altersklasse, groessenklasse, count(*) AS doerfer,
       min(bevoelkerung) AS bev_min,
       percentile_disc(0.5) WITHIN GROUP (ORDER BY bevoelkerung) AS bev_median,
       max(bevoelkerung) AS bev_max, sum(bevoelkerung) AS bev_summe,
       min(alter_tage) AS alter_min, max(alter_tage) AS alter_max
FROM k GROUP BY 1, 2, 3 ORDER BY 1, 2, 3;
-- Umfang des Exports aus Stufe 2: je Karte eine Zeile für jeden der 13 exportierten Datensätze und eine Zeile
-- „gesamt“. Filter und Felder sind dieselben wie in 02_export_lesend.sql (bei Änderungen dort hier mitändern).
--   zeilen          genaue Zeilenzahl
--   stichprobe      Zahl der gemessenen Zeilen (höchstens 20 je Dorf und Datensatz, beliebige Auswahl)
--   byte_mittel/max Länge einer Zeile als JSON-Text in Byte, über die Stichprobe
--   schaetzung_kb   zeilen × (byte_mittel + 2 Byte Trennzeichen) / 1000
--   obere_kb        dasselbe mit byte_max (vorsichtige Schätzung, keine garantierte Obergrenze)
-- Gemessen wird nur die Textlänge der Stichprobe; ausgegeben werden Zahlen, keine Inhalte.
WITH d AS (SELECT id, realm FROM public.seeds),
z AS (
  SELECT 1 AS nr, 'seeds' AS datensatz, d.realm, count(*) AS zeilen FROM public.seeds x JOIN d ON d.id = x.id GROUP BY d.realm
  UNION ALL
  SELECT 2, 'purchases', d.realm, count(*) FROM public.purchases x JOIN d ON d.id = x.seed_id GROUP BY d.realm
  UNION ALL
  SELECT 3, 'blessings', d.realm, count(*) FROM public.blessings x JOIN d ON d.id = x.seed_id GROUP BY d.realm
  UNION ALL
  SELECT 4, 'charters', d.realm, count(*) FROM public.charters x JOIN d ON d.id = x.seed_id GROUP BY d.realm
  UNION ALL
  SELECT 5, 'encounters', d.realm, count(*) FROM public.encounters x JOIN d ON d.id = x.seed_id GROUP BY d.realm
  UNION ALL
  SELECT 6, 'first_roads', d.realm, count(*) FROM public.first_roads x JOIN d ON d.id = x.seed_id GROUP BY d.realm
  UNION ALL
  SELECT 7, 'twin_votes', d.realm, count(*) FROM public.twin_votes x JOIN d ON d.id = x.seed_id GROUP BY d.realm
  UNION ALL
  SELECT 8, 'twin_works', d.realm, count(*) FROM public.twin_works x JOIN d ON d.id = x.seed_id GROUP BY d.realm
  UNION ALL
  SELECT 9, 'gifts', d.realm, count(*) FROM public.gifts x JOIN d ON d.id = x.to_seed GROUP BY d.realm
  UNION ALL
  SELECT 10, 'civic_sites', x.realm, count(*) FROM public.civic_sites x GROUP BY x.realm
  UNION ALL
  SELECT 11, 'road_archive', d.realm, count(*) FROM public.road_archive x JOIN d ON d.id = x.seed_id GROUP BY d.realm
  UNION ALL
  SELECT 12, 'village_world_rev', d.realm, count(*) FROM public.village_world_rev x JOIN d ON d.id = x.seed_id GROUP BY d.realm
  UNION ALL
  SELECT 13, 'tax_receipts', d.realm, count(*) FROM public.tax_receipts x JOIN d ON d.id = x.seed_id GROUP BY d.realm
),
b AS (
  SELECT 1 AS nr, d.realm, y.b AS byte FROM d, LATERAL (SELECT octet_length(json_build_object('id', x.id, 'x', x.x, 'y', x.y, 'realm', x.realm, 'created_at', x.created_at, 'hat_spieler', x.user_id IS NOT NULL)::text) AS b FROM public.seeds x WHERE x.id = d.id LIMIT 20) y
  UNION ALL
  SELECT 2, d.realm, y.b FROM d, LATERAL (SELECT octet_length(json_build_object('id', x.id, 'seed_id', x.seed_id, 'item', x.item, 'created_at', x.created_at, 'x', x.x, 'y', x.y)::text) AS b FROM public.purchases x WHERE x.seed_id = d.id LIMIT 20) y
  UNION ALL
  SELECT 3, d.realm, y.b FROM d, LATERAL (SELECT octet_length(json_build_object('id', x.id, 'seed_id', x.seed_id, 'created_at', x.created_at)::text) AS b FROM public.blessings x WHERE x.seed_id = d.id LIMIT 20) y
  UNION ALL
  SELECT 4, d.realm, y.b FROM d, LATERAL (SELECT octet_length(json_build_object('id', x.id, 'seed_id', x.seed_id, 'path', x.path, 'created_at', x.created_at)::text) AS b FROM public.charters x WHERE x.seed_id = d.id LIMIT 20) y
  UNION ALL
  SELECT 5, d.realm, y.b FROM d, LATERAL (SELECT octet_length(json_build_object('id', x.id, 'seed_id', x.seed_id, 'event', x.event, 'choice', x.choice, 'cost', x.cost, 'created_at', x.created_at, 'request_id', x.request_id)::text) AS b FROM public.encounters x WHERE x.seed_id = d.id LIMIT 20) y
  UNION ALL
  SELECT 6, d.realm, y.b FROM d, LATERAL (SELECT octet_length(json_build_object('id', x.id, 'seed_id', x.seed_id, 'target_id', x.target_id, 'created_at', x.created_at)::text) AS b FROM public.first_roads x WHERE x.seed_id = d.id LIMIT 20) y
  UNION ALL
  SELECT 7, d.realm, y.b FROM d, LATERAL (SELECT octet_length(json_build_object('id', x.id, 'seed_id', x.seed_id, 'partner_id', x.partner_id, 'pact', x.pact, 'created_at', x.created_at)::text) AS b FROM public.twin_votes x WHERE x.seed_id = d.id LIMIT 20) y
  UNION ALL
  SELECT 8, d.realm, y.b FROM d, LATERAL (SELECT octet_length(json_build_object('id', x.id, 'seed_id', x.seed_id, 'partner_id', x.partner_id, 'work', x.work, 'cost', x.cost, 'created_at', x.created_at)::text) AS b FROM public.twin_works x WHERE x.seed_id = d.id LIMIT 20) y
  UNION ALL
  SELECT 9, d.realm, y.b FROM d, LATERAL (SELECT octet_length(json_build_object('id', x.id, 'from_seed', x.from_seed, 'to_seed', x.to_seed, 'kind', x.kind, 'created_at', x.created_at)::text) AS b FROM public.gifts x WHERE x.to_seed = d.id LIMIT 20) y
  UNION ALL
  SELECT 10, d.realm, y.b FROM d, LATERAL (SELECT octet_length(json_build_object('seed_id', x.seed_id, 'chain', x.chain, 'x', x.x, 'y', x.y, 'created_at', x.created_at, 'stage', x.stage, 'build_from', x.build_from, 'build_until', x.build_until)::text) AS b FROM public.civic_sites x WHERE x.seed_id = d.id AND x.realm = d.realm LIMIT 20) y
  UNION ALL
  SELECT 11, d.realm, y.b FROM d, LATERAL (SELECT octet_length(json_build_object('seed_id', x.seed_id, 'done_at', x.done_at, 'ended_at', x.ended_at)::text) AS b FROM public.road_archive x WHERE x.seed_id = d.id LIMIT 20) y
  UNION ALL
  SELECT 12, d.realm, y.b FROM d, LATERAL (SELECT octet_length(json_build_object('seed_id', x.seed_id, 'rev', x.rev)::text) AS b FROM public.village_world_rev x WHERE x.seed_id = d.id LIMIT 20) y
  UNION ALL
  SELECT 13, d.realm, y.b FROM d, LATERAL (SELECT octet_length(json_build_object('seed_id', x.seed_id, 'day', x.day, 'population', x.population, 'assessed_at', x.assessed_at)::text) AS b FROM public.tax_receipts x WHERE x.seed_id = d.id LIMIT 20) y
),
m AS (SELECT nr, realm, count(*) AS stichprobe, avg(byte) AS mittel, max(byte) AS hoechst FROM b GROUP BY nr, realm),
namen(nr, datensatz) AS (VALUES (1, 'seeds'), (2, 'purchases'), (3, 'blessings'), (4, 'charters'), (5, 'encounters'), (6, 'first_roads'), (7, 'twin_votes'), (8, 'twin_works'), (9, 'gifts'), (10, 'civic_sites'), (11, 'road_archive'), (12, 'village_world_rev'), (13, 'tax_receipts')),
e AS (
  SELECT k.realm, n.nr, n.datensatz, coalesce(z.zeilen, 0) AS zeilen, coalesce(m.stichprobe, 0) AS stichprobe, m.mittel, m.hoechst,
         coalesce(z.zeilen * (m.mittel + 2), 0) AS byte_geschaetzt, coalesce(z.zeilen * (m.hoechst + 2), 0) AS byte_oben
  FROM (SELECT DISTINCT realm FROM d) k CROSS JOIN namen n
  LEFT JOIN z ON z.nr = n.nr AND z.realm = k.realm
  LEFT JOIN m ON m.nr = n.nr AND m.realm = k.realm
)
SELECT realm, CASE WHEN grouping(nr) = 1 THEN 'gesamt' ELSE min(datensatz) END AS datensatz,
       sum(zeilen) AS zeilen, sum(stichprobe) AS stichprobe,
       CASE WHEN grouping(nr) = 0 THEN round(min(mittel), 1) END AS byte_mittel,
       CASE WHEN grouping(nr) = 0 THEN min(hoechst) END AS byte_max,
       round(sum(byte_geschaetzt) / 1000, 1) AS schaetzung_kb, round(sum(byte_oben) / 1000, 1) AS obere_kb
FROM e GROUP BY GROUPING SETS ((realm, nr), (realm)) ORDER BY realm, grouping(nr), nr;
ROLLBACK;
