-- Migration 0192 in der Form EINER Anweisung (atomare Fassung, wie 0188 und 0189).
--
-- Variante C, Migration A – SCHATTENBETRIEB (vorbereitet, NICHT eingespielt bis zur Freigabe durch Stephan).
-- Zwischen den beiden Textmarken der EXECUTE-Zeile steht der eigentliche Migrationstext
-- (SHA-256 des eingebetteten Textes: 0db22c704b68351de087ce34fa1aaab6f3a090ce16d6883922822f75765a8177).
-- Eine DO-Anweisung ist in PostgreSQL unteilbar: Jeder Fehler – auch ein Zeitlimit oder ein beendetes Backend – nimmt
-- alles zurück, was sie getan hat, unabhängig davon, ob das ausführende Werkzeug eine Transaktion öffnet. Der Block hat
-- bewusst keinen EXCEPTION-Teil: Fehler der eingebetteten Migration werden unverändert weitergegeben.
-- Diese Datei NICHT in mehrere Anweisungen teilen und keine Trennmarke des Migrationswerkzeugs einfügen.
-- Die Registrierung im Migrationsregister übernimmt das Werkzeug wie bei jeder Migration.
--
-- Reihenfolge: 0188 (Steingrube) und 0189 (Straßenarchiv, Wirtschaftsintegrität) müssen vollständig vorliegen.
-- 0191 (Aufgabe-Sperre, PR #133) muss eingespielt sein: abandon_village und purge_user_data im Rumpf von 0191 (MD5), und –
-- wo es das Migrationsregister drizzle.__drizzle_migrations gibt – 0191 dort mit dem SHA-256 ihrer Datei eingetragen.
-- Fehlt eines davon, bricht 0192 ab. 0192 ändert diese beiden Funktionen nicht.
-- Wiederholungsschutz: 0192 hinterlässt 34 Stellen (2 Tabellen, 20 neue Funktionen, 4 Trigger – davon der Sperr-Trigger
-- a_tax_spend_lock umgestellt von fünf auf zwölf Tabellen –, 8 umgestellte Funktionen). Die Abfrage "pruef" vergleicht
-- jede Stelle mit ihrer erwarteten FASSUNG, nach demselben Verfahren wie 0189: Funktionen über vollständige Signatur,
-- Eigenschaften, Rechte und den MD5 ihres Quelltextes; Trigger über Tabellen, Funktion, Art, Zustand und vollständige
-- Definition; Tabellen über Spalten, Constraints, Indizes, Zeilensicherheit, Richtlinien und Rechte. Dieselbe Abfrage
-- steht wortgleich in docs/sql/0192/04_zustand.sql. Sie läuft mit leerem search_path.
--   34 passen                              -> bereits vollständig in der erwarteten Fassung: nichts tun
--   34 fehlen (keine neue Stelle vorhanden) -> ausführen (die acht umzustellenden Funktionen prüft der eingebettete
--                                              Text einzeln gegen den MD5 ihres Rumpfs und bricht bei Abweichung ab)
--   alles andere                             -> Abbruch mit Befund; nichts ausgeführt
-- Nach der Ausführung müssen alle 34 Stellen passen, sonst wird alles zurückgenommen.
DO $samenland_0192_atomar$
DECLARE
  pruef CONSTANT text := $samenland_0192_pruef$
WITH soll(art, stelle, soll) AS (VALUES
  ('tabelle', 'village_accounts', '98a306e151e975591cc2070090cf105f'),
  ('tabelle', 'village_money_events', '3d83b025978b485aec77cc3ffb8ea3aa'),
  ('funktion', 'civic_cash_from_v2(uuid,timestamp with time zone)', 'sql|f|s|t|f|integer|search_path=public|44c6cf3858d8a6ca46265720cc485500|001|1'),
  ('funktion', 'money_balance_at(uuid,timestamp with time zone)', 'sql|f|s|t|f|integer|search_path=public|711325f6959f781ec1b65bc77f805ac9|001|1'),
  ('funktion', 'money_book()', 'plpgsql|f|v|t|f|trigger|search_path=public|e4df4a3163e1a054a50c601da973f306|001|1'),
  ('funktion', 'money_check_interval()', 'sql|f|i|f|f|interval|search_path=public|75fa557ef13ab8667b579d40c38717a9|001|1'),
  ('funktion', 'money_early(text,jsonb)', 'plpgsql|f|s|t|t|uuid|search_path=public|f7b312810ec7c70900c336e0dbd0640e|001|1'),
  ('funktion', 'money_fingerprint(uuid,boolean)', 'sql|f|s|t|t|record|search_path=public|9399c722df1d72b171b74219b1cd7709|001|1'),
  ('funktion', 'money_flush()', 'plpgsql|f|v|t|f|trigger|search_path=public|9973fdb3e1855296b61f140794c31f4d|001|1'),
  ('funktion', 'money_import(uuid)', 'plpgsql|f|v|t|f|integer|search_path=public|63361e35002f978be4ba07cd17252ee1|001|1'),
  ('funktion', 'money_in_step(uuid)', 'sql|f|s|t|f|boolean|search_path=public|5453267404b8353f99b13e78dd9ab293|001|1'),
  ('funktion', 'money_lock(uuid,uuid)', 'plpgsql|f|v|t|f|void|search_path=public|654c711083524afc8ff62be168fee84c|001|1'),
  ('funktion', 'money_project(uuid,timestamp with time zone)', 'plpgsql|f|v|t|f|integer|search_path=public|d4b63dacda3d21a1fb2f2e7c24ebcd26|001|1'),
  ('funktion', 'money_put(uuid,text,text,timestamp with time zone,integer,integer)', 'plpgsql|f|v|t|f|timestamp with time zone|search_path=public|16d68ca59455a0f127abdb78d3dbae83|001|1'),
  ('funktion', 'money_roads_mark(uuid)', 'sql|f|s|t|f|bigint|search_path=public|e4f6e3804444adccf8e26f483be7a955|001|1'),
  ('funktion', 'money_rows(text,jsonb)', 'plpgsql|f|s|t|t|record|search_path=public|ff5a595ae0da4273af0ea9a2340f6dee|001|1'),
  ('funktion', 'money_settle(uuid)', 'plpgsql|f|v|t|f|integer|search_path=public|137400669c81371c73503403da20aa9f|001|1'),
  ('funktion', 'money_since()', 'sql|f|i|f|f|timestamp with time zone|search_path=public|cf94e816ccefac05f7c2583675fffcd3|001|1'),
  ('funktion', 'money_sync_derived(uuid)', 'plpgsql|f|v|t|f|timestamp with time zone|search_path=public|fcbcf5db767c504e8d4c1da70ead3d9f|001|1'),
  ('funktion', 'money_verify(uuid)', 'plpgsql|f|s|t|t|record|search_path=public|4ed563151a45e8000e3ab247d01b1c4c|001|1'),
  ('funktion', 'money_void(uuid,text,text)', 'plpgsql|f|v|t|f|timestamp with time zone|search_path=public|6325beaa5f5f9686463270aa511f7637|001|1'),
  ('funktion', 'village_money_events_keep()', 'plpgsql|f|v|f|f|trigger|search_path=public|39401447314953729ad1b72f15db4ebc|001|1'),
  ('umtrigger', 'a_tax_spend_lock', 'building_moves|31|O|CREATE TRIGGER a_tax_spend_lock BEFORE INSERT OR DELETE OR UPDATE ON public.building_moves FOR EACH ROW EXECUTE FUNCTION public.tax_spend_lock()|0|||f|f|f|f|-|-|f / encounters|31|O|CREATE TRIGGER a_tax_spend_lock BEFORE INSERT OR DELETE OR UPDATE ON public.encounters FOR EACH ROW EXECUTE FUNCTION public.tax_spend_lock()|0|||f|f|f|f|-|-|f / gifts|31|O|CREATE TRIGGER a_tax_spend_lock BEFORE INSERT OR DELETE OR UPDATE ON public.gifts FOR EACH ROW EXECUTE FUNCTION public.tax_spend_lock()|0|||f|f|f|f|-|-|f / market_sales|31|O|CREATE TRIGGER a_tax_spend_lock BEFORE INSERT OR DELETE OR UPDATE ON public.market_sales FOR EACH ROW EXECUTE FUNCTION public.tax_spend_lock()|0|||f|f|f|f|-|-|f / princely_tasks|31|O|CREATE TRIGGER a_tax_spend_lock BEFORE INSERT OR DELETE OR UPDATE ON public.princely_tasks FOR EACH ROW EXECUTE FUNCTION public.tax_spend_lock()|0|||f|f|f|f|-|-|f / purchases|31|O|CREATE TRIGGER a_tax_spend_lock BEFORE INSERT OR DELETE OR UPDATE ON public.purchases FOR EACH ROW EXECUTE FUNCTION public.tax_spend_lock()|0|||f|f|f|f|-|-|f / quest_claims|31|O|CREATE TRIGGER a_tax_spend_lock BEFORE INSERT OR DELETE OR UPDATE ON public.quest_claims FOR EACH ROW EXECUTE FUNCTION public.tax_spend_lock()|0|||f|f|f|f|-|-|f / referrals|31|O|CREATE TRIGGER a_tax_spend_lock BEFORE INSERT OR DELETE OR UPDATE ON public.referrals FOR EACH ROW EXECUTE FUNCTION public.tax_spend_lock()|0|||f|f|f|f|-|-|f / tax_receipts|31|O|CREATE TRIGGER a_tax_spend_lock BEFORE INSERT OR DELETE OR UPDATE ON public.tax_receipts FOR EACH ROW EXECUTE FUNCTION public.tax_spend_lock()|0|||f|f|f|f|-|-|f / twin_works|31|O|CREATE TRIGGER a_tax_spend_lock BEFORE INSERT OR DELETE OR UPDATE ON public.twin_works FOR EACH ROW EXECUTE FUNCTION public.tax_spend_lock()|0|||f|f|f|f|-|-|f / village_visits|31|O|CREATE TRIGGER a_tax_spend_lock BEFORE INSERT OR DELETE OR UPDATE ON public.village_visits FOR EACH ROW EXECUTE FUNCTION public.tax_spend_lock()|0|||f|f|f|f|-|-|f / wonder_finds|31|O|CREATE TRIGGER a_tax_spend_lock BEFORE INSERT OR DELETE OR UPDATE ON public.wonder_finds FOR EACH ROW EXECUTE FUNCTION public.tax_spend_lock()|0|||f|f|f|f|-|-|f'),
  ('trigger', 'zz_money_book', 'building_moves|29|O|CREATE TRIGGER zz_money_book AFTER INSERT OR DELETE OR UPDATE ON public.building_moves FOR EACH ROW EXECUTE FUNCTION public.money_book()|0|||f|f|f|f|-|-|f / encounters|29|O|CREATE TRIGGER zz_money_book AFTER INSERT OR DELETE OR UPDATE ON public.encounters FOR EACH ROW EXECUTE FUNCTION public.money_book()|0|||f|f|f|f|-|-|f / gifts|29|O|CREATE TRIGGER zz_money_book AFTER INSERT OR DELETE OR UPDATE ON public.gifts FOR EACH ROW EXECUTE FUNCTION public.money_book()|0|||f|f|f|f|-|-|f / market_sales|29|O|CREATE TRIGGER zz_money_book AFTER INSERT OR DELETE OR UPDATE ON public.market_sales FOR EACH ROW EXECUTE FUNCTION public.money_book()|0|||f|f|f|f|-|-|f / princely_tasks|29|O|CREATE TRIGGER zz_money_book AFTER INSERT OR DELETE OR UPDATE ON public.princely_tasks FOR EACH ROW EXECUTE FUNCTION public.money_book()|0|||f|f|f|f|-|-|f / purchases|29|O|CREATE TRIGGER zz_money_book AFTER INSERT OR DELETE OR UPDATE ON public.purchases FOR EACH ROW EXECUTE FUNCTION public.money_book()|0|||f|f|f|f|-|-|f / quest_claims|29|O|CREATE TRIGGER zz_money_book AFTER INSERT OR DELETE OR UPDATE ON public.quest_claims FOR EACH ROW EXECUTE FUNCTION public.money_book()|0|||f|f|f|f|-|-|f / referrals|29|O|CREATE TRIGGER zz_money_book AFTER INSERT OR DELETE OR UPDATE ON public.referrals FOR EACH ROW EXECUTE FUNCTION public.money_book()|0|||f|f|f|f|-|-|f / tax_receipts|29|O|CREATE TRIGGER zz_money_book AFTER INSERT OR DELETE OR UPDATE ON public.tax_receipts FOR EACH ROW EXECUTE FUNCTION public.money_book()|0|||f|f|f|f|-|-|f / twin_works|29|O|CREATE TRIGGER zz_money_book AFTER INSERT OR DELETE OR UPDATE ON public.twin_works FOR EACH ROW EXECUTE FUNCTION public.money_book()|0|||f|f|f|f|-|-|f / village_visits|29|O|CREATE TRIGGER zz_money_book AFTER INSERT OR DELETE OR UPDATE ON public.village_visits FOR EACH ROW EXECUTE FUNCTION public.money_book()|0|||f|f|f|f|-|-|f / wonder_finds|29|O|CREATE TRIGGER zz_money_book AFTER INSERT OR DELETE OR UPDATE ON public.wonder_finds FOR EACH ROW EXECUTE FUNCTION public.money_book()|0|||f|f|f|f|-|-|f'),
  ('trigger', 'zz_money_flush', 'building_moves|28|O|CREATE TRIGGER zz_money_flush AFTER INSERT OR DELETE OR UPDATE ON public.building_moves FOR EACH STATEMENT EXECUTE FUNCTION public.money_flush()|0|||f|f|f|f|-|-|f / encounters|28|O|CREATE TRIGGER zz_money_flush AFTER INSERT OR DELETE OR UPDATE ON public.encounters FOR EACH STATEMENT EXECUTE FUNCTION public.money_flush()|0|||f|f|f|f|-|-|f / gifts|28|O|CREATE TRIGGER zz_money_flush AFTER INSERT OR DELETE OR UPDATE ON public.gifts FOR EACH STATEMENT EXECUTE FUNCTION public.money_flush()|0|||f|f|f|f|-|-|f / market_sales|28|O|CREATE TRIGGER zz_money_flush AFTER INSERT OR DELETE OR UPDATE ON public.market_sales FOR EACH STATEMENT EXECUTE FUNCTION public.money_flush()|0|||f|f|f|f|-|-|f / princely_tasks|28|O|CREATE TRIGGER zz_money_flush AFTER INSERT OR DELETE OR UPDATE ON public.princely_tasks FOR EACH STATEMENT EXECUTE FUNCTION public.money_flush()|0|||f|f|f|f|-|-|f / purchases|28|O|CREATE TRIGGER zz_money_flush AFTER INSERT OR DELETE OR UPDATE ON public.purchases FOR EACH STATEMENT EXECUTE FUNCTION public.money_flush()|0|||f|f|f|f|-|-|f / quest_claims|28|O|CREATE TRIGGER zz_money_flush AFTER INSERT OR DELETE OR UPDATE ON public.quest_claims FOR EACH STATEMENT EXECUTE FUNCTION public.money_flush()|0|||f|f|f|f|-|-|f / referrals|28|O|CREATE TRIGGER zz_money_flush AFTER INSERT OR DELETE OR UPDATE ON public.referrals FOR EACH STATEMENT EXECUTE FUNCTION public.money_flush()|0|||f|f|f|f|-|-|f / tax_receipts|28|O|CREATE TRIGGER zz_money_flush AFTER INSERT OR DELETE OR UPDATE ON public.tax_receipts FOR EACH STATEMENT EXECUTE FUNCTION public.money_flush()|0|||f|f|f|f|-|-|f / twin_works|28|O|CREATE TRIGGER zz_money_flush AFTER INSERT OR DELETE OR UPDATE ON public.twin_works FOR EACH STATEMENT EXECUTE FUNCTION public.money_flush()|0|||f|f|f|f|-|-|f / village_visits|28|O|CREATE TRIGGER zz_money_flush AFTER INSERT OR DELETE OR UPDATE ON public.village_visits FOR EACH STATEMENT EXECUTE FUNCTION public.money_flush()|0|||f|f|f|f|-|-|f / wonder_finds|28|O|CREATE TRIGGER zz_money_flush AFTER INSERT OR DELETE OR UPDATE ON public.wonder_finds FOR EACH STATEMENT EXECUTE FUNCTION public.money_flush()|0|||f|f|f|f|-|-|f'),
  ('trigger', 'village_money_events_keep', 'village_money_events|t|19|O|CREATE TRIGGER village_money_events_keep BEFORE UPDATE ON public.village_money_events FOR EACH ROW EXECUTE FUNCTION public.village_money_events_keep()|0|||f|f|f|f|-|-|f'),
  ('umstellung', 'tax_spend_lock()', 'plpgsql|f|v|t|f|trigger|search_path=public|bfa90ad1872fdce453bb9af80adddebd|-|1'),
  ('umstellung', 'resource_ledger_guard()', 'plpgsql|f|v|t|f|trigger|search_path=public|9c9c3b76ad1bd87c58b20924e2f9ecd8|-|1'),
  ('umstellung', 'ratsbuch_refresh_at(uuid,date)', 'plpgsql|f|v|t|f|integer|search_path=public|67b59cb8b48c5739ca8c270b4dd8620e|-|1'),
  ('umstellung', 'civic_open(uuid,text,integer)', 'plpgsql|f|v|t|f|jsonb|search_path=public|115f5d346e3987388d3821de5e98877a|-|1'),
  ('umstellung', 'resource_refresh_try(uuid,date)', 'plpgsql|f|v|t|f|text|search_path=public|d73a7834c58d13aac21d7a9c4b361051|-|1'),
  ('umstellung', 'civic_raise_budget_v2(uuid,text,integer,integer)', 'plpgsql|f|v|t|f|jsonb|search_path=public|ba40811f43002bd9e5b9e8c68978e9a0|-|1'),
  ('umstellung', 'stift_enter(uuid,text,integer)', 'plpgsql|f|v|t|f|uuid|search_path=public|3ec3198e7b96df40adf30d1802486c10|-|1'),
  ('umstellung', 'civic_place(uuid,text)', 'plpgsql|f|v|t|f|jsonb|search_path=public|5a585c649f5db349b219ebcb2687fd26|-|1')
), ist AS (
  SELECT s.art, s.stelle, s.soll, CASE
    -- Funktion: vollständige Signatur, Sprache, Flüchtigkeit, SECURITY DEFINER, Rückgabe, Einstellungen, Quelltext (MD5),
    -- Ausführungsrechte (anon, authenticated, service_role; nur bei neuen Funktionen) und Zahl gleichnamiger Funktionen
    WHEN s.art IN ('funktion', 'umstellung') THEN coalesce(
      (SELECT concat_ws('|', l.lanname, p.prokind, p.provolatile, p.prosecdef, p.proretset, format_type(p.prorettype, NULL),
                        coalesce(array_to_string(p.proconfig, ','), '-'), md5(p.prosrc),
                        CASE WHEN s.art = 'funktion' THEN concat(has_function_privilege('anon', p.oid, 'EXECUTE')::integer,
                               has_function_privilege('authenticated', p.oid, 'EXECUTE')::integer,
                               has_function_privilege('service_role', p.oid, 'EXECUTE')::integer) ELSE '-' END,
                        (SELECT count(*) FROM pg_proc o WHERE o.pronamespace = p.pronamespace AND o.proname = p.proname))
         FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang WHERE p.oid = to_regprocedure('public.' || s.stelle)),
      (SELECT 'andere Signatur: ' || string_agg(pg_get_function_identity_arguments(o.oid), ' / ' ORDER BY o.oid)
         FROM pg_proc o WHERE o.pronamespace = 'public'::regnamespace AND o.proname = split_part(s.stelle, '(', 1) HAVING count(*) > 0))
    -- Trigger: Tabelle, Triggerfunktion public.<name>(), Art (Zeitpunkt und Ereignisse), eingeschaltet, die VOLLSTÄNDIGE
    -- Definition (pg_get_triggerdef: Zeitpunkt, Ereignisse, Spaltenliste, Zeile/Anweisung, Übergangstabellen,
    -- WHEN-Bedingung im Wortlaut, Funktion, Argumente) und die Katalogfelder dazu: Zahl und Inhalt der Argumente,
    -- Spaltenliste, WHEN vorhanden, Constraint-Trigger, aufschiebbar, Übergangstabellen, Eltern-Trigger; nirgends ein zweiter
    WHEN s.art IN ('trigger', 'umtrigger') THEN
      (SELECT string_agg(concat_ws('|', c.relname, t.tgfoid = to_regprocedure('public.' || s.stelle || '()'), t.tgtype, t.tgenabled,
                           pg_get_triggerdef(t.oid), t.tgnargs, encode(t.tgargs, 'hex'), t.tgattr::text,
                           t.tgqual IS NOT NULL, t.tgconstraint <> 0, t.tgdeferrable, t.tginitdeferred,
                           coalesce(t.tgoldtable::text, '-'), coalesce(t.tgnewtable::text, '-'), t.tgparentid <> 0), ' / ' ORDER BY c.relname)
         FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
        WHERE NOT t.tgisinternal AND c.relnamespace = 'public'::regnamespace AND t.tgname = s.stelle)
    -- Tabelle, als ein MD5 über: Spalten (Name, Typ, NOT NULL, vollständiger Vorgabe-Ausdruck, Identität, berechnet),
    -- Constraints (Name, Art, vollständige Definition einschließlich CHECK-Ausdruck und Fremdschlüsselziel),
    -- vollständige Indexdefinitionen (mit Ausdrücken und Prädikaten), Zeilensicherheit, Richtlinien (Befehl, Rollen,
    -- USING- und WITH-CHECK-Ausdruck), Tabellenrechte von anon, authenticated, service_role.
    -- Die Ausdrücke werden mit leerem search_path ausgegeben (alle Namen schemaqualifiziert); der Aufrufer stellt ihn ein.
    WHEN s.art = 'tabelle' THEN
      (SELECT md5(concat_ws(E'\n', c.relkind, c.relrowsecurity, c.relforcerowsecurity,
           coalesce((SELECT string_agg(concat_ws(':', a.attname, format_type(a.atttypid, a.atttypmod), a.attnotnull,
                              coalesce((SELECT pg_get_expr(d.adbin, d.adrelid) FROM pg_attrdef d WHERE d.adrelid = a.attrelid AND d.adnum = a.attnum), '-'),
                              a.attidentity, a.attgenerated), E'\n' ORDER BY a.attnum)
                       FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped), '-'),
           coalesce((SELECT string_agg(concat_ws(':', k.conname, k.contype, pg_get_constraintdef(k.oid)), E'\n' ORDER BY k.conname)
                       FROM pg_constraint k WHERE k.conrelid = c.oid), '-'),
           coalesce((SELECT string_agg(concat_ws(':', i.indisvalid, pg_get_indexdef(i.indexrelid)), E'\n' ORDER BY ic.relname)
                       FROM pg_index i JOIN pg_class ic ON ic.oid = i.indexrelid WHERE i.indrelid = c.oid), '-'),
           coalesce((SELECT string_agg(concat_ws(':', pl.polname, pl.polcmd, pl.polpermissive,
                              (SELECT coalesce(string_agg(CASE WHEN r.o = 0 THEN 'public' ELSE pg_get_userbyid(r.o) END, '+' ORDER BY 1), '-') FROM unnest(pl.polroles) r(o)),
                              coalesce(pg_get_expr(pl.polqual, pl.polrelid), '-'), coalesce(pg_get_expr(pl.polwithcheck, pl.polrelid), '-')), E'\n' ORDER BY pl.polname)
                       FROM pg_policy pl WHERE pl.polrelid = c.oid), '-'),
           (SELECT string_agg(concat(r.n, '=', has_table_privilege(r.n, c.oid, 'SELECT')::integer, has_table_privilege(r.n, c.oid, 'INSERT')::integer,
                              has_table_privilege(r.n, c.oid, 'UPDATE')::integer, has_table_privilege(r.n, c.oid, 'DELETE')::integer), ',' ORDER BY r.n)
              FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) r(n))))
         FROM pg_class c WHERE c.oid = to_regclass('public.' || s.stelle))
    END AS ist
  FROM soll s
)
SELECT count(*) FILTER (WHERE i.ist IS NOT DISTINCT FROM i.soll)::integer AS passt,
       count(*) FILTER (WHERE i.ist IS NULL OR (i.art IN ('umstellung', 'umtrigger') AND i.ist IS DISTINCT FROM i.soll))::integer AS fehlt,
       count(*) FILTER (WHERE i.ist IS NOT NULL AND i.ist IS DISTINCT FROM i.soll AND i.art NOT IN ('umstellung', 'umtrigger'))::integer AS weicht_ab,
       count(*)::integer AS erwartet,
       coalesce(string_agg(i.art || ' ' || i.stelle || CASE WHEN i.ist IS NULL THEN ' fehlt' WHEN i.art IN ('umstellung', 'umtrigger') THEN ' nicht in der Fassung von 0192'
                             ELSE ' weicht ab' END, '; ' ORDER BY i.art, i.stelle) FILTER (WHERE i.ist IS DISTINCT FROM i.soll), '-') AS befund
  FROM ist i
$samenland_0192_pruef$;
  preise integer[];
  suchpfad text;
  -- Stand von 0191 (drizzle/migrations/0191_aufgabe_sperre.sql): Rumpf-MD5 der beiden Funktionen und SHA-256 der Datei
  sperre_abandon CONSTANT text := 'df878dbca9ff93e52005e56470666bc6';
  sperre_purge   CONSTANT text := '8789098f0e18d424a78c782b6d6707da';
  sperre_datei   CONSTANT text := 'ef72cc827dc53df13bb591113a77811fdf0ee2b2447d5e39e663ff32bef21224';
  ist_abandon text; ist_purge text; registriert boolean;
  passt integer; fehlt integer; weicht_ab integer; erwartet integer; befund text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  -- Reihenfolge: 0188 muss vollständig eingespielt sein (alle sechs Prüfpreise); 0189 prüft der eingebettete Text
  preise := ARRAY[public.move_price('steingrube'), public.move_price('herbs'), public.move_price('backhaus'), public.move_price('school'), public.move_price('belfry1'), public.move_price('rank2')];
  IF preise <> ARRAY[50, 20, 50, 100, 150, NULL]::integer[] THEN
    RAISE EXCEPTION '0192: Migration 0188 liegt nicht vollständig vor (steingrube, herbs, backhaus, school, belfry1, rank2 = %) – nichts ausgeführt', preise;
  END IF;
  suchpfad := current_setting('search_path');
  PERFORM set_config('search_path', '', true);
  EXECUTE pruef INTO passt, fehlt, weicht_ab, erwartet, befund;
  PERFORM set_config('search_path', suchpfad, true);
  IF erwartet <> 34 THEN RAISE EXCEPTION '0192: die Zustandsprüfung umfasst % statt 34 Stellen', erwartet; END IF;
  IF passt = 34 THEN
    RAISE NOTICE '0192: bereits vollständig in der erwarteten Fassung eingespielt (34 von 34) – nichts zu tun';
    RETURN;
  END IF;
  IF fehlt <> 34 THEN
    RAISE EXCEPTION '0192: TEILZUSTAND ODER ABWEICHUNG – % von 34 Stellen in der erwarteten Fassung, % fehlen, % weichen ab. Nichts ausgeführt, nichts reparieren, melden. Befund: %', passt, fehlt, weicht_ab, left(befund, 1800);
  END IF;
  -- Voraussetzung 0191 (Aufgabe-Sperre): beide Funktionen im Rumpf von 0191, und 0191 im Migrationsregister, wo es eines gibt
  SELECT md5(p.prosrc) INTO ist_abandon FROM pg_catalog.pg_proc p WHERE p.oid = pg_catalog.to_regprocedure('public.abandon_village(uuid)');
  SELECT md5(p.prosrc) INTO ist_purge FROM pg_catalog.pg_proc p WHERE p.oid = pg_catalog.to_regprocedure('public.purge_user_data(uuid)');
  IF ist_abandon IS DISTINCT FROM sperre_abandon OR ist_purge IS DISTINCT FROM sperre_purge THEN
    RAISE EXCEPTION '0192: Migration 0191 (Aufgabe-Sperre) liegt nicht in der erwarteten Fassung vor (md5 abandon_village %, purge_user_data %; erwartet % und %) – nichts ausgeführt',
      coalesce(ist_abandon, 'fehlt'), coalesce(ist_purge, 'fehlt'), sperre_abandon, sperre_purge;
  END IF;
  IF pg_catalog.to_regclass('drizzle.__drizzle_migrations') IS NOT NULL THEN
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash = $1)' INTO registriert USING sperre_datei;
    IF NOT registriert THEN
      RAISE EXCEPTION '0192: Migration 0191 (Aufgabe-Sperre) ist im Migrationsregister nicht eingetragen (erwarteter Hash %) – nichts ausgeführt', sperre_datei;
    END IF;
  END IF;
  EXECUTE $samenland_0192_text$-- Variante C, Migration A – SCHATTENBETRIEB (vorbereitet, NICHT eingespielt bis zur Freigabe durch Stephan).
-- Notizen, Prüfpaket und Rücknahme: docs/variante-c-schattenbetrieb.md, docs/sql/0192. Tests: src/lib/variante-c.pg.test.ts.
--
-- Was diese Migration tut: Sie führt neben dem bestehenden Kassengang eine Ereignisliste je Dorf (village_money_events)
-- und einen daraus projizierten Kontostand (village_accounts). Trigger auf den zwölf Geldtabellen buchen jede Änderung mit.
-- Was sie NICHT tut: Kein bestehender Wächter und keine bestehende Lesefunktion liest die neuen Tabellen. village_balance,
-- village_balance_walk, civic_cash_from, wedding_money_check und alle Guards rechnen unverändert wie zuvor. Es gibt keinen
-- neuen Client-Aufrufweg (keine Marktfunktion, keine Reservierung, kein Geschenk-RPC). Die Umschaltung der Lesewege ist
-- eine eigene, spätere Migration mit eigener Freigabe.
--
-- Änderungen am bestehenden Verhalten, alle ohne Wirkung auf Spielregeln:
--   1. Die Dorfsperre (seeds-Zeile) wird in tax_spend_lock und sieben weiteren Funktionen von FOR UPDATE auf
--      FOR NO KEY UPDATE umgestellt. Der gegenseitige Ausschluss der Buchungen eines Dorfes bleibt gleich; die Sperre
--      kollidiert aber nicht mehr mit Fremdschlüsselprüfungen (gegenseitige Gaben verklemmten sich bisher).
--   2. Der Sperr-Trigger a_tax_spend_lock liegt jetzt auf allen zwölf Geldtabellen (auch Einnahmen und Steuerquittungen),
--      für INSERT, UPDATE und DELETE, und sperrt bei gifts und referrals beide Dörfer in fester Reihenfolge. Ein UPDATE,
--      das kein Geld bewegt, sperrt nichts. Ein DELETE nimmt zuerst die Hochzeitssperren (0189) des Dorfes und seiner
--      Straßenpartner, dann die Dorfzeile – die Reihenfolge von tax_receipts_book und der Straßenarchivierung.
--   3. Je Tabelle ein Zeilen-Trigger zz_money_book (bucht die Ereignisse) und ein Anweisungs-Trigger zz_money_flush
--      (rechnet jedes berührte Dorf einmal je Anweisung neu).
--
-- Verhältnis zu 0189 (Straßenarchiv, Wirtschaftsintegrität): nichts daran wird geändert. Der Steuerwächter
-- tax_receipts_sync_guard feuert nach a_tax_spend_lock (Namensreihenfolge) und vor zz_money_book; verweigert er, wird
-- nichts gebucht. tax_receipts_book bucht wie bisher; der Schatten liest seine Zeilen über die Trigger mit. Mitgiften
-- kommen aus village_wedding_list und damit aus village_civic_wealth, das seit 0189 archivierte Straßen bis zu ihrer
-- Löschgrenze mitzählt: bereits entstandene Hochzeitsereignisse behalten ihren Straßenbonus, spätere nicht.
--
-- Grundsatz: Die Fachtabellen (purchases, encounters, gifts, …) bleiben die Quelle der Geschäftsvorfälle. Die Eingangsdaten
-- eines Ereignisses sind unveränderlich; net und balance_after sind eine reine, jederzeit neu berechenbare Projektion
-- derselben Rechenregel wie village_balance_walk (0118). Es gibt keine Ausgleichs- oder Stornozeilen mit eigenem Betrag:
-- ein Storno nimmt ein Ereignis aus der Rechnung, die Projektion wird ab dem frühesten betroffenen Zeitpunkt neu gerechnet.
-- Die Überfall-Untergrenze bleibt wie im Bestand: ein Verlust kann die Kasse auf null bringen, nie darunter.
--
-- Dieser Text steht eingebettet in der einen Anweisung der Migrationsdatei; den Wiederholungsschutz trägt der Rahmen.

DO $do$ BEGIN
  IF to_regclass('public.village_money_events') IS NOT NULL THEN RAISE EXCEPTION 'Variante C (0192) ist in dieser Datenbank bereits eingespielt'; END IF;
  IF to_regprocedure('public.village_balance_walk(uuid,timestamptz,timestamptz)') IS NULL OR to_regprocedure('public.village_raid_list(uuid,timestamptz,timestamptz)') IS NULL
     OR to_regprocedure('public.village_wedding_list(uuid,timestamptz,text[])') IS NULL OR to_regprocedure('public.village_balance_legacy(uuid,timestamptz)') IS NULL THEN
    RAISE EXCEPTION 'Variante C (0192): Voraussetzung fehlt (Kassengang 0118 / Hochzeitsliste / Überfallliste / Altbestand)'; END IF;
  -- 0189 (Straßenarchiv, Weltstand-Marke, geprüfte Buchungswege) muss vorliegen: der Schatten liest die Hochzeitsliste
  -- des Bestands, die seit 0189 das Archiv mitzählt, und die Weltstand-Marke
  IF to_regclass('public.road_archive') IS NULL OR to_regclass('public.village_world_rev') IS NULL
     OR to_regprocedure('public.tax_receipts_book(uuid,jsonb,bigint)') IS NULL OR to_regprocedure('public.economy_sync_strict()') IS NULL OR to_regprocedure('public.wedding_lock_key(uuid)') IS NULL
     OR NOT EXISTS (SELECT 1 FROM pg_trigger t WHERE t.tgrelid = 'public.tax_receipts'::regclass AND t.tgname = 'tax_receipts_sync_guard' AND NOT t.tgisinternal)
     OR position('road_archive' in pg_get_functiondef('public.village_civic_wealth(uuid,timestamptz)'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'Variante C (0192): Migration 0189 (Straßenarchiv, Wirtschaftsintegrität) liegt nicht vollständig vor'; END IF;
END $do$;

-- ---------------------------------------------------------------------------------------------------------------------
-- TEIL 1 – Tabellen
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE public.village_accounts (
  seed_id         uuid PRIMARY KEY REFERENCES public.seeds(id) ON DELETE CASCADE,
  balance         integer NOT NULL DEFAULT 0,          -- Kontostand = greatest(0, raw_balance), wie village_balance
  raw_balance     integer NOT NULL DEFAULT 0,          -- Stand des Kassengangs ohne Schluss-Untergrenze
  last_seq        bigint  NOT NULL DEFAULT 0,          -- Zähler je Dorf; die Zeile ist zugleich die Sequenzsperre
  imported_at     timestamptz,                         -- Altbestand übernommen (money_import)
  derived_through timestamptz,                         -- Überfälle und Mitgiften bis hierhin abgeglichen
  derived_next    timestamptz,                         -- frühester Zeitpunkt, zu dem ein weiterer Überfall oder eine weitere Mitgift fällig wird
  roads_seen      bigint,                              -- Straßenmarke beim letzten Abgleich (money_roads_mark: Entscheidungen und Weltstand aus 0189)
  dirty_from      timestamptz,                         -- innerhalb einer Anweisung: ab hier ist die Projektion neu zu rechnen (money_flush leert das)
  derive_dirty    boolean NOT NULL DEFAULT false,      -- innerhalb einer Anweisung: Mitgiften/Überfälle/Eröffnungswert sind neu zu lesen
  opening_dirty   boolean NOT NULL DEFAULT false,      -- Eröffnungswert muss neu gelesen werden
  checked_at      timestamptz,                         -- letzte vollständige Abgleichsprobe (money_in_step + Eröffnungswert)
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.village_money_events (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  seed_id       uuid NOT NULL REFERENCES public.seeds(id) ON DELETE CASCADE,
  seq           bigint NOT NULL,                       -- Buchungsreihenfolge je Dorf (= Commit-Reihenfolge), nur Protokoll
  occurred_at   timestamptz NOT NULL,                  -- Ereigniszeit; darf in der Vergangenheit liegen
  rank          smallint NOT NULL CHECK (rank BETWEEN -1 AND 4),  -- -1 Eröffnung, 0 Steuer, 1 Mitgift, 2 Einnahme, 3 Ausgabe, 4 Überfall
  event_key     text NOT NULL,                         -- wie der Schlüssel k des Kassengangs: Tabellenbuchstabe + Zeilen-ID
  kind          text NOT NULL,
  amount        integer NOT NULL,                      -- brutto: >0 Einnahme, <0 Ausgabe; Überfall: Verlust (>0); Eröffnung: Anfangsstand
  booked_at     timestamptz NOT NULL DEFAULT clock_timestamp(),
  voided_at     timestamptz,                           -- Storno: Ereignis zählt nicht mehr (Zeile bleibt als Beleg)
  voided_seq    bigint,
  void_reason   text,
  net           integer,                               -- PROJEKTION: tatsächlich gebuchter Betrag nach Deckel / Untergrenze
  balance_after integer,                               -- PROJEKTION: Stand des Kassengangs nach diesem Ereignis
  UNIQUE (seed_id, seq),
  CHECK ((voided_at IS NULL) = (voided_seq IS NULL))
);
-- höchstens EIN gültiges Ereignis je Schlüssel: das ist der Idempotenzschlüssel jeder Buchung
CREATE UNIQUE INDEX village_money_events_live_key ON public.village_money_events (seed_id, event_key) WHERE voided_at IS NULL;
-- Reihenfolge des Kassengangs (ORDER BY t, r, k in 0118)
CREATE INDEX village_money_events_order ON public.village_money_events (seed_id, occurred_at, rank, event_key) WHERE voided_at IS NULL;

CREATE INDEX village_accounts_dirty ON public.village_accounts (seed_id) WHERE dirty_from IS NOT NULL OR derive_dirty;
ALTER TABLE public.village_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.village_money_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.village_accounts, public.village_money_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.village_accounts, public.village_money_events TO authenticated;
GRANT ALL ON public.village_accounts, public.village_money_events TO service_role;
REVOKE ALL ON SEQUENCE public.village_money_events_id_seq FROM PUBLIC, anon, authenticated;
CREATE POLICY "Owners read their account" ON public.village_accounts FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = village_accounts.seed_id AND s.user_id = auth.uid()));
CREATE POLICY "Owners read their money events" ON public.village_money_events FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = village_money_events.seed_id AND s.user_id = auth.uid()));


-- Eingangsdaten eines Ereignisses sind unveränderlich; nur Projektion und Storno dürfen geschrieben werden.
CREATE FUNCTION public.village_money_events_keep() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF (NEW.seed_id, NEW.seq, NEW.occurred_at, NEW.rank, NEW.event_key, NEW.kind, NEW.amount, NEW.booked_at)
     IS DISTINCT FROM (OLD.seed_id, OLD.seq, OLD.occurred_at, OLD.rank, OLD.event_key, OLD.kind, OLD.amount, OLD.booked_at) THEN
    RAISE EXCEPTION 'money event is immutable';
  END IF;
  IF OLD.voided_at IS NOT NULL AND (NEW.voided_at, NEW.voided_seq) IS DISTINCT FROM (OLD.voided_at, OLD.voided_seq) THEN
    RAISE EXCEPTION 'a void is final';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER village_money_events_keep BEFORE UPDATE ON public.village_money_events FOR EACH ROW EXECUTE FUNCTION public.village_money_events_keep();

-- ---------------------------------------------------------------------------------------------------------------------
-- TEIL 2 – Sperren
-- ---------------------------------------------------------------------------------------------------------------------
-- Die eine Dorfsperre. FOR NO KEY UPDATE statt FOR UPDATE: schließt andere Buchungen desselben Dorfes genauso aus,
-- kollidiert aber NICHT mit der FOR KEY SHARE-Sperre einer Fremdschlüsselprüfung (gifts, twin_works, first_roads, …).
CREATE FUNCTION public.money_since() RETURNS timestamptz LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $$ SELECT timestamptz '2026-11-12 00:00:00+00' $$;   -- derselbe feste Beginn wie village_balance / civic_cash_from

CREATE FUNCTION public.money_lock(_a uuid, _b uuid DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  -- zwei Dörfer immer in derselben Reihenfolge (kleinere ID zuerst)
  IF _b IS NOT NULL AND _a IS NOT NULL AND _b < _a THEN
    PERFORM 1 FROM public.seeds WHERE id = _b FOR NO KEY UPDATE;
    PERFORM 1 FROM public.seeds WHERE id = _a FOR NO KEY UPDATE;
  ELSE
    IF _a IS NOT NULL THEN PERFORM 1 FROM public.seeds WHERE id = _a FOR NO KEY UPDATE; END IF;
    IF _b IS NOT NULL AND _b IS DISTINCT FROM _a THEN PERFORM 1 FROM public.seeds WHERE id = _b FOR NO KEY UPDATE; END IF;
  END IF;
END $$;

-- ---------------------------------------------------------------------------------------------------------------------
-- TEIL 3 – Buchen, Stornieren, Projizieren
-- ---------------------------------------------------------------------------------------------------------------------
-- Ein Ereignis auf seinen Sollzustand bringen. Gibt die früheste betroffene Ereigniszeit zurück (NULL = nichts geändert).
-- Wiederholung mit denselben Werten ist wirkungslos (Schlüssel + Wertvergleich), nicht per ON CONFLICT.
CREATE FUNCTION public.money_put(_seed uuid, _key text, _kind text, _at timestamptz, _rank integer, _amount integer)
 RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE cur record; n bigint; hit timestamptz;
BEGIN
  SELECT e.id, e.occurred_at, e.rank, e.amount INTO cur FROM public.village_money_events e
   WHERE e.seed_id = _seed AND e.event_key = _key AND e.voided_at IS NULL;
  IF FOUND AND cur.occurred_at = _at AND cur.rank = _rank AND cur.amount = _amount THEN RETURN NULL; END IF;
  IF FOUND THEN
    UPDATE public.village_accounts SET last_seq = last_seq + 1 WHERE seed_id = _seed RETURNING last_seq INTO n;
    UPDATE public.village_money_events SET voided_at = clock_timestamp(), voided_seq = n, void_reason = 'replaced', net = NULL, balance_after = NULL WHERE id = cur.id;
    hit := cur.occurred_at;
  END IF;
  UPDATE public.village_accounts SET last_seq = last_seq + 1 WHERE seed_id = _seed RETURNING last_seq INTO n;
  IF n IS NULL THEN RAISE EXCEPTION 'no account for village %', _seed; END IF;
  INSERT INTO public.village_money_events (seed_id, seq, occurred_at, rank, event_key, kind, amount) VALUES (_seed, n, _at, _rank, _key, _kind, _amount);
  RETURN least(hit, _at);
END $$;

-- Storno: das Ereignis zählt nicht mehr. Wiederholung ist wirkungslos.
CREATE FUNCTION public.money_void(_seed uuid, _key text, _reason text) RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE cur record; n bigint;
BEGIN
  SELECT e.id, e.occurred_at INTO cur FROM public.village_money_events e WHERE e.seed_id = _seed AND e.event_key = _key AND e.voided_at IS NULL;
  IF NOT FOUND THEN RETURN NULL; END IF;
  UPDATE public.village_accounts SET last_seq = last_seq + 1 WHERE seed_id = _seed RETURNING last_seq INTO n;
  UPDATE public.village_money_events SET voided_at = clock_timestamp(), voided_seq = n, void_reason = _reason, net = NULL, balance_after = NULL WHERE id = cur.id;
  RETURN cur.occurred_at;
END $$;

-- Die Projektion: genau die Rechenregel von village_balance_walk (0118), ab _from vorwärts.
-- Startwert ist der Stand nach dem letzten Ereignis VOR _from (halboffene Grenze: < _from / >= _from).
-- Schreibt nur Zeilen, deren Werte sich ändern -> ein zweiter Lauf ändert nichts. Gibt die Zahl geänderter Zeilen zurück.
CREATE FUNCTION public.money_project(_seed uuid, _from timestamptz) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE bal integer := 0; e record; c2 timestamptz; c3 timestamptz; c4 timestamptz; cap integer; nt integer; changed integer := 0;
BEGIN
  IF _from IS NULL THEN RETURN 0; END IF;
  SELECT p.balance_after INTO bal FROM public.village_money_events p
   WHERE p.seed_id = _seed AND p.voided_at IS NULL AND p.occurred_at < _from
   ORDER BY p.occurred_at DESC, p.rank DESC, p.event_key DESC LIMIT 1;
  bal := coalesce(bal, 0);
  -- Truhenstufen wie im Kassengang: frühester Kauf je Stufe, Deckel nach Ereigniszeit
  SELECT min(created_at) FILTER (WHERE item = 'chest2'), min(created_at) FILTER (WHERE item = 'chest3'), min(created_at) FILTER (WHERE item = 'chest4')
    INTO c2, c3, c4 FROM public.purchases WHERE seed_id = _seed;
  FOR e IN SELECT v.id, v.occurred_at, v.rank, v.amount, v.net, v.balance_after FROM public.village_money_events v
            WHERE v.seed_id = _seed AND v.voided_at IS NULL AND v.occurred_at >= _from
            ORDER BY v.occurred_at, v.rank, v.event_key LOOP
    IF e.rank = -1 THEN nt := e.amount - bal;                                   -- Eröffnung setzt den Stand
    ELSIF e.rank = 4 THEN nt := greatest(0, bal - e.amount) - bal;              -- Überfall: nie unter null
    ELSIF e.amount > 0 THEN
      cap := CASE WHEN c4 <= e.occurred_at THEN 25000 WHEN c3 <= e.occurred_at THEN 10000 WHEN c2 <= e.occurred_at THEN 4000 ELSE 1200 END;
      nt := least(e.amount, greatest(0, cap - bal));                            -- Einnahme: nur bis zum Deckel
    ELSE nt := e.amount; END IF;                                                -- Ausgabe: ohne Untergrenze
    bal := bal + nt;
    IF e.net IS DISTINCT FROM nt OR e.balance_after IS DISTINCT FROM bal THEN
      UPDATE public.village_money_events SET net = nt, balance_after = bal WHERE id = e.id;
      changed := changed + 1;
    END IF;
  END LOOP;
  UPDATE public.village_accounts SET raw_balance = bal, balance = greatest(0, bal), updated_at = now()
   WHERE seed_id = _seed AND (raw_balance, balance) IS DISTINCT FROM (bal, greatest(0, bal));
  RETURN changed;
END $$;

-- ---------------------------------------------------------------------------------------------------------------------
-- TEIL 4 – Fachzeile -> Geldereignisse (eine Stelle für Trigger UND Altbestandsübernahme)
-- ---------------------------------------------------------------------------------------------------------------------
-- Entspricht Zeile für Zeile dem UNION in village_balance_walk: gleiche Tabellen, Vorzeichen, Schlüssel, Filter.
CREATE FUNCTION public.money_rows(_tbl text, _r jsonb)
 RETURNS TABLE (seed uuid, key text, kind text, at timestamptz, rank integer, amount integer)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v integer; t timestamptz; c timestamptz; d integer; s uuid; s2 uuid;
BEGIN
  IF _r IS NULL THEN RETURN; END IF;
  IF _tbl = 'tax_receipts' THEN
    s := (_r->>'seed_id')::uuid; d := (_r->>'day')::integer; v := (_r->>'income')::integer;
    SELECT x.created_at INTO c FROM public.seeds x WHERE x.id = s AND x.user_id IS NOT NULL;
    -- wie die Tagesreihe des Kassengangs: erst ab dem ersten Tag nach money_since(); Ereigniszeit mit festen 86400 s je Tag
    -- (unabhängig von der Sitzungszeitzone; der Bestand rechnet die Tageszugehörigkeit ebenfalls in Sekunden)
    IF c IS NULL OR v = 0 OR d < greatest(1, floor(extract(epoch FROM (public.money_since() - c)) / 86400)::integer + 1) THEN RETURN; END IF;
    seed := s; key := 'd' || lpad(d::text, 6, '0'); kind := 'tax'; at := c + make_interval(secs => d * 86400.0); rank := 0; amount := v; RETURN NEXT; RETURN;
  END IF;
  IF _tbl = 'gifts' THEN
    t := (_r->>'created_at')::timestamptz; v := coalesce((_r->>'amount')::integer, 0);
    IF v = 0 OR t < public.money_since() THEN RETURN; END IF;
    s := (_r->>'to_seed')::uuid; s2 := (_r->>'from_seed')::uuid;
    IF s IS NOT NULL AND EXISTS (SELECT 1 FROM public.seeds x WHERE x.id = s AND x.user_id IS NOT NULL) THEN
      seed := s; key := 'g' || (_r->>'id'); kind := 'gift'; at := t; amount := v; rank := CASE WHEN v > 0 THEN 2 ELSE 3 END; RETURN NEXT; END IF;
    IF s2 IS NOT NULL AND s2 IS DISTINCT FROM s AND EXISTS (SELECT 1 FROM public.seeds x WHERE x.id = s2 AND x.user_id IS NOT NULL) THEN
      seed := s2; key := 'g' || (_r->>'id'); kind := 'gift'; at := t; amount := -v; rank := CASE WHEN -v > 0 THEN 2 ELSE 3 END; RETURN NEXT; END IF;
    RETURN;
  END IF;
  IF _tbl = 'referrals' THEN
    t := (_r->>'created_at')::timestamptz; v := coalesce((_r->>'reward')::integer, 0);
    IF v = 0 OR t < public.money_since() THEN RETURN; END IF;
    FOR s IN SELECT x.id FROM public.seeds x WHERE x.id IN ((_r->>'referrer_seed')::uuid, (_r->>'referee_seed')::uuid) AND x.user_id IS NOT NULL LOOP
      seed := s; key := 'f' || (_r->>'id'); kind := 'referral'; at := t; amount := v; rank := CASE WHEN v > 0 THEN 2 ELSE 3 END; RETURN NEXT;
    END LOOP;
    RETURN;
  END IF;
  -- alle übrigen Tabellen: ein Dorf, ein Betrag
  SELECT CASE _tbl WHEN 'purchases' THEN 'p' WHEN 'encounters' THEN 'e' WHEN 'twin_works' THEN 't' WHEN 'building_moves' THEN 'b'
                   WHEN 'quest_claims' THEN 'q' WHEN 'market_sales' THEN 'm' WHEN 'village_visits' THEN 'v' WHEN 'wonder_finds' THEN 'o'
                   WHEN 'princely_tasks' THEN 'z' END INTO key;
  IF key IS NULL THEN RAISE EXCEPTION 'money_rows: unknown table %', _tbl; END IF;
  s := CASE WHEN _tbl = 'village_visits' THEN (_r->>'visitor_seed')::uuid ELSE (_r->>'seed_id')::uuid END;
  t := CASE WHEN _tbl = 'princely_tasks' THEN (_r->>'done_at')::timestamptz ELSE (_r->>'created_at')::timestamptz END;
  v := CASE WHEN _tbl IN ('purchases', 'encounters', 'twin_works', 'building_moves') THEN -coalesce((_r->>'cost')::integer, 0)
            ELSE coalesce((_r->>'reward')::integer, 0) END;
  IF s IS NULL OR t IS NULL OR v = 0 OR t < public.money_since() THEN RETURN; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.seeds x WHERE x.id = s AND x.user_id IS NOT NULL) THEN RETURN; END IF;
  seed := s; key := key || (_r->>'id'); kind := _tbl; at := t; amount := v; rank := CASE WHEN v > 0 THEN 2 ELSE 3 END; RETURN NEXT;
END $$;

-- Dörfer, für die eine Fachzeile Geld VOR dem festen Beginn bewegt: sie steckt im Eröffnungswert (village_balance_legacy),
-- der dann neu gelesen werden muss. Im Betrieb betrifft das nur spät gebuchte Steuerbelege sehr alter Tage.
CREATE FUNCTION public.money_early(_tbl text, _r jsonb) RETURNS SETOF uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE t timestamptz; c timestamptz; s uuid;
BEGIN
  IF _r IS NULL THEN RETURN; END IF;
  IF _tbl = 'tax_receipts' THEN
    s := (_r->>'seed_id')::uuid; SELECT x.created_at INTO c FROM public.seeds x WHERE x.id = s;
    IF c IS NOT NULL AND (_r->>'day')::integer < greatest(1, floor(extract(epoch FROM (public.money_since() - c)) / 86400)::integer + 1) THEN RETURN NEXT s; END IF;
    RETURN;
  END IF;
  t := CASE WHEN _tbl = 'princely_tasks' THEN (_r->>'done_at')::timestamptz ELSE (_r->>'created_at')::timestamptz END;
  IF t IS NULL OR t >= public.money_since() THEN RETURN; END IF;
  RETURN QUERY SELECT u FROM unnest(CASE _tbl
      WHEN 'gifts' THEN ARRAY[(_r->>'from_seed')::uuid, (_r->>'to_seed')::uuid]
      WHEN 'referrals' THEN ARRAY[(_r->>'referrer_seed')::uuid, (_r->>'referee_seed')::uuid]
      WHEN 'village_visits' THEN ARRAY[(_r->>'visitor_seed')::uuid]
      ELSE ARRAY[(_r->>'seed_id')::uuid] END) u WHERE u IS NOT NULL;
END $$;

-- Abgeleitete Ereignisse (keine Zeilen im Bestand): Eröffnung, Mitgiften, Überfälle. Vollständiger Abgleich gegen die
-- unveränderten Bestandsfunktionen village_balance_legacy / village_wedding_list / village_raid_list.
-- Straßenmarke eines Dorfes: Zahl seiner Straßenentscheidungen und die Weltstand-Marke aus 0189 (steigt bei jeder
-- Straßenlöschung, die das Dorf betrifft). Ändert sich eines von beiden, liest der Abgleich die Listen neu.
CREATE FUNCTION public.money_roads_mark(_seed uuid) RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT (SELECT count(*) FROM public.first_roads fr WHERE fr.seed_id = _seed OR fr.target_id = _seed)
       + 1000000 * coalesce((SELECT v.rev FROM public.village_world_rev v WHERE v.seed_id = _seed), 0) $$;

CREATE FUNCTION public.money_sync_derived(_seed uuid) RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE hit timestamptz; h timestamptz; r record; a record; n timestamptz := now(); keys text[];
BEGIN
  SELECT * INTO a FROM public.village_accounts WHERE seed_id = _seed;
  IF a.derived_through = n AND NOT a.opening_dirty THEN RETURN NULL; END IF;             -- in dieser Transaktion schon abgeglichen
  -- Noch nichts fällig: der nächste Überfall und die nächste Mitgift stehen fest, sobald ihr Vorgänger eingetreten ist
  -- (Überfälle sind ein reiner Kalender; der Abstand zur nächsten Hochzeit wird zum Zeitpunkt der vorigen berechnet).
  -- Ein Kauf von jetzt kann nur spätere Ereignisse ändern. So liest eine gewöhnliche Buchung die Listen des Bestands nicht.
  -- Seit 0189 (Straßenarchiv) ändert auch eine weggefallene Straße Vergangenes nicht mehr: sie zählt für das überlebende
  -- Dorf bis zu ihrer Löschgrenze weiter (road_archive [done_at, ended_at)). Trotzdem wird nach jeder Änderung an den
  -- Straßen des Dorfes (neue Entscheidung, Löschung = höhere Weltstand-Marke) einmal vollständig abgeglichen – das kostet
  -- einen Listenlauf und sichert, dass der Schatten jede künftige Regeländerung an den Straßen sofort mitliest. Was
  -- Vergangenes wirklich ändert, ist ein rückdatierter, geänderter oder gelöschter Gebäudekauf (money_book).
  IF NOT a.opening_dirty AND a.derived_next IS NOT NULL AND n < a.derived_next
     AND a.roads_seen IS NOT DISTINCT FROM public.money_roads_mark(_seed) THEN RETURN NULL; END IF;
  IF a.opening_dirty OR NOT EXISTS (SELECT 1 FROM public.village_money_events e WHERE e.seed_id = _seed AND e.event_key = 'opening' AND e.voided_at IS NULL) THEN
    hit := public.money_put(_seed, 'opening', 'opening', public.money_since(), -1, public.village_balance_legacy(_seed, public.money_since()));
  END IF;
  keys := '{}';
  -- Schlüssel = laufende Nummer in der Liste des Bestands (seit der Gründung gezählt), nicht der Zeitstempel: eindeutig
  -- auch dann, wenn zwei Ereignisse im selben Augenblick lägen.
  FOR r IN SELECT l.t, l.dowry, l.n FROM public.village_wedding_list(_seed, n, ARRAY['fisher','hunter','granary','dairy']) WITH ORDINALITY AS l(t, dowry, n) WHERE l.t > public.money_since() LOOP
    keys := keys || ('w' || lpad(r.n::text, 6, '0'));
    h := public.money_put(_seed, keys[array_upper(keys, 1)], 'wedding', r.t, 1, r.dowry); hit := least(hit, h);
  END LOOP;
  FOR r IN SELECT x.t, x.loss, x.n FROM public.village_raid_list(_seed, timestamptz '-infinity', n) WITH ORDINALITY AS x(t, loss, n) WHERE x.t > public.money_since() LOOP
    keys := keys || ('r' || lpad(r.n::text, 6, '0'));
    h := public.money_put(_seed, keys[array_upper(keys, 1)], 'raid', r.t, 4, r.loss); hit := least(hit, h);
  END LOOP;
  -- was der Bestand nicht mehr kennt (z. B. Überfall nach Kauf der Wache), wird storniert
  FOR r IN SELECT e.event_key FROM public.village_money_events e WHERE e.seed_id = _seed AND e.voided_at IS NULL AND e.kind IN ('wedding', 'raid') AND NOT (e.event_key = ANY (keys)) LOOP
    h := public.money_void(_seed, r.event_key, 'no longer derived'); hit := least(hit, h);
  END LOOP;
  -- Nächste Fälligkeit: Hochzeiten liegen höchstens 20 Tage auseinander, Überfälle höchstens 25. Ab dem Umschaltzeitpunkt
  -- der Hochzeitsbelege (heute Platzhalter 2100) können Belege nachträglich erscheinen – dann wird immer abgeglichen.
  UPDATE public.village_accounts SET derived_through = n, opening_dirty = false,
         roads_seen = public.money_roads_mark(_seed),
         derived_next = CASE WHEN n + interval '21 days' >= public.wedding_switch_since((SELECT s.realm FROM public.seeds s WHERE s.id = _seed)) THEN NULL
           ELSE least((SELECT min(l.t) FROM public.village_wedding_list(_seed, n + interval '21 days', ARRAY['fisher','hunter','granary','dairy']) l WHERE l.t > n),
                      (SELECT min(x.t) FROM public.village_raid_list(_seed, n, n + interval '40 days') x)) END
   WHERE seed_id = _seed;
  RETURN hit;
END $$;

-- Altbestand eines Dorfes übernehmen: dieselbe Zuordnung wie die Trigger, daher beliebig wiederholbar.
CREATE FUNCTION public.money_import(_seed uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE hit timestamptz; h timestamptz; r record; x record; n integer := 0; keys text[] := '{}';
BEGIN
  PERFORM public.money_lock(_seed);
  IF NOT EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = _seed AND s.user_id IS NOT NULL) THEN RETURN 0; END IF;
  INSERT INTO public.village_accounts (seed_id) VALUES (_seed) ON CONFLICT DO NOTHING;
  FOR r IN
      SELECT 'purchases' tbl, to_jsonb(p) j FROM public.purchases p WHERE p.seed_id = _seed
      UNION ALL SELECT 'encounters', to_jsonb(p) FROM public.encounters p WHERE p.seed_id = _seed
      UNION ALL SELECT 'twin_works', to_jsonb(p) FROM public.twin_works p WHERE p.seed_id = _seed
      UNION ALL SELECT 'building_moves', to_jsonb(p) FROM public.building_moves p WHERE p.seed_id = _seed
      UNION ALL SELECT 'gifts', to_jsonb(p) FROM public.gifts p WHERE p.to_seed = _seed OR p.from_seed = _seed
      UNION ALL SELECT 'quest_claims', to_jsonb(p) FROM public.quest_claims p WHERE p.seed_id = _seed
      UNION ALL SELECT 'market_sales', to_jsonb(p) FROM public.market_sales p WHERE p.seed_id = _seed
      UNION ALL SELECT 'referrals', to_jsonb(p) FROM public.referrals p WHERE p.referrer_seed = _seed OR p.referee_seed = _seed
      UNION ALL SELECT 'village_visits', to_jsonb(p) FROM public.village_visits p WHERE p.visitor_seed = _seed
      UNION ALL SELECT 'wonder_finds', to_jsonb(p) FROM public.wonder_finds p WHERE p.seed_id = _seed
      UNION ALL SELECT 'princely_tasks', to_jsonb(p) FROM public.princely_tasks p WHERE p.seed_id = _seed
      UNION ALL SELECT 'tax_receipts', to_jsonb(p) FROM public.tax_receipts p WHERE p.seed_id = _seed
  LOOP
    FOR x IN SELECT * FROM public.money_rows(r.tbl, r.j) m WHERE m.seed = _seed LOOP
      h := public.money_put(_seed, x.key, x.kind, x.at, x.rank, x.amount); hit := least(hit, h); n := n + 1; keys := keys || x.key;
    END LOOP;
  END LOOP;
  -- Ereignisse, deren Fachzeile es nicht mehr gibt (z. B. nach einer Wartung mit abgeschalteten Triggern)
  FOR r IN SELECT e.event_key FROM public.village_money_events e WHERE e.seed_id = _seed AND e.voided_at IS NULL
            AND e.kind NOT IN ('opening', 'wedding', 'raid') AND NOT (e.event_key = ANY (keys)) LOOP
    h := public.money_void(_seed, r.event_key, 'source row gone'); hit := least(hit, h);
  END LOOP;
  UPDATE public.village_accounts SET opening_dirty = true WHERE seed_id = _seed;
  h := public.money_sync_derived(_seed); hit := least(hit, h);
  PERFORM public.money_project(_seed, hit);
  UPDATE public.village_accounts SET imported_at = coalesce(imported_at, now()), checked_at = now() WHERE seed_id = _seed;
  RETURN n;
END $$;

-- Abgleichsprobe: stimmen die gebuchten Ereignisse Zeile für Zeile mit den Fachtabellen überein? Verglichen werden Anzahl,
-- Summe UND ein Fingerabdruck je Zeile (Schlüssel, Ereigniszeit, Betrag), aufsummiert – unabhängig von der Reihenfolge.
-- Anzahl und Summe allein übersehen z. B. eine gelöschte und eine gleich große neue Zeile, zwei sich aufhebende
-- Änderungen oder ein verschobenes Datum; der Fingerabdruck nicht. Stimmt die Probe nicht, wurde an den Triggern vorbei
-- geschrieben, und das Dorf wird neu übernommen (money_settle). Derselbe UNION wie der Kassengang (0118).
CREATE FUNCTION public.money_fingerprint(_seed uuid, _events boolean) RETURNS TABLE (n bigint, total bigint, mark numeric)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH c AS (SELECT s.created_at c FROM public.seeds s WHERE s.id = _seed), src AS (
      SELECT 'p' || id k, created_at t, -cost v FROM public.purchases WHERE NOT _events AND seed_id = _seed AND created_at >= public.money_since() AND coalesce(cost, 0) <> 0
      UNION ALL SELECT 'e' || id, created_at, -cost FROM public.encounters WHERE NOT _events AND seed_id = _seed AND created_at >= public.money_since() AND coalesce(cost, 0) <> 0
      UNION ALL SELECT 't' || id, created_at, -cost FROM public.twin_works WHERE NOT _events AND seed_id = _seed AND created_at >= public.money_since() AND coalesce(cost, 0) <> 0
      UNION ALL SELECT 'b' || id, created_at, -cost FROM public.building_moves WHERE NOT _events AND seed_id = _seed AND created_at >= public.money_since() AND coalesce(cost, 0) <> 0
      UNION ALL SELECT 'g' || id, created_at, amount FROM public.gifts WHERE NOT _events AND to_seed = _seed AND created_at >= public.money_since() AND coalesce(amount, 0) <> 0
      UNION ALL SELECT 'g' || id, created_at, -amount FROM public.gifts WHERE NOT _events AND from_seed = _seed AND to_seed IS DISTINCT FROM _seed AND created_at >= public.money_since() AND coalesce(amount, 0) <> 0
      UNION ALL SELECT 'q' || id, created_at, reward FROM public.quest_claims WHERE NOT _events AND seed_id = _seed AND created_at >= public.money_since() AND coalesce(reward, 0) <> 0
      UNION ALL SELECT 'm' || id, created_at, reward FROM public.market_sales WHERE NOT _events AND seed_id = _seed AND created_at >= public.money_since() AND coalesce(reward, 0) <> 0
      UNION ALL SELECT 'f' || id, created_at, reward FROM public.referrals WHERE NOT _events AND (referrer_seed = _seed OR referee_seed = _seed) AND created_at >= public.money_since() AND coalesce(reward, 0) <> 0
      UNION ALL SELECT 'v' || id, created_at, reward FROM public.village_visits WHERE NOT _events AND visitor_seed = _seed AND created_at >= public.money_since() AND coalesce(reward, 0) <> 0
      UNION ALL SELECT 'o' || id, created_at, reward FROM public.wonder_finds WHERE NOT _events AND seed_id = _seed AND created_at >= public.money_since() AND coalesce(reward, 0) <> 0
      UNION ALL SELECT 'z' || id, done_at, reward FROM public.princely_tasks WHERE NOT _events AND seed_id = _seed AND done_at >= public.money_since() AND coalesce(reward, 0) <> 0
      UNION ALL SELECT 'd' || lpad(x.day::text, 6, '0'), c.c + make_interval(secs => x.day * 86400.0), x.income FROM public.tax_receipts x, c
                 WHERE NOT _events AND x.seed_id = _seed AND x.income <> 0 AND x.day >= greatest(1, floor(extract(epoch FROM (public.money_since() - c.c)) / 86400)::integer + 1)
      UNION ALL SELECT e.event_key, e.occurred_at, e.amount FROM public.village_money_events e
                 WHERE _events AND e.seed_id = _seed AND e.voided_at IS NULL AND e.kind NOT IN ('opening', 'wedding', 'raid'))
  SELECT count(*), coalesce(sum(v), 0)::bigint,
         coalesce(sum(hashtextextended(k || '|' || (extract(epoch FROM t) * 1000000)::bigint::text || '|' || v::text, 0)::numeric), 0)
    FROM src $$;

CREATE FUNCTION public.money_in_step(_seed uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT (SELECT f FROM public.money_fingerprint(_seed, false) f) IS NOT DISTINCT FROM (SELECT f FROM public.money_fingerprint(_seed, true) f) $$;

-- Wie oft die vollständige Abgleichsprobe je Dorf läuft. Sie liest alle Geldzeilen des Dorfes und gehört deshalb nicht in
-- jede Buchung (Messung: docs/variante-c-schattenbetrieb.md). Zwischen zwei Proben bleibt ein Schreiben an den Triggern
-- vorbei unbemerkt – im Schattenbetrieb folgenlos; vor einer Umschaltung der Lesewege ist der Wert neu zu entscheiden.
CREATE FUNCTION public.money_check_interval() RETURNS interval LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$ SELECT interval '1 day' $$;

-- Dorf auf den aktuellen Stand bringen (unter gehaltener Dorfsperre): Konto anlegen bzw. Altbestand übernehmen,
-- abgeleitete Ereignisse bis jetzt abgleichen, Projektion ab der frühesten Änderung.
CREATE FUNCTION public.money_settle(_seed uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE imp timestamptz; b integer;
BEGIN
  PERFORM public.money_lock(_seed);
  IF NOT EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = _seed AND s.user_id IS NOT NULL) THEN RETURN NULL; END IF;
  SELECT a.imported_at INTO imp FROM public.village_accounts a WHERE a.seed_id = _seed;
  IF imp IS NULL THEN PERFORM public.money_import(_seed);
  ELSE
    -- höchstens einmal je money_check_interval(): vollständige Abgleichsprobe und Eröffnungswert gegen den Altbestand
    UPDATE public.village_accounts SET checked_at = now() WHERE seed_id = _seed AND (checked_at IS NULL OR checked_at <= now() - public.money_check_interval());
    IF FOUND THEN
      IF NOT public.money_in_step(_seed) THEN PERFORM public.money_import(_seed);
      ELSE UPDATE public.village_accounts SET opening_dirty = true WHERE seed_id = _seed; END IF;
    END IF;
    PERFORM public.money_project(_seed, public.money_sync_derived(_seed));
  END IF;
  SELECT a.balance INTO b FROM public.village_accounts a WHERE a.seed_id = _seed;
  RETURN b;
END $$;

-- ---------------------------------------------------------------------------------------------------------------------
-- TEIL 5 – Trigger auf den Fachtabellen
-- ---------------------------------------------------------------------------------------------------------------------
-- VOR der Zeile (Name a_… = feuert vor jedem Wächter): Dorfsperre(n) in fester Reihenfolge, dann Dorf abgleichen, damit
-- der Wächter einen aktuellen Kontostand liest. Ersetzt tax_spend_lock und sperrt jetzt auch die Einnahmewege.
CREATE OR REPLACE FUNCTION public.tax_spend_lock() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE j jsonb; ids uuid[] := '{}'; s uuid; w uuid;
BEGIN
  -- Eine Änderung, die kein Geld bewegt, sperrt nichts (wie vor 0192, als es für UPDATE keinen Sperr-Trigger gab). Das
  -- betrifft vor allem die Fremdschlüssel-Folgen beim Aufgeben eines Dorfes (0159: from_seed/to_seed, referrer_seed/
  -- referee_seed, visited_seed, partner_id werden NULL): die Buchung des ANDEREN Dorfes bleibt, wie sie ist. Ohne diese
  -- Ausnahme nähme das Aufgeben eines Dorfes die Sperren aller Dörfer, mit denen es je zu tun hatte, in beliebiger
  -- Reihenfolge. Geld bewegt eine Änderung, wenn sich die Geldereignisse der Zeile (money_rows) oder ihr Anteil am
  -- Eröffnungswert (money_early) unterscheiden, und immer, wenn sie einen Gebäudekauf betrifft (Truhen, Wache, Versorgung).
  IF TG_OP = 'UPDATE' AND NOT (TG_TABLE_NAME = 'purchases' AND position(':' in coalesce(to_jsonb(OLD)->>'item', ':')) * position(':' in coalesce(to_jsonb(NEW)->>'item', ':')) = 0)
     AND NOT EXISTS ((SELECT * FROM public.money_rows(TG_TABLE_NAME, to_jsonb(OLD)) EXCEPT SELECT * FROM public.money_rows(TG_TABLE_NAME, to_jsonb(NEW)))
                     UNION ALL (SELECT * FROM public.money_rows(TG_TABLE_NAME, to_jsonb(NEW)) EXCEPT SELECT * FROM public.money_rows(TG_TABLE_NAME, to_jsonb(OLD))))
     AND NOT EXISTS (SELECT public.money_early(TG_TABLE_NAME, to_jsonb(OLD)) UNION SELECT public.money_early(TG_TABLE_NAME, to_jsonb(NEW))) THEN
    RETURN NEW;
  END IF;
  FOREACH j IN ARRAY ARRAY[CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END, CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END] LOOP
    IF j IS NULL THEN CONTINUE; END IF;
    ids := ids || CASE TG_TABLE_NAME
      WHEN 'gifts' THEN ARRAY[(j->>'from_seed')::uuid, (j->>'to_seed')::uuid]
      WHEN 'referrals' THEN ARRAY[(j->>'referrer_seed')::uuid, (j->>'referee_seed')::uuid]
      WHEN 'village_visits' THEN ARRAY[(j->>'visitor_seed')::uuid]
      ELSE ARRAY[(j->>'seed_id')::uuid] END;
  END LOOP;
  -- Löschen: erst die Hochzeitssperren, dann die Dorfzeile – dieselbe Reihenfolge wie überall sonst im Bestand.
  -- Geldzeilen löscht nur, wer ein Dorf aufgibt (abandon_village, purge_user_data). Derselbe Vorgang löscht danach die
  -- Straßen des Dorfes, und der Archiv-Trigger aus 0189 (first_roads_archive) nimmt dabei die Hochzeitssperre
  -- (wedding_lock_key) des Dorfes und seiner Straßenpartner in aufsteigender Reihenfolge. tax_receipts_book und die
  -- Hochzeitsbuchungen nehmen dieselbe Sperre VOR jeder Dorfzeile. Nähme das Löschen die Dorfzeile zuerst, stünden die
  -- beiden Reihenfolgen gegeneinander (Verklemmung von Dorfaufgabe und Steuerbuchung desselben Dorfes). Deshalb nimmt
  -- das Löschen hier vorab genau die Sperren, die die Archivierung später ohnehin nimmt, in derselben Reihenfolge;
  -- die Archivierung findet sie dann schon vor. Einmal je Transaktion und Dorf (Merker), nicht je gelöschter Zeile.
  IF TG_OP = 'DELETE' THEN
    FOR s IN SELECT DISTINCT u FROM unnest(ids) u WHERE u IS NOT NULL ORDER BY u LOOP
      CONTINUE WHEN position(s::text in coalesce(current_setting('samenland.money_wlocked', true), '')) > 0;
      FOR w IN SELECT q.v FROM (SELECT s AS v UNION SELECT r.seed_id FROM public.first_roads r WHERE r.target_id = s
                                 UNION SELECT r.target_id FROM public.first_roads r WHERE r.seed_id = s) q ORDER BY q.v LOOP
        PERFORM pg_advisory_xact_lock(public.wedding_lock_key(w));
      END LOOP;
      PERFORM set_config('samenland.money_wlocked', coalesce(current_setting('samenland.money_wlocked', true), '') || s::text || ' ', true);
    END LOOP;
  END IF;
  FOR s IN SELECT DISTINCT u FROM unnest(ids) u WHERE u IS NOT NULL ORDER BY u LOOP      -- feste Reihenfolge: kleinere ID zuerst
    PERFORM 1 FROM public.seeds WHERE id = s FOR NO KEY UPDATE;
  END LOOP;
  FOR s IN SELECT DISTINCT u FROM unnest(ids) u WHERE u IS NOT NULL ORDER BY u LOOP
    PERFORM public.money_settle(s);
  END LOOP;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;
REVOKE ALL ON FUNCTION public.tax_spend_lock() FROM PUBLIC, anon, authenticated;

-- NACH der Zeile: die Geldereignisse der Zeile auf Soll bringen und neu projizieren.
CREATE FUNCTION public.money_book() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE o jsonb := CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END; nw jsonb := CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END;
  x record; h timestamptz; h0 timestamptz; hits jsonb := '{}'; k text;
BEGIN
  -- Ereignisse, die es nach der Änderung nicht mehr gibt
  FOR x IN SELECT m.seed, m.key FROM public.money_rows(TG_TABLE_NAME, o) m
            WHERE NOT EXISTS (SELECT 1 FROM public.money_rows(TG_TABLE_NAME, nw) w WHERE w.seed = m.seed AND w.key = m.key) LOOP
    IF EXISTS (SELECT 1 FROM public.village_accounts a WHERE a.seed_id = x.seed) THEN
      h := public.money_void(x.seed, x.key, lower(TG_OP));
      IF h IS NOT NULL THEN hits := hits || jsonb_build_object(x.seed::text, least(h, (hits->>x.seed::text)::timestamptz)); END IF;
    END IF;
  END LOOP;
  FOR x IN SELECT * FROM public.money_rows(TG_TABLE_NAME, nw) LOOP
    h := public.money_put(x.seed, x.key, x.kind, x.at, x.rank, x.amount);
    IF h IS NOT NULL THEN hits := hits || jsonb_build_object(x.seed::text, least(h, (hits->>x.seed::text)::timestamptz)); END IF;
  END LOOP;
  -- Gerechnet wird NICHT hier, sondern einmal je Anweisung (money_flush): eine Anweisung über tausend Zeilen eines Dorfes
  -- (Dorf aufgegeben, Nachbuchung vieler Steuertage) projiziert das Dorf einmal statt tausendmal.
  FOR k IN SELECT jsonb_object_keys(hits) LOOP
    -- nur schreiben, wenn sich die Vormerkung wirklich ändert (viele Zeilen einer Anweisung: sonst viele Zeilenversionen)
    UPDATE public.village_accounts SET dirty_from = (hits->>k)::timestamptz WHERE seed_id = k::uuid AND (dirty_from IS NULL OR dirty_from > (hits->>k)::timestamptz);
  END LOOP;
  -- eine Zeile vor dem festen Beginn ändert den Eröffnungswert
  UPDATE public.village_accounts a SET opening_dirty = true, derive_dirty = true
   WHERE a.seed_id IN (SELECT public.money_early(TG_TABLE_NAME, o) UNION SELECT public.money_early(TG_TABLE_NAME, nw))
     AND NOT (a.opening_dirty AND a.derive_dirty);
  -- Ein Gebäudekauf, der nicht "jetzt" datiert ist oder geändert/gelöscht wird, kann Mitgiften und Überfälle der
  -- Vergangenheit ändern (Wache, Versorgungsbauten, Wohlstand). Reine Geldzeilen (ankauf:…, …:k…, …:r…, stift:…) nicht.
  -- Betroffen ist jedes beteiligte Dorf (bei einer Änderung der Dorfzuordnung das alte UND das neue); gerechnet wird ab
  -- dem frühesten betroffenen Zeitpunkt, weil ein Truhenkauf den Deckel aller späteren Einnahmen ändert – auch mit
  -- Preis 0, also ohne eigenes Geldereignis.
  IF TG_TABLE_NAME = 'purchases' AND (position(':' in coalesce(o->>'item', ':')) = 0 OR position(':' in coalesce(nw->>'item', ':')) = 0)
     AND (TG_OP <> 'INSERT' OR (nw->>'created_at')::timestamptz < now()) THEN
    h0 := greatest(least((o->>'created_at')::timestamptz, (nw->>'created_at')::timestamptz), public.money_since());
    UPDATE public.village_accounts a SET derived_next = NULL, derived_through = NULL, derive_dirty = true, dirty_from = least(a.dirty_from, h0)
     WHERE a.seed_id IN (SELECT u::uuid FROM unnest(ARRAY[o->>'seed_id', nw->>'seed_id']) u WHERE u IS NOT NULL)
       AND NOT (a.derive_dirty AND a.derived_next IS NULL AND a.derived_through IS NULL AND a.dirty_from <= h0);
  END IF;
  RETURN NULL;
END $$;

-- Einmal je Anweisung, nach allen Zeilen-Triggern: jedes in dieser Anweisung berührte Dorf abgleichen und neu projizieren.
-- Sichtbar sind hier nur eigene (und abgeschlossene) Vormerkungen; die Dörfer sind durch den Sperr-Trigger gesperrt.
CREATE FUNCTION public.money_flush() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE a record; h timestamptz;
BEGIN
  FOR a IN SELECT v.seed_id, v.dirty_from, v.derive_dirty FROM public.village_accounts v WHERE v.dirty_from IS NOT NULL OR v.derive_dirty ORDER BY v.seed_id LOOP
    h := a.dirty_from;
    IF a.derive_dirty THEN h := least(h, public.money_sync_derived(a.seed_id)); END IF;
    UPDATE public.village_accounts SET dirty_from = NULL, derive_dirty = false WHERE seed_id = a.seed_id;
    IF h IS NOT NULL THEN PERFORM public.money_project(a.seed_id, h); END IF;
  END LOOP;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.money_book() FROM PUBLIC, anon, authenticated;

DO $do$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['purchases','encounters','twin_works','building_moves','gifts','quest_claims','market_sales','referrals',
                           'village_visits','wonder_finds','princely_tasks','tax_receipts'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS a_tax_spend_lock ON public.%I', t);
    EXECUTE format('CREATE TRIGGER a_tax_spend_lock BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.tax_spend_lock()', t);
    EXECUTE format('CREATE TRIGGER zz_money_book AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.money_book()', t);
    EXECUTE format('CREATE TRIGGER zz_money_flush AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.money_flush()', t);
  END LOOP;
END $do$;

-- Die sieben übrigen Funktionen, die die Dorfzeile mit FOR UPDATE sperren, auf FOR NO KEY UPDATE umstellen. Jede ist mit
-- Signatur, dem genauen Wortlaut ihrer Sperranweisung und dem Fingerabdruck ihres bisherigen Rumpfs (md5 von prosrc auf
-- main 132eb6d, unverändert seit a7aecfd) benannt. Die Migration bricht ab, wenn
--   • eine der sieben fehlt oder ihr Rumpf vom erwarteten abweicht (Schema-Drift),
--   • die Sperranweisung nicht genau einmal vorkommt,
--   • die neue Definition nicht exakt der alten mit dieser einen Ersetzung entspricht,
--   • danach noch irgendeine Funktion in public die Dorfzeile mit FOR UPDATE sperrt.
-- Alles andere an den Funktionen (Eigentümer, Rechte, SECURITY DEFINER, search_path, übrige Sperren) bleibt unberührt.
DO $do$
DECLARE f record; oid_ oid; d text; d2 text; left_ text;
BEGIN
  FOR f IN SELECT * FROM (VALUES
      ('public.resource_ledger_guard()',                       'fd66c311bbd9f70674b122c090008e33', 'PERFORM 1 FROM public.seeds WHERE id = NEW.seed_id FOR UPDATE;'),
      ('public.ratsbuch_refresh_at(uuid,date)',                '7d453119522e934371a8253f9ee45fa3', 'SELECT s.created_at INTO c0 FROM public.seeds s WHERE s.id = _seed FOR UPDATE;'),
      ('public.civic_open(uuid,text,integer)',                 '578a8c3f58d1f914ab98002db19b13e3', 'SELECT s.created_at, s.realm, s.user_id INTO c0, rlm, owner FROM public.seeds s WHERE s.id = _seed FOR UPDATE;'),
      ('public.resource_refresh_try(uuid,date)',               'e6b3324e0b6746f2fa4efddeec531c21', 'SELECT s.created_at, s.realm, s.user_id INTO c0, rlm, owner FROM public.seeds s WHERE s.id = _seed FOR UPDATE;'),
      ('public.civic_raise_budget_v2(uuid,text,integer,integer)', '04191060f2bef7d7ba66a4661c2675a6', 'SELECT s.created_at, s.user_id INTO c0, owner FROM public.seeds s WHERE s.id = _seed FOR UPDATE;'),
      ('public.stift_enter(uuid,text,integer)',                '912c519e1094c2d610cbfd2ab449e93c', 'SELECT s.created_at, s.realm, s.user_id INTO c0, rlm, owner FROM public.seeds s WHERE s.id = _seed FOR UPDATE;'),
      ('public.civic_place(uuid,text)',                        'bdf47696f9ac35e9d6159d36668c0b4a', 'SELECT s.user_id INTO owner FROM public.seeds s WHERE s.id = _seed FOR UPDATE;')
    ) AS v(sig, body_md5, stmt) LOOP
    oid_ := to_regprocedure(f.sig);
    IF oid_ IS NULL THEN RAISE EXCEPTION 'Variante C (0192) Sperrumstellung: Funktion % fehlt', f.sig; END IF;
    IF (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = oid_) <> f.body_md5 THEN
      RAISE EXCEPTION 'Variante C (0192) Sperrumstellung: % hat nicht den erwarteten Rumpf (md5 %, erwartet %) – Definition weicht vom Repository ab',
        f.sig, (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = oid_), f.body_md5; END IF;
    d := pg_get_functiondef(oid_);
    IF (length(d) - length(replace(d, f.stmt, ''))) / length(f.stmt) <> 1 THEN
      RAISE EXCEPTION 'Variante C (0192) Sperrumstellung: Sperranweisung in % nicht genau einmal gefunden', f.sig; END IF;
    d2 := replace(d, f.stmt, replace(f.stmt, 'FOR UPDATE;', 'FOR NO KEY UPDATE;'));
    EXECUTE d2;
    IF pg_get_functiondef(oid_) <> d2 THEN RAISE EXCEPTION 'Variante C (0192) Sperrumstellung: % wurde nicht wie erwartet neu angelegt', f.sig; END IF;
  END LOOP;
  SELECT string_agg(p.oid::regprocedure::text, ', ') INTO left_ FROM pg_proc p JOIN pg_namespace ns ON ns.oid = p.pronamespace
   WHERE ns.nspname = 'public' AND p.prosrc ~* 'seeds[^;]*FOR UPDATE';
  IF left_ IS NOT NULL THEN RAISE EXCEPTION 'Variante C (0192) Sperrumstellung: diese Funktionen sperren die Dorfzeile weiter mit FOR UPDATE: %', left_; END IF;
END $do$;

-- ---------------------------------------------------------------------------------------------------------------------
-- TEIL 6 – Lesefunktionen
-- ---------------------------------------------------------------------------------------------------------------------
-- Stand des Kassengangs zu einem Zeitpunkt (wie village_balance_walk(seed, since, t)).
CREATE FUNCTION public.money_balance_at(_seed uuid, _t timestamptz) RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT CASE WHEN _t < public.money_since() THEN public.village_balance_legacy(_seed, _t)   -- vor dem festen Beginn rechnet weiter der Altbestand
    ELSE greatest(0, coalesce((SELECT e.balance_after FROM public.village_money_events e
      WHERE e.seed_id = _seed AND e.voided_at IS NULL AND e.occurred_at <= _t
      ORDER BY e.occurred_at DESC, e.rank DESC, e.event_key DESC LIMIT 1), 0)) END $$;

-- Nachfolger von civic_cash_from: das Geld, das bei _t in der Truhe lag, an keinem späteren Zeitpunkt unterschritten
-- wurde. (Reservierungen gehören zum späteren Markt-Arbeitspaket und sind hier bewusst nicht enthalten.) Das Minimum läuft über ALLE späteren Stände (Suffix-Minimum), nicht nur über
-- Anfang und Ende. Voraussetzung: money_settle(_seed) lief in dieser Transaktion (macht der Sperr-Trigger bzw. der Aufrufer).
CREATE FUNCTION public.civic_cash_from_v2(_seed uuid, _t timestamptz) RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT greatest(0, least(
      (SELECT a.balance FROM public.village_accounts a WHERE a.seed_id = _seed),
      public.money_balance_at(_seed, _t),
      (SELECT min(e.balance_after) FROM public.village_money_events e WHERE e.seed_id = _seed AND e.voided_at IS NULL AND e.occurred_at > _t)
    )) $$;

-- Prüfwerkzeug: rechnet die Projektion unabhängig aus den Eingangsdaten nach und vergleicht mit dem Gespeicherten
-- und mit dem bisherigen Kassengang. Leeres Ergebnis = alles stimmt.
CREATE FUNCTION public.money_verify(_seed uuid) RETURNS TABLE (problem text, detail text) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE bal integer := 0; e record; c2 timestamptz; c3 timestamptz; c4 timestamptz; cap integer; nt integer; a record; old integer;
BEGIN
  SELECT min(created_at) FILTER (WHERE item = 'chest2'), min(created_at) FILTER (WHERE item = 'chest3'), min(created_at) FILTER (WHERE item = 'chest4')
    INTO c2, c3, c4 FROM public.purchases WHERE seed_id = _seed;
  FOR e IN SELECT * FROM public.village_money_events v WHERE v.seed_id = _seed AND v.voided_at IS NULL ORDER BY v.occurred_at, v.rank, v.event_key LOOP
    IF e.rank = -1 THEN nt := e.amount - bal; ELSIF e.rank = 4 THEN nt := greatest(0, bal - e.amount) - bal;
    ELSIF e.amount > 0 THEN cap := CASE WHEN c4 <= e.occurred_at THEN 25000 WHEN c3 <= e.occurred_at THEN 10000 WHEN c2 <= e.occurred_at THEN 4000 ELSE 1200 END;
      nt := least(e.amount, greatest(0, cap - bal)); ELSE nt := e.amount; END IF;
    bal := bal + nt;
    IF e.net IS DISTINCT FROM nt OR e.balance_after IS DISTINCT FROM bal THEN
      problem := 'projection'; detail := format('%s at %s: stored %s/%s, expected %s/%s', e.event_key, e.occurred_at, e.net, e.balance_after, nt, bal); RETURN NEXT; END IF;
  END LOOP;
  SELECT * INTO a FROM public.village_accounts WHERE seed_id = _seed;
  IF a.raw_balance IS DISTINCT FROM bal OR a.balance IS DISTINCT FROM greatest(0, bal) THEN problem := 'account'; detail := format('account %s/%s, events %s', a.balance, a.raw_balance, bal); RETURN NEXT; END IF;
  IF a.dirty_from IS NOT NULL OR a.derive_dirty THEN problem := 'pending'; detail := 'Projektion vorgemerkt, aber nicht gerechnet (money_flush lief nicht)'; RETURN NEXT; END IF;
  IF NOT public.money_in_step(_seed) THEN problem := 'sources'; detail := 'Fachtabellen und Ereignisse stimmen nicht überein (money_in_step)'; RETURN NEXT; END IF;
  IF NOT a.opening_dirty AND (a.derived_through = now() OR now() < a.derived_next) THEN   -- Konto ist auf dem Stand von jetzt
    old := public.village_balance_walk(_seed, public.money_since(), now());   -- der bisherige Kassengang, unabhängig von einer späteren Umschaltung
    IF old IS DISTINCT FROM a.balance THEN problem := 'legacy'; detail := format('village_balance %s, account %s', old, a.balance); RETURN NEXT; END IF;
  END IF;
END $$;

-- ---------------------------------------------------------------------------------------------------------------------
-- TEIL 7 – Rechte: nichts davon ist für Clients aufrufbar. Fachfunktionen (Geschenk, Markt) kämen später als eigene,
-- einzeln freigegebene RPCs mit eigener Besitzprüfung (auth.uid() gegen seeds.user_id).
-- ---------------------------------------------------------------------------------------------------------------------
DO $do$
DECLARE f record;
BEGIN
  FOR f IN SELECT p.oid::regprocedure AS sig FROM pg_proc p JOIN pg_namespace ns ON ns.oid = p.pronamespace
            WHERE ns.nspname = 'public' AND (p.proname LIKE 'money\_%' OR p.proname IN ('civic_cash_from_v2', 'village_money_events_keep')) LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f.sig);
  END LOOP;
END $do$;
$samenland_0192_text$;
  -- Nachprüfung in derselben Anweisung: scheitert sie, wird alles zurückgenommen
  suchpfad := current_setting('search_path');
  PERFORM set_config('search_path', '', true);
  EXECUTE pruef INTO passt, fehlt, weicht_ab, erwartet, befund;
  PERFORM set_config('search_path', suchpfad, true);
  IF passt <> 34 THEN
    RAISE EXCEPTION '0192: nach der Ausführung liegen nur % von 34 Stellen in der erwarteten Fassung vor (% fehlen, % weichen ab). Befund: %', passt, fehlt, weicht_ab, left(befund, 1800);
  END IF;
  IF EXISTS (SELECT 1 FROM public.village_accounts) OR EXISTS (SELECT 1 FROM public.village_money_events) THEN
    RAISE EXCEPTION '0192: unerwarteter Anfangszustand (Schattentabellen nicht leer)';
  END IF;
END $samenland_0192_atomar$;
