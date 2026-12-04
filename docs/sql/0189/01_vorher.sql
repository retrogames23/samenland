-- Straßenarchiv und Wirtschaftsintegrität, Migration 0189 – 01 VORHER-Prüfung. NUR LESEND.
-- Ausführen unmittelbar VOR dem Einspielen von 0189. Jede Zeile der Art "pruefung" muss ok = true zeigen.
-- Bei ok = false: nicht einspielen, nichts reparieren, Befund melden.
-- Die Zeilen der Art "befund" sind keine Prüfung, sondern die Entscheidungsgrundlage für die einheitliche Bauzeit:
--   "bauzeit_sql"  Straßen, deren Bauzeit sich in der DATENBANK um eine Stunde ändert (ganze Entfernung 17, 21, 25 … Kacheln).
--                  Liegt eine gebuchte Hochzeit im geänderten Fenster, bricht die Migration von selbst ab (nichts geändert).
--   "bauzeit_ts"   Straßen, deren Bauzeit sich im SERVER-CODE um eine Stunde ändert (Abstand 20/99 oder 45/108 Kacheln).
--                  Liegt eine gebuchte Hochzeit im geänderten Fenster, würde das Dorf nach der Veröffentlichung in die
--                  Hochzeitsquarantäne fallen — dann vor der Veröffentlichung entscheiden, nicht veröffentlichen.
BEGIN TRANSACTION READ ONLY;

SELECT 'identitaet' AS art, current_database() AS datenbank,
       (SELECT d.oid FROM pg_database d WHERE d.datname = current_database()) AS datenbank_oid,
       current_setting('server_version') AS version, now() AS zeit,
       (SELECT max(id) FROM drizzle.__drizzle_migrations) AS hoechste_live_id;

SELECT 'pruefung' AS art, p.pruefung, p.ok, p.befund FROM (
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

-- Befund: alle Straßenpaare mit einer ganzen Entfernung, deren Hälfte auf ,5 endet — nur dort unterscheiden sich alte und neue Bauzeit.
--   stunden_sql_alt  = round() der Datenbank (auf die gerade Zahl), stunden_neu = kaufmännisch gerundet (0189)
--   ts_aendert_sich  = der Server-Code rechnete für diesen Abstand bisher eine Stunde weniger (Math.hypot: 20/99 und 45/108)
--   fenster_von/bis  = der Zeitraum, in dem die Straße nach alter Rechnung schon fertig war und nach neuer noch nicht
--   belege_im_fenster = gebuchte Hochzeitsbelege beider Dörfer in diesem Zeitraum (0 = folgenlos)
WITH paare AS (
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
         (least(h.dx, h.dy), greatest(h.dx, h.dy)) IN ((20, 99), (45, 108)) AS ts_aendert_sich
    FROM halbe h
), fenster AS (
  SELECT z.*,
         CASE WHEN z.ta IS NOT NULL AND z.tb IS NOT NULL AND z.t1 < z.t0 + make_interval(hours => z.stunden_neu - 1)
              THEN z.t1 + (z.t0 + make_interval(hours => z.stunden_neu - 1) - z.t1) / 2 ELSE z.t0 + make_interval(hours => z.stunden_neu - 1) END AS fenster_von,
         CASE WHEN z.ta IS NOT NULL AND z.tb IS NOT NULL AND z.t1 < z.t0 + make_interval(hours => z.stunden_neu)
              THEN z.t1 + (z.t0 + make_interval(hours => z.stunden_neu) - z.t1) / 2 ELSE z.t0 + make_interval(hours => z.stunden_neu) END AS fenster_bis
    FROM zeiten z
)
SELECT CASE WHEN f.ts_aendert_sich THEN 'bauzeit_ts' WHEN f.stunden_sql_alt <> f.stunden_neu THEN 'bauzeit_sql' ELSE 'bauzeit_gleich' END AS art,
       f.a AS dorf_a, f.b AS dorf_b, f.dx, f.dy, f.d AS entfernung, f.stunden_sql_alt, f.stunden_neu, f.ts_aendert_sich, f.fenster_von, f.fenster_bis,
       (SELECT count(*) FROM public.wedding_receipts w WHERE w.seed_id IN (f.a, f.b) AND w.occurred_at >= f.fenster_von AND w.occurred_at < f.fenster_bis) AS belege_im_fenster
  FROM fenster f
 WHERE f.ts_aendert_sich OR f.stunden_sql_alt <> f.stunden_neu
 ORDER BY 1, f.a, f.b;

-- Befund: Umfang (wie viele Dörfer und Straßen die Selbstprüfung der Migration durchrechnet) und der Stand der Quarantänen
SELECT 'befund' AS art,
       (SELECT count(*) FROM public.seeds) AS doerfer,
       (SELECT count(*) FROM public.first_roads) AS strassenzeilen,
       (SELECT count(DISTINCT v) FROM (SELECT seed_id AS v FROM public.first_roads UNION SELECT target_id FROM public.first_roads) q) AS doerfer_mit_strasse,
       (SELECT count(*) FROM public.wedding_receipts) AS hochzeitsbelege,
       (SELECT count(*) FROM public.wedding_quarantine WHERE released_at IS NULL) AS aktive_quarantaenen;

ROLLBACK;
