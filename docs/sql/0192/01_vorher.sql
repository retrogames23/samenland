-- Variante C, Migration 0192 (Schattenbetrieb) – 01 VORHER-Prüfung. NUR LESEND.
-- Ausführen unmittelbar VOR dem Einspielen von 0192. Jede Zeile der Art "pruefung" muss ok = true zeigen.
-- Bei ok = false: nicht einspielen, nichts reparieren, Befund melden.
-- Die Migration prüft die sieben Funktionen beim Einspielen selbst noch einmal (Rumpf-md5, Sperranweisung genau
-- einmal) und bricht sonst ab; ebenso prüft sie 0191 (Aufgabe-Sperre: Rumpf beider Funktionen, Journal-Eintrag).
-- Diese Vorprüfung zeigt denselben Befund vorab und ohne Schreibzugriff.
BEGIN TRANSACTION READ ONLY;

SELECT 'identitaet' AS art, current_database() AS datenbank,
       (SELECT d.oid FROM pg_database d WHERE d.datname = current_database()) AS datenbank_oid,
       current_setting('server_version') AS version, now() AS zeit,
       (SELECT max(id) FROM drizzle.__drizzle_migrations) AS hoechste_live_id;

SELECT 'pruefung' AS art, p.pruefung, p.ok, p.befund FROM (
  SELECT '0192 noch nicht im Journal' AS pruefung, NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash = 'a5bc0ee76ebe722d55d4d293a5223244ff172c60b2d4ba3a412772fa20f42903') AS ok, '-' AS befund
  UNION ALL
  SELECT 'die neuen Tabellen und Funktionen existieren noch nicht',
         to_regclass('public.village_money_events') IS NULL AND to_regclass('public.village_accounts') IS NULL
         AND NOT EXISTS (SELECT 1 FROM pg_proc f JOIN pg_namespace n ON n.oid = f.pronamespace WHERE n.nspname = 'public' AND (f.proname LIKE 'money\_%' OR f.proname IN ('civic_cash_from_v2', 'village_money_events_keep'))),
         coalesce((SELECT string_agg(f.proname, ',') FROM pg_proc f JOIN pg_namespace n ON n.oid = f.pronamespace WHERE n.nspname = 'public' AND (f.proname LIKE 'money\_%' OR f.proname IN ('civic_cash_from_v2', 'village_money_events_keep'))), '-')
  UNION ALL
  SELECT 'Voraussetzungen vorhanden: Kassengang (0118), Altbestand, Hochzeits- und Überfallliste, civic_cash_from',
         to_regprocedure('public.village_balance_walk(uuid,timestamptz,timestamptz)') IS NOT NULL AND to_regprocedure('public.village_balance_legacy(uuid,timestamptz)') IS NOT NULL
         AND to_regprocedure('public.village_balance(uuid)') IS NOT NULL AND to_regprocedure('public.civic_cash_from(uuid,timestamptz)') IS NOT NULL
         AND EXISTS (SELECT 1 FROM pg_proc f WHERE f.pronamespace = 'public'::regnamespace AND f.proname = 'village_wedding_list')
         AND EXISTS (SELECT 1 FROM pg_proc f WHERE f.pronamespace = 'public'::regnamespace AND f.proname = 'village_raid_list'), '-'
  UNION ALL
  SELECT '0191 (Aufgabe-Sperre) steht im Journal', EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash = 'ef72cc827dc53df13bb591113a77811fdf0ee2b2447d5e39e663ff32bef21224'), 'Hash der Datei 0191_aufgabe_sperre.sql'
  UNION ALL
  SELECT '0191 (Aufgabe-Sperre) liegt vor: abandon_village und purge_user_data haben den Rumpf von 0191',
         coalesce((SELECT md5(f.prosrc) FROM pg_proc f WHERE f.oid = to_regprocedure('public.abandon_village(uuid)')) = 'df878dbca9ff93e52005e56470666bc6' AND (SELECT md5(f.prosrc) FROM pg_proc f WHERE f.oid = to_regprocedure('public.purge_user_data(uuid)')) = '8789098f0e18d424a78c782b6d6707da', false),
         coalesce((SELECT md5(f.prosrc) FROM pg_proc f WHERE f.oid = to_regprocedure('public.abandon_village(uuid)')), 'fehlt') || ' / ' || coalesce((SELECT md5(f.prosrc) FROM pg_proc f WHERE f.oid = to_regprocedure('public.purge_user_data(uuid)')), 'fehlt')
  UNION ALL
  SELECT '0188 (Steingrube) liegt vollständig vor: die sechs Prüfpreise von move_price',
         ARRAY[public.move_price('steingrube'), public.move_price('herbs'), public.move_price('backhaus'), public.move_price('school'), public.move_price('belfry1'), public.move_price('rank2')] = ARRAY[50, 20, 50, 100, 150, NULL]::integer[], '-'
  UNION ALL
  SELECT '0189 (Straßenarchiv, Wirtschaftsintegrität) liegt vor: Archiv, Weltstand-Marke, geprüfte Steuerbuchung, Steuerwächter, Wohlstand zählt das Archiv',
         to_regclass('public.road_archive') IS NOT NULL AND to_regclass('public.village_world_rev') IS NOT NULL
         AND to_regprocedure('public.tax_receipts_book(uuid,jsonb,bigint)') IS NOT NULL AND to_regprocedure('public.economy_sync_strict()') IS NOT NULL
         AND EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace AND c.relname = 'tax_receipts' AND t.tgname = 'tax_receipts_sync_guard' AND t.tgenabled = 'O')
         AND coalesce(position('road_archive' in (SELECT f.prosrc FROM pg_proc f WHERE f.oid = to_regprocedure('public.village_civic_wealth(uuid,timestamptz)'))) > 0, false),
         'vollständige Prüfung von 0189: docs/sql/0189/05_zustand.sql'
  UNION ALL
  SELECT 'Sitzungszeitzone der Datenbank ist UTC (der Kassengang ordnet Steuertage zeitzonenabhängig, siehe docs/variante-c-schattenbetrieb.md)',
         current_setting('TimeZone') IN ('UTC', 'Etc/UTC', 'GMT', 'UCT', 'Zulu'), current_setting('TimeZone')
  UNION ALL
  SELECT 'Sperr-Trigger a_tax_spend_lock liegt heute genau auf den fünf Ausgabentabellen',
         (SELECT string_agg(c.relname, ',' ORDER BY c.relname) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace AND NOT t.tgisinternal AND t.tgname = 'a_tax_spend_lock')
           = 'building_moves,encounters,gifts,purchases,twin_works',
         coalesce((SELECT string_agg(c.relname, ',' ORDER BY c.relname) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace AND NOT t.tgisinternal AND t.tgname = 'a_tax_spend_lock'), '-')
  UNION ALL
  SELECT 'kein Trigger zz_money_book oder zz_money_flush vorhanden',
         NOT EXISTS (SELECT 1 FROM pg_trigger t WHERE NOT t.tgisinternal AND t.tgname IN ('zz_money_book', 'zz_money_flush')), '-'
  UNION ALL
  SELECT 'außer den acht benannten Funktionen sperrt keine Funktion die Dorfzeile mit FOR UPDATE',
         NOT EXISTS (SELECT 1 FROM pg_proc f WHERE f.pronamespace = 'public'::regnamespace AND f.prosrc ~* 'seeds[^;]*FOR UPDATE'
                      AND f.oid::regprocedure::text NOT IN ('tax_spend_lock()', 'resource_ledger_guard()', 'ratsbuch_refresh_at(uuid,date)', 'civic_open(uuid,text,integer)', 'resource_refresh_try(uuid,date)', 'civic_raise_budget_v2(uuid,text,integer,integer)', 'stift_enter(uuid,text,integer)', 'civic_place(uuid,text)')),
         coalesce((SELECT string_agg(f.oid::regprocedure::text, ', ') FROM pg_proc f WHERE f.pronamespace = 'public'::regnamespace AND f.prosrc ~* 'seeds[^;]*FOR UPDATE'), '-')
) p;

-- Die acht Funktionen, deren Dorfsperre 0192 umstellt: jede einzeln, mit dem Rumpf-Hash des Repositorys (main 132eb6d, unverändert seit a7aecfd).
SELECT 'pruefung' AS art, 'Funktion ' || w.sig || ' hat den erwarteten Rumpf' AS pruefung,
       coalesce(md5(f.prosrc) = w.md5, false) AS ok, coalesce(md5(f.prosrc), 'fehlt') AS befund
FROM (VALUES
  ('tax_spend_lock()',                                  'dc1b0f27578d7bdfaaf480accc20572a'),
  ('resource_ledger_guard()',                           'fd66c311bbd9f70674b122c090008e33'),
  ('ratsbuch_refresh_at(uuid,date)',                    '7d453119522e934371a8253f9ee45fa3'),
  ('civic_open(uuid,text,integer)',                     '578a8c3f58d1f914ab98002db19b13e3'),
  ('resource_refresh_try(uuid,date)',                   'e6b3324e0b6746f2fa4efddeec531c21'),
  ('civic_raise_budget_v2(uuid,text,integer,integer)',  '04191060f2bef7d7ba66a4661c2675a6'),
  ('stift_enter(uuid,text,integer)',                    '912c519e1094c2d610cbfd2ab449e93c'),
  ('civic_place(uuid,text)',                            'bdf47696f9ac35e9d6159d36668c0b4a')
) w(sig, md5) LEFT JOIN pg_proc f ON f.oid = to_regprocedure('public.' || w.sig)
ORDER BY 2;

-- Zur Kenntnis (kein ok/nicht ok): Schalter der geprüften Buchungswege aus 0189 und Größenordnung dessen, was die erste Berührung je Dorf übernimmt.
SELECT 'umfang' AS art, (SELECT e.strict_since FROM public.economy_sync_state e) AS strict_since, (SELECT count(*) FROM public.road_archive) AS archivierte_strassen, (SELECT count(*) FROM public.seeds WHERE user_id IS NOT NULL) AS doerfer,
       (SELECT count(*) FROM public.purchases) AS kaeufe, (SELECT count(*) FROM public.tax_receipts) AS steuerbelege,
       (SELECT max(n) FROM (SELECT count(*) n FROM public.purchases GROUP BY seed_id) q) AS meiste_kaeufe_eines_dorfs;

ROLLBACK;
