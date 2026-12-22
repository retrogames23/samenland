-- FT2-3 – lesende Nachprüfung NACH der Umstellung aller Karten (frühestens 2027-01-04 08:00 UTC). Ändert nichts (READ ONLY, ROLLBACK).
-- Je Zeitzone: verkaeufe_neu = Verkäufe ab dem 04.01.2027 Ortszeit; doppelt, tag_falsch und lohn_falsch müssen 0 sein.
-- Keine Dorfnamen, IDs oder Koordinaten. verkaeufe_neu = 0 heißt: noch kein Verkauf, für diese Zeitzone nicht belegt.
BEGIN TRANSACTION READ ONLY;
WITH m AS (
  SELECT z.tz, m.seed_id, m.day, m.small, m.reward, (m.created_at AT TIME ZONE z.tz)::date AS ortstag
  FROM public.market_sales m JOIN public.seeds s ON s.id = m.seed_id
  CROSS JOIN LATERAL (SELECT CASE regexp_replace(s.realm, '-[0-9]+$', '') WHEN 'us-west' THEN 'America/Los_Angeles' WHEN 'us-east' THEN 'America/New_York' WHEN 'asia' THEN 'Asia/Tokyo' ELSE 'Europe/Berlin' END AS tz) z
), n AS (SELECT *, count(*) OVER (PARTITION BY seed_id, ortstag) AS je_tag FROM m WHERE ortstag >= DATE '2027-01-04')
SELECT t.tz, count(n.seed_id) AS verkaeufe_neu,
  count(DISTINCT (n.seed_id, n.ortstag)) FILTER (WHERE n.je_tag > 1) AS doppelt,
  count(*) FILTER (WHERE n.day <> n.ortstag) AS tag_falsch,
  count(*) FILTER (WHERE n.reward <> CASE WHEN n.small THEN 6 WHEN extract(dow FROM n.ortstag) = 6 THEN 20 ELSE 15 END) AS lohn_falsch
FROM (VALUES ('Asia/Tokyo'), ('Europe/Berlin'), ('America/New_York'), ('America/Los_Angeles')) t(tz) LEFT JOIN n ON n.tz = t.tz GROUP BY t.tz ORDER BY t.tz;
ROLLBACK;
