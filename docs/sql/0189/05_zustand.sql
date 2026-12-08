-- Straßenarchiv und Wirtschaftsintegrität, Migrationen 0188 und 0189 – 05 ZUSTAND. NUR LESEND.
-- Stellt fest, ob 0188 und 0189 nicht, vollständig oder nur teilweise bzw. abweichend eingespielt sind. Jederzeit
-- ausführbar, insbesondere nach einem Verbindungsabbruch oder unklaren Ergebnis eines Migrationslaufs.
--   * Zeile "laeuft": laeuft_noch > 0 heißt, eine Migration arbeitet auf dem Server noch (ein Verbindungsabbruch
--     beendet sie nicht sofort) – warten, erneut ausführen, NICHTS wiederholen. laeuft_noch_verlaesslich = false heißt:
--     diese Rolle sieht fremde Sitzungen nicht; dann zweimal im Abstand einiger Minuten ausführen.
--   * Die Zustandsabfrage läuft ZWEIMAL (zustand_1, zustand_2). Das Urteil gilt nur, wenn beide Zeilen gleich sind.
--   * Bricht das Skript mit "canceling statement due to lock timeout" ab, hält eine laufende Migration noch Sperren:
--     einige Minuten warten und erneut ausführen. Nie aus einem einzelnen Lauf während einer Migration schließen.
--   * Kriterien: DIESELBEN wie in den Migrationsdateien. 0188: die sechs Prüfpreise von move_price (steingrube 50,
--     herbs 20, backhaus 50, school 100, belfry1 150, rank2 kein Preis). 0189: die Abfrage "pruef" steht wortgleich in
--     der Migrationsdatei; sie vergleicht 32 Stellen mit ihrer erwarteten Fassung (Funktionen: vollständige Signatur,
--     Eigenschaften, Rechte, MD5 des Quelltextes; Trigger: Tabelle, Funktion, Art, Zustand; Tabellen: Spalten mit
--     vollständigem Vorgabe-Ausdruck, vollständige Constraint- und Indexdefinitionen, Zeilensicherheit, Richtlinien
--     mit USING und WITH CHECK, Rechte; fünf umgestellte Funktionen; die vollständige Zulassungsbedingung von
--     wedding_quarantine). Wie in der Migration läuft die Abfrage mit leerem search_path.
--     Dazu der Registereintrag mit dem Hash der Migrationsdatei (0188 6930af46deca…, 0189 796193190959…) und dem
--     Journal-Zeitpunkt.
--       "nicht eingespielt"       keine der 32 Stellen vorhanden, kein Registereintrag
--       "eingespielt …"           alle 32 Stellen in der erwarteten Fassung und registriert
--       "TEILZUSTAND"             alles andere (fehlende ODER abweichende Stellen, Register passt nicht) – STOPP,
--                                 nichts ausführen, nichts reparieren, melden. Spalte "befund" nennt die Stellen.
--     Die Migration 0189 selbst weigert sich in jedem Teilzustand und tut nur bei 32 passenden Stellen nichts.
BEGIN TRANSACTION READ ONLY;
SET LOCAL lock_timeout = '3s';
SET LOCAL search_path = '';

SELECT 'laeuft' AS art,
       (SELECT count(*) FROM pg_stat_activity a WHERE a.pid <> pg_backend_pid() AND a.state <> 'idle'
           AND (a.query LIKE '%$samenland_018%_atomar$%' OR a.query LIKE '%m0189_patch%' OR a.query LIKE '%road_archive%')) AS laeuft_noch,
       (SELECT r.rolsuper OR pg_has_role(current_user, 'pg_read_all_stats', 'MEMBER') FROM pg_roles r WHERE r.rolname = current_user) AS laeuft_noch_verlaesslich;

WITH pruef AS (
WITH soll(art, stelle, soll) AS (VALUES
  ('tabelle', 'road_archive', '0efcf47f86b9a235ee75674a507be05f'),
  ('tabelle', 'village_world_rev', '3bc5410b360b4420d622e19a8c83560a'),
  ('tabelle', 'economy_sync_state', '09dbcba102b1e1823e1fcb53b0b9fb6e'),
  ('tabelle', 'integrity_events', '180acda491baa14106dd09cfee42146e'),
  ('tabelle', 'wedding_audit_state', 'a1c31b07cea86dff1ba4e65dc459a5fd'),
  ('tabelle', 'wedding_audit_retry', '407a7fa7a304376f06a797b59d7c00f0'),
  ('funktion', 'road_hours(integer,integer,integer,integer)', 'plpgsql|f|i|f|f|integer|search_path=public|8e453e57d34cd96edc594bb6be58d4e9|000|1'),
  ('funktion', 'road_finish(integer,integer,integer,integer,timestamp with time zone,timestamp with time zone)', 'plpgsql|f|s|f|f|timestamp with time zone|search_path=public|95001584b5603e9a6b561d38088f0aac|000|1'),
  ('funktion', 'road_archive_guard()', 'plpgsql|f|v|t|f|trigger|search_path=public|6aa26948abc4d98a0f1c52b8344cae81|000|1'),
  ('funktion', 'economy_sync_strict()', 'sql|f|s|t|f|boolean|search_path=public|c8d1a1ef62918df5c40e7d7a540df67c|000|1'),
  ('funktion', 'economy_world_check(uuid,bigint)', 'plpgsql|f|v|t|f|void|search_path=public|972e258febf330f5c8796489a0e4a1b2|000|1'),
  ('funktion', 'first_roads_archive()', 'plpgsql|f|v|t|f|trigger|search_path=public|b12a059276334d6b6911b6d6bb49b4bf|000|1'),
  ('funktion', 'wedding_receipts_book_v2(uuid,jsonb,bigint)', 'plpgsql|f|v|t|f|jsonb|search_path=public|2a819cc90f4e83f9a92c0e0fd7b79877|001|1'),
  ('funktion', 'wedding_settle_v2(uuid,jsonb,timestamp with time zone,bigint)', 'plpgsql|f|v|t|f|jsonb|search_path=public|cd6ae4265a1b4aab1e3d7477aee0db48|001|1'),
  ('funktion', 'wedding_quarantine_set_v2(uuid,text,integer[],jsonb,bigint)', 'plpgsql|f|v|t|f|bigint|search_path=public|a30eb369ce4ffe7f7d4c48e314479d59|001|1'),
  ('funktion', 'tax_receipts_book(uuid,jsonb,bigint)', 'plpgsql|f|v|t|f|jsonb|search_path=public|c4e2e82bbe7889e0c0c7b56d3c8e0e30|001|1'),
  ('funktion', 'tax_receipts_sync_guard()', 'plpgsql|f|v|t|f|trigger|search_path=public|51a91a4a871641004c94d123642153d3|000|1'),
  ('funktion', 'integrity_event(text,uuid,text,jsonb)', 'plpgsql|f|v|t|f|bigint|search_path=public|5f2337612aae10c8f6d4287e07ae3877|001|1'),
  ('funktion', 'wedding_audit_advance(text,uuid,uuid)', 'plpgsql|f|v|t|f|boolean|search_path=public|d969e21c5a214ef41fb33f9e4800c5ef|001|1'),
  ('funktion', 'wedding_audit_touch(text)', 'plpgsql|f|v|t|f|void|search_path=public|61b942623b912ab58d27e6d9de461f28|001|1'),
  ('funktion', 'wedding_audit_retry_set(uuid,text,text)', 'plpgsql|f|v|t|f|integer|search_path=public|4e2cec380075834ca9880198bfddd4d2|001|1'),
  ('funktion', 'wedding_audit_retry_clear(uuid)', 'plpgsql|f|v|t|f|boolean|search_path=public|b067047014f293e701f479696068aebb|001|1'),
  ('funktion', 'economy_integrity_check()', 'sql|f|s|t|t|record|search_path=public|ec13cb939a5132dcef9d9cf356478fd4|001|1'),
  ('trigger', 'first_roads_archive', 'first_roads|t|8|O|CREATE TRIGGER first_roads_archive AFTER DELETE ON public.first_roads REFERENCING OLD TABLE AS gone FOR EACH STATEMENT EXECUTE FUNCTION public.first_roads_archive()|0|||f|f|f|f|gone|-|f'),
  ('trigger', 'road_archive_guard', 'road_archive|t|27|O|CREATE TRIGGER road_archive_guard BEFORE DELETE OR UPDATE ON public.road_archive FOR EACH ROW EXECUTE FUNCTION public.road_archive_guard()|0|||f|f|f|f|-|-|f'),
  ('trigger', 'tax_receipts_sync_guard', 'tax_receipts|t|23|O|CREATE TRIGGER tax_receipts_sync_guard BEFORE INSERT OR UPDATE ON public.tax_receipts FOR EACH ROW EXECUTE FUNCTION public.tax_receipts_sync_guard()|0|||f|f|f|f|-|-|f'),
  ('umstellung', 'road_done(uuid,uuid)', 'plpgsql|f|s|t|f|timestamp with time zone|search_path=public|1d4660e84f62aca36684aef4ff79fdb0|-|1'),
  ('umstellung', 'village_civic_wealth(uuid,timestamp with time zone)', 'plpgsql|f|s|t|f|integer|search_path=public|7997ac7a276fbae209e6063199e90081|-|1'),
  ('umstellung', 'wedding_receipts_book(uuid,jsonb)', 'plpgsql|f|v|t|f|jsonb|search_path=public|80d19f6c86a9d71fe43c99ca420ab88a|-|1'),
  ('umstellung', 'wedding_settle(uuid,jsonb,timestamp with time zone)', 'plpgsql|f|v|t|f|jsonb|search_path=public|ddcfc89aaf9445a6f73c6d3b514c913c|-|1'),
  ('umstellung', 'wedding_quarantine_set(uuid,text,integer[],jsonb)', 'plpgsql|f|v|t|f|bigint|search_path=public|6d65ad0140edeea7c949a50603dd2f79|-|1'),
  ('zulassung', 'wedding_quarantine_reason_check', 'CHECK ((reason = ANY (ARRAY[''legacy_divergent''::text, ''unanchored''::text, ''chain_break''::text, ''verify_failed''::text, ''sql_divergent''::text])))')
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
    WHEN s.art = 'trigger' THEN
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
    -- Zulassung: die VOLLSTÄNDIGE Definition der Prüfbedingung wedding_quarantine_reason_check (mit sql_divergent)
    WHEN s.art = 'zulassung' THEN
      (SELECT pg_get_constraintdef(k.oid) FROM pg_constraint k
        WHERE k.conrelid = to_regclass('public.wedding_quarantine') AND k.contype = 'c' AND k.conname = s.stelle)
    END AS ist
  FROM soll s
)
SELECT count(*) FILTER (WHERE i.ist IS NOT DISTINCT FROM i.soll)::integer AS passt,
       count(*) FILTER (WHERE i.ist IS NULL OR (i.art IN ('umstellung', 'zulassung') AND i.ist IS DISTINCT FROM i.soll))::integer AS fehlt,
       count(*) FILTER (WHERE i.ist IS NOT NULL AND i.ist IS DISTINCT FROM i.soll AND i.art NOT IN ('umstellung', 'zulassung'))::integer AS weicht_ab,
       count(*)::integer AS erwartet,
       coalesce(string_agg(i.art || ' ' || i.stelle || CASE WHEN i.ist IS NULL THEN ' fehlt' WHEN i.art IN ('umstellung', 'zulassung') THEN ' nicht in der Fassung von 0189'
                             ELSE ' weicht ab' END, '; ' ORDER BY i.art, i.stelle) FILTER (WHERE i.ist IS DISTINCT FROM i.soll), '-') AS befund
  FROM ist i
), z AS (
  SELECT p.passt, p.fehlt, p.weicht_ab, p.erwartet, p.befund,
         EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash = '79619319095948d35690cb1680dc58e6b7924091170d07391e1b91c6abf97844' AND m.created_at = 1796405371232) AS reg189,
         EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash = '6930af46deca6e1cf2e817e02b6ca88e2c6294cbe4a5a5c681fe212b3e066d30' AND m.created_at = 1796380701635) AS reg188,
         ARRAY[public.move_price('steingrube'), public.move_price('herbs'), public.move_price('backhaus'), public.move_price('school'), public.move_price('belfry1'), public.move_price('rank2')] AS preise
  FROM pruef p
)
SELECT 'zustand_1' AS art,
       (SELECT count(*) FROM pg_stat_activity a WHERE a.pid <> pg_backend_pid() AND a.state <> 'idle'
           AND (a.query LIKE '%$samenland_018%_atomar$%' OR a.query LIKE '%m0189_patch%' OR a.query LIKE '%road_archive%')) AS laeuft_noch,
       (SELECT r.rolsuper OR pg_has_role(current_user, 'pg_read_all_stats', 'MEMBER') FROM pg_roles r WHERE r.rolname = current_user) AS laeuft_noch_verlaesslich,
       CASE WHEN z.reg188 AND z.preise = ARRAY[50, 20, 50, 100, 150, NULL]::integer[] THEN 'eingespielt und registriert'
            WHEN NOT z.reg188 AND z.preise = ARRAY[NULL, 20, 50, 100, 150, NULL]::integer[] THEN 'nicht eingespielt'
            ELSE 'WIDERSPRUCH: registriert=' || z.reg188 || ', Prüfpreise (steingrube, herbs, backhaus, school, belfry1, rank2) = ' || z.preise::text
                 || ' – STOPP, nichts ausführen, melden' END AS migration_0188,
       CASE WHEN z.reg189 AND z.passt = 32 AND z.erwartet = 32 THEN 'eingespielt und registriert (vollständig committed, erwartete Fassung)'
            -- seit Migration 0195 trägt economy_integrity_check() hinter ihrem unveränderten Rumpf die Wächterzeilen: genau
            -- diese eine Stelle weicht dann ab, und zwar in genau der Fassung von 0195 – das ist der erwartete Stand
            WHEN z.reg189 AND z.passt = 31 AND z.erwartet = 32 AND z.befund = 'funktion economy_integrity_check() weicht ab'
                 AND (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.economy_integrity_check()')) = 'a5497074f87bac3946ae5aba0f91cdb1'
              THEN 'eingespielt und registriert (vollständig committed, erwartete Fassung; economy_integrity_check() seit Migration 0195 um die Wächterzeilen erweitert)'
            WHEN NOT z.reg189 AND z.fehlt = 32 AND z.erwartet = 32 THEN 'nicht eingespielt (vollständig zurückgerollt oder nie ausgeführt)'
            ELSE 'TEILZUSTAND: registriert=' || z.reg189 || ', ' || z.passt || ' von ' || z.erwartet || ' Stellen in der erwarteten Fassung, '
                 || z.fehlt || ' fehlen, ' || z.weicht_ab || ' weichen ab – STOPP, nichts ausführen, melden' END AS migration_0189,
       z.passt AS stellen_passen, z.fehlt AS stellen_fehlen, z.weicht_ab AS stellen_weichen_ab, z.erwartet AS stellen_erwartet, z.befund,
       (SELECT max(created_at) FROM drizzle.__drizzle_migrations) AS letzte_registrierung,
       EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.created_at = 1796405371232) AS register_0189_created_at,
       EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.created_at = 1796380701635) AS register_0188_created_at
  FROM z;

WITH pruef AS (
WITH soll(art, stelle, soll) AS (VALUES
  ('tabelle', 'road_archive', '0efcf47f86b9a235ee75674a507be05f'),
  ('tabelle', 'village_world_rev', '3bc5410b360b4420d622e19a8c83560a'),
  ('tabelle', 'economy_sync_state', '09dbcba102b1e1823e1fcb53b0b9fb6e'),
  ('tabelle', 'integrity_events', '180acda491baa14106dd09cfee42146e'),
  ('tabelle', 'wedding_audit_state', 'a1c31b07cea86dff1ba4e65dc459a5fd'),
  ('tabelle', 'wedding_audit_retry', '407a7fa7a304376f06a797b59d7c00f0'),
  ('funktion', 'road_hours(integer,integer,integer,integer)', 'plpgsql|f|i|f|f|integer|search_path=public|8e453e57d34cd96edc594bb6be58d4e9|000|1'),
  ('funktion', 'road_finish(integer,integer,integer,integer,timestamp with time zone,timestamp with time zone)', 'plpgsql|f|s|f|f|timestamp with time zone|search_path=public|95001584b5603e9a6b561d38088f0aac|000|1'),
  ('funktion', 'road_archive_guard()', 'plpgsql|f|v|t|f|trigger|search_path=public|6aa26948abc4d98a0f1c52b8344cae81|000|1'),
  ('funktion', 'economy_sync_strict()', 'sql|f|s|t|f|boolean|search_path=public|c8d1a1ef62918df5c40e7d7a540df67c|000|1'),
  ('funktion', 'economy_world_check(uuid,bigint)', 'plpgsql|f|v|t|f|void|search_path=public|972e258febf330f5c8796489a0e4a1b2|000|1'),
  ('funktion', 'first_roads_archive()', 'plpgsql|f|v|t|f|trigger|search_path=public|b12a059276334d6b6911b6d6bb49b4bf|000|1'),
  ('funktion', 'wedding_receipts_book_v2(uuid,jsonb,bigint)', 'plpgsql|f|v|t|f|jsonb|search_path=public|2a819cc90f4e83f9a92c0e0fd7b79877|001|1'),
  ('funktion', 'wedding_settle_v2(uuid,jsonb,timestamp with time zone,bigint)', 'plpgsql|f|v|t|f|jsonb|search_path=public|cd6ae4265a1b4aab1e3d7477aee0db48|001|1'),
  ('funktion', 'wedding_quarantine_set_v2(uuid,text,integer[],jsonb,bigint)', 'plpgsql|f|v|t|f|bigint|search_path=public|a30eb369ce4ffe7f7d4c48e314479d59|001|1'),
  ('funktion', 'tax_receipts_book(uuid,jsonb,bigint)', 'plpgsql|f|v|t|f|jsonb|search_path=public|c4e2e82bbe7889e0c0c7b56d3c8e0e30|001|1'),
  ('funktion', 'tax_receipts_sync_guard()', 'plpgsql|f|v|t|f|trigger|search_path=public|51a91a4a871641004c94d123642153d3|000|1'),
  ('funktion', 'integrity_event(text,uuid,text,jsonb)', 'plpgsql|f|v|t|f|bigint|search_path=public|5f2337612aae10c8f6d4287e07ae3877|001|1'),
  ('funktion', 'wedding_audit_advance(text,uuid,uuid)', 'plpgsql|f|v|t|f|boolean|search_path=public|d969e21c5a214ef41fb33f9e4800c5ef|001|1'),
  ('funktion', 'wedding_audit_touch(text)', 'plpgsql|f|v|t|f|void|search_path=public|61b942623b912ab58d27e6d9de461f28|001|1'),
  ('funktion', 'wedding_audit_retry_set(uuid,text,text)', 'plpgsql|f|v|t|f|integer|search_path=public|4e2cec380075834ca9880198bfddd4d2|001|1'),
  ('funktion', 'wedding_audit_retry_clear(uuid)', 'plpgsql|f|v|t|f|boolean|search_path=public|b067047014f293e701f479696068aebb|001|1'),
  ('funktion', 'economy_integrity_check()', 'sql|f|s|t|t|record|search_path=public|ec13cb939a5132dcef9d9cf356478fd4|001|1'),
  ('trigger', 'first_roads_archive', 'first_roads|t|8|O|CREATE TRIGGER first_roads_archive AFTER DELETE ON public.first_roads REFERENCING OLD TABLE AS gone FOR EACH STATEMENT EXECUTE FUNCTION public.first_roads_archive()|0|||f|f|f|f|gone|-|f'),
  ('trigger', 'road_archive_guard', 'road_archive|t|27|O|CREATE TRIGGER road_archive_guard BEFORE DELETE OR UPDATE ON public.road_archive FOR EACH ROW EXECUTE FUNCTION public.road_archive_guard()|0|||f|f|f|f|-|-|f'),
  ('trigger', 'tax_receipts_sync_guard', 'tax_receipts|t|23|O|CREATE TRIGGER tax_receipts_sync_guard BEFORE INSERT OR UPDATE ON public.tax_receipts FOR EACH ROW EXECUTE FUNCTION public.tax_receipts_sync_guard()|0|||f|f|f|f|-|-|f'),
  ('umstellung', 'road_done(uuid,uuid)', 'plpgsql|f|s|t|f|timestamp with time zone|search_path=public|1d4660e84f62aca36684aef4ff79fdb0|-|1'),
  ('umstellung', 'village_civic_wealth(uuid,timestamp with time zone)', 'plpgsql|f|s|t|f|integer|search_path=public|7997ac7a276fbae209e6063199e90081|-|1'),
  ('umstellung', 'wedding_receipts_book(uuid,jsonb)', 'plpgsql|f|v|t|f|jsonb|search_path=public|80d19f6c86a9d71fe43c99ca420ab88a|-|1'),
  ('umstellung', 'wedding_settle(uuid,jsonb,timestamp with time zone)', 'plpgsql|f|v|t|f|jsonb|search_path=public|ddcfc89aaf9445a6f73c6d3b514c913c|-|1'),
  ('umstellung', 'wedding_quarantine_set(uuid,text,integer[],jsonb)', 'plpgsql|f|v|t|f|bigint|search_path=public|6d65ad0140edeea7c949a50603dd2f79|-|1'),
  ('zulassung', 'wedding_quarantine_reason_check', 'CHECK ((reason = ANY (ARRAY[''legacy_divergent''::text, ''unanchored''::text, ''chain_break''::text, ''verify_failed''::text, ''sql_divergent''::text])))')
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
    WHEN s.art = 'trigger' THEN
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
    -- Zulassung: die VOLLSTÄNDIGE Definition der Prüfbedingung wedding_quarantine_reason_check (mit sql_divergent)
    WHEN s.art = 'zulassung' THEN
      (SELECT pg_get_constraintdef(k.oid) FROM pg_constraint k
        WHERE k.conrelid = to_regclass('public.wedding_quarantine') AND k.contype = 'c' AND k.conname = s.stelle)
    END AS ist
  FROM soll s
)
SELECT count(*) FILTER (WHERE i.ist IS NOT DISTINCT FROM i.soll)::integer AS passt,
       count(*) FILTER (WHERE i.ist IS NULL OR (i.art IN ('umstellung', 'zulassung') AND i.ist IS DISTINCT FROM i.soll))::integer AS fehlt,
       count(*) FILTER (WHERE i.ist IS NOT NULL AND i.ist IS DISTINCT FROM i.soll AND i.art NOT IN ('umstellung', 'zulassung'))::integer AS weicht_ab,
       count(*)::integer AS erwartet,
       coalesce(string_agg(i.art || ' ' || i.stelle || CASE WHEN i.ist IS NULL THEN ' fehlt' WHEN i.art IN ('umstellung', 'zulassung') THEN ' nicht in der Fassung von 0189'
                             ELSE ' weicht ab' END, '; ' ORDER BY i.art, i.stelle) FILTER (WHERE i.ist IS DISTINCT FROM i.soll), '-') AS befund
  FROM ist i
), z AS (
  SELECT p.passt, p.fehlt, p.weicht_ab, p.erwartet, p.befund,
         EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash = '79619319095948d35690cb1680dc58e6b7924091170d07391e1b91c6abf97844' AND m.created_at = 1796405371232) AS reg189,
         EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash = '6930af46deca6e1cf2e817e02b6ca88e2c6294cbe4a5a5c681fe212b3e066d30' AND m.created_at = 1796380701635) AS reg188,
         ARRAY[public.move_price('steingrube'), public.move_price('herbs'), public.move_price('backhaus'), public.move_price('school'), public.move_price('belfry1'), public.move_price('rank2')] AS preise
  FROM pruef p
)
SELECT 'zustand_2' AS art,
       (SELECT count(*) FROM pg_stat_activity a WHERE a.pid <> pg_backend_pid() AND a.state <> 'idle'
           AND (a.query LIKE '%$samenland_018%_atomar$%' OR a.query LIKE '%m0189_patch%' OR a.query LIKE '%road_archive%')) AS laeuft_noch,
       (SELECT r.rolsuper OR pg_has_role(current_user, 'pg_read_all_stats', 'MEMBER') FROM pg_roles r WHERE r.rolname = current_user) AS laeuft_noch_verlaesslich,
       CASE WHEN z.reg188 AND z.preise = ARRAY[50, 20, 50, 100, 150, NULL]::integer[] THEN 'eingespielt und registriert'
            WHEN NOT z.reg188 AND z.preise = ARRAY[NULL, 20, 50, 100, 150, NULL]::integer[] THEN 'nicht eingespielt'
            ELSE 'WIDERSPRUCH: registriert=' || z.reg188 || ', Prüfpreise (steingrube, herbs, backhaus, school, belfry1, rank2) = ' || z.preise::text
                 || ' – STOPP, nichts ausführen, melden' END AS migration_0188,
       CASE WHEN z.reg189 AND z.passt = 32 AND z.erwartet = 32 THEN 'eingespielt und registriert (vollständig committed, erwartete Fassung)'
            -- seit Migration 0195 trägt economy_integrity_check() hinter ihrem unveränderten Rumpf die Wächterzeilen: genau
            -- diese eine Stelle weicht dann ab, und zwar in genau der Fassung von 0195 – das ist der erwartete Stand
            WHEN z.reg189 AND z.passt = 31 AND z.erwartet = 32 AND z.befund = 'funktion economy_integrity_check() weicht ab'
                 AND (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.economy_integrity_check()')) = 'a5497074f87bac3946ae5aba0f91cdb1'
              THEN 'eingespielt und registriert (vollständig committed, erwartete Fassung; economy_integrity_check() seit Migration 0195 um die Wächterzeilen erweitert)'
            WHEN NOT z.reg189 AND z.fehlt = 32 AND z.erwartet = 32 THEN 'nicht eingespielt (vollständig zurückgerollt oder nie ausgeführt)'
            ELSE 'TEILZUSTAND: registriert=' || z.reg189 || ', ' || z.passt || ' von ' || z.erwartet || ' Stellen in der erwarteten Fassung, '
                 || z.fehlt || ' fehlen, ' || z.weicht_ab || ' weichen ab – STOPP, nichts ausführen, melden' END AS migration_0189,
       z.passt AS stellen_passen, z.fehlt AS stellen_fehlen, z.weicht_ab AS stellen_weichen_ab, z.erwartet AS stellen_erwartet, z.befund,
       (SELECT max(created_at) FROM drizzle.__drizzle_migrations) AS letzte_registrierung,
       EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.created_at = 1796405371232) AS register_0189_created_at,
       EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.created_at = 1796380701635) AS register_0188_created_at
  FROM z;

ROLLBACK;
