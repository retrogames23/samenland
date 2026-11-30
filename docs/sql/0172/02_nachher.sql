-- D15, Migration 0172 (Monumentpreise bis zur Hansestadt) – 02 NACHHER-Prüfung. NUR LESEND.
-- Ausführen unmittelbar NACH dem Einspielen von 0172/0173. Jede Zeile der Art "pruefung" muss ok = true zeigen.
BEGIN TRANSACTION READ ONLY;

SELECT 'identitaet' AS art, current_database() AS datenbank,
       (SELECT d.oid FROM pg_database d WHERE d.datname = current_database()) AS datenbank_oid,
       current_setting('server_version') AS version, now() AS zeit,
       (SELECT max(id) FROM drizzle.__drizzle_migrations) AS hoechste_live_id;

SELECT 'pruefung' AS art, p.pruefung, p.ok, p.befund FROM (
  SELECT '0172 steht im Live-Journal (Hash der Datei in main)' AS pruefung, EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash = '075192ed7fd15fed655c744df39d29ea5def7726eadf32320a98939c8e23169e') AS ok, '-' AS befund
  UNION ALL
  SELECT 'Begleitmigration 0173 folgt direkt (leeres Begleit-SQL)',
         EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations a JOIN drizzle.__drizzle_migrations b ON b.id = a.id + 1 WHERE a.hash = '075192ed7fd15fed655c744df39d29ea5def7726eadf32320a98939c8e23169e' AND b.hash = '17db4fd369edb9244b9f91d9aeed145c3d04ad8ba6e95d06247f07a63527d11a'), '-'
  UNION ALL
  SELECT 'Schalter: lab = 01.12.2026 00:00 UTC', public.monument_price_since('lab') = timestamptz '2026-12-01 00:00:00+00', public.monument_price_since('lab')::text
  UNION ALL
  SELECT 'Schalter: alle anderen Welten = Platzhalter 04.01.2100',
         (SELECT bool_and(public.monument_price_since(w.welt) = timestamptz '2100-01-04 00:00:00+00') FROM (VALUES ('europe'), ('us-west'), ('us-east'), ('asia'), ('europe-2'), ('europe-3'), ('europe-4'), ('us-west-2'), ('us-east-2'), ('asia-2')) w(welt)), '-'
  UNION ALL
  SELECT 'neue Preise: Dom 28.000/35.000/42.000/49.000/56.000', ARRAY[public.monument_new_price('cathedral1'), public.monument_new_price('cathedral2'), public.monument_new_price('cathedral3'), public.monument_new_price('cathedral4'), public.monument_new_price('cathedral5')] = ARRAY[28000, 35000, 42000, 49000, 56000], '-'
  UNION ALL
  SELECT 'neue Preise: Universität und Börse 24.500/31.500/38.500/45.500', ARRAY[public.monument_new_price('university1'), public.monument_new_price('university4'), public.monument_new_price('exchange1'), public.monument_new_price('exchange4')] = ARRAY[24500, 45500, 24500, 45500]
         AND ARRAY[public.monument_new_price('university2'), public.monument_new_price('university3'), public.monument_new_price('exchange2'), public.monument_new_price('exchange3')] = ARRAY[31500, 38500, 31500, 38500], '-'
  UNION ALL
  SELECT 'neue Preise: Orangerie 17.500/24.500/31.500, Theater 5.000/7.000/9.000', ARRAY[public.monument_new_price('orangery1'), public.monument_new_price('orangery2'), public.monument_new_price('orangery3'), public.monument_new_price('theater1'), public.monument_new_price('theater2'), public.monument_new_price('theater3')] = ARRAY[17500, 24500, 31500, 5000, 7000, 9000], '-'
  UNION ALL
  SELECT 'neue Preise: Erntehalle und Zunftturm 4.500/6.000/7.500; Leuchtturm 450/6.000/7.500', ARRAY[public.monument_new_price('harvest1'), public.monument_new_price('harvest2'), public.monument_new_price('harvest3'), public.monument_new_price('guildtower1'), public.monument_new_price('guildtower2'), public.monument_new_price('guildtower3'), public.monument_new_price('lighthouse1'), public.monument_new_price('lighthouse2'), public.monument_new_price('lighthouse3')] = ARRAY[4500, 6000, 7500, 4500, 6000, 7500, 450, 6000, 7500], '-'
  UNION ALL
  SELECT 'unverändert: Glockenturm 400/500/600/700 und Oper 1.200/1.500/1.800/2.100', ARRAY[public.monument_new_price('belfry1'), public.monument_new_price('belfry2'), public.monument_new_price('belfry3'), public.monument_new_price('belfry4'), public.monument_new_price('opera1'), public.monument_new_price('opera2'), public.monument_new_price('opera3'), public.monument_new_price('opera4')] = ARRAY[400, 500, 600, 700, 1200, 1500, 1800, 2100], '-'
  UNION ALL
  SELECT 'Materialbasis = alter Preis (Dom 800 … 1.600)', ARRAY[public.monument_base_price('cathedral1'), public.monument_base_price('cathedral5'), public.monument_base_price('orangery3')] = ARRAY[800, 1600, 900], '-'
  UNION ALL
  SELECT 'purchase_guard: Ratenzeile und Stufenpreis eingebaut', position('monument_deposit_price' in pg_get_functiondef('public.purchase_guard()'::regprocedure)) > 0 AND position('monument_step_price' in pg_get_functiondef('public.purchase_guard()'::regprocedure)) > 0, '-'
  UNION ALL
  SELECT 'purchase_material: Material aus dem Basispreis', position('monument_base_price' in pg_get_functiondef('public.purchase_material()'::regprocedure)) > 0, '-'
  UNION ALL
  SELECT 'quest_guard und princely_task_met zählen keine Ratenzeile', position('^[a-z]+[1-9]:r[1-9][0-9]*$' in pg_get_functiondef('public.quest_guard()'::regprocedure)) > 0
         AND position('^[a-z]+[1-9]:r[1-9][0-9]*$' in pg_get_functiondef('public.princely_task_met(uuid,text,timestamp with time zone)'::regprocedure)) > 0, '-'
  UNION ALL
  SELECT 'Rechte: die neuen Funktionen sind für anon und authenticated nicht ausführbar',
         NOT has_function_privilege('anon', 'public.monument_deposit_price(uuid,text,integer)', 'EXECUTE') AND NOT has_function_privilege('authenticated', 'public.monument_deposit_price(uuid,text,integer)', 'EXECUTE')
         AND NOT has_function_privilege('authenticated', 'public.monument_step_price(uuid,text)', 'EXECUTE') AND NOT has_function_privilege('authenticated', 'public.monument_paid(uuid,text)', 'EXECUTE'), '-'
  UNION ALL
  SELECT 'noch keine Ratenzeile gebucht', (SELECT count(*) FROM public.purchases WHERE item ~ '^(belfry|theater|cathedral|university|exchange|orangery|opera|harvest|guildtower|lighthouse)[1-9]:r') = 0, '-'
) p;

-- BESTAND: muss mit den Werten aus 01_vorher.sql übereinstimmen (bis auf Käufe, die Spieler zwischen beiden Läufen getätigt haben).
SELECT 'bestand' AS art, count(*) AS kaufzeilen, coalesce(sum(cost), 0) AS summe_cost, md5(string_agg(id::text || ':' || cost::text, ',' ORDER BY id)) AS pruefsumme FROM public.purchases;

ROLLBACK;
