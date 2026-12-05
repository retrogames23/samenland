-- Straßenarchiv und Wirtschaftsintegrität, Migration 0189 – 01 VORHER-Prüfung. NUR LESEND.
-- Ausführen unmittelbar VOR dem Einspielen von 0189. Jede Zeile der Art "pruefung" muss ok = true zeigen.
-- Bei ok = false: nicht einspielen, nichts reparieren, Befund melden.
--
-- EINHEITLICHE BAUZEIT – zwei getrennte Risiken, zwei getrennte Sicherungen
--   Die neue Regel (halbe Entfernung, kaufmännisch gerundet, mindestens 8 Stunden) ändert die Bauzeit einer bestehenden
--   Straße nur, wenn die Entfernung der beiden Dörfer eine GANZE UNGERADE Zahl von mindestens 17 Kacheln ist (die Hälfte
--   endet auf ,5) – und dann um genau eine Stunde (bisher eine Stunde kürzer). Bei jeder anderen Entfernung rechnen alte
--   und neue Regel gleich, in der Datenbank wie im Server-Code.
--     Risiko 1, DATENBANK (Migration):  Entfernung 17, 21, 25, 29 … (Rest 1 beim Teilen durch 4). Spalte sql_aendert_sich.
--        Sicherung: Die Migration vergleicht Kasse und SQL-Hochzeitskalender jedes Dorfs mit einer Straße vor und nach
--        der Umstellung und bricht von selbst ab, ohne etwas zu ändern.
--     Risiko 2, SERVER-CODE (Veröffentlichung):  der bisherige Code rechnete mit Math.hypot. Wo Math.hypot die ganze Zahl
--        knapp verfehlt, rechnete er eine Stunde weniger. Welche Abstände das sind, hängt von der JavaScript-Laufzeit ab:
--        für V8 (Node 22, hier gemessen) sind es die 31 Abstände der Liste unten (Spalte ts_v8_bekannt) – bis 120 Kacheln
--        Reichweite nur 20/99 und 45/108. Weil die Laufzeit der früheren Buchungen von hier aus nicht beweisbar ist,
--        führt die Liste JEDES Paar mit ganzer ungerader Entfernung auf (Art bauzeit_ts_moeglich).
--        Sicherung: KEINE automatische. Die neue Server-Fassung vergleicht gebuchte Belege mit der neuen Regel; ein
--        Beleg, der mit der kürzeren Bauzeit gebucht wurde, führt nach der Veröffentlichung in die Hochzeitsquarantäne.
--   Betroffen ist ein Beleg, wenn die Hochzeit eines der beiden Dörfer im "Fenster" liegt: in der Stunde, in der die
--   Straße nach alter Rechnung schon fertig war und nach neuer noch nicht (fenster_von <= Hochzeit < fenster_bis). Der
--   Straßenbonus (10 Wohlstandspunkte = 6 Mark Mitgift) zählte dann bei dieser Hochzeit – und weil der Abstand zur
--   nächsten Hochzeit vom Wohlstand zur Hochzeit abhängt, hängen auch die Zeitpunkte aller FOLGENDEN Belege daran.
--
-- STOPP-REGELN (nichts reparieren, Befund an Stephan melden)
--   S1  eine Zeile "pruefung" mit ok = false                              → Migration NICHT einspielen.
--   S2  eine Bauzeit-Zeile mit belege_im_fenster > 0 und sql_aendert_sich → die Migration bricht von selbst ab
--                                                                            (nichts geändert); nicht erzwingen.
--   S3  eine Bauzeit-Zeile mit belege_im_fenster > 0 und ts_v8_bekannt    → Server NICHT veröffentlichen.
--   S4  jede andere Bauzeit-Zeile mit belege_im_fenster > 0               → Server NICHT veröffentlichen, bevor die
--       Liste "belege_gegen_sql" aus 02_nachher.sql (nach der Migration) für die beiden Dörfer leer ist.
--   S5  unabhängig von allem Obigen: 02_nachher.sql, Liste "belege_gegen_sql" – jedes dort genannte Dorf ohne aktive
--       Quarantäne fiele mit der Veröffentlichung in die Quarantäne → vor der Veröffentlichung entscheiden.
--   Ohne Bauzeit-Zeile mit belege_im_fenster > 0 ändert die einheitliche Bauzeit keinen gebuchten Beleg.
--   Historische Buchungen werden in keinem Fall geändert – weder von der Migration noch von diesen Prüfungen.
BEGIN TRANSACTION READ ONLY;

SELECT 'identitaet' AS art, current_database() AS datenbank,
       (SELECT d.oid FROM pg_database d WHERE d.datname = current_database()) AS datenbank_oid,
       current_setting('server_version') AS version, now() AS zeit,
       (SELECT max(id) FROM drizzle.__drizzle_migrations) AS hoechste_live_id;

SELECT 'pruefung' AS art, p.pruefung, p.ok, p.befund FROM (
  -- beide Fassungen der Migrationsdatei: die atomare (796193190959…), ihre Entwürfe (e3929e367fc6…, c87de72ff2d2…, 3169c4357976…, nur im Branch) und die frühere (095fc4acfafa…); keine darf eingespielt sein
  SELECT '0189 steht nicht im Journal (weder die atomare noch die frühere Fassung)' AS pruefung,
         NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash IN ('79619319095948d35690cb1680dc58e6b7924091170d07391e1b91c6abf97844', 'e3929e367fc6a3491aa3eb17bd74367b02a57a04466b6e764fd7828ec8879de6', '3169c4357976face5cd29517735c64bc52a6352f7d71aa4023384efb1b6a9fd8', 'c87de72ff2d2691bd736519005f6e8c294f58f2a53b9b626d56e107287ef8d8f', '095fc4acfafa77725fe11413ddb4b63dc6520437cc6571e36355e65433820fb6') OR m.created_at = 1796405371232) AS ok,
         coalesce((SELECT string_agg(left(m.hash, 12) || '…/' || m.created_at, ', ') FROM drizzle.__drizzle_migrations m WHERE m.hash IN ('79619319095948d35690cb1680dc58e6b7924091170d07391e1b91c6abf97844', 'e3929e367fc6a3491aa3eb17bd74367b02a57a04466b6e764fd7828ec8879de6', '3169c4357976face5cd29517735c64bc52a6352f7d71aa4023384efb1b6a9fd8', 'c87de72ff2d2691bd736519005f6e8c294f58f2a53b9b626d56e107287ef8d8f', '095fc4acfafa77725fe11413ddb4b63dc6520437cc6571e36355e65433820fb6') OR m.created_at = 1796405371232), '-') AS befund
  UNION ALL
  SELECT '0189 ist noch nicht eingespielt (kein Straßenarchiv)' AS pruefung, to_regclass('public.road_archive') IS NULL AS ok,
         coalesce(to_regclass('public.road_archive')::text, '-') AS befund
  UNION ALL
  SELECT 'road_done hat die Fassung von 0029 (gerundete Gleitkomma-Bauzeit)',
         position('fin := t0 + make_interval(hours => GREATEST(8, round(sqrt(power(a.x - b.x, 2) + power(a.y - b.y, 2)) * 0.5))::int);' IN pg_get_functiondef('public.road_done(uuid,uuid)'::regprocedure)) > 0
           AND position('IF ta IS NOT NULL AND tb IS NOT NULL AND t1 < fin THEN RETURN t1 + (fin - t1) / 2; END IF;' IN pg_get_functiondef('public.road_done(uuid,uuid)'::regprocedure)) > 0, '-'
  UNION ALL
  SELECT 'village_civic_wealth hat den Straßenterm von 0046',
         position('wealth := least(30, (SELECT count(DISTINCT CASE WHEN r.seed_id = _seed THEN r.target_id ELSE r.seed_id END)::integer * 10 FROM public.first_roads r WHERE (r.seed_id = _seed OR r.target_id = _seed) AND public.road_done(r.seed_id, r.target_id) <= _at)) + 25 + stage*5'
                  IN pg_get_functiondef('public.village_civic_wealth(uuid,timestamptz)'::regprocedure)) > 0, '-'
  UNION ALL
  SELECT 'abandon_village löscht Straßen als ganzes Paar und vor dem Dorf',
         position('DELETE FROM first_roads WHERE seed_id = _seed OR target_id = _seed;' IN pg_get_functiondef('public.abandon_village(uuid)'::regprocedure))
           BETWEEN 1 AND position('DELETE FROM seeds WHERE id = _seed;' IN pg_get_functiondef('public.abandon_village(uuid)'::regprocedure)), '-'
  UNION ALL
  SELECT 'purge_user_data löscht Straßen als ganzes Paar und vor dem Dorf',
         position('DELETE FROM first_roads WHERE seed_id = _seed OR target_id = _seed;' IN pg_get_functiondef('public.purge_user_data(uuid)'::regprocedure))
           BETWEEN 1 AND position('DELETE FROM seeds WHERE id = _seed;' IN pg_get_functiondef('public.purge_user_data(uuid)'::regprocedure)), '-'
  UNION ALL
  SELECT 'die Buchungswege wedding_receipts_book, wedding_settle und wedding_quarantine_set bestehen (0160/0162)',
         to_regprocedure('public.wedding_receipts_book(uuid,jsonb)') IS NOT NULL AND to_regprocedure('public.wedding_settle(uuid,jsonb,timestamptz)') IS NOT NULL
           AND to_regprocedure('public.wedding_quarantine_set(uuid,text,integer[],jsonb)') IS NOT NULL, '-'
  UNION ALL
  SELECT 'keine Straße ohne Dorf (Fremdschlüssel)',
         NOT EXISTS (SELECT 1 FROM public.first_roads r WHERE NOT EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = r.seed_id) OR NOT EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = r.target_id)), '-'
) p;

-- Befund "bauzeit_*": alle Straßenpaare mit ganzer ungerader Entfernung ab 17 Kacheln – nur dort kann sich die Bauzeit ändern.
--   art                bauzeit_sql          die Datenbank rechnet nach der Migration eine Stunde länger (sql_aendert_sich)
--                      bauzeit_ts           der Server-Code rechnete unter V8 bisher eine Stunde kürzer (ts_v8_bekannt)
--                      bauzeit_ts_moeglich  weder noch – nur betroffen, falls die frühere Laufzeit Math.hypot anders rundete
--   stunden_sql_alt  = round() der Datenbank (auf die gerade Zahl), stunden_neu = kaufmännisch gerundet (0189)
--   fenster_von/bis  = der Zeitraum, in dem die Straße nach der kürzeren Rechnung schon fertig war und nach neuer noch nicht
--   belege_im_fenster = gebuchte Hochzeitsbelege beider Dörfer in diesem Zeitraum (0 = folgenlos)
--   folgebelege      = gebuchte Belege derselben Dörfer NACH einem Beleg im Fenster (ihre Zeitpunkte hängen an ihm)
WITH v8(dx, dy) AS (VALUES (20,99),(27,120),(45,108),(45,200),(48,189),(52,165),(57,176),(69,260),(80,315),(81,360),(85,204),(93,476),(95,228),(99,440),
       (100,495),(112,441),(120,209),(140,171),(144,165),(156,495),(165,396),(168,425),(175,420),(180,299),(185,444),(195,468),(220,459),(240,275),
       (308,435),(319,360),(336,385)),
paare AS (
  SELECT least(r.seed_id, r.target_id) AS a, greatest(r.seed_id, r.target_id) AS b,
         min(date_trunc('milliseconds', r.created_at)) FILTER (WHERE r.seed_id < r.target_id) AS ta,
         min(date_trunc('milliseconds', r.created_at)) FILTER (WHERE r.seed_id > r.target_id) AS tb
    FROM public.first_roads r WHERE r.seed_id <> r.target_id GROUP BY 1, 2
), mass AS (
  SELECT p.*, abs(sa.x - sb.x) AS dx, abs(sa.y - sb.y) AS dy,
         ((sa.x - sb.x)::bigint * (sa.x - sb.x) + (sa.y - sb.y)::bigint * (sa.y - sb.y)) AS d2,
         least(p.ta, p.tb) AS t0, greatest(p.ta, p.tb) AS t1
    FROM paare p JOIN public.seeds sa ON sa.id = p.a JOIN public.seeds sb ON sb.id = p.b
), halbe AS (
  SELECT m.*, sqrt(m.d2::numeric)::integer AS d
    FROM mass m WHERE sqrt(m.d2::numeric)::integer::bigint * sqrt(m.d2::numeric)::integer = m.d2 AND sqrt(m.d2::numeric)::integer % 2 = 1 AND m.d2 >= 17 * 17
), zeiten AS (
  SELECT h.*, greatest(8, round(h.d * 0.5::double precision))::integer AS stunden_sql_alt, greatest(8, (h.d + 1) / 2) AS stunden_neu,
         EXISTS (SELECT 1 FROM v8 WHERE (v8.dx, v8.dy) = (least(h.dx, h.dy), greatest(h.dx, h.dy))) AS ts_v8_bekannt
    FROM halbe h
), bauzeit AS (
  SELECT z.a, z.b, z.dx, z.dy, z.d, z.stunden_sql_alt, z.stunden_neu, z.stunden_sql_alt <> z.stunden_neu AS sql_aendert_sich, z.ts_v8_bekannt,
         CASE WHEN z.ta IS NOT NULL AND z.tb IS NOT NULL AND z.t1 < z.t0 + make_interval(hours => z.stunden_neu - 1)
              THEN z.t1 + (z.t0 + make_interval(hours => z.stunden_neu - 1) - z.t1) / 2 ELSE z.t0 + make_interval(hours => z.stunden_neu - 1) END AS fenster_von,
         CASE WHEN z.ta IS NOT NULL AND z.tb IS NOT NULL AND z.t1 < z.t0 + make_interval(hours => z.stunden_neu)
              THEN z.t1 + (z.t0 + make_interval(hours => z.stunden_neu) - z.t1) / 2 ELSE z.t0 + make_interval(hours => z.stunden_neu) END AS fenster_bis
    FROM zeiten z
)
SELECT CASE WHEN f.sql_aendert_sich THEN 'bauzeit_sql' WHEN f.ts_v8_bekannt THEN 'bauzeit_ts' ELSE 'bauzeit_ts_moeglich' END AS art,
       f.a AS dorf_a, f.b AS dorf_b, f.dx, f.dy, f.d AS entfernung, f.stunden_sql_alt, f.stunden_neu, f.sql_aendert_sich, f.ts_v8_bekannt, f.fenster_von, f.fenster_bis,
       (SELECT count(*) FROM public.wedding_receipts w WHERE w.seed_id IN (f.a, f.b) AND w.occurred_at >= f.fenster_von AND w.occurred_at < f.fenster_bis) AS belege_im_fenster,
       (SELECT count(*) FROM public.wedding_receipts w WHERE w.seed_id IN (f.a, f.b) AND w.occurred_at >= f.fenster_bis
           AND EXISTS (SELECT 1 FROM public.wedding_receipts w0 WHERE w0.seed_id = w.seed_id AND w0.occurred_at >= f.fenster_von AND w0.occurred_at < f.fenster_bis)) AS folgebelege
  FROM bauzeit f
 ORDER BY 13 DESC, 1, f.a, f.b;

-- Befund "beleg_im_fenster": die gebuchten Hochzeiten im geänderten Fenster, einzeln (leer = die Bauzeit ändert keinen Beleg).
--   mitgift = der gebuchte Wert (er enthält den Straßenbonus dieser Straße, sofern das Dorf nicht ohnehin schon drei
--   fertige Straßen hatte); folgebelege = spätere Belege dieses Dorfs. Nichts davon wird geändert.
--   (dieselbe Paarliste wie oben, wiederholt: eine nur lesende Transaktion kann keine Hilfsansicht anlegen)
WITH v8(dx, dy) AS (VALUES (20,99),(27,120),(45,108),(45,200),(48,189),(52,165),(57,176),(69,260),(80,315),(81,360),(85,204),(93,476),(95,228),(99,440),
       (100,495),(112,441),(120,209),(140,171),(144,165),(156,495),(165,396),(168,425),(175,420),(180,299),(185,444),(195,468),(220,459),(240,275),
       (308,435),(319,360),(336,385)),
paare AS (
  SELECT least(r.seed_id, r.target_id) AS a, greatest(r.seed_id, r.target_id) AS b,
         min(date_trunc('milliseconds', r.created_at)) FILTER (WHERE r.seed_id < r.target_id) AS ta,
         min(date_trunc('milliseconds', r.created_at)) FILTER (WHERE r.seed_id > r.target_id) AS tb
    FROM public.first_roads r WHERE r.seed_id <> r.target_id GROUP BY 1, 2
), mass AS (
  SELECT p.*, abs(sa.x - sb.x) AS dx, abs(sa.y - sb.y) AS dy,
         ((sa.x - sb.x)::bigint * (sa.x - sb.x) + (sa.y - sb.y)::bigint * (sa.y - sb.y)) AS d2,
         least(p.ta, p.tb) AS t0, greatest(p.ta, p.tb) AS t1
    FROM paare p JOIN public.seeds sa ON sa.id = p.a JOIN public.seeds sb ON sb.id = p.b
), halbe AS (
  SELECT m.*, sqrt(m.d2::numeric)::integer AS d
    FROM mass m WHERE sqrt(m.d2::numeric)::integer::bigint * sqrt(m.d2::numeric)::integer = m.d2 AND sqrt(m.d2::numeric)::integer % 2 = 1 AND m.d2 >= 17 * 17
), zeiten AS (
  SELECT h.*, greatest(8, round(h.d * 0.5::double precision))::integer AS stunden_sql_alt, greatest(8, (h.d + 1) / 2) AS stunden_neu,
         EXISTS (SELECT 1 FROM v8 WHERE (v8.dx, v8.dy) = (least(h.dx, h.dy), greatest(h.dx, h.dy))) AS ts_v8_bekannt
    FROM halbe h
), bauzeit AS (
  SELECT z.a, z.b, z.dx, z.dy, z.d, z.stunden_sql_alt, z.stunden_neu, z.stunden_sql_alt <> z.stunden_neu AS sql_aendert_sich, z.ts_v8_bekannt,
         CASE WHEN z.ta IS NOT NULL AND z.tb IS NOT NULL AND z.t1 < z.t0 + make_interval(hours => z.stunden_neu - 1)
              THEN z.t1 + (z.t0 + make_interval(hours => z.stunden_neu - 1) - z.t1) / 2 ELSE z.t0 + make_interval(hours => z.stunden_neu - 1) END AS fenster_von,
         CASE WHEN z.ta IS NOT NULL AND z.tb IS NOT NULL AND z.t1 < z.t0 + make_interval(hours => z.stunden_neu)
              THEN z.t1 + (z.t0 + make_interval(hours => z.stunden_neu) - z.t1) / 2 ELSE z.t0 + make_interval(hours => z.stunden_neu) END AS fenster_bis
    FROM zeiten z
)
SELECT 'beleg_im_fenster' AS art, w.seed_id AS dorf, s.name, w.wedding_index, w.occurred_at, w.dowry AS mitgift,
       CASE WHEN w.seed_id = f.a THEN f.b ELSE f.a END AS strasse_zu, f.dx, f.dy, f.d AS entfernung, f.sql_aendert_sich, f.ts_v8_bekannt, f.fenster_von, f.fenster_bis,
       (SELECT count(*) FROM public.wedding_receipts n WHERE n.seed_id = w.seed_id AND n.occurred_at > w.occurred_at) AS folgebelege,
       EXISTS (SELECT 1 FROM public.wedding_quarantine q WHERE q.seed_id = w.seed_id AND q.released_at IS NULL) AS schon_in_quarantaene
  FROM bauzeit f
  JOIN public.wedding_receipts w ON w.seed_id IN (f.a, f.b) AND w.occurred_at >= f.fenster_von AND w.occurred_at < f.fenster_bis
  JOIN public.seeds s ON s.id = w.seed_id
 ORDER BY w.seed_id, w.wedding_index;

-- Befund "belege_gegen_sql_vorher": Dörfer, deren gebuchte Belege schon HEUTE nicht zum SQL-Kalender passen (alte Bauzeit).
--   Vergleichswert für dieselbe Liste in 02_nachher.sql. Ein Dorf, das hier steht und dort nicht mehr, wird durch die
--   einheitliche Bauzeit stimmig; ein Dorf, das dort steht, fiele mit der Veröffentlichung in die Quarantäne (S5).
SELECT 'belege_gegen_sql_vorher' AS art, s.id AS dorf, s.name, s.realm,
       (SELECT count(*) FROM public.wedding_receipt_diff(s.id) d WHERE d.receipt_at IS NOT NULL) AS abweichende_belege,
       EXISTS (SELECT 1 FROM public.wedding_quarantine q WHERE q.seed_id = s.id AND q.released_at IS NULL) AS schon_in_quarantaene
  FROM public.seeds s
 WHERE EXISTS (SELECT 1 FROM public.wedding_receipts w WHERE w.seed_id = s.id)
   AND EXISTS (SELECT 1 FROM public.wedding_receipt_diff(s.id) d WHERE d.receipt_at IS NOT NULL)
 ORDER BY s.id;

-- Befund: Umfang (wie viele Dörfer und Straßen die Selbstprüfung der Migration durchrechnet) und der Stand der Quarantänen
SELECT 'befund' AS art,
       (SELECT count(*) FROM public.seeds) AS doerfer,
       (SELECT count(*) FROM public.first_roads) AS strassenzeilen,
       (SELECT count(DISTINCT v) FROM (SELECT seed_id AS v FROM public.first_roads UNION SELECT target_id FROM public.first_roads) q) AS doerfer_mit_strasse,
       (SELECT count(*) FROM public.wedding_receipts) AS hochzeitsbelege,
       (SELECT count(*) FROM public.wedding_quarantine WHERE released_at IS NULL) AS aktive_quarantaenen,
       -- Dörfer ohne Besitzer prüft weder der Prüflauf noch der Sweep (wie bisher). Erwartet: 0 mit Belegen.
       (SELECT count(*) FROM public.seeds WHERE user_id IS NULL) AS doerfer_ohne_besitzer,
       (SELECT count(*) FROM public.seeds s WHERE s.user_id IS NULL AND EXISTS (SELECT 1 FROM public.wedding_receipts w WHERE w.seed_id = s.id)) AS davon_mit_hochzeitsbelegen;

ROLLBACK;
