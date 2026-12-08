-- G0, Migration 0180 (Gemeindebauten auf der Karte: Standort und Platzierungszertifikat) – 02 NACHHER-Prüfung. NUR LESEND.
-- Ausführen unmittelbar NACH dem Einspielen von 0180/0181. Jede Zeile der Art "pruefung" muss ok = true zeigen.
BEGIN TRANSACTION READ ONLY;

SELECT 'identitaet' AS art, current_database() AS datenbank,
       (SELECT d.oid FROM pg_database d WHERE d.datname = current_database()) AS datenbank_oid,
       current_setting('server_version') AS version, now() AS zeit,
       (SELECT max(id) FROM drizzle.__drizzle_migrations) AS hoechste_live_id;

SELECT 'pruefung' AS art, p.pruefung, p.ok, p.befund FROM (
  SELECT '0180 steht im Live-Journal (Hash der Datei im Branch)' AS pruefung, EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash = '0903a58c54d8ff51c8fac988dae7ee113b7ba55202a2b397ec705ccd65d13adc') AS ok, '-' AS befund
  UNION ALL
  SELECT 'civic_sites: vorhanden, RLS an, genau eine Leseregel', to_regclass('public.civic_sites') IS NOT NULL
         AND (SELECT c.relrowsecurity FROM pg_class c WHERE c.oid = to_regclass('public.civic_sites'))
         AND (SELECT count(*) = 1 AND bool_and(pl.cmd = 'SELECT') FROM pg_policies pl WHERE pl.schemaname = 'public' AND pl.tablename = 'civic_sites'), '-'
  UNION ALL
  SELECT 'civic_sites: jeder darf lesen, kein Spieler darf schreiben',
         has_table_privilege('anon', 'public.civic_sites', 'SELECT') AND has_table_privilege('authenticated', 'public.civic_sites', 'SELECT')
         AND NOT has_table_privilege('anon', 'public.civic_sites', 'INSERT, UPDATE, DELETE, TRUNCATE') AND NOT has_table_privilege('authenticated', 'public.civic_sites', 'INSERT, UPDATE, DELETE, TRUNCATE'), '-'
  UNION ALL
  SELECT 'civic_sites: eine Kachel je Karte nur einmal (eindeutiger Index realm, x, y)',
         EXISTS (SELECT 1 FROM pg_indexes i WHERE i.schemaname = 'public' AND i.indexname = 'civic_sites_tile' AND i.indexdef LIKE 'CREATE UNIQUE INDEX%(realm, x, y)'), '-'
  UNION ALL
  SELECT 'civic_place_certs: vorhanden, RLS an, ohne Regel, für Spieler gesperrt', to_regclass('public.civic_place_certs') IS NOT NULL
         AND (SELECT c.relrowsecurity FROM pg_class c WHERE c.oid = to_regclass('public.civic_place_certs'))
         AND NOT EXISTS (SELECT 1 FROM pg_policies pl WHERE pl.schemaname = 'public' AND pl.tablename = 'civic_place_certs')
         AND NOT has_table_privilege('anon', 'public.civic_place_certs', 'SELECT, INSERT, UPDATE, DELETE') AND NOT has_table_privilege('authenticated', 'public.civic_place_certs', 'SELECT, INSERT, UPDATE, DELETE')
         AND has_table_privilege('service_role', 'public.civic_place_certs', 'SELECT, INSERT, UPDATE, DELETE'), '-'
  UNION ALL
  SELECT 'civic_open löst das Zertifikat ein (Platzprüfung genau einmal enthalten)',
         (SELECT (length(d) - length(replace(d, 'civic_place_redeem', ''))) / length('civic_place_redeem') = 1 FROM (SELECT pg_get_functiondef(to_regprocedure('public.civic_open(uuid,text,integer)')) AS d) q), '-'
  UNION ALL
  SELECT 'Rechte: civic_place_redeem für keinen Spieler; civic_place nur für angemeldete Spieler',
         NOT has_function_privilege('anon', 'public.civic_place_redeem(uuid,text)', 'EXECUTE') AND NOT has_function_privilege('authenticated', 'public.civic_place_redeem(uuid,text)', 'EXECUTE')
         AND NOT has_function_privilege('anon', 'public.civic_place(uuid,text)', 'EXECUTE') AND has_function_privilege('authenticated', 'public.civic_place(uuid,text)', 'EXECUTE')
         AND has_function_privilege('authenticated', 'public.civic_open(uuid,text,integer)', 'EXECUTE'), '-'
  UNION ALL
  SELECT 'Trigger civic_site_progress hängt an civic_stages', EXISTS (SELECT 1 FROM pg_trigger t WHERE t.tgrelid = to_regclass('public.civic_stages') AND t.tgname = 'civic_site_progress' AND NOT t.tgisinternal AND t.tgenabled = 'O'), '-'
  UNION ALL
  SELECT 'civic_sites ist in der Realtime-Veröffentlichung', EXISTS (SELECT 1 FROM pg_publication_tables t WHERE t.pubname = 'supabase_realtime' AND t.schemaname = 'public' AND t.tablename = 'civic_sites'), '-'
  UNION ALL
  SELECT 'jeder Standort gehört zu einer begonnenen Kette seines Dorfes und liegt auf dessen Karte',
         NOT EXISTS (SELECT 1 FROM public.civic_sites cs JOIN public.seeds s ON s.id = cs.seed_id WHERE cs.realm <> s.realm
                      OR NOT EXISTS (SELECT 1 FROM public.civic_stages c JOIN public.civic_stage_defs d ON d.item = c.item WHERE c.seed_id = cs.seed_id AND d.chain = cs.chain)),
         (SELECT count(*)::text FROM public.civic_sites)
  UNION ALL
  SELECT 'Stufenliste unverändert', (SELECT string_agg(d.item || '=' || d.chain || d.step::text, ',' ORDER BY d.item) FROM public.civic_stage_defs d) = 'spital1=spital1,spital2=spital2,spital3=spital3,waage1=waage1,waage2=waage2', '-'
) p;

-- BESTAND: muss mit den Werten aus 01_vorher.sql übereinstimmen (bis auf das, was Spieler zwischen beiden Läufen getan haben).
SELECT 'bestand' AS art, count(*) AS kaufzeilen, coalesce(sum(cost), 0) AS summe_cost, md5(string_agg(id::text || ':' || cost::text, ',' ORDER BY id)) AS pruefsumme FROM public.purchases;
SELECT 'stufen' AS art, count(*) AS stufenzeilen, md5(coalesce(string_agg(c.seed_id::text || ':' || c.item || ':' || c.price::text || ':' || coalesce(c.material_at::text, '-') || ':' || coalesce(c.done_at::text, '-'), ',' ORDER BY c.seed_id, c.item), '')) AS pruefsumme FROM public.civic_stages c;
-- Ketten ohne Standort: diese Dörfer sehen im Gemeindebau-Reiter die Schaltfläche „Platz wählen“ (civic_place).
SELECT 'ohne_standort' AS art, s.realm AS welt, d.chain AS kette, count(DISTINCT c.seed_id) AS doerfer
  FROM public.civic_stages c JOIN public.civic_stage_defs d ON d.item = c.item JOIN public.seeds s ON s.id = c.seed_id
 WHERE NOT EXISTS (SELECT 1 FROM public.civic_sites cs WHERE cs.seed_id = c.seed_id AND cs.chain = d.chain) GROUP BY s.realm, d.chain ORDER BY s.realm, d.chain;
SELECT 'standorte' AS art, cs.realm AS welt, cs.chain AS kette, count(*) AS standorte FROM public.civic_sites cs GROUP BY cs.realm, cs.chain ORDER BY cs.realm, cs.chain;

ROLLBACK;
