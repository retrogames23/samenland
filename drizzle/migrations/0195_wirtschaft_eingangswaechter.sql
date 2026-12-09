-- Migration 0195: Wächter für alle Kasseneingänge (P2 der Wiederholungsprävention).
-- EINE Anweisung (wie seit 0188). Vorbereitet, NICHT eingespielt, bis Stephan es ausdrücklich freigibt.
--
-- Anlass: Die Kasse eines Dorfs (village_balance) und die Hochzeiten darin werden bei jeder Abfrage aus dem heutigen
-- Inhalt von 16 Tabellen neu berechnet. Wer eine dieser Zeilen nachträglich ändert oder löscht, ändert vergangene
-- Kassenstände. Bisher verhinderten das nur die Zugriffsrechte der Clients. Diese Migration macht Buchungsdaten in der
-- Datenbank selbst unveränderlich – für JEDE Rolle, auch service_role und den Tabelleneigentümer. Es gibt keinen
-- Schalter, keine Sitzungsvariable und keine Sonderrolle, die eine Prüfung umgeht. Eine bewusste Korrektur ist eine
-- eigene Migration, die den einen Wächter für ihre eine Anweisung ab- und wieder einschaltet und danach
-- economy_integrity_check() besteht.
--
-- Regeln (Bestandsaufnahme vom 06.12.2026, docs/eingangswaechter-0195.md):
--   vollständig unveränderlich   purchases, charters, encounters, building_moves, quest_claims, market_sales,
--                                wonder_finds, tax_receipts: kein UPDATE, kein TRUNCATE, DELETE nur zusammen mit dem Dorf
--   first_roads     kein UPDATE, kein TRUNCATE; DELETE nur, wenn am Ende der Transaktion eines der beiden Dörfer fort ist
--                   (das Archiv aus 0189 – Trigger first_roads_archive – bleibt unberührt)
--   seeds           id, created_at, user_id, realm, x, y fest; Name, Besitzername, Bürgermeister, Darstellung frei;
--                   kein TRUNCATE; DELETE nur noch für den Eigentümer und die Funktionen des Spiels (Recht entzogen)
--   twin_works      alles fest; partner_id darf nur leer werden, wenn dieses Dorf gelöscht ist (Fremdschlüssel)
--   gifts           alles fest; from_seed/to_seed dürfen nur leer werden, wenn dieses Dorf gelöscht ist;
--                   DELETE nur, wenn beide Seiten leer sind (Aufräumen)
--   referrals       wie gifts, mit referrer_seed/referee_seed
--   village_visits  alles fest außer last_at; visited_seed darf nur leer werden, wenn dieses Dorf gelöscht ist;
--                   DELETE nur zusammen mit dem Dorf des Besuchers
--   princely_tasks  id, seed_id, reward immer fest; offene Aufgabe sonst änderbar (Tausch); done_at nur von leer auf
--                   den Zeitpunkt der Transaktion; ist done_at gesetzt, ist die Zeile unveränderlich; DELETE nur mit dem Dorf
--   tax_cutover     kein UPDATE, kein DELETE, kein TRUNCATE
-- "Nur zusammen mit dem Dorf": Das Löschen ist erlaubt, wird aber am Ende der Transaktion geprüft (aufgeschobener
-- Constraint-Trigger). Besteht das Dorf dann noch, schlägt die Transaktion fehl. abandon_village und purge_user_data
-- löschen erst die Zeilen und dann das Dorf in derselben Transaktion; sie und die Fremdschlüssel-Kaskaden bleiben
-- unverändert. Die Prüfung lässt sich vorziehen, aber nicht über das Transaktionsende hinaus aufschieben.
-- "Nur leer, wenn dieses Dorf gelöscht ist": ON DELETE SET NULL läuft als UPDATE durch den Wächter; er lässt genau den
-- Übergang "Dorf-ID -> leer" zu und nur, wenn es dieses Dorf nicht mehr gibt. Ein direktes Leeren scheitert.
--
-- Was sie anlegt – rein additiv, keine Zeile und keine bestehende Funktion außer der Integritätsprüfung wird geändert:
--   drei Triggerfunktionen, 47 Trigger auf 16 Tabellen, economy_guard_check(), ein entzogenes Recht (DELETE auf seeds
--   für anon, authenticated, service_role), und economy_integrity_check() erhält hinter ihrem unveränderten Rumpf die
--   Zeilen von economy_guard_check(): je Tabelle waechter_<tabelle> (fehlende, abgeschaltete oder nicht GENAU so
--   definierte Wächter: vollständige Triggerdefinition mit ihren Ausnahmen, Schaltzustand, Rumpf, SECURITY DEFINER,
--   search_path und Rechte der Triggerfunktion) und waechter_umgehung (Rollen des Spiels, die Trigger abschalten könnten).
--   wedding_receipts und road_archive sind schon geschützt und bleiben, wie sie sind.
--
-- Zustände: davor (nichts davon vorhanden, economy_integrity_check im Stand von 0189) -> eingespielt;
--           danach (alles vorhanden und unverändert) -> nichts getan; alles andere -> Abbruch ohne Änderung.
-- Eine DO-Anweisung ist unteilbar. Kein EXCEPTION-Teil. Diese Datei NICHT teilen, keine Trennmarke einfügen.
-- Zustand lesend prüfbar: docs/sql/0195/01_zustand.sql. Beschreibung: docs/eingangswaechter-0195.md.
DO $samenland_0195_atomar$
DECLARE
  alt_md5 CONSTANT text := 'ec13cb939a5132dcef9d9cf356478fd4';   -- economy_integrity_check() im Stand von 0189
  zusatz CONSTANT text := E'  UNION ALL SELECT g.pruefung, g.fehler FROM public.economy_guard_check() g\n';
  tabellen CONSTANT text[] := ARRAY['seeds', 'purchases', 'charters', 'first_roads', 'tax_receipts', 'tax_cutover', 'encounters', 'building_moves',
                                    'quest_claims', 'market_sales', 'wonder_finds', 'twin_works', 'gifts', 'referrals', 'village_visits', 'princely_tasks'];
  rumpf text; ist text; vorhanden integer; fehler integer; zeilen integer; umgehung integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);

  SELECT p.prosrc, md5(p.prosrc) INTO rumpf, ist FROM pg_proc p WHERE p.oid = to_regprocedure('public.economy_integrity_check()');
  IF rumpf IS NULL THEN RAISE EXCEPTION '0195: economy_integrity_check() fehlt – Migration 0189 ist nicht eingespielt. Nichts geändert'; END IF;
  SELECT (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
            AND p.proname IN ('economy_input_immutable', 'economy_input_no_truncate', 'economy_input_delete_guard', 'economy_guard_check'))
       + (SELECT count(*) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
           WHERE NOT t.tgisinternal AND t.tgname LIKE 'economy\_input\_%' AND c.relnamespace = 'public'::regnamespace AND c.relname = ANY (tabellen))
    INTO vorhanden;

  -- danach: alle vier Funktionen, alle 47 Trigger, der erweiterte Rumpf, und die Wächterprüfung meldet nichts
  IF vorhanden = 51 AND right(rumpf, length(zusatz)) = zusatz AND md5(left(rumpf, length(rumpf) - length(zusatz))) = alt_md5 THEN
    SELECT coalesce(sum(g.fehler), 0) INTO fehler FROM public.economy_guard_check() g WHERE g.pruefung <> 'waechter_umgehung';
    IF fehler = 0 THEN
      RAISE NOTICE '0195: bereits eingespielt (vier Funktionen, 47 Wächter auf 16 Tabellen, erweiterte Integritätsprüfung) – nichts zu tun';
      RETURN;
    END IF;
  END IF;
  IF vorhanden <> 0 OR ist IS DISTINCT FROM alt_md5 THEN
    RAISE EXCEPTION '0195: Ausgangszustand nicht wie erwartet (schon vorhandene Wächter-Objekte: % von 51, economy_integrity_check md5 %, erwartet %). Nichts geändert', vorhanden, ist, alt_md5;
  END IF;

  -- 1) Änderungen. AFTER-Trigger: Er sieht die Zeile so, wie sie gespeichert würde, gleich was andere Trigger tun.
  --    Arten (erstes Argument des Triggers):
  --      row    jede Änderung wird abgelehnt
  --      fixed  die genannten Spalten sind fest, alle anderen frei
  --      free   alles fest außer den frei änderbaren Spalten (2. Argument) und den Dorfspalten (3. Argument), die nur
  --             von einer Dorf-ID auf leer gehen dürfen, wenn es dieses Dorf nicht mehr gibt
  --      open   solange die Abschlussspalte (2. Argument) leer ist: die genannten Spalten (3. Argument) fest, der Rest
  --             frei, die Abschlussspalte nur auf den Zeitpunkt der Transaktion; danach ist die Zeile unveränderlich
  CREATE FUNCTION public.economy_input_immutable()
   RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
  AS $fn$
DECLARE o jsonb := to_jsonb(OLD); n jsonb := to_jsonb(NEW); art text := TG_ARGV[0]; c text; frei text[]; dorf text[];
BEGIN
  IF art = 'row' THEN
    RAISE EXCEPTION 'economy input is immutable: %', TG_TABLE_NAME;
  ELSIF art = 'fixed' THEN
    FOREACH c IN ARRAY string_to_array(TG_ARGV[1], ',') LOOP
      IF NOT o ? c THEN RAISE EXCEPTION 'economy_input_immutable: %.% does not exist', TG_TABLE_NAME, c; END IF;
      IF (o -> c) IS DISTINCT FROM (n -> c) THEN RAISE EXCEPTION 'economy input is immutable: %.%', TG_TABLE_NAME, c; END IF;
    END LOOP;
  ELSIF art = 'free' THEN
    frei := string_to_array(TG_ARGV[1], ','); dorf := string_to_array(TG_ARGV[2], ',');
    IF (o - frei - dorf) IS DISTINCT FROM (n - frei - dorf) THEN
      RAISE EXCEPTION 'economy input is immutable: % (only % may change)', TG_TABLE_NAME, array_to_string(frei || dorf, ', ');
    END IF;
    FOREACH c IN ARRAY dorf LOOP
      IF NOT o ? c THEN RAISE EXCEPTION 'economy_input_immutable: %.% does not exist', TG_TABLE_NAME, c; END IF;
      IF (o -> c) IS DISTINCT FROM (n -> c)
         AND ((n ->> c) IS NOT NULL OR (o ->> c) IS NULL OR EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = (o ->> c)::uuid)) THEN
        RAISE EXCEPTION 'economy input is immutable: %.% is emptied only when its village is deleted', TG_TABLE_NAME, c;
      END IF;
    END LOOP;
  ELSIF art = 'open' THEN
    c := TG_ARGV[1];
    IF NOT o ? c THEN RAISE EXCEPTION 'economy_input_immutable: %.% does not exist', TG_TABLE_NAME, c; END IF;
    IF (o ->> c) IS NOT NULL THEN RAISE EXCEPTION 'economy input is immutable: % is booked', TG_TABLE_NAME; END IF;
    IF (n ->> c) IS NOT NULL AND (n ->> c)::timestamptz IS DISTINCT FROM now() THEN
      RAISE EXCEPTION 'economy input is immutable: %.% is set to the time of the booking only', TG_TABLE_NAME, c;
    END IF;
    FOREACH c IN ARRAY string_to_array(TG_ARGV[2], ',') LOOP
      IF NOT o ? c THEN RAISE EXCEPTION 'economy_input_immutable: %.% does not exist', TG_TABLE_NAME, c; END IF;
      IF (o -> c) IS DISTINCT FROM (n -> c) THEN RAISE EXCEPTION 'economy input is immutable: %.%', TG_TABLE_NAME, c; END IF;
    END LOOP;
  ELSE
    RAISE EXCEPTION 'economy_input_immutable: unknown kind % on %', art, TG_TABLE_NAME;
  END IF;
  RETURN NULL;
END $fn$;

  -- 2) TRUNCATE (löst keinen DELETE-Trigger aus, auch nicht den Archiv-Trigger der Straßen)
  CREATE FUNCTION public.economy_input_no_truncate()
   RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
  AS $fn$
BEGIN
  RAISE EXCEPTION 'economy input is kept: % cannot be truncated', TG_TABLE_NAME;
END $fn$;

  -- 3) DELETE, geprüft am Ende der Transaktion. Arten:
  --      seed    nur, wenn es das Dorf der Zeile (Spalte im 2. Argument) dann nicht mehr gibt
  --      pair    nur, wenn es eines der beiden Dörfer (2. und 3. Argument) dann nicht mehr gibt
  --      orphan  nur Zeilen, deren beide Dorfspalten (2. und 3. Argument) schon leer waren
  --      never   nie
  CREATE FUNCTION public.economy_input_delete_guard()
   RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
  AS $fn$
DECLARE o jsonb := to_jsonb(OLD); art text := TG_ARGV[0];
BEGIN
  IF art = 'seed' THEN
    IF NOT o ? TG_ARGV[1] THEN RAISE EXCEPTION 'economy_input_delete_guard: %.% does not exist', TG_TABLE_NAME, TG_ARGV[1]; END IF;
    IF EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = (o ->> TG_ARGV[1])::uuid) THEN
      RAISE EXCEPTION 'economy input is kept: % rows leave only with their village', TG_TABLE_NAME;
    END IF;
  ELSIF art = 'pair' THEN
    IF NOT (o ? TG_ARGV[1] AND o ? TG_ARGV[2]) THEN RAISE EXCEPTION 'economy_input_delete_guard: columns of % do not exist', TG_TABLE_NAME; END IF;
    IF EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = (o ->> TG_ARGV[1])::uuid)
       AND EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = (o ->> TG_ARGV[2])::uuid) THEN
      RAISE EXCEPTION 'economy input is kept: % rows leave only with one of their villages', TG_TABLE_NAME;
    END IF;
  ELSIF art = 'orphan' THEN
    IF NOT (o ? TG_ARGV[1] AND o ? TG_ARGV[2]) THEN RAISE EXCEPTION 'economy_input_delete_guard: columns of % do not exist', TG_TABLE_NAME; END IF;
    IF (o ->> TG_ARGV[1]) IS NOT NULL OR (o ->> TG_ARGV[2]) IS NOT NULL THEN
      RAISE EXCEPTION 'economy input is kept: % rows are removed only when both villages are gone', TG_TABLE_NAME;
    END IF;
  ELSIF art = 'never' THEN
    RAISE EXCEPTION 'economy input is kept: % rows are never deleted', TG_TABLE_NAME;
  ELSE
    RAISE EXCEPTION 'economy_input_delete_guard: unknown kind % on %', art, TG_TABLE_NAME;
  END IF;
  RETURN NULL;
END $fn$;

  REVOKE ALL ON FUNCTION public.economy_input_immutable() FROM PUBLIC, anon, authenticated, service_role;
  REVOKE ALL ON FUNCTION public.economy_input_no_truncate() FROM PUBLIC, anon, authenticated, service_role;
  REVOKE ALL ON FUNCTION public.economy_input_delete_guard() FROM PUBLIC, anon, authenticated, service_role;

  CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.seeds FOR EACH ROW EXECUTE FUNCTION public.economy_input_immutable('fixed', 'id,created_at,user_id,realm,x,y');
  CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.seeds FOR EACH STATEMENT EXECUTE FUNCTION public.economy_input_no_truncate();
  CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.purchases FOR EACH ROW EXECUTE FUNCTION public.economy_input_immutable('row');
  CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.purchases FOR EACH STATEMENT EXECUTE FUNCTION public.economy_input_no_truncate();
  CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.purchases DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.economy_input_delete_guard('seed', 'seed_id');
  CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.charters FOR EACH ROW EXECUTE FUNCTION public.economy_input_immutable('row');
  CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.charters FOR EACH STATEMENT EXECUTE FUNCTION public.economy_input_no_truncate();
  CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.charters DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.economy_input_delete_guard('seed', 'seed_id');
  CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.first_roads FOR EACH ROW EXECUTE FUNCTION public.economy_input_immutable('row');
  CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.first_roads FOR EACH STATEMENT EXECUTE FUNCTION public.economy_input_no_truncate();
  CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.first_roads DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.economy_input_delete_guard('pair', 'seed_id', 'target_id');
  CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.tax_receipts FOR EACH ROW EXECUTE FUNCTION public.economy_input_immutable('row');
  CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.tax_receipts FOR EACH STATEMENT EXECUTE FUNCTION public.economy_input_no_truncate();
  CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.tax_receipts DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.economy_input_delete_guard('seed', 'seed_id');
  CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.tax_cutover FOR EACH ROW EXECUTE FUNCTION public.economy_input_immutable('row');
  CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.tax_cutover FOR EACH STATEMENT EXECUTE FUNCTION public.economy_input_no_truncate();
  CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.tax_cutover DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.economy_input_delete_guard('never');
  CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.encounters FOR EACH ROW EXECUTE FUNCTION public.economy_input_immutable('row');
  CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.encounters FOR EACH STATEMENT EXECUTE FUNCTION public.economy_input_no_truncate();
  CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.encounters DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.economy_input_delete_guard('seed', 'seed_id');
  CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.building_moves FOR EACH ROW EXECUTE FUNCTION public.economy_input_immutable('row');
  CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.building_moves FOR EACH STATEMENT EXECUTE FUNCTION public.economy_input_no_truncate();
  CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.building_moves DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.economy_input_delete_guard('seed', 'seed_id');
  CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.quest_claims FOR EACH ROW EXECUTE FUNCTION public.economy_input_immutable('row');
  CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.quest_claims FOR EACH STATEMENT EXECUTE FUNCTION public.economy_input_no_truncate();
  CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.quest_claims DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.economy_input_delete_guard('seed', 'seed_id');
  CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.market_sales FOR EACH ROW EXECUTE FUNCTION public.economy_input_immutable('row');
  CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.market_sales FOR EACH STATEMENT EXECUTE FUNCTION public.economy_input_no_truncate();
  CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.market_sales DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.economy_input_delete_guard('seed', 'seed_id');
  CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.wonder_finds FOR EACH ROW EXECUTE FUNCTION public.economy_input_immutable('row');
  CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.wonder_finds FOR EACH STATEMENT EXECUTE FUNCTION public.economy_input_no_truncate();
  CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.wonder_finds DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.economy_input_delete_guard('seed', 'seed_id');
  CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.twin_works FOR EACH ROW EXECUTE FUNCTION public.economy_input_immutable('free', '', 'partner_id');
  CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.twin_works FOR EACH STATEMENT EXECUTE FUNCTION public.economy_input_no_truncate();
  CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.twin_works DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.economy_input_delete_guard('seed', 'seed_id');
  CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.gifts FOR EACH ROW EXECUTE FUNCTION public.economy_input_immutable('free', '', 'from_seed,to_seed');
  CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.gifts FOR EACH STATEMENT EXECUTE FUNCTION public.economy_input_no_truncate();
  CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.gifts DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.economy_input_delete_guard('orphan', 'from_seed', 'to_seed');
  CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.referrals FOR EACH ROW EXECUTE FUNCTION public.economy_input_immutable('free', '', 'referrer_seed,referee_seed');
  CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.referrals FOR EACH STATEMENT EXECUTE FUNCTION public.economy_input_no_truncate();
  CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.referrals DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.economy_input_delete_guard('orphan', 'referrer_seed', 'referee_seed');
  CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.village_visits FOR EACH ROW EXECUTE FUNCTION public.economy_input_immutable('free', 'last_at', 'visited_seed');
  CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.village_visits FOR EACH STATEMENT EXECUTE FUNCTION public.economy_input_no_truncate();
  CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.village_visits DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.economy_input_delete_guard('seed', 'visitor_seed');
  CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.princely_tasks FOR EACH ROW EXECUTE FUNCTION public.economy_input_immutable('open', 'done_at', 'id,seed_id,reward');
  CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.princely_tasks FOR EACH STATEMENT EXECUTE FUNCTION public.economy_input_no_truncate();
  CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.princely_tasks DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.economy_input_delete_guard('seed', 'seed_id');

  -- 4) Ein Dorf löschen nur noch der Eigentümer und die Funktionen des Spiels (abandon_village, purge_user_data laufen
  --    mit den Rechten des Eigentümers). Clients konnten es unter RLS ohnehin nie.
  REVOKE DELETE ON TABLE public.seeds FROM anon, authenticated, service_role;

  -- 5) Prüfung der Wächter: je Tabelle die Zahl der Wächter, die fehlen, abgeschaltet sind oder nicht GENAU so definiert
  --    sind wie hier (vollständige Triggerdefinition mit ihren Argumenten; Rumpf, SECURITY DEFINER, search_path und
  --    Rechte der Triggerfunktion); für seeds auch das entzogene
  --    Recht. waechter_umgehung: Rollen des Spiels, die Trigger abschalten könnten (Superuser, Eigentümer einer der
  --    Tabellen, oder das Recht, session_replication_role zu setzen).
  CREATE FUNCTION public.economy_guard_check()
   RETURNS TABLE(pruefung text, fehler bigint) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
  AS $fn$
  WITH soll(tabelle, name, definition, funktion, md5) AS (VALUES
    ('seeds', 'economy_input_immutable', 'CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.seeds FOR EACH ROW EXECUTE FUNCTION economy_input_immutable(''fixed'', ''id,created_at,user_id,realm,x,y'')', 'economy_input_immutable', 'd6ad7912a83573e1ae760dbf6ddc7363'),
    ('seeds', 'economy_input_no_truncate', 'CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.seeds FOR EACH STATEMENT EXECUTE FUNCTION economy_input_no_truncate()', 'economy_input_no_truncate', 'e56237dd9ae72b4c2f70a38ba48093d8'),
    ('purchases', 'economy_input_immutable', 'CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.purchases FOR EACH ROW EXECUTE FUNCTION economy_input_immutable(''row'')', 'economy_input_immutable', 'd6ad7912a83573e1ae760dbf6ddc7363'),
    ('purchases', 'economy_input_no_truncate', 'CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.purchases FOR EACH STATEMENT EXECUTE FUNCTION economy_input_no_truncate()', 'economy_input_no_truncate', 'e56237dd9ae72b4c2f70a38ba48093d8'),
    ('purchases', 'economy_input_delete_guard', 'CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.purchases DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION economy_input_delete_guard(''seed'', ''seed_id'')', 'economy_input_delete_guard', '72b516dc44549a9cb46457a09b6f7192'),
    ('charters', 'economy_input_immutable', 'CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.charters FOR EACH ROW EXECUTE FUNCTION economy_input_immutable(''row'')', 'economy_input_immutable', 'd6ad7912a83573e1ae760dbf6ddc7363'),
    ('charters', 'economy_input_no_truncate', 'CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.charters FOR EACH STATEMENT EXECUTE FUNCTION economy_input_no_truncate()', 'economy_input_no_truncate', 'e56237dd9ae72b4c2f70a38ba48093d8'),
    ('charters', 'economy_input_delete_guard', 'CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.charters DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION economy_input_delete_guard(''seed'', ''seed_id'')', 'economy_input_delete_guard', '72b516dc44549a9cb46457a09b6f7192'),
    ('first_roads', 'economy_input_immutable', 'CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.first_roads FOR EACH ROW EXECUTE FUNCTION economy_input_immutable(''row'')', 'economy_input_immutable', 'd6ad7912a83573e1ae760dbf6ddc7363'),
    ('first_roads', 'economy_input_no_truncate', 'CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.first_roads FOR EACH STATEMENT EXECUTE FUNCTION economy_input_no_truncate()', 'economy_input_no_truncate', 'e56237dd9ae72b4c2f70a38ba48093d8'),
    ('first_roads', 'economy_input_delete_guard', 'CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.first_roads DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION economy_input_delete_guard(''pair'', ''seed_id'', ''target_id'')', 'economy_input_delete_guard', '72b516dc44549a9cb46457a09b6f7192'),
    ('tax_receipts', 'economy_input_immutable', 'CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.tax_receipts FOR EACH ROW EXECUTE FUNCTION economy_input_immutable(''row'')', 'economy_input_immutable', 'd6ad7912a83573e1ae760dbf6ddc7363'),
    ('tax_receipts', 'economy_input_no_truncate', 'CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.tax_receipts FOR EACH STATEMENT EXECUTE FUNCTION economy_input_no_truncate()', 'economy_input_no_truncate', 'e56237dd9ae72b4c2f70a38ba48093d8'),
    ('tax_receipts', 'economy_input_delete_guard', 'CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.tax_receipts DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION economy_input_delete_guard(''seed'', ''seed_id'')', 'economy_input_delete_guard', '72b516dc44549a9cb46457a09b6f7192'),
    ('tax_cutover', 'economy_input_immutable', 'CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.tax_cutover FOR EACH ROW EXECUTE FUNCTION economy_input_immutable(''row'')', 'economy_input_immutable', 'd6ad7912a83573e1ae760dbf6ddc7363'),
    ('tax_cutover', 'economy_input_no_truncate', 'CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.tax_cutover FOR EACH STATEMENT EXECUTE FUNCTION economy_input_no_truncate()', 'economy_input_no_truncate', 'e56237dd9ae72b4c2f70a38ba48093d8'),
    ('tax_cutover', 'economy_input_delete_guard', 'CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.tax_cutover DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION economy_input_delete_guard(''never'')', 'economy_input_delete_guard', '72b516dc44549a9cb46457a09b6f7192'),
    ('encounters', 'economy_input_immutable', 'CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.encounters FOR EACH ROW EXECUTE FUNCTION economy_input_immutable(''row'')', 'economy_input_immutable', 'd6ad7912a83573e1ae760dbf6ddc7363'),
    ('encounters', 'economy_input_no_truncate', 'CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.encounters FOR EACH STATEMENT EXECUTE FUNCTION economy_input_no_truncate()', 'economy_input_no_truncate', 'e56237dd9ae72b4c2f70a38ba48093d8'),
    ('encounters', 'economy_input_delete_guard', 'CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.encounters DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION economy_input_delete_guard(''seed'', ''seed_id'')', 'economy_input_delete_guard', '72b516dc44549a9cb46457a09b6f7192'),
    ('building_moves', 'economy_input_immutable', 'CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.building_moves FOR EACH ROW EXECUTE FUNCTION economy_input_immutable(''row'')', 'economy_input_immutable', 'd6ad7912a83573e1ae760dbf6ddc7363'),
    ('building_moves', 'economy_input_no_truncate', 'CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.building_moves FOR EACH STATEMENT EXECUTE FUNCTION economy_input_no_truncate()', 'economy_input_no_truncate', 'e56237dd9ae72b4c2f70a38ba48093d8'),
    ('building_moves', 'economy_input_delete_guard', 'CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.building_moves DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION economy_input_delete_guard(''seed'', ''seed_id'')', 'economy_input_delete_guard', '72b516dc44549a9cb46457a09b6f7192'),
    ('quest_claims', 'economy_input_immutable', 'CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.quest_claims FOR EACH ROW EXECUTE FUNCTION economy_input_immutable(''row'')', 'economy_input_immutable', 'd6ad7912a83573e1ae760dbf6ddc7363'),
    ('quest_claims', 'economy_input_no_truncate', 'CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.quest_claims FOR EACH STATEMENT EXECUTE FUNCTION economy_input_no_truncate()', 'economy_input_no_truncate', 'e56237dd9ae72b4c2f70a38ba48093d8'),
    ('quest_claims', 'economy_input_delete_guard', 'CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.quest_claims DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION economy_input_delete_guard(''seed'', ''seed_id'')', 'economy_input_delete_guard', '72b516dc44549a9cb46457a09b6f7192'),
    ('market_sales', 'economy_input_immutable', 'CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.market_sales FOR EACH ROW EXECUTE FUNCTION economy_input_immutable(''row'')', 'economy_input_immutable', 'd6ad7912a83573e1ae760dbf6ddc7363'),
    ('market_sales', 'economy_input_no_truncate', 'CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.market_sales FOR EACH STATEMENT EXECUTE FUNCTION economy_input_no_truncate()', 'economy_input_no_truncate', 'e56237dd9ae72b4c2f70a38ba48093d8'),
    ('market_sales', 'economy_input_delete_guard', 'CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.market_sales DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION economy_input_delete_guard(''seed'', ''seed_id'')', 'economy_input_delete_guard', '72b516dc44549a9cb46457a09b6f7192'),
    ('wonder_finds', 'economy_input_immutable', 'CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.wonder_finds FOR EACH ROW EXECUTE FUNCTION economy_input_immutable(''row'')', 'economy_input_immutable', 'd6ad7912a83573e1ae760dbf6ddc7363'),
    ('wonder_finds', 'economy_input_no_truncate', 'CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.wonder_finds FOR EACH STATEMENT EXECUTE FUNCTION economy_input_no_truncate()', 'economy_input_no_truncate', 'e56237dd9ae72b4c2f70a38ba48093d8'),
    ('wonder_finds', 'economy_input_delete_guard', 'CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.wonder_finds DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION economy_input_delete_guard(''seed'', ''seed_id'')', 'economy_input_delete_guard', '72b516dc44549a9cb46457a09b6f7192'),
    ('twin_works', 'economy_input_immutable', 'CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.twin_works FOR EACH ROW EXECUTE FUNCTION economy_input_immutable(''free'', '''', ''partner_id'')', 'economy_input_immutable', 'd6ad7912a83573e1ae760dbf6ddc7363'),
    ('twin_works', 'economy_input_no_truncate', 'CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.twin_works FOR EACH STATEMENT EXECUTE FUNCTION economy_input_no_truncate()', 'economy_input_no_truncate', 'e56237dd9ae72b4c2f70a38ba48093d8'),
    ('twin_works', 'economy_input_delete_guard', 'CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.twin_works DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION economy_input_delete_guard(''seed'', ''seed_id'')', 'economy_input_delete_guard', '72b516dc44549a9cb46457a09b6f7192'),
    ('gifts', 'economy_input_immutable', 'CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.gifts FOR EACH ROW EXECUTE FUNCTION economy_input_immutable(''free'', '''', ''from_seed,to_seed'')', 'economy_input_immutable', 'd6ad7912a83573e1ae760dbf6ddc7363'),
    ('gifts', 'economy_input_no_truncate', 'CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.gifts FOR EACH STATEMENT EXECUTE FUNCTION economy_input_no_truncate()', 'economy_input_no_truncate', 'e56237dd9ae72b4c2f70a38ba48093d8'),
    ('gifts', 'economy_input_delete_guard', 'CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.gifts DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION economy_input_delete_guard(''orphan'', ''from_seed'', ''to_seed'')', 'economy_input_delete_guard', '72b516dc44549a9cb46457a09b6f7192'),
    ('referrals', 'economy_input_immutable', 'CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.referrals FOR EACH ROW EXECUTE FUNCTION economy_input_immutable(''free'', '''', ''referrer_seed,referee_seed'')', 'economy_input_immutable', 'd6ad7912a83573e1ae760dbf6ddc7363'),
    ('referrals', 'economy_input_no_truncate', 'CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.referrals FOR EACH STATEMENT EXECUTE FUNCTION economy_input_no_truncate()', 'economy_input_no_truncate', 'e56237dd9ae72b4c2f70a38ba48093d8'),
    ('referrals', 'economy_input_delete_guard', 'CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.referrals DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION economy_input_delete_guard(''orphan'', ''referrer_seed'', ''referee_seed'')', 'economy_input_delete_guard', '72b516dc44549a9cb46457a09b6f7192'),
    ('village_visits', 'economy_input_immutable', 'CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.village_visits FOR EACH ROW EXECUTE FUNCTION economy_input_immutable(''free'', ''last_at'', ''visited_seed'')', 'economy_input_immutable', 'd6ad7912a83573e1ae760dbf6ddc7363'),
    ('village_visits', 'economy_input_no_truncate', 'CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.village_visits FOR EACH STATEMENT EXECUTE FUNCTION economy_input_no_truncate()', 'economy_input_no_truncate', 'e56237dd9ae72b4c2f70a38ba48093d8'),
    ('village_visits', 'economy_input_delete_guard', 'CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.village_visits DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION economy_input_delete_guard(''seed'', ''visitor_seed'')', 'economy_input_delete_guard', '72b516dc44549a9cb46457a09b6f7192'),
    ('princely_tasks', 'economy_input_immutable', 'CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.princely_tasks FOR EACH ROW EXECUTE FUNCTION economy_input_immutable(''open'', ''done_at'', ''id,seed_id,reward'')', 'economy_input_immutable', 'd6ad7912a83573e1ae760dbf6ddc7363'),
    ('princely_tasks', 'economy_input_no_truncate', 'CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.princely_tasks FOR EACH STATEMENT EXECUTE FUNCTION economy_input_no_truncate()', 'economy_input_no_truncate', 'e56237dd9ae72b4c2f70a38ba48093d8'),
    ('princely_tasks', 'economy_input_delete_guard', 'CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.princely_tasks DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION economy_input_delete_guard(''seed'', ''seed_id'')', 'economy_input_delete_guard', '72b516dc44549a9cb46457a09b6f7192')
  ), ist AS (
    SELECT s.tabelle,
      EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid
               WHERE t.tgrelid = ('public.' || s.tabelle)::regclass AND t.tgname = s.name AND NOT t.tgisinternal
                 AND t.tgenabled = 'O'
                 AND pg_get_triggerdef(t.oid) = s.definition
                 AND p.pronamespace = 'public'::regnamespace AND p.proname = s.funktion
                 AND md5(p.prosrc) = s.md5 AND p.prosecdef AND p.proconfig = ARRAY['search_path=public']
                 AND NOT has_function_privilege('anon', p.oid, 'EXECUTE') AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
                 AND NOT has_function_privilege('service_role', p.oid, 'EXECUTE')) AS ok
    FROM soll s
  ), zahl AS (
    SELECT i.tabelle, count(*) FILTER (WHERE NOT i.ok) AS fehler FROM ist i GROUP BY i.tabelle
  )
  SELECT 'waechter_' || z.tabelle,
         z.fehler
         + CASE WHEN z.tabelle = 'seeds' THEN (SELECT count(*) FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) r
                                                WHERE has_table_privilege(r, 'public.seeds', 'DELETE')) ELSE 0 END
    FROM zahl z
  UNION ALL
  SELECT 'waechter_umgehung', count(*) FROM pg_roles r
   WHERE r.rolname IN ('anon', 'authenticated', 'service_role', 'authenticator')
     AND (r.rolsuper
          OR has_parameter_privilege(r.oid, 'session_replication_role', 'SET')
          OR EXISTS (SELECT 1 FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
                      AND c.relname IN (SELECT s.tabelle FROM soll s) AND pg_has_role(r.oid, c.relowner, 'MEMBER')))
$fn$;
  REVOKE ALL ON FUNCTION public.economy_guard_check() FROM PUBLIC, anon, authenticated;
  GRANT EXECUTE ON FUNCTION public.economy_guard_check() TO service_role;

  -- 6) Integritätsprüfung: der bisherige Rumpf Zeichen für Zeichen, dahinter die Wächterzeilen. Rechte bleiben.
  EXECUTE 'CREATE OR REPLACE FUNCTION public.economy_integrity_check() RETURNS TABLE(pruefung text, fehler bigint) '
       || 'LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''public'' AS ' || quote_literal(rumpf || zusatz);

  -- 7) Nachprüfung: alle Wächter stehen genau so, wie die Prüfung sie erwartet
  SELECT coalesce(sum(g.fehler), 0), count(*) INTO fehler, zeilen FROM public.economy_guard_check() g WHERE g.pruefung <> 'waechter_umgehung';
  IF fehler <> 0 OR zeilen <> 16 THEN
    RAISE EXCEPTION '0195: Wächterprüfung nach dem Anlegen nicht sauber (% Abweichungen in % Tabellen). Nichts geändert', fehler, zeilen;
  END IF;
  SELECT g.fehler INTO umgehung FROM public.economy_guard_check() g WHERE g.pruefung = 'waechter_umgehung';
  IF umgehung <> 0 THEN
    RAISE WARNING '0195: % Rolle(n) des Spiels könnten Trigger abschalten (waechter_umgehung) – die Wächter stehen, die Integritätsprüfung meldet diesen Befund weiter', umgehung;
  END IF;
  RAISE NOTICE '0195: fertig – vier Funktionen, 47 Wächter auf 16 Tabellen, Integritätsprüfung erweitert (waechter_umgehung: %)', umgehung;
END $samenland_0195_atomar$;
