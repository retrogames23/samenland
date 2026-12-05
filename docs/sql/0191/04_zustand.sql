-- Variante C, Migration 0191 (Schattenbetrieb) – 04 ZUSTAND. NUR LESEND.
-- Stellt fest, ob 0191 nicht, vollständig oder nur teilweise bzw. abweichend eingespielt ist. Jederzeit ausführbar,
-- insbesondere nach einem Verbindungsabbruch oder unklaren Ergebnis eines Migrationslaufs.
--   * Kriterien: DIESELBEN wie in der Migrationsdatei – die Abfrage unten steht dort wortgleich ("pruef") und vergleicht
--     34 Stellen mit ihrer erwarteten Fassung (2 Tabellen, 20 neue Funktionen, 4 Trigger, 8 umgestellte Funktionen).
--     Wie in der Migration läuft sie mit leerem search_path.
--       passt = 34                    vollständig in der erwarteten Fassung eingespielt
--       fehlt = 34                    nicht eingespielt (oder vollständig zurückgenommen)
--       alles andere                  TEILZUSTAND – STOPP, nichts ausführen, nichts reparieren, melden ("befund")
--   * Die Abfrage läuft zweimal (zustand_1, zustand_2); das Urteil gilt nur, wenn beide Zeilen gleich sind.
--   * Dazu der Registereintrag: Hash der Migrationsdatei 3181f02a22e3164b8ef38b569388caaa64e0aec4115564dcd53c6de699dd11a5.
BEGIN TRANSACTION READ ONLY;
SET LOCAL lock_timeout = '3s';
SET LOCAL search_path = '';

SELECT 'register' AS art, (SELECT count(*) FROM drizzle.__drizzle_migrations m WHERE m.hash = '3181f02a22e3164b8ef38b569388caaa64e0aec4115564dcd53c6de699dd11a5') AS eintraege_0191,
       (SELECT max(m.id) FROM drizzle.__drizzle_migrations m) AS hoechste_id, pg_catalog.current_setting('server_version') AS version;

SELECT 'zustand_1' AS art, z.* FROM (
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
  ('umstellung', 'tax_spend_lock()', 'plpgsql|f|v|t|f|trigger|search_path=public|144ddeeb4fd66f9577fa840f84a6678b|-|1'),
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
       coalesce(string_agg(i.art || ' ' || i.stelle || CASE WHEN i.ist IS NULL THEN ' fehlt' WHEN i.art IN ('umstellung', 'umtrigger') THEN ' nicht in der Fassung von 0191'
                             ELSE ' weicht ab' END, '; ' ORDER BY i.art, i.stelle) FILTER (WHERE i.ist IS DISTINCT FROM i.soll), '-') AS befund
  FROM ist i

) z;

SELECT 'zustand_2' AS art, z.* FROM (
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
  ('umstellung', 'tax_spend_lock()', 'plpgsql|f|v|t|f|trigger|search_path=public|144ddeeb4fd66f9577fa840f84a6678b|-|1'),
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
       coalesce(string_agg(i.art || ' ' || i.stelle || CASE WHEN i.ist IS NULL THEN ' fehlt' WHEN i.art IN ('umstellung', 'umtrigger') THEN ' nicht in der Fassung von 0191'
                             ELSE ' weicht ab' END, '; ' ORDER BY i.art, i.stelle) FILTER (WHERE i.ist IS DISTINCT FROM i.soll), '-') AS befund
  FROM ist i

) z;

ROLLBACK;
