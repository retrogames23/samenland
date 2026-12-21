-- FT3-3 E9 Bestandsdörfer – Stufe 1: Umfang und Verteilung (docs/ft3-3-e9-bestandspruefung.md). NUR LESEN.
-- Ändert nichts (READ ONLY, endet mit ROLLBACK). Liefert nur Zählungen und Kennzahlen je Karte, keine Spielernamen,
-- keine Konten, keine Zeilen einzelner Dörfer. Bezugszeitpunkt :stichtag ist ein Platzhalter (hier now()); vor der
-- Ausführung durch den geplanten Aktivierungsstichtag ersetzen, sobald Stephan ihn festlegt.
-- Bevölkerung = population der letzten Steuerquittung bis zum Bezugszeitpunkt (Haushaltsgrößen, resident-tax.ts) –
-- eine Näherung für die E9-Esser (Roster mit Gesinde, Waisen); die genaue Zahl liefert Stufe 2.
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
-- Umfang der Eingaben, die Stufe 2 je Karte exportieren würde (Zeilenzahlen, keine Inhalte)
WITH r AS (SELECT id, coalesce(realm, '') AS realm FROM public.seeds)
SELECT r.realm, count(DISTINCT r.id) AS seeds,
  (SELECT count(*) FROM public.purchases x JOIN r y ON y.id = x.seed_id WHERE y.realm = r.realm) AS purchases,
  (SELECT count(*) FROM public.encounters x JOIN r y ON y.id = x.seed_id WHERE y.realm = r.realm) AS encounters,
  (SELECT count(*) FROM public.first_roads x JOIN r y ON y.id = x.seed_id WHERE y.realm = r.realm) AS roads
FROM r GROUP BY r.realm ORDER BY r.realm;
ROLLBACK;
