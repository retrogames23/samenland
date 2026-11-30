-- D15, Migration 0176 (öffentliche Aktivierung der Monumentpreise) – 02 NACHHER-Prüfung. NUR LESEND.
-- Ausführen unmittelbar NACH dem Einspielen von 0176/0177. Jede Zeile der Art "pruefung" muss ok = true zeigen.
BEGIN TRANSACTION READ ONLY;

SELECT 'identitaet' AS art, current_database() AS datenbank,
       (SELECT d.oid FROM pg_database d WHERE d.datname = current_database()) AS datenbank_oid,
       current_setting('server_version') AS version, now() AS zeit,
       (SELECT max(id) FROM drizzle.__drizzle_migrations) AS hoechste_live_id;

SELECT 'pruefung' AS art, p.pruefung, p.ok, p.befund FROM (
  SELECT '0176 steht im Live-Journal (Hash der Datei in main)' AS pruefung, EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash = '1f654866797d73118b50de65edde3e71977856a531389ae0160b47a1fa69e809') AS ok, '-' AS befund
  UNION ALL
  SELECT 'lab unverändert: 01.12.2026 00:00 UTC', public.monument_price_since('lab') = timestamptz '2026-12-01 00:00:00+00', public.monument_price_since('lab')::text
  UNION ALL
  SELECT 'jede öffentliche Karte (auch jede Überlaufkarte) steht auf demselben Stichtag wie lab',
         (SELECT bool_and(public.monument_price_since(w.welt) = public.monument_price_since('lab')) FROM (SELECT DISTINCT realm AS welt FROM public.seeds UNION SELECT welt FROM (VALUES ('europe'), ('us-west'), ('us-east'), ('asia'), ('europe-2'), ('europe-3'), ('europe-4'), ('us-west-2'), ('us-east-2'), ('asia-2')) w(welt)) w),
         (SELECT string_agg(w.welt || '=' || public.monument_price_since(w.welt)::date::text, ', ' ORDER BY w.welt) FROM (SELECT DISTINCT realm AS welt FROM public.seeds) w)
  UNION ALL
  SELECT 'Preislisten unverändert (Dom neu 28.000, alt 800; Leuchtturm 1 = 450)', public.monument_new_price('cathedral1') = 28000 AND public.monument_base_price('cathedral1') = 800 AND public.monument_new_price('lighthouse1') = 450, '-'
  UNION ALL
  SELECT 'Bestandsschutz: jedes vor dem Stichtag begonnene Monument rechnet weiter zum alten Preis',
         NOT EXISTS (SELECT 1 FROM public.purchases p WHERE p.item ~ '^(theater|cathedral|university|exchange|orangery|harvest|guildtower|lighthouse)1$' AND p.created_at < timestamptz '2026-12-01 00:00:00+00'
                      AND public.monument_step_price(p.seed_id, substring(p.item from '^([a-z]+)') || '2') <> public.monument_base_price(substring(p.item from '^([a-z]+)') || '2')), '-'
  UNION ALL
  SELECT 'Rechte: monument_price_since nur für service_role', NOT has_function_privilege('anon', 'public.monument_price_since(text)', 'EXECUTE') AND NOT has_function_privilege('authenticated', 'public.monument_price_since(text)', 'EXECUTE')
         AND has_function_privilege('service_role', 'public.monument_price_since(text)', 'EXECUTE'), '-'
) p;

-- BESTAND: muss mit den Werten aus 01_vorher.sql übereinstimmen (bis auf Käufe, die Spieler zwischen beiden Läufen getätigt haben).
SELECT 'bestand' AS art, count(*) AS kaufzeilen, coalesce(sum(cost), 0) AS summe_cost, md5(string_agg(id::text || ':' || cost::text, ',' ORDER BY id)) AS pruefsumme FROM public.purchases;

ROLLBACK;
