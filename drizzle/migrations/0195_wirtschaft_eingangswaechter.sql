-- Migration 0195: Wächter für die Eingangsgrößen der Wirtschaftsrechnung (P2 der Wiederholungsprävention).
-- EINE Anweisung (wie seit 0188). Vorbereitet, NICHT eingespielt, bis Stephan es ausdrücklich freigibt.
--
-- Anlass: Hochzeiten (Zeitpunkt, Mitgift) und damit die Kasse werden bei jeder Abfrage aus dem heutigen Inhalt von
-- seeds, purchases, charters und first_roads neu berechnet. Wer eine dieser Zeilen nachträglich ändert oder löscht,
-- ändert die Vergangenheit. Für Straßen ist das seit 0189 behoben (road_archive); die übrigen Eingangsgrößen waren
-- bisher nur durch Zugriffsrechte geschützt. Diese Migration schützt sie in der Datenbank selbst – für JEDE Rolle,
-- auch service_role und den Tabelleneigentümer.
--
-- Was sie anlegt (rein additiv, keine Zeile wird geändert):
--   first_roads  UPDATE verweigert; TRUNCATE verweigert. DELETE bleibt wie bisher (Trigger first_roads_archive, 0189).
--   charters     UPDATE verweigert; TRUNCATE verweigert; DELETE nur zusammen mit dem Dorf.
--   purchases    Änderung von seed_id, item, created_at verweigert; TRUNCATE verweigert; DELETE nur zusammen mit dem Dorf.
--   seeds        Änderung von x, y, created_at, realm verweigert.
-- "Nur zusammen mit dem Dorf": Das Löschen ist erlaubt, wird aber am Ende der Transaktion geprüft (aufgeschobener
-- Constraint-Trigger) – besteht das Dorf dann noch, schlägt die Transaktion fehl. abandon_village und purge_user_data
-- löschen erst die Zeilen und dann das Dorf in derselben Transaktion und bleiben deshalb unverändert; ebenso die
-- Fremdschlüssel-Kaskade vom Dorf. Es gibt keinen Schalter und keine Sonderrolle, die die Prüfung umgeht.
--   economy_guard_check()      meldet je Tabelle fehlende, abgeschaltete oder veränderte Wächter (Definition des
--                              Triggers, Funktionsrumpf, SECURITY DEFINER, search_path) und Rollen, die Trigger
--                              abschalten könnten
--   economy_integrity_check()  bisheriger Rumpf unverändert, dahinter die Zeilen von economy_guard_check()
--
-- Zustände: davor (nichts davon vorhanden, economy_integrity_check im Stand von 0189) -> eingespielt;
--           danach (alles vorhanden und unverändert) -> nichts getan; alles andere -> Abbruch ohne Änderung.
-- Eine DO-Anweisung ist unteilbar. Kein EXCEPTION-Teil. Diese Datei NICHT teilen, keine Trennmarke einfügen.
-- Zustand lesend prüfbar: docs/sql/0195/01_zustand.sql. Beschreibung: docs/eingangswaechter-0195.md.
DO $samenland_0195_atomar$
DECLARE
  alt_md5 CONSTANT text := 'ec13cb939a5132dcef9d9cf356478fd4';   -- economy_integrity_check() im Stand von 0189
  zusatz CONSTANT text := E'  UNION ALL SELECT g.pruefung, g.fehler FROM public.economy_guard_check() g\n';
  rumpf text; ist text; vorhanden integer; fehler integer; umgehung integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);

  SELECT p.prosrc, md5(p.prosrc) INTO rumpf, ist FROM pg_proc p WHERE p.oid = to_regprocedure('public.economy_integrity_check()');
  IF rumpf IS NULL THEN RAISE EXCEPTION '0195: economy_integrity_check() fehlt – Migration 0189 ist nicht eingespielt. Nichts geändert'; END IF;
  SELECT (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
            AND p.proname IN ('economy_input_immutable', 'economy_input_no_truncate', 'economy_input_delete_guard', 'economy_guard_check'))
       + (SELECT count(*) FROM pg_trigger t WHERE NOT t.tgisinternal AND t.tgname LIKE 'economy\_input\_%'
            AND t.tgrelid IN ('public.first_roads'::regclass, 'public.charters'::regclass, 'public.purchases'::regclass, 'public.seeds'::regclass))
    INTO vorhanden;

  -- danach: alle vier Funktionen, alle neun Trigger, der erweiterte Rumpf, und die Wächterprüfung meldet nichts
  IF vorhanden = 13 AND right(rumpf, length(zusatz)) = zusatz AND md5(left(rumpf, length(rumpf) - length(zusatz))) = alt_md5 THEN
    SELECT coalesce(sum(g.fehler), 0) INTO fehler FROM public.economy_guard_check() g WHERE g.pruefung <> 'waechter_umgehung';
    IF fehler = 0 THEN
      RAISE NOTICE '0195: bereits eingespielt (vier Funktionen, neun Wächter, erweiterte Integritätsprüfung) – nichts zu tun';
      RETURN;
    END IF;
  END IF;
  IF vorhanden <> 0 OR ist IS DISTINCT FROM alt_md5 THEN
    RAISE EXCEPTION '0195: Ausgangszustand nicht wie erwartet (schon vorhandene Wächter-Objekte: % von 13, economy_integrity_check md5 %, erwartet %). Nichts geändert', vorhanden, ist, alt_md5;
  END IF;

  -- 1) Änderungen. AFTER-Trigger: Er sieht die Zeile so, wie sie gespeichert würde, gleich was andere Trigger tun.
  CREATE FUNCTION public.economy_input_immutable()
   RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
  AS $fn$
BEGIN
  IF TG_TABLE_NAME IN ('first_roads', 'charters') THEN
    RAISE EXCEPTION 'economy input is immutable: %', TG_TABLE_NAME;
  ELSIF TG_TABLE_NAME = 'purchases' THEN
    IF (NEW.seed_id, NEW.item, NEW.created_at) IS DISTINCT FROM (OLD.seed_id, OLD.item, OLD.created_at) THEN
      RAISE EXCEPTION 'economy input is immutable: purchases.seed_id, item, created_at';
    END IF;
  ELSIF TG_TABLE_NAME = 'seeds' THEN
    IF (NEW.x, NEW.y, NEW.created_at, NEW.realm) IS DISTINCT FROM (OLD.x, OLD.y, OLD.created_at, OLD.realm) THEN
      RAISE EXCEPTION 'economy input is immutable: seeds.x, y, created_at, realm';
    END IF;
  ELSE
    RAISE EXCEPTION 'economy_input_immutable on an unknown table: %', TG_TABLE_NAME;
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

  -- 3) DELETE nur zusammen mit dem Dorf: geprüft am Ende der Transaktion
  CREATE FUNCTION public.economy_input_delete_guard()
   RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
  AS $fn$
BEGIN
  IF EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = OLD.seed_id) THEN
    RAISE EXCEPTION 'economy input is kept: % rows leave only with their village', TG_TABLE_NAME;
  END IF;
  RETURN NULL;
END $fn$;

  REVOKE ALL ON FUNCTION public.economy_input_immutable() FROM PUBLIC, anon, authenticated, service_role;
  REVOKE ALL ON FUNCTION public.economy_input_no_truncate() FROM PUBLIC, anon, authenticated, service_role;
  REVOKE ALL ON FUNCTION public.economy_input_delete_guard() FROM PUBLIC, anon, authenticated, service_role;

  CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.first_roads FOR EACH ROW EXECUTE FUNCTION public.economy_input_immutable();
  CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.first_roads FOR EACH STATEMENT EXECUTE FUNCTION public.economy_input_no_truncate();
  CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.charters FOR EACH ROW EXECUTE FUNCTION public.economy_input_immutable();
  CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.charters FOR EACH STATEMENT EXECUTE FUNCTION public.economy_input_no_truncate();
  CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.charters DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.economy_input_delete_guard();
  CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.purchases FOR EACH ROW EXECUTE FUNCTION public.economy_input_immutable();
  CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.purchases FOR EACH STATEMENT EXECUTE FUNCTION public.economy_input_no_truncate();
  CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.purchases DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.economy_input_delete_guard();
  CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.seeds FOR EACH ROW EXECUTE FUNCTION public.economy_input_immutable();

  -- 4) Prüfung der Wächter: je Tabelle die Zahl der Wächter, die fehlen, abgeschaltet sind oder nicht GENAU so definiert
  --    sind wie hier (vollständige Triggerdefinition; Rumpf, SECURITY DEFINER und search_path der Triggerfunktion).
  --    waechter_umgehung: Rollen des Spiels, die Trigger abschalten könnten (Superuser, Eigentümer einer der vier
  --    Tabellen, oder das Recht, session_replication_role zu setzen).
  CREATE FUNCTION public.economy_guard_check()
   RETURNS TABLE(pruefung text, fehler bigint) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
  AS $fn$
  WITH soll(tabelle, name, definition, funktion, md5) AS (VALUES
    ('first_roads', 'economy_input_immutable', 'CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.first_roads FOR EACH ROW EXECUTE FUNCTION economy_input_immutable()', 'economy_input_immutable', 'ee1c1a1d6e67ca64c16dd7c5f74257fa'),
    ('first_roads', 'economy_input_no_truncate', 'CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.first_roads FOR EACH STATEMENT EXECUTE FUNCTION economy_input_no_truncate()', 'economy_input_no_truncate', 'e56237dd9ae72b4c2f70a38ba48093d8'),
    ('charters', 'economy_input_immutable', 'CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.charters FOR EACH ROW EXECUTE FUNCTION economy_input_immutable()', 'economy_input_immutable', 'ee1c1a1d6e67ca64c16dd7c5f74257fa'),
    ('charters', 'economy_input_no_truncate', 'CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.charters FOR EACH STATEMENT EXECUTE FUNCTION economy_input_no_truncate()', 'economy_input_no_truncate', 'e56237dd9ae72b4c2f70a38ba48093d8'),
    ('charters', 'economy_input_delete_guard', 'CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.charters DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION economy_input_delete_guard()', 'economy_input_delete_guard', '771aa68b5cc9aad6d657878dba391179'),
    ('purchases', 'economy_input_immutable', 'CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.purchases FOR EACH ROW EXECUTE FUNCTION economy_input_immutable()', 'economy_input_immutable', 'ee1c1a1d6e67ca64c16dd7c5f74257fa'),
    ('purchases', 'economy_input_no_truncate', 'CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.purchases FOR EACH STATEMENT EXECUTE FUNCTION economy_input_no_truncate()', 'economy_input_no_truncate', 'e56237dd9ae72b4c2f70a38ba48093d8'),
    ('purchases', 'economy_input_delete_guard', 'CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.purchases DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION economy_input_delete_guard()', 'economy_input_delete_guard', '771aa68b5cc9aad6d657878dba391179'),
    ('seeds', 'economy_input_immutable', 'CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.seeds FOR EACH ROW EXECUTE FUNCTION economy_input_immutable()', 'economy_input_immutable', 'ee1c1a1d6e67ca64c16dd7c5f74257fa')
  ), ist AS (
    SELECT s.tabelle,
      EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid
               WHERE t.tgrelid = ('public.' || s.tabelle)::regclass AND t.tgname = s.name AND NOT t.tgisinternal
                 AND t.tgenabled = 'O'
                 AND pg_get_triggerdef(t.oid) = s.definition
                 AND p.pronamespace = 'public'::regnamespace AND p.proname = s.funktion
                 AND md5(p.prosrc) = s.md5 AND p.prosecdef AND p.proconfig = ARRAY['search_path=public']) AS ok
    FROM soll s
  )
  SELECT 'waechter_' || i.tabelle, count(*) FILTER (WHERE NOT i.ok) FROM ist i GROUP BY i.tabelle
  UNION ALL
  SELECT 'waechter_umgehung', count(*) FROM pg_roles r
   WHERE r.rolname IN ('anon', 'authenticated', 'service_role', 'authenticator')
     AND (r.rolsuper
          OR has_parameter_privilege(r.oid, 'session_replication_role', 'SET')
          OR EXISTS (SELECT 1 FROM pg_class c WHERE c.oid IN ('public.first_roads'::regclass, 'public.charters'::regclass, 'public.purchases'::regclass, 'public.seeds'::regclass)
                      AND pg_has_role(r.oid, c.relowner, 'MEMBER')))
$fn$;
  REVOKE ALL ON FUNCTION public.economy_guard_check() FROM PUBLIC, anon, authenticated;
  GRANT EXECUTE ON FUNCTION public.economy_guard_check() TO service_role;

  -- 5) Integritätsprüfung: der bisherige Rumpf Zeichen für Zeichen, dahinter die Wächterzeilen. Rechte bleiben.
  EXECUTE 'CREATE OR REPLACE FUNCTION public.economy_integrity_check() RETURNS TABLE(pruefung text, fehler bigint) '
       || 'LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''public'' AS ' || quote_literal(rumpf || zusatz);

  -- 6) Nachprüfung: alle neun Wächter stehen genau so, wie die Prüfung sie erwartet
  SELECT coalesce(sum(g.fehler), 0) INTO fehler FROM public.economy_guard_check() g WHERE g.pruefung <> 'waechter_umgehung';
  IF fehler <> 0 OR (SELECT count(*) FROM public.economy_guard_check() g WHERE g.pruefung <> 'waechter_umgehung') <> 4 THEN
    RAISE EXCEPTION '0195: Wächterprüfung nach dem Anlegen nicht sauber (% Abweichungen). Nichts geändert', fehler;
  END IF;
  SELECT g.fehler INTO umgehung FROM public.economy_guard_check() g WHERE g.pruefung = 'waechter_umgehung';
  IF umgehung <> 0 THEN
    RAISE WARNING '0195: % Rolle(n) des Spiels könnten Trigger abschalten (waechter_umgehung) – die Wächter stehen, die Integritätsprüfung meldet diesen Befund weiter', umgehung;
  END IF;
  RAISE NOTICE '0195: fertig – vier Funktionen, neun Wächter, Integritätsprüfung erweitert (waechter_umgehung: %)', umgehung;
END $samenland_0195_atomar$;
