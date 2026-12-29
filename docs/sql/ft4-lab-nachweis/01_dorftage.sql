-- FT4 E1 – Nachweis der gekoppelten Dorftage auf der Testkarte `lab`. NUR LESEND. Ab 06.01.2027 (erster gekoppelter Tag vollendet).
-- Eine Abfrage, ein Ergebnis: je Zeile Prüfung, Ist, Soll, ok. Nennt kein Dorf. ok = NULL sind Angaben ohne Sollwert.
-- Alle ok = true heißt: Der Ablauf stimmt in der Produktion. Das ist keine Abnahme von FT4 (docs/ft4-e1-lab.md, Abschnitt 7).
-- Mit Schonfrist (0225, seit 0228 45 Tage): Ein jüngeres Dorf ist erst nach ihrem Ende fällig, frühestens an Tag 46. Dörfer, die am Stichtag älter sind, prüft die Abfrage wie zuvor.
-- Ausführen als Rolle mit Leserecht auf versorgung_tage und Ausführungsrecht auf versorgung_pruefung (Lovable: postgres).
BEGIN TRANSACTION READ ONLY;
SET LOCAL search_path TO public;
WITH schalter AS (SELECT public.versorgung_since('lab') AS ab),
dorf AS ( -- erster Versorgungstag = der am Stichtag laufende Dorftag, frühestens Tag 46 (Schonfrist; ersterTag in versorgungstag.ts); Tagesende wie in 0215
  SELECT s.id, s.g, floor(extract(epoch FROM greatest(w.ab, (CASE WHEN extract(day FROM s.ende) > CASE extract(month FROM s.ende) WHEN 9 THEN 15 WHEN 10 THEN 10 ELSE 31 END
           THEN date_trunc('month', s.ende) + interval '1 month' ELSE s.ende END) AT TIME ZONE 'UTC') - s.g) / 86400)::int + 1 AS erster
    FROM (SELECT q.*, date_trunc('milliseconds', q.created_at) AS g, (date_trunc('milliseconds', q.created_at) + interval '1080 hours') AT TIME ZONE 'UTC' AS ende FROM public.seeds q) s, schalter w WHERE s.realm = 'lab' AND s.user_id IS NOT NULL AND w.ab IS NOT NULL),
soll AS ( -- jeder Dorftag, der seit mindestens zwei Stunden vollendet ist (der Zeitplan läuft alle 15 Minuten)
  SELECT d.id, t.tag FROM dorf d, LATERAL generate_series(d.erster, floor(extract(epoch FROM now() - interval '2 hours' - d.g) / 86400)::int) AS t(tag)),
tage AS (SELECT t.* FROM public.versorgung_tage t JOIN dorf d ON d.id = t.seed_id),
zuzug AS (SELECT t.seed_id, t.tag, t.ungedeckt, (t.beleg #>> '{zuzug,haushalte}')::int AS haushalte,
                 lag((t.beleg #>> '{zuzug,haushalte}')::int) OVER (PARTITION BY t.seed_id ORDER BY t.tag) AS vorher FROM tage t WHERE t.beleg ? 'zuzug'),
steuer AS (SELECT r.seed_id, r.day, r.population, r.households, (SELECT z.haushalte FROM zuzug z WHERE z.seed_id = r.seed_id AND z.tag <= r.day ORDER BY z.tag DESC LIMIT 1) AS zugelassen
             FROM public.tax_receipts r JOIN dorf d ON d.id = r.seed_id AND r.day >= d.erster),
p(nr, pruefung, ist, soll) AS (
  SELECT 1, 'Stichtag lab', coalesce((SELECT to_char(ab AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') FROM schalter), 'keiner'), '2027-01-05 00:00'
  UNION ALL SELECT 2, 'andere Karten mit Stichtag', (SELECT count(DISTINCT s.realm) FROM public.seeds s WHERE s.realm <> 'lab' AND public.versorgung_since(s.realm) IS NOT NULL)::text, '0'
  UNION ALL SELECT 3, 'Versorgungszeilen anderer Karten oder von Dörfern ohne Besitzer', (SELECT count(*) FROM public.versorgung_tage t WHERE NOT EXISTS (SELECT 1 FROM dorf d WHERE d.id = t.seed_id))::text, '0'
  UNION ALL SELECT 4, 'fällige Versorgungstage, die fehlen', (SELECT count(*) FROM soll s WHERE NOT EXISTS (SELECT 1 FROM tage t WHERE t.seed_id = s.id AND t.tag = s.tag AND t.art = 'tag'))::text, '0'
  UNION ALL SELECT 5, 'fällige Steuertage, die fehlen', (SELECT count(*) FROM soll s WHERE NOT EXISTS (SELECT 1 FROM steuer r WHERE r.seed_id = s.id AND r.day = s.tag))::text, '0'
  UNION ALL SELECT 6, 'Dörfer mit gebuchten Tagen ohne passenden Anfangsbestand', (SELECT count(*) FROM dorf d WHERE EXISTS (SELECT 1 FROM tage t WHERE t.seed_id = d.id)
                      AND NOT EXISTS (SELECT 1 FROM tage t WHERE t.seed_id = d.id AND t.art = 'start' AND t.tag = d.erster - 1))::text, '0'
  UNION ALL SELECT 7, 'Zeilen mit anderer Regelfassung als 2', (SELECT count(*) FROM tage t WHERE t.regel <> 2)::text, '0'
  UNION ALL SELECT 8, 'Tage nur mit Versorgung oder nur mit Steuer', ((SELECT count(*) FROM tage t WHERE t.art = 'tag' AND NOT EXISTS (SELECT 1 FROM steuer r WHERE r.seed_id = t.seed_id AND r.day = t.tag))
                      + (SELECT count(*) FROM steuer r WHERE NOT EXISTS (SELECT 1 FROM tage t WHERE t.seed_id = r.seed_id AND t.tag = r.day AND t.art = 'tag')))::text, '0'
  UNION ALL SELECT 9, 'Tage mit anderer Einwohnerzahl als die Steuer', (SELECT count(*) FROM tage t JOIN steuer r ON r.seed_id = t.seed_id AND r.day = t.tag WHERE t.art = 'tag' AND r.population IS DISTINCT FROM (t.beleg ->> 'bewohner')::numeric)::text, '0'
  UNION ALL SELECT 10, 'Steuertage ohne Zulassung oder mit mehr Haushalten als zugelassen', (SELECT count(*) FROM steuer r WHERE r.zugelassen IS NULL OR r.households > r.zugelassen)::text, '0'
  UNION ALL SELECT 11, 'zusätzlicher Zuzug an einem Mangeltag', (SELECT count(*) FROM zuzug z WHERE z.ungedeckt > 0 AND z.haushalte > z.vorher)::text, '0'
  UNION ALL SELECT 12, 'sinkende Zulassung (Verdrängung)', (SELECT count(*) FROM zuzug z WHERE z.haushalte < z.vorher)::text, '0'
  UNION ALL SELECT 13, 'versorgung_pruefung(): Fehler', (SELECT coalesce(sum(v.anzahl), 0) FROM public.versorgung_pruefung() v WHERE v.art = 'fehler')::text, '0'
  UNION ALL SELECT 14, 'economy_integrity_check(): Fehler', (SELECT coalesce(sum(c.fehler), 0) FROM public.economy_integrity_check() c)::text, '0'
  UNION ALL SELECT 20, 'Angabe: Dörfer / fällige Tage / gebuchte Tage', (SELECT count(*) FROM dorf) || ' / ' || (SELECT count(*) FROM soll) || ' / ' || (SELECT count(*) FROM tage t WHERE t.art = 'tag'), NULL
  UNION ALL SELECT 21, 'Angabe: Änderungen der Zulassung nach der ersten / Tage mit Mangel', (SELECT count(*) FROM zuzug z WHERE z.vorher IS NOT NULL) || ' / ' || (SELECT count(*) FROM tage t WHERE t.ungedeckt > 0), NULL
  UNION ALL SELECT 22, 'Angabe: längste Zeit zwischen Tagesende und Buchung', coalesce((SELECT max(t.gebucht_am - t.bis)::text FROM tage t WHERE t.art = 'tag'), 'keine'), NULL)
SELECT nr, pruefung, ist, soll, CASE WHEN soll IS NULL THEN NULL ELSE ist = soll END AS ok FROM p ORDER BY nr;
ROLLBACK;
