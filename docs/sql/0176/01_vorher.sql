-- D15, Migration 0176 (öffentliche Aktivierung der Monumentpreise) – 01 VORHER-Prüfung. NUR LESEND.
-- Ausführen unmittelbar VOR dem Einspielen von 0176/0177. Jede Zeile der Art "pruefung" muss ok = true zeigen.
-- Bei ok = false: nicht einspielen, nichts reparieren, Befund melden.
BEGIN TRANSACTION READ ONLY;

SELECT 'identitaet' AS art, current_database() AS datenbank,
       (SELECT d.oid FROM pg_database d WHERE d.datname = current_database()) AS datenbank_oid,
       current_setting('server_version') AS version, now() AS zeit,
       (SELECT max(id) FROM drizzle.__drizzle_migrations) AS hoechste_live_id;

SELECT 'pruefung' AS art, p.pruefung, p.ok, p.befund FROM (
  SELECT '0176 noch nicht im Live-Journal' AS pruefung, NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash = '1f654866797d73118b50de65edde3e71977856a531389ae0160b47a1fa69e809') AS ok, '-' AS befund
  UNION ALL
  SELECT '0172 ist eingespielt (Preisfunktionen vorhanden, purchase_guard kennt die Raten)',
         to_regprocedure('public.monument_step_price(uuid,text)') IS NOT NULL AND position('monument_deposit_price' in pg_get_functiondef('public.purchase_guard()'::regprocedure)) > 0, '-'
  UNION ALL
  SELECT 'lab steht auf dem Stichtag 01.12.2026 00:00 UTC', public.monument_price_since('lab') = timestamptz '2026-12-01 00:00:00+00', public.monument_price_since('lab')::text
  UNION ALL
  SELECT 'jede öffentliche Karte steht noch auf dem Platzhalter 04.01.2100',
         (SELECT bool_and(public.monument_price_since(w.welt) = timestamptz '2100-01-04 00:00:00+00') FROM (SELECT DISTINCT realm AS welt FROM public.seeds WHERE realm <> 'lab' UNION SELECT welt FROM (VALUES ('europe'), ('us-west'), ('us-east'), ('asia'), ('europe-2'), ('europe-3'), ('europe-4'), ('us-west-2'), ('us-east-2'), ('asia-2')) w(welt)) w),
         (SELECT string_agg(w.welt || '=' || public.monument_price_since(w.welt)::date::text, ', ' ORDER BY w.welt) FROM (SELECT DISTINCT realm AS welt FROM public.seeds WHERE realm <> 'lab') w)
  UNION ALL
  SELECT 'der Stichtag liegt noch in der Zukunft ODER seither wurde öffentlich keine Monumentstufe gekauft',
         NOT EXISTS (SELECT 1 FROM public.purchases p JOIN public.seeds s ON s.id = p.seed_id WHERE s.realm <> 'lab' AND p.created_at >= timestamptz '2026-12-01 00:00:00+00'
                      AND p.item ~ '^(belfry|theater|cathedral|university|exchange|orangery|opera|harvest|guildtower|lighthouse)[1-9]$'), now()::text
  UNION ALL
  SELECT 'auf keiner öffentlichen Karte ist eine Monumentrate gebucht',
         NOT EXISTS (SELECT 1 FROM public.purchases p JOIN public.seeds s ON s.id = p.seed_id WHERE s.realm <> 'lab'
                      AND p.item ~ '^(belfry|theater|cathedral|university|exchange|orangery|opera|harvest|guildtower|lighthouse)[1-9]:r[1-9][0-9]*$'), '-'
) p;

-- BESTAND für den Vergleich nach dem Einspielen und für den Bestandsschutz (gehört ins Protokoll).
SELECT 'bestand' AS art, count(*) AS kaufzeilen, coalesce(sum(cost), 0) AS summe_cost, md5(string_agg(id::text || ':' || cost::text, ',' ORDER BY id)) AS pruefsumme FROM public.purchases;
SELECT 'begonnene_monumente' AS art, s.realm AS welt, count(DISTINCT p.seed_id) AS doerfer, count(*) AS begonnene_monumente
  FROM public.purchases p JOIN public.seeds s ON s.id = p.seed_id
 WHERE p.item ~ '^(theater|cathedral|university|exchange|orangery|harvest|guildtower|lighthouse)1$' GROUP BY s.realm ORDER BY s.realm;

ROLLBACK;
