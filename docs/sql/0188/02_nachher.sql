-- Variante C, Migration 0188 (Schattenbetrieb) – 02 NACHHER-Prüfung. NUR LESEND.
-- Ausführen unmittelbar NACH dem Einspielen von 0188. Jede Zeile der Art "pruefung" muss ok = true zeigen.
-- Bei ok = false: Befund melden; Rücknahme nur nach Freigabe (docs/sql/0188/03_ruecknahme.sql).
BEGIN TRANSACTION READ ONLY;

SELECT 'identitaet' AS art, current_database() AS datenbank,
       (SELECT d.oid FROM pg_database d WHERE d.datname = current_database()) AS datenbank_oid,
       current_setting('server_version') AS version, now() AS zeit,
       (SELECT max(id) FROM drizzle.__drizzle_migrations) AS hoechste_live_id;

SELECT 'pruefung' AS art, p.pruefung, p.ok, p.befund FROM (
  SELECT '0188 steht im Journal' AS pruefung, EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash = '92c30812133690306940b8bfb359df00c86c8b4e580029099469574a39ace7ae') AS ok, '-' AS befund
  UNION ALL
  SELECT 'die zwei Tabellen bestehen, Zeilenregeln aktiv',
         (SELECT count(*) = 2 FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relname IN ('village_accounts', 'village_money_events') AND c.relrowsecurity), '-'
  UNION ALL
  SELECT 'Spieler und Gast: kein Schreibrecht auf die zwei Tabellen',
         NOT EXISTS (SELECT 1 FROM unnest(ARRAY['village_accounts', 'village_money_events']) t, unnest(ARRAY['anon', 'authenticated']) r, unnest(ARRAY['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) pr
                     WHERE has_table_privilege(r, 'public.' || t, pr)), '-'
  UNION ALL
  SELECT '18 neue Funktionen (money_*, civic_cash_from_v2, village_money_events_keep), alle mit festem search_path, keine für Spieler oder Gast ausführbar',
         (SELECT count(*) = 18 AND bool_and(coalesce(f.proconfig::text, '') LIKE '%search_path=public%' AND NOT has_function_privilege('anon', f.oid, 'execute') AND NOT has_function_privilege('authenticated', f.oid, 'execute'))
            FROM pg_proc f WHERE f.pronamespace = 'public'::regnamespace AND (f.proname LIKE 'money\_%' OR f.proname IN ('civic_cash_from_v2', 'village_money_events_keep'))),
         (SELECT count(*)::text FROM pg_proc f WHERE f.pronamespace = 'public'::regnamespace AND (f.proname LIKE 'money\_%' OR f.proname IN ('civic_cash_from_v2', 'village_money_events_keep')))
  UNION ALL
  SELECT 'Sperr-Trigger a_tax_spend_lock und Buchungs-Trigger zz_money_book liegen je auf genau den zwölf Geldtabellen',
         (SELECT count(*) = 2 AND min(l) = 'building_moves,encounters,gifts,market_sales,princely_tasks,purchases,quest_claims,referrals,tax_receipts,twin_works,village_visits,wonder_finds' AND max(l) = min(l)
            FROM (SELECT t.tgname, string_agg(c.relname, ',' ORDER BY c.relname) l FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
                   WHERE c.relnamespace = 'public'::regnamespace AND NOT t.tgisinternal AND t.tgname IN ('a_tax_spend_lock', 'zz_money_book') GROUP BY 1) q), '-'
  UNION ALL
  SELECT 'Reihenfolge je Tabelle und je INSERT/UPDATE/DELETE: a_tax_spend_lock ist der erste BEFORE-ROW-Trigger, zz_money_book der letzte AFTER-ROW-Trigger; für UPDATE und DELETE gibt es keinen weiteren BEFORE-Trigger',
         NOT EXISTS (SELECT 1 FROM (
             SELECT c.relname, ev.name, (t.tgtype & 2) = 2 AS before, array_agg(t.tgname::text ORDER BY t.tgname) AS names
               FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid, (VALUES ('INSERT', 4), ('DELETE', 8), ('UPDATE', 16)) ev(name, bit)
              WHERE c.relnamespace = 'public'::regnamespace AND NOT t.tgisinternal AND (t.tgtype & ev.bit) = ev.bit
                AND c.relname IN ('building_moves','encounters','gifts','market_sales','princely_tasks','purchases','quest_claims','referrals','tax_receipts','twin_works','village_visits','wonder_finds')
              GROUP BY 1, 2, 3) q
            WHERE (q.before AND q.names[1] <> 'a_tax_spend_lock') OR (NOT q.before AND q.names[array_length(q.names, 1)] <> 'zz_money_book')
               OR (q.before AND q.name <> 'INSERT' AND array_length(q.names, 1) <> 1)), '-'
  UNION ALL
  SELECT 'auf den zwölf Tabellen liegt kein Anweisungs-, INSTEAD-OF- oder TRUNCATE-Trigger',
         NOT EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace AND NOT t.tgisinternal
                      AND c.relname IN ('building_moves','encounters','gifts','market_sales','princely_tasks','purchases','quest_claims','referrals','tax_receipts','twin_works','village_visits','wonder_finds')
                      AND ((t.tgtype & 1) = 0 OR (t.tgtype & 64) = 64 OR (t.tgtype & 32) = 32)), '-'
  UNION ALL
  SELECT 'Reservierungen sind nicht Teil von 0188 (späteres Markt-Arbeitspaket)',
         to_regclass('public.village_res' || 'ervations') IS NULL AND NOT EXISTS (SELECT 1 FROM pg_proc f WHERE f.pronamespace = 'public'::regnamespace AND f.proname IN ('money_res' || 'erve', 'money_release', 'money_available')), '-'
  UNION ALL
  SELECT 'keine Funktion sperrt die Dorfzeile mehr mit FOR UPDATE',
         NOT EXISTS (SELECT 1 FROM pg_proc f WHERE f.pronamespace = 'public'::regnamespace AND f.prosrc ~* 'seeds[^;]*FOR UPDATE'),
         coalesce((SELECT string_agg(f.oid::regprocedure::text, ', ') FROM pg_proc f WHERE f.pronamespace = 'public'::regnamespace AND f.prosrc ~* 'seeds[^;]*FOR UPDATE'), '-')
  UNION ALL
  SELECT 'Schattenbetrieb: keine bestehende Funktion verwendet die neuen Tabellen oder Funktionen',
         NOT EXISTS (SELECT 1 FROM pg_proc f WHERE f.pronamespace = 'public'::regnamespace
                      AND f.prosrc ~ '(village_accounts|village_money_events|\mmoney_[a-z_]+\(|civic_cash_from_v2)'
                      AND NOT (f.proname LIKE 'money\_%' OR f.proname IN ('civic_cash_from_v2', 'village_money_events_keep', 'tax_spend_lock'))),
         coalesce((SELECT string_agg(f.oid::regprocedure::text, ', ') FROM pg_proc f WHERE f.pronamespace = 'public'::regnamespace
                      AND f.prosrc ~ '(village_accounts|village_money_events|\mmoney_[a-z_]+\(|civic_cash_from_v2)'
                      AND NOT (f.proname LIKE 'money\_%' OR f.proname IN ('civic_cash_from_v2', 'village_money_events_keep', 'tax_spend_lock'))), '-')
  UNION ALL
  SELECT 'die Lesefunktionen des Bestands verwenden weiter den Kassengang (village_balance → village_balance_walk)',
         position('village_balance_walk' in (SELECT f.prosrc FROM pg_proc f WHERE f.oid = to_regprocedure('public.village_balance(uuid)'))) > 0, '-'
  UNION ALL
  SELECT 'jedes übernommene Dorf: Kontostand = village_balance (Stichprobe: alle Konten)',
         NOT EXISTS (SELECT 1 FROM public.village_accounts a WHERE a.imported_at IS NOT NULL AND a.derived_through >= now() - interval '5 minutes' AND a.balance <> public.village_balance(a.seed_id)),
         (SELECT count(*)::text || ' Konten, davon ' || count(*) FILTER (WHERE a.derived_through >= now() - interval '5 minutes')::text || ' in den letzten fünf Minuten abgeglichen' FROM public.village_accounts a)
) p;

SELECT 'pruefung' AS art, 'Funktion ' || w.sig || ' hat den erwarteten neuen Rumpf (FOR NO KEY UPDATE)' AS pruefung,
       coalesce(md5(f.prosrc) = w.md5, false) AS ok, coalesce(md5(f.prosrc), 'fehlt') AS befund
FROM (VALUES
  ('tax_spend_lock()',                                  '516c15d298e80ec7e5cafd2f9a72d739'),
  ('resource_ledger_guard()',                           '9c9c3b76ad1bd87c58b20924e2f9ecd8'),
  ('ratsbuch_refresh_at(uuid,date)',                    '67b59cb8b48c5739ca8c270b4dd8620e'),
  ('civic_open(uuid,text,integer)',                     '115f5d346e3987388d3821de5e98877a'),
  ('resource_refresh_try(uuid,date)',                   'd73a7834c58d13aac21d7a9c4b361051'),
  ('civic_raise_budget_v2(uuid,text,integer,integer)',  'ba40811f43002bd9e5b9e8c68978e9a0'),
  ('stift_enter(uuid,text,integer)',                    '3ec3198e7b96df40adf30d1802486c10'),
  ('civic_place(uuid,text)',                            '5a585c649f5db349b219ebcb2687fd26')
) w(sig, md5) LEFT JOIN pg_proc f ON f.oid = to_regprocedure('public.' || w.sig)
ORDER BY 2;

ROLLBACK;
