-- Migration 0189 in der Form EINER Anweisung (atomare Fassung).
--
-- Zwischen den beiden Textmarken der EXECUTE-Zeile steht die bisherige Fassung dieser Datei unverändert, Byte für Byte
-- (SHA-256 des eingebetteten Textes: 095fc4acfafa77725fe11413ddb4b63dc6520437cc6571e36355e65433820fb6).
-- Eine DO-Anweisung ist in PostgreSQL unteilbar: Jeder Fehler – auch ein Zeitlimit oder ein beendetes Backend – nimmt
-- alles zurück, was sie getan hat, unabhängig davon, ob das ausführende Werkzeug eine Transaktion öffnet. Der Block hat
-- bewusst keinen EXCEPTION-Teil: Fehler der eingebetteten Migration werden unverändert weitergegeben.
-- Diese Datei NICHT in mehrere Anweisungen teilen und keine Trennmarke des Migrationswerkzeugs einfügen.
-- Die Registrierung im Migrationsregister übernimmt das Werkzeug wie bei jeder Migration.
--
-- Wiederholungsschutz: 0189 hinterlässt 32 Stellen (6 Tabellen, 17 Funktionen, 3 Trigger, 5 umgestellte Funktionen,
-- 1 zugelassener Quarantänegrund). Die Abfrage "pruef" vergleicht jede Stelle mit ihrer erwarteten FASSUNG: Funktionen
-- über vollständige Signatur, Eigenschaften, Rechte und den MD5 ihres Quelltextes; Trigger über Tabelle, Funktion, Art
-- und Zustand; Tabellen über Spalten mit vollständigem Vorgabe-Ausdruck, vollständige Constraint-Definitionen (auch
-- CHECK-Ausdrücke), vollständige Indexdefinitionen, Zeilensicherheit, Richtlinien mit USING und WITH CHECK und Rechte;
-- die Zulassungsbedingung von wedding_quarantine über ihre vollständige Definition. Dieselbe Abfrage steht wortgleich
-- in docs/sql/0189/05_zustand.sql. Sie läuft hier wie dort mit leerem search_path, damit die Ausdrücke unabhängig von
-- der Sitzung gleich ausgegeben werden; danach wird der vorherige search_path wiederhergestellt.
--   32 passen                          -> bereits vollständig in der erwarteten Fassung: nichts tun
--   32 fehlen (keine Stelle vorhanden) -> ausführen
--   alles andere                       -> Abbruch mit Befund; nichts ausgeführt, nichts wird registrierbar
-- Nach der Ausführung müssen alle 32 Stellen passen, sonst wird alles zurückgenommen.
DO $samenland_0189_atomar$
DECLARE
  pruef CONSTANT text := $samenland_0189_pruef$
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
$samenland_0189_pruef$;
  preise integer[];
  suchpfad text;
  passt integer; fehlt integer; weicht_ab integer; erwartet integer; befund text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  -- Reihenfolge: 0188 muss vollständig eingespielt sein (alle sechs Prüfpreise)
  preise := ARRAY[public.move_price('steingrube'), public.move_price('herbs'), public.move_price('backhaus'), public.move_price('school'), public.move_price('belfry1'), public.move_price('rank2')];
  IF preise <> ARRAY[50, 20, 50, 100, 150, NULL]::integer[] THEN
    RAISE EXCEPTION '0189: Migration 0188 liegt nicht vollständig vor (steingrube, herbs, backhaus, school, belfry1, rank2 = %; erwartet 50, 20, 50, 100, 150, kein Preis) – nichts ausgeführt', preise;
  END IF;
  suchpfad := current_setting('search_path');
  PERFORM set_config('search_path', '', true);
  EXECUTE pruef INTO passt, fehlt, weicht_ab, erwartet, befund;
  PERFORM set_config('search_path', suchpfad, true);
  IF erwartet <> 32 THEN RAISE EXCEPTION '0189: die Zustandsprüfung umfasst % statt 32 Stellen', erwartet; END IF;
  IF passt = 32 THEN
    RAISE NOTICE '0189: bereits vollständig in der erwarteten Fassung eingespielt (32 von 32) – nichts zu tun';
    RETURN;
  END IF;
  IF fehlt <> 32 THEN
    RAISE EXCEPTION '0189: TEILZUSTAND ODER ABWEICHUNG – % von 32 Stellen in der erwarteten Fassung, % fehlen, % weichen ab. Nichts ausgeführt, nichts reparieren, melden. Befund: %', passt, fehlt, weicht_ab, left(befund, 1800);
  END IF;
  EXECUTE $samenland_0189_text$-- 0189 Straßenarchiv, einheitliche Bauzeit, Weltstand-Marke und Hochzeitsintegrität.
--
-- Ursprünglicher Fehler: abandon_village, purge_user_data (Kontolöschung, Inaktivitätsbereinigung) löschen mit einem Dorf
-- auch die Straßenzeilen seiner Nachbarn. Danach fehlt dem überlebenden Dorf die Straße auch für Zeitpunkte, an denen sie
-- noch stand: village_civic_wealth (SQL) und civicWealth (TypeScript) liefern für alte Hochzeiten zehn Punkte weniger,
-- die neu gerechnete Mitgift liegt sechs Mark unter dem gebuchten Beleg, das Dorf fällt in die Hochzeitsquarantäne.
--
-- Diese Migration (das Archiv startet LEER; kein Beleg, keine Quittung und kein Kassenstand ändert sich):
--   A  road_archive: eine fertige Straße bleibt für das überlebende Dorf als Zeitraum [done_at, ended_at) erhalten.
--      Geschrieben nur vom Anweisungs-Trigger auf first_roads, in derselben Transaktion wie die Löschung.
--      done_at ist verbindlich gespeichert; SQL und TypeScript lesen ihn und rechnen eine archivierte Straße nie neu.
--      Ohne Partner, Namen, Koordinaten oder Konto: die Rechnung braucht nur den Zeitraum.
--   A' road_hours / road_finish: die Bauzeit in reiner Ganzzahlrechnung, millisekundengenau. road_done nutzt sie; die
--      TypeScript-Seite (world.ts roadHours, roadKinetics) rechnet identisch (kein round(double), kein Math.hypot).
--   B  village_world_rev: Weltstand-Marke je Dorf, erhöht bei jeder Straßenlöschung, die das Dorf betrifft.
--      wedding_settle_v2 / wedding_receipts_book_v2 / wedding_quarantine_set_v2 / tax_receipts_book prüfen unter der
--      Dorfsperre (wedding_lock_key, wie bisher), dass der Server mit dem aktuellen Stand gerechnet hat; sonst
--      'economy world stale' und der Server lädt neu. Sobald der neue Server einmal gebucht hat, verweigern die alten
--      Wege ('server outdated'): alte und neue Serverfassung buchen nie nebeneinander.
--   C  Hochzeitsintegrität: Quarantänegrund 'sql_divergent' (Beleg ≠ SQL-Kalender), integrity_events (dauerhaftes,
--      idempotentes Protokoll für die Administration), wedding_audit_state (Fortsetzungsmarke des Prüflaufs),
--      wedding_audit_retry (fehlgeschlagene Prüfungen, die der nächste Lauf zuerst wiederholt),
--      economy_integrity_check() (nur lesende Kontrolle). Der Prüflauf selbst läuft im Server (wedding-audit).
-- Unverändert: Hochzeitsregel, Mitgiftformel, Belege, Steuerquittungen, die Löschfunktionen, Karte und Kacheln.
-- Erneuter Lauf: ändert nichts (jede Stelle prüft, ob sie schon umgesetzt ist).

-- ============================================================ A' Bauzeit ============================================
-- Stunden einer entschiedenen Straße: halbe Entfernung, kaufmännisch gerundet, mindestens 8 — exakt in Ganzzahlen:
-- H = floor((floor(sqrt(d²)) + 1) / 2). Spiegel von src/game/world.ts roadHours (ROAD_MIN = 8, ROAD_PER_TILE = 0.5).
CREATE OR REPLACE FUNCTION public.road_hours(_ax integer, _ay integer, _bx integer, _by integer)
 RETURNS integer LANGUAGE plpgsql IMMUTABLE SET search_path TO 'public'
AS $$
DECLARE d2 bigint := (_ax - _bx)::bigint * (_ax - _bx) + (_ay - _by)::bigint * (_ay - _by); r bigint;
BEGIN
  r := floor(sqrt(d2::double precision))::bigint;
  WHILE r * r > d2 LOOP r := r - 1; END LOOP;
  WHILE (r + 1) * (r + 1) <= d2 LOOP r := r + 1; END LOOP;
  RETURN greatest(8, ((r + 1) / 2)::integer);
END $$;
REVOKE ALL ON FUNCTION public.road_hours(integer, integer, integer, integer) FROM PUBLIC, anon, authenticated, service_role;

-- Fertigstellung aus den frühesten Entscheidungen beider Seiten (eine darf fehlen), millisekundengenau:
-- Entscheidungen auf Millisekunden abgeschnitten (wie Date.parse), eine Seite: t0 + H Stunden; beide Seiten und die
-- zweite vor dem Ende: die Restzeit halbiert sich, auf die volle Millisekunde aufgerundet (world.ts roadKinetics).
CREATE OR REPLACE FUNCTION public.road_finish(_ax integer, _ay integer, _bx integer, _by integer, _ta timestamptz, _tb timestamptz)
 RETURNS timestamptz LANGUAGE plpgsql STABLE SET search_path TO 'public'
AS $$
DECLARE ta timestamptz := date_trunc('milliseconds', _ta); tb timestamptz := date_trunc('milliseconds', _tb);
  t0 timestamptz; t1 timestamptz; fin timestamptz; ms bigint;
BEGIN
  t0 := LEAST(ta, tb); t1 := GREATEST(ta, tb);
  IF t0 IS NULL THEN RETURN NULL; END IF;
  fin := t0 + make_interval(hours => public.road_hours(_ax, _ay, _bx, _by));
  IF ta IS NOT NULL AND tb IS NOT NULL AND t1 < fin THEN
    ms := round(extract(epoch FROM (fin - t1)) * 1000)::bigint;
    RETURN t1 + ((ms + 1) / 2) * interval '1 millisecond';
  END IF;
  RETURN fin;
END $$;
REVOKE ALL ON FUNCTION public.road_finish(integer, integer, integer, integer, timestamptz, timestamptz) FROM PUBLIC, anon, authenticated, service_role;

-- ============================================================ A Straßenarchiv =======================================
CREATE TABLE IF NOT EXISTS public.road_archive (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  seed_id uuid NOT NULL REFERENCES public.seeds(id) ON DELETE CASCADE,
  done_at timestamptz NOT NULL,
  ended_at timestamptz NOT NULL,
  CONSTRAINT road_archive_interval CHECK (done_at < ended_at),
  CONSTRAINT road_archive_ms CHECK (done_at = date_trunc('milliseconds', done_at) AND ended_at = date_trunc('milliseconds', ended_at))
);
CREATE INDEX IF NOT EXISTS road_archive_seed_idx ON public.road_archive (seed_id);
ALTER TABLE public.road_archive ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.road_archive FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.road_archive TO service_role;
REVOKE ALL ON SEQUENCE public.road_archive_id_seq FROM PUBLIC, anon, authenticated, service_role;
COMMENT ON TABLE public.road_archive IS
  '0189: fertige Straße eines Dorfs zu einem inzwischen gelöschten Nachbarn. Zählt für Zeitpunkte done_at <= t < ended_at (Wohlstand, Infrastruktur). Geschrieben nur vom Trigger first_roads_archive in der Lösch-Transaktion; nie geändert; entfällt nur mit dem Dorf (CASCADE). Kein Partner, kein Name, kein Konto. Kein Client-Zugriff: die eigenen Einträge liefert der Server in der Kassenantwort.';

-- Einträge sind Geschichte: keine Änderung, kein einzelnes Löschen (nur mit dem Dorf)
CREATE OR REPLACE FUNCTION public.road_archive_guard()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = OLD.seed_id) THEN RAISE EXCEPTION 'road archive rows are kept'; END IF;
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'road archive rows are immutable';
END $$;
REVOKE ALL ON FUNCTION public.road_archive_guard() FROM PUBLIC, anon, authenticated, service_role;
DROP TRIGGER IF EXISTS road_archive_guard ON public.road_archive;
CREATE TRIGGER road_archive_guard BEFORE UPDATE OR DELETE ON public.road_archive
  FOR EACH ROW EXECUTE FUNCTION public.road_archive_guard();

-- ============================================================ B Weltstand-Marke =====================================
CREATE TABLE IF NOT EXISTS public.village_world_rev (
  seed_id uuid PRIMARY KEY REFERENCES public.seeds(id) ON DELETE CASCADE,
  rev bigint NOT NULL CHECK (rev > 0),
  changed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.village_world_rev ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.village_world_rev FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.village_world_rev TO service_role;
COMMENT ON TABLE public.village_world_rev IS
  '0189: Weltstand-Marke je Dorf (fehlende Zeile = 0). Erhöht vom Trigger first_roads_archive bei jeder Straßenlöschung, die das Dorf betrifft, unter der Dorfsperre. Der Server liest sie VOR den Wirtschaftsdaten und nennt sie bei jeder Buchung; weicht sie ab, wurde mit veraltetem Stand gerechnet (economy world stale).';

-- Ab der ersten Buchung des neuen Servers gelten nur noch die geprüften Wege (alte Serverfassung: 'server outdated').
CREATE TABLE IF NOT EXISTS public.economy_sync_state (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  strict_since timestamptz
);
INSERT INTO public.economy_sync_state (singleton) VALUES (true) ON CONFLICT DO NOTHING;
ALTER TABLE public.economy_sync_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.economy_sync_state FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.economy_sync_state TO service_role;
COMMENT ON TABLE public.economy_sync_state IS
  '0189: strict_since = erste Buchung über die geprüften Wege (…_v2, tax_receipts_book). Ab dann verweigern die alten Buchungswege und direkte Steuerquittungen (server outdated). Zurücksetzen nur von Hand (strict_since = NULL), z. B. vor einem Rollback des Servers.';

CREATE OR REPLACE FUNCTION public.economy_sync_strict()
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT coalesce((SELECT e.strict_since IS NOT NULL FROM public.economy_sync_state e), false) $$;
REVOKE ALL ON FUNCTION public.economy_sync_strict() FROM PUBLIC, anon, authenticated, service_role;

-- Die eine Prüfung jeder Buchung. Der Aufrufer hält die Dorfsperre (wedding_lock_key).
CREATE OR REPLACE FUNCTION public.economy_world_check(_seed uuid, _world_rev bigint)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF _world_rev IS NULL
     OR _world_rev IS DISTINCT FROM coalesce((SELECT v.rev FROM public.village_world_rev v WHERE v.seed_id = _seed), 0) THEN
    RAISE EXCEPTION 'economy world stale';
  END IF;
  UPDATE public.economy_sync_state SET strict_since = clock_timestamp() WHERE strict_since IS NULL;
  PERFORM set_config('samenland.sync_v2', '1', true);
END $$;
REVOKE ALL ON FUNCTION public.economy_world_check(uuid, bigint) FROM PUBLIC, anon, authenticated, service_role;

-- ============================================================ A Archivierung beim Löschen ==========================
-- Ein Trigger je DELETE-Anweisung auf first_roads (alle drei Löschwege und jeder Handeingriff):
--   1. Eine Straße verschwindet nur als ganzes Paar (beide Richtungen, alle Dubletten) — sonst Abbruch.
--   2. Dorfsperre für jedes betroffene Dorf, in aufsteigender Reihenfolge der IDs (keine Verklemmung).
--   3. Löschgrenze = Datenbankuhr NACH Erhalt der Sperren (volle Millisekunde), je Dorf mindestens eine Millisekunde nach
--      seinem spätesten gebuchten Hochzeitsbeleg (der Belegwächter erlaubt Belege bis fünf Minuten voraus).
--   4. Je Paar die früheste Entscheidung jeder Richtung (dieselbe Regel wie road_done) → ein verbindlicher done_at.
--      Fertig vor der Löschgrenze → eine Archivzeile je Seite; unfertige Straßen verfallen.
--   5. Weltstand-Marke beider Seiten erhöhen.
-- Die Zeilen des gelöschten Dorfs entfallen danach mit ihm (ON DELETE CASCADE), in derselben Transaktion.
CREATE OR REPLACE FUNCTION public.first_roads_archive()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE s uuid; e timestamptz; es timestamptz; villages uuid[];
BEGIN
  IF NOT EXISTS (SELECT 1 FROM gone) THEN RETURN NULL; END IF;
  IF EXISTS (SELECT 1 FROM gone g JOIN public.first_roads r
               ON (r.seed_id = g.seed_id AND r.target_id = g.target_id) OR (r.seed_id = g.target_id AND r.target_id = g.seed_id)) THEN
    RAISE EXCEPTION 'roads are removed only as a whole pair';
  END IF;
  SELECT array_agg(v ORDER BY v) INTO villages FROM (SELECT seed_id AS v FROM gone UNION SELECT target_id FROM gone) q;
  FOREACH s IN ARRAY villages LOOP
    PERFORM pg_advisory_xact_lock(public.wedding_lock_key(s));
  END LOOP;
  e := date_trunc('milliseconds', clock_timestamp()) + interval '1 millisecond';
  FOREACH s IN ARRAY villages LOOP
    CONTINUE WHEN NOT EXISTS (SELECT 1 FROM public.seeds v WHERE v.id = s);
    SELECT greatest(e, date_trunc('milliseconds', max(w.occurred_at)) + interval '1 millisecond') INTO es
      FROM public.wedding_receipts w WHERE w.seed_id = s;
    INSERT INTO public.road_archive (seed_id, done_at, ended_at)
      SELECT s, p.done, es FROM (
        SELECT public.road_finish(a.x, a.y, b.x, b.y,
                 min(g.created_at) FILTER (WHERE g.seed_id = s), min(g.created_at) FILTER (WHERE g.seed_id <> s)) AS done
          FROM gone g
          JOIN public.seeds a ON a.id = s
          JOIN public.seeds b ON b.id = CASE WHEN g.seed_id = s THEN g.target_id ELSE g.seed_id END
         WHERE (g.seed_id = s OR g.target_id = s) AND g.seed_id <> g.target_id
         GROUP BY b.id, a.x, a.y, b.x, b.y) p
       WHERE p.done IS NOT NULL AND p.done < es
       ORDER BY p.done;
    INSERT INTO public.village_world_rev (seed_id, rev) VALUES (s, 1)
      ON CONFLICT (seed_id) DO UPDATE SET rev = public.village_world_rev.rev + 1, changed_at = clock_timestamp();
  END LOOP;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.first_roads_archive() FROM PUBLIC, anon, authenticated, service_role;
DROP TRIGGER IF EXISTS first_roads_archive ON public.first_roads;
CREATE TRIGGER first_roads_archive AFTER DELETE ON public.first_roads
  REFERENCING OLD TABLE AS gone FOR EACH STATEMENT EXECUTE FUNCTION public.first_roads_archive();

-- ============================================================ Live-Definitionen prüfen und umstellen ===============
-- Muster aus 0046/0162: jede erwartete Stelle muss genau einmal vorkommen, sonst bricht die Migration ab.
CREATE OR REPLACE FUNCTION pg_temp.m0189_patch(_fn text, _pairs text[])
 RETURNS text LANGUAGE plpgsql AS $$
DECLARE def text; i integer; n integer;
BEGIN
  def := pg_get_functiondef(_fn::regprocedure);
  FOR i IN 1 .. array_length(_pairs, 1) / 2 LOOP
    n := (length(def) - length(replace(def, _pairs[2 * i - 1], ''))) / length(_pairs[2 * i - 1]);
    -- erneuter Lauf: die Stelle ist schon ersetzt (alte Fassung fehlt, neue steht genau einmal da) → überspringen
    CONTINUE WHEN n = 0 AND (length(def) - length(replace(def, _pairs[2 * i], ''))) / length(_pairs[2 * i]) = 1;
    IF n <> 1 THEN RAISE EXCEPTION '0189: % enthält die erwartete Stelle % mal statt einmal: %', _fn, n, _pairs[2 * i - 1]; END IF;
    def := replace(def, _pairs[2 * i - 1], _pairs[2 * i]);
  END LOOP;
  RETURN def;
END $$;

-- Ein Block = eine Anweisung: Vorprüfung, Stand vorher, Umstellung, Vergleich. Weicht ein Kassenstand oder ein
-- Hochzeitskalender danach ab, wird alles in diesem Block zurückgenommen (auch ohne umgebende Transaktion).
DO $$
DECLARE def text; fn text; bad integer; sample text;
  old_term constant text := 'wealth := least(30, (SELECT count(DISTINCT CASE WHEN r.seed_id = _seed THEN r.target_id ELSE r.seed_id END)::integer * 10 FROM public.first_roads r WHERE (r.seed_id = _seed OR r.target_id = _seed) AND public.road_done(r.seed_id, r.target_id) <= _at)) + 25 + stage*5';
  new_term constant text := 'wealth := least(30, 10 * ((SELECT count(DISTINCT CASE WHEN r.seed_id = _seed THEN r.target_id ELSE r.seed_id END)::integer FROM public.first_roads r WHERE (r.seed_id = _seed OR r.target_id = _seed) AND public.road_done(r.seed_id, r.target_id) <= _at) + (SELECT count(*)::integer FROM public.road_archive ra WHERE ra.seed_id = _seed AND ra.done_at <= _at AND _at < ra.ended_at))) + 25 + stage*5';
  road_new boolean; wealth_new boolean;
BEGIN
  -- 1) die Löschfunktionen entfernen eine Straße als ganzes Paar und vor dem Dorf (darauf baut der Trigger)
  FOREACH fn IN ARRAY ARRAY['public.abandon_village(uuid)', 'public.purge_user_data(uuid)'] LOOP
    def := pg_get_functiondef(fn::regprocedure);
    IF position('DELETE FROM first_roads WHERE seed_id = _seed OR target_id = _seed;' IN def) = 0
       OR position('DELETE FROM seeds WHERE id = _seed;' IN def) = 0
       OR position('DELETE FROM first_roads WHERE seed_id = _seed OR target_id = _seed;' IN def) > position('DELETE FROM seeds WHERE id = _seed;' IN def) THEN
      RAISE EXCEPTION '0189: % löscht Straßen nicht wie erwartet (ganzes Paar, vor dem Dorf)', fn;
    END IF;
  END LOOP;
  -- 2) road_done und village_civic_wealth: alte Fassung wie erwartet oder schon umgestellt
  def := pg_get_functiondef('public.road_done(uuid,uuid)'::regprocedure);
  road_new := position('public.road_finish(' IN def) > 0;
  IF NOT road_new AND (position('fin := t0 + make_interval(hours => GREATEST(8, round(sqrt(power(a.x - b.x, 2) + power(a.y - b.y, 2)) * 0.5))::int);' IN def) = 0
       OR position('IF ta IS NOT NULL AND tb IS NOT NULL AND t1 < fin THEN RETURN t1 + (fin - t1) / 2; END IF;' IN def) = 0) THEN
    RAISE EXCEPTION '0189: road_done hat nicht die erwartete Fassung (0029)';
  END IF;
  def := pg_get_functiondef('public.village_civic_wealth(uuid,timestamptz)'::regprocedure);
  wealth_new := position(new_term IN def) > 0;
  IF NOT wealth_new AND position(old_term IN def) = 0 THEN
    RAISE EXCEPTION '0189: village_civic_wealth hat nicht den erwarteten Straßenterm (0046)';
  END IF;
  IF road_new AND wealth_new THEN RETURN; END IF; -- erneuter Lauf
  IF EXISTS (SELECT 1 FROM public.road_archive) THEN RAISE EXCEPTION '0189: road_archive ist vor der Umstellung nicht leer'; END IF;

  -- 3) Stand vorher: Kasse und SQL-Hochzeitskalender jedes Dorfs mit einer Straße (nur dort kann sich etwas ändern)
  CREATE TEMP TABLE m0189_before AS
    SELECT s.id, public.village_balance(s.id) AS bal,
           (SELECT md5(coalesce(string_agg(l.t::text || '=' || l.dowry::text, ',' ORDER BY l.t), ''))
              FROM public.village_wedding_list(s.id, now(), ARRAY['fisher','hunter','granary','dairy']) l) AS weddings
      FROM public.seeds s
     WHERE EXISTS (SELECT 1 FROM public.first_roads r WHERE r.seed_id = s.id OR r.target_id = s.id);

  -- 4) Umstellung (CREATE OR REPLACE behält Eigentümer und Rechte)
  IF NOT road_new THEN
    EXECUTE $fn$
CREATE OR REPLACE FUNCTION public.road_done(_a uuid, _b uuid)
 RETURNS timestamp with time zone LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $body$
DECLARE x1 integer; y1 integer; x2 integer; y2 integer; ta timestamptz; tb timestamptz;
BEGIN
  SELECT s.x, s.y INTO x1, y1 FROM public.seeds s WHERE s.id = _a;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT s.x, s.y INTO x2, y2 FROM public.seeds s WHERE s.id = _b;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT min(created_at) INTO ta FROM public.first_roads WHERE seed_id = _a AND target_id = _b;
  SELECT min(created_at) INTO tb FROM public.first_roads WHERE seed_id = _b AND target_id = _a;
  -- 0189: eine Formel für lebende und archivierte Straßen (Ganzzahl-Stunden, Millisekunden)
  RETURN public.road_finish(x1, y1, x2, y2, ta, tb);
END $body$
    $fn$;
  END IF;
  IF NOT wealth_new THEN
    EXECUTE pg_temp.m0189_patch('public.village_civic_wealth(uuid,timestamptz)', ARRAY[old_term, new_term]);
  END IF;

  -- 5) Vergleich: kein Kassenstand und kein SQL-Hochzeitskalender darf sich geändert haben
  SELECT count(*)::integer, string_agg(b.id::text, ', ' ORDER BY b.id) FILTER (WHERE rn <= 5) INTO bad, sample
    FROM (SELECT b0.*, row_number() OVER (ORDER BY b0.id) AS rn FROM m0189_before b0
           WHERE b0.bal IS DISTINCT FROM public.village_balance(b0.id)
              OR b0.weddings IS DISTINCT FROM (SELECT md5(coalesce(string_agg(l.t::text || '=' || l.dowry::text, ',' ORDER BY l.t), ''))
                   FROM public.village_wedding_list(b0.id, now(), ARRAY['fisher','hunter','granary','dairy']) l)) b;
  IF bad > 0 THEN
    RAISE EXCEPTION '0189: die einheitliche Bauzeit würde Kasse oder Hochzeitskalender von % Dorf/Dörfern ändern (z. B. %) — abgebrochen, nichts geändert', bad, sample;
  END IF;
  DROP TABLE m0189_before;
END $$;

-- ============================================================ B Geprüfte Buchungswege ==============================
-- Die neuen Wege: Dorfsperre, Weltstand prüfen, dann die bisherige Buchung unverändert. Eigene Namen statt Überladungen
-- (wie 0163): PostgREST wählt nie zwischen zwei Signaturen.
CREATE OR REPLACE FUNCTION public.wedding_receipts_book_v2(_seed uuid, _rows jsonb, _world_rev bigint)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(public.wedding_lock_key(_seed));
  PERFORM public.economy_world_check(_seed, _world_rev);
  RETURN public.wedding_receipts_book(_seed, _rows);
END $$;
REVOKE ALL ON FUNCTION public.wedding_receipts_book_v2(uuid, jsonb, bigint) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.wedding_receipts_book_v2(uuid, jsonb, bigint) TO service_role;

CREATE OR REPLACE FUNCTION public.wedding_settle_v2(_seed uuid, _rows jsonb, _through timestamptz, _world_rev bigint)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(public.wedding_lock_key(_seed));
  PERFORM public.economy_world_check(_seed, _world_rev);
  RETURN public.wedding_settle(_seed, _rows, _through);
END $$;
REVOKE ALL ON FUNCTION public.wedding_settle_v2(uuid, jsonb, timestamptz, bigint) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.wedding_settle_v2(uuid, jsonb, timestamptz, bigint) TO service_role;

-- Eine Quarantäne aus veraltetem Stand wäre ein falscher Befund: auch sie nennt die Marke.
CREATE OR REPLACE FUNCTION public.wedding_quarantine_set_v2(_seed uuid, _reason text, _indices integer[], _details jsonb, _world_rev bigint)
 RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(public.wedding_lock_key(_seed));
  PERFORM public.economy_world_check(_seed, _world_rev);
  RETURN public.wedding_quarantine_set(_seed, _reason, _indices, _details);
END $$;
REVOKE ALL ON FUNCTION public.wedding_quarantine_set_v2(uuid, text, integer[], jsonb, bigint) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.wedding_quarantine_set_v2(uuid, text, integer[], jsonb, bigint) TO service_role;

-- Steuerquittungen: bisher ein direktes Upsert des Servers, jetzt eine Buchung unter der Dorfsperre mit Weltstand.
-- Bestehende Tage bleiben unangetastet (ON CONFLICT DO NOTHING, wie bisher). Ein Tag, dessen Bemessungszeitpunkt nach der
-- Datenbankuhr liegt, wird nicht gebucht (der nächste Abgleich holt ihn nach). Ein Dorf in Hochzeitsquarantäne bucht nicht.
CREATE OR REPLACE FUNCTION public.tax_receipts_book(_seed uuid, _rows jsonb, _world_rev bigint)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE ins integer := 0; total integer := 0; due integer := 0; ts timestamptz;
BEGIN
  IF _rows IS NULL OR jsonb_typeof(_rows) <> 'array' THEN RAISE EXCEPTION 'tax booking needs rows'; END IF;
  PERFORM pg_advisory_xact_lock(public.wedding_lock_key(_seed));
  PERFORM public.economy_world_check(_seed, _world_rev);
  IF EXISTS (SELECT 1 FROM public.wedding_quarantine q WHERE q.seed_id = _seed AND q.released_at IS NULL) THEN
    RAISE EXCEPTION 'wedding settlement quarantined';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_to_recordset(_rows) AS x(day integer, population integer, households integer, income integer, assessed_at timestamptz, version integer)
              WHERE x.day IS NULL OR x.population IS NULL OR x.households IS NULL OR x.income IS NULL OR x.assessed_at IS NULL OR x.version IS DISTINCT FROM 1) THEN
    RAISE EXCEPTION 'tax booking row incomplete';
  END IF;
  ts := clock_timestamp();
  SELECT count(*)::integer, count(*) FILTER (WHERE x.assessed_at <= ts)::integer INTO total, due
    FROM jsonb_to_recordset(_rows) AS x(day integer, assessed_at timestamptz);
  INSERT INTO public.tax_receipts (seed_id, day, population, households, income, assessed_at, version)
    SELECT _seed, x.day, x.population, x.households, x.income, x.assessed_at, x.version
      FROM jsonb_to_recordset(_rows) AS x(day integer, population integer, households integer, income integer, assessed_at timestamptz, version integer)
     WHERE x.assessed_at <= ts
     ORDER BY x.day
    ON CONFLICT (seed_id, day) DO NOTHING;
  GET DIAGNOSTICS ins = ROW_COUNT;
  RETURN jsonb_build_object('inserted', ins, 'already', due - ins, 'deferred', total - due);
END $$;
REVOKE ALL ON FUNCTION public.tax_receipts_book(uuid, jsonb, bigint) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.tax_receipts_book(uuid, jsonb, bigint) TO service_role;

-- Direkte Steuerquittungen (alte Serverfassung) sind ab der ersten geprüften Buchung verweigert – das Anlegen wie das
-- Ändern einer Zeile (tax_receipts_book ändert nie eine gebuchte Zeile; ein direkter UPDATE wäre sonst ein Weg an der
-- Weltstand-Prüfung vorbei). Das Löschen bleibt, wie es war: es geschieht nur mit dem Dorf.
CREATE OR REPLACE FUNCTION public.tax_receipts_sync_guard()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF public.economy_sync_strict() AND coalesce(current_setting('samenland.sync_v2', true), '') <> '1' THEN
    RAISE EXCEPTION 'server outdated';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.tax_receipts_sync_guard() FROM PUBLIC, anon, authenticated, service_role;
DROP TRIGGER IF EXISTS tax_receipts_sync_guard ON public.tax_receipts;
CREATE TRIGGER tax_receipts_sync_guard BEFORE INSERT OR UPDATE ON public.tax_receipts
  FOR EACH ROW EXECUTE FUNCTION public.tax_receipts_sync_guard();

-- Die alten Buchungswege: unverändert bis zur ersten geprüften Buchung, danach nur noch über die neuen Wege erreichbar.
DO $$
DECLARE gate constant text := chr(10) || 'BEGIN' || chr(10) ||
  '  IF public.economy_sync_strict() AND coalesce(current_setting(''samenland.sync_v2'', true), '''') <> ''1'' THEN RAISE EXCEPTION ''server outdated''; END IF;' || chr(10);
  fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY['public.wedding_receipts_book(uuid,jsonb)', 'public.wedding_settle(uuid,jsonb,timestamptz)',
                            'public.wedding_quarantine_set(uuid,text,integer[],jsonb)'] LOOP
    -- erneuter Lauf: die Sperre steht schon am Anfang der Funktion
    CONTINUE WHEN position('samenland.sync_v2' IN pg_get_functiondef(fn::regprocedure)) > 0;
    EXECUTE pg_temp.m0189_patch(fn, ARRAY[chr(10) || 'BEGIN' || chr(10), gate]);
  END LOOP;
END $$;

-- ============================================================ C Hochzeitsintegrität ================================
-- Neuer Quarantänegrund: der Beleg widerspricht dem SQL-Hochzeitskalender (wedding_receipt_diff), auch wenn TypeScript
-- ihn bestätigt. Gleiche Wirkung wie jede Quarantäne (kein Beleg, keine Steuerbuchung, nicht „vollständig“).
DO $$
DECLARE n integer;
BEGIN
  ALTER TABLE public.wedding_quarantine DROP CONSTRAINT IF EXISTS wedding_quarantine_reason_check;
  ALTER TABLE public.wedding_quarantine ADD CONSTRAINT wedding_quarantine_reason_check
    CHECK (reason IN ('legacy_divergent', 'unanchored', 'chain_break', 'verify_failed', 'sql_divergent'));
  SELECT count(*)::integer INTO n FROM pg_constraint c
   WHERE c.conrelid = 'public.wedding_quarantine'::regclass AND c.contype = 'c' AND pg_get_constraintdef(c.oid) LIKE '%legacy_divergent%';
  IF n <> 1 THEN RAISE EXCEPTION '0189: wedding_quarantine hat % Grund-Prüfungen statt einer', n; END IF;
END $$;

-- Dauerhaftes Protokoll für die Administration. Idempotent: derselbe Befund (Art, Dorf, Fingerabdruck) ist eine Zeile,
-- last_seen und seen zählen die Wiederholungen. seed_id ohne Fremdschlüssel: der Eintrag überlebt das Dorf.
CREATE TABLE IF NOT EXISTS public.integrity_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('wedding_divergence', 'wedding_sql_divergence', 'quarantine_write_failed', 'audit_error', 'world_stale')),
  seed_id uuid,
  fingerprint text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  first_seen timestamptz NOT NULL DEFAULT now(),
  last_seen timestamptz NOT NULL DEFAULT now(),
  seen integer NOT NULL DEFAULT 1 CHECK (seen > 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS integrity_events_once
  ON public.integrity_events (kind, coalesce(seed_id, '00000000-0000-0000-0000-000000000000'::uuid), fingerprint);
ALTER TABLE public.integrity_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.integrity_events FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.integrity_events TO service_role, authenticated;
REVOKE ALL ON SEQUENCE public.integrity_events_id_seq FROM PUBLIC, anon, authenticated, service_role;
DROP POLICY IF EXISTS "Admins read integrity events" ON public.integrity_events;
CREATE POLICY "Admins read integrity events" ON public.integrity_events FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
COMMENT ON TABLE public.integrity_events IS
  '0189: dauerhaftes Protokoll der Wirtschaftsintegrität (Hochzeitsabweichungen, fehlgeschlagene Quarantäne-Einträge, Fehler des Prüflaufs). Geschrieben nur über integrity_event(); lesbar für service_role und Administratoren. Nie geändert außer last_seen/seen.';

CREATE OR REPLACE FUNCTION public.integrity_event(_kind text, _seed uuid, _fingerprint text, _details jsonb)
 RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE i bigint;
BEGIN
  INSERT INTO public.integrity_events (kind, seed_id, fingerprint, details)
    VALUES (_kind, _seed, coalesce(_fingerprint, ''), coalesce(_details, '{}'::jsonb))
    ON CONFLICT (kind, coalesce(seed_id, '00000000-0000-0000-0000-000000000000'::uuid), fingerprint)
    DO UPDATE SET last_seen = clock_timestamp(), seen = public.integrity_events.seen + 1
    RETURNING id INTO i;
  RETURN i;
END $$;
REVOKE ALL ON FUNCTION public.integrity_event(text, uuid, text, jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.integrity_event(text, uuid, text, jsonb) TO service_role;

-- Fortsetzungsmarke des Prüflaufs je Karte: jeder Aufruf prüft den nächsten begrenzten Abschnitt, auch ohne Angaben.
CREATE TABLE IF NOT EXISTS public.wedding_audit_state (
  realm text PRIMARY KEY,
  after_seed uuid,
  rounds bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.wedding_audit_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.wedding_audit_state FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.wedding_audit_state TO service_role;

-- Setzt die Marke nur weiter, wenn sie noch dort steht, wo der Lauf begann (zwei gleichzeitige Läufe überspringen nichts).
CREATE OR REPLACE FUNCTION public.wedding_audit_advance(_realm text, _expect uuid, _next uuid)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO public.wedding_audit_state (realm) VALUES (_realm) ON CONFLICT DO NOTHING;
  UPDATE public.wedding_audit_state SET after_seed = _next, rounds = rounds + CASE WHEN _next IS NULL THEN 1 ELSE 0 END, updated_at = clock_timestamp()
   WHERE realm = _realm AND after_seed IS NOT DISTINCT FROM _expect;
  RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.wedding_audit_advance(text, uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.wedding_audit_advance(text, uuid, uuid) TO service_role;

-- Ein Lauf, der gar nicht erst prüfen konnte (Weltstand während des Lesens verändert, Umschaltzeitpunkt uneinheitlich),
-- bewegt die Marke nicht, merkt aber den Versuch vor – sonst wählte jeder weitere Lauf wieder dasselbe Reich.
CREATE OR REPLACE FUNCTION public.wedding_audit_touch(_realm text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO public.wedding_audit_state (realm) VALUES (_realm) ON CONFLICT DO NOTHING;
  UPDATE public.wedding_audit_state SET updated_at = clock_timestamp() WHERE realm = _realm;
END $$;
REVOKE ALL ON FUNCTION public.wedding_audit_touch(text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.wedding_audit_touch(text) TO service_role;

-- Dörfer, deren Prüfung fehlschlug (vorübergehender Fehler, veralteter Weltstand): der nächste Lauf prüft sie zuerst wieder,
-- unabhängig von der Fortsetzungsmarke. Ein Eintrag verschwindet erst mit einer gelungenen Prüfung (oder mit dem Dorf).
CREATE TABLE IF NOT EXISTS public.wedding_audit_retry (
  seed_id uuid PRIMARY KEY REFERENCES public.seeds(id) ON DELETE CASCADE,
  realm text NOT NULL,
  attempts integer NOT NULL DEFAULT 1 CHECK (attempts > 0),
  message text NOT NULL,
  first_failed timestamptz NOT NULL DEFAULT now(),
  last_failed timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.wedding_audit_retry ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.wedding_audit_retry FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.wedding_audit_retry TO service_role;
COMMENT ON TABLE public.wedding_audit_retry IS
  '0189: Dörfer, deren Hochzeitsprüfung fehlschlug. Der Prüflauf prüft sie bei jedem Lauf zuerst wieder; die Fortsetzungsmarke rückt nur über ein fehlgeschlagenes Dorf hinweg, wenn es hier eingetragen werden konnte. Geschrieben nur über wedding_audit_retry_set / _clear.';

CREATE OR REPLACE FUNCTION public.wedding_audit_retry_set(_seed uuid, _realm text, _message text)
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE n integer;
BEGIN
  INSERT INTO public.wedding_audit_retry (seed_id, realm, message) VALUES (_seed, _realm, left(coalesce(_message, ''), 500))
    ON CONFLICT (seed_id) DO UPDATE SET attempts = public.wedding_audit_retry.attempts + 1, message = EXCLUDED.message,
      realm = EXCLUDED.realm, last_failed = clock_timestamp()
    RETURNING attempts INTO n;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.wedding_audit_retry_set(uuid, text, text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.wedding_audit_retry_set(uuid, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.wedding_audit_retry_clear(_seed uuid)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  DELETE FROM public.wedding_audit_retry WHERE seed_id = _seed;
  RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.wedding_audit_retry_clear(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.wedding_audit_retry_clear(uuid) TO service_role;

-- Nur lesende Kontrolle (service_role): jede Zeile ist eine Prüfung, fehler = 0 heißt in Ordnung.
CREATE OR REPLACE FUNCTION public.economy_integrity_check()
 RETURNS TABLE(pruefung text, fehler bigint)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT 'archiv_ohne_dorf', count(*) FROM public.road_archive a WHERE NOT EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = a.seed_id)
  UNION ALL SELECT 'archiv_zeitraum', count(*) FROM public.road_archive a
     WHERE NOT (a.done_at < a.ended_at) OR a.done_at <> date_trunc('milliseconds', a.done_at) OR a.ended_at <> date_trunc('milliseconds', a.ended_at)
  UNION ALL SELECT 'marke_ohne_dorf', count(*) FROM public.village_world_rev v WHERE NOT EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = v.seed_id)
  UNION ALL SELECT 'archiv_ohne_marke', count(*) FROM public.road_archive a WHERE NOT EXISTS (SELECT 1 FROM public.village_world_rev v WHERE v.seed_id = a.seed_id)
  UNION ALL SELECT 'strasse_ohne_dorf', count(*) FROM public.first_roads r
     WHERE NOT EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = r.seed_id) OR NOT EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = r.target_id)
  UNION ALL SELECT 'bauzeit_unsymmetrisch', count(*) FROM (SELECT DISTINCT least(r.seed_id, r.target_id) a, greatest(r.seed_id, r.target_id) b FROM public.first_roads r) p
     WHERE public.road_done(p.a, p.b) IS DISTINCT FROM public.road_done(p.b, p.a)
  UNION ALL SELECT 'wohlstand_ohne_archiv', CASE WHEN position('public.road_archive' IN pg_get_functiondef('public.village_civic_wealth(uuid,timestamptz)'::regprocedure)) > 0 THEN 0 ELSE 1 END
  UNION ALL SELECT 'bauzeit_alte_formel', CASE WHEN position('public.road_finish(' IN pg_get_functiondef('public.road_done(uuid,uuid)'::regprocedure)) > 0 THEN 0 ELSE 1 END
  UNION ALL SELECT 'archiv_trigger_fehlt', CASE WHEN EXISTS (SELECT 1 FROM pg_trigger t WHERE t.tgrelid = 'public.first_roads'::regclass AND t.tgname = 'first_roads_archive' AND t.tgenabled = 'O') THEN 0 ELSE 1 END
$$;
REVOKE ALL ON FUNCTION public.economy_integrity_check() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.economy_integrity_check() TO service_role;

-- Abschlusskontrolle der Migration selbst: nach der Umstellung muss jede Prüfung 0 melden.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT * FROM public.economy_integrity_check() WHERE fehler <> 0 LOOP
    RAISE EXCEPTION '0189: Integritätskontrolle % meldet % Fehler', r.pruefung, r.fehler;
  END LOOP;
END $$;
$samenland_0189_text$;
  -- Nachprüfung in derselben Anweisung: scheitert sie, wird alles zurückgenommen
  suchpfad := current_setting('search_path');
  PERFORM set_config('search_path', '', true);
  EXECUTE pruef INTO passt, fehlt, weicht_ab, erwartet, befund;
  PERFORM set_config('search_path', suchpfad, true);
  IF passt <> 32 THEN
    RAISE EXCEPTION '0189: nach der Ausführung liegen nur % von 32 Stellen in der erwarteten Fassung vor (% fehlen, % weichen ab). Befund: %', passt, fehlt, weicht_ab, left(befund, 1800);
  END IF;
  IF (SELECT count(*) FROM public.economy_integrity_check()) <> 9 OR EXISTS (SELECT 1 FROM public.economy_integrity_check() c WHERE c.fehler <> 0) THEN
    RAISE EXCEPTION '0189: Integritätskontrolle nicht bestanden';
  END IF;
  IF (SELECT strict_since FROM public.economy_sync_state) IS NOT NULL OR EXISTS (SELECT 1 FROM public.road_archive) THEN
    RAISE EXCEPTION '0189: unerwarteter Anfangszustand (Archiv nicht leer oder Schalter gesetzt)';
  END IF;
END $samenland_0189_atomar$;
