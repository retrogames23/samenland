-- Migration 0215: FT3-3 P1 – Buchungsgrundlage der Versorgung (Auftrag Stephan 22.12.2026; docs/ft3-3-p1-buchung.md).
-- EINE Anweisung (ein DO-Block). Vorbereitet, NICHT eingespielt, bis Stephan es ausdrücklich freigibt.
-- Die Nummer vergibt Lovable; liegt beim Einspielen schon eine 0215 auf main, wird DIESE Datei umnummeriert (nächste freie
-- Nummer, späteres `when`), Inhalt sonst unverändert (docs/lovable-datenbankmigrationen.md).
--
-- Wirkung: legt Neues an und ändert keine bestehende Zeile, Funktion oder Tabelle; einzige weitere Änderung siehe „Rechte“.
--   versorgung_tage           Tagesbuch der Versorgung: höchstens eine Zeile je Dorf und Versorgungstag, dazu genau eine Zeile
--                             'start' (Anfangsbestand E9) am Tag vor dem ersten Versorgungstag. Nur anhängend.
--                             Neue Tabelle nach Beschluss C12 (Stephan 22.12.2026), Ausnahme von „keine neue Tabelle außer
--                             dem Einwohnerbuch“. resource_ledger, resource_state und tax_receipts bleiben unberührt.
--   versorgung_since(text)    der eine Schalter je Karte. Liefert NULL = kein Stichtag, für JEDE Karte. Kein Platzhalterdatum.
--                             Einen Stichtag setzt später eine eigene, einzeln freigegebene Migration.
--   versorgung_zeile_fehler   prüft eine Zeile gegen ihre Vorgängerin (Vollständigkeit, Kette, Erhaltung je Ware). Liest nichts.
--   versorgung_book           der einzige Schreibweg (nur service_role). Wartet auf keine Sperre.
--   versorgung_pruefung       lesende Prüfung der gebuchten Historie und der Tabellenrechte (nur service_role).
--   versorgung_schreibschutz  Trigger: einfügen kann nur, wer mit den Rechten des Tabelleneigentümers läuft – also
--                             versorgung_book. Gilt für jede andere Rolle, auch für künftige und trotz eines Rechts.
-- Rechte (Stephan 22.12.2026, nach Lovables Produktionsbericht vom selben Tag; docs/ft3-3-p1-buchung.md Abschnitt 3):
--   authenticated            liest nur Zeilen des eigenen Dorfs. service_role: kein Tabellenrecht, nur die Funktionen.
--   supabase_read_only_user  erlaubter Plattform-Leser (Lovables lesendes Abfragewerkzeug; pg_read_all_data, BYPASSRLS).
--                            Diese Migration ändert an der Rolle nichts.
--   sandbox_exec             kein Zugriff, auch nicht über Mitgliedschaft oder SET ROLE.
--   Jedes andere direkte Recht und jedes fremde Schreibrecht: Abbruch ohne Änderung.
-- EINE Änderung außerhalb der neuen Objekte: Das Standardrecht, durch das sandbox_exec an jeder neuen Tabelle in public SELECT und
-- INSERT bekam (Default Privileges des Erstellers, in Produktion postgres), wird entzogen. Bestehende Tabellen, Sequenzen und andere
-- Schemas bleiben, wie sie sind. Der Tabellenkommentar hält fest, ob es entzogen wurde; die Rücknahme gibt nur dann etwas zurück.
-- Solange versorgung_since NULL liefert, bucht versorgung_book nichts. Kein Code des Spiels ruft diese Funktionen auf.
--
-- Zustände: davor (kein Objekt vorhanden) -> eingespielt; danach (Fingerabdruck stimmt) -> nichts getan, Hinweis;
-- alles andere -> Abbruch ohne Änderung. Ebenso Abbruch, wenn economy_integrity_check() danach etwas anderes liefert.
-- Rücknahme (eigene Freigabe, eigene Migration, nur solange keine Zeile und kein Stichtag existiert):
-- docs/sql/ft3-3-p1/ruecknahme.sql. Lesende Zustandsprüfung: docs/sql/ft3-3-p1/zustand.sql.
-- Tests: src/lib/ft3-3-p1.pg.test.ts.
-- Eine DO-Anweisung ist unteilbar. Kein EXCEPTION-Teil. Diese Datei NICHT teilen, keine Trennmarke einfügen.
DO $samenland_0215_atomar$
DECLARE
  soll CONSTANT text := 'cd44866e6d2bb937f376916262f49fc8';
  pfad CONSTANT text := current_setting('search_path');
  ist text; vorhanden integer; fremd text; fn regprocedure; vorgabe text; sandbox boolean; entzogen boolean := false; integ_before text; integ_after text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  PERFORM set_config('search_path', 'public', true);   -- der Fingerabdruck hängt sonst vom Suchpfad der Sitzung ab; am Ende zurück

  -- Voraussetzungen: Dorfsperre und Quarantäne (0160), Weltstand (0189), Wächterfunktionen (0195)
  IF to_regprocedure('public.wedding_lock_key(uuid)') IS NULL OR to_regclass('public.wedding_quarantine') IS NULL
     OR to_regclass('public.village_world_rev') IS NULL OR to_regprocedure('public.economy_integrity_check()') IS NULL
     OR to_regprocedure('public.economy_input_immutable()') IS NULL OR to_regprocedure('public.economy_input_no_truncate()') IS NULL
     OR to_regprocedure('public.economy_input_delete_guard()') IS NULL THEN
    RAISE EXCEPTION '0215: Voraussetzung fehlt (0160, 0189 oder 0195 nicht eingespielt). Nichts geändert';
  END IF;

  SELECT count(*) + (to_regclass('public.versorgung_tage') IS NOT NULL)::integer INTO vorhanden
    FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE 'versorgung\_%';
  IF vorhanden > 0 THEN
    SELECT md5(coalesce(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C"), '')) FROM (
      SELECT 'spalte ' || a.attname || ' ' || format_type(a.atttypid, a.atttypmod) || ' ' || a.attnotnull || ' ' || coalesce(pg_get_expr(d.adbin, d.adrelid), '-') AS z
        FROM pg_attribute a LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
       WHERE a.attrelid = to_regclass('public.versorgung_tage') AND a.attnum > 0 AND NOT a.attisdropped
      UNION ALL SELECT 'regel ' || k.conname || ' ' || pg_get_constraintdef(k.oid) || ' ' || k.convalidated
        FROM pg_constraint k WHERE k.conrelid = to_regclass('public.versorgung_tage') AND k.contype <> 'n' AND k.contype <> 't'
      UNION ALL SELECT 'index ' || pg_get_indexdef(i.indexrelid) FROM pg_index i WHERE i.indrelid = to_regclass('public.versorgung_tage')
      UNION ALL SELECT 'trigger ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t WHERE t.tgrelid = to_regclass('public.versorgung_tage') AND NOT t.tgisinternal
      UNION ALL SELECT 'zeilenschutz ' || c.relrowsecurity FROM pg_class c WHERE c.oid = to_regclass('public.versorgung_tage')
      UNION ALL SELECT 'policy ' || p.polname || ' ' || p.polcmd::text || ' ' || (SELECT string_agg(r.rolname, ',' ORDER BY r.rolname) FROM pg_roles r WHERE r.oid = ANY (p.polroles)) || ' ' || pg_get_expr(p.polqual, p.polrelid)
        FROM pg_policy p WHERE p.polrelid = to_regclass('public.versorgung_tage')
      UNION ALL SELECT 'tabellenrecht ' || CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.privilege_type || ' ' || a.is_grantable
        FROM pg_class c, aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a WHERE c.oid = to_regclass('public.versorgung_tage') AND a.grantee <> c.relowner
         AND NOT (a.grantee <> 0 AND pg_get_userbyid(a.grantee) = 'supabase_read_only_user' AND a.privilege_type = 'SELECT' AND NOT a.is_grantable)
      UNION ALL SELECT 'standardrecht sandbox_exec ' || a.privilege_type FROM pg_class c JOIN pg_default_acl d ON d.defaclrole = c.relowner AND d.defaclobjtype = 'r' AND d.defaclnamespace IN (0, c.relnamespace), aclexplode(d.defaclacl) a
       WHERE c.oid = to_regclass('public.versorgung_tage') AND a.grantee <> 0 AND pg_get_userbyid(a.grantee) = 'sandbox_exec'
      UNION ALL SELECT 'spaltenrecht ' || s.attname || ' ' || CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.privilege_type
        FROM pg_attribute s, aclexplode(s.attacl) a WHERE s.attrelid = to_regclass('public.versorgung_tage') AND s.attacl IS NOT NULL
      UNION ALL SELECT 'funktionsrecht ' || p.oid::regprocedure || ' ' || CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.is_grantable
        FROM pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE 'versorgung\_%' AND a.grantee <> p.proowner
      UNION ALL SELECT 'funktion ' || p.oid::regprocedure || ' ' || pg_get_function_result(p.oid) || ' ' || p.prosecdef || ' ' || p.provolatile::text || ' ' || coalesce(array_to_string(p.proconfig, ','), '-')
          || ' ' || CASE WHEN p.proname = 'versorgung_since' THEN 'schalter' ELSE md5(p.prosrc) END
        FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE 'versorgung\_%') q INTO ist;
    IF ist = soll THEN
      PERFORM set_config('search_path', pfad, true);
      RAISE NOTICE '0215: bereits eingespielt – nichts getan';
      RETURN;
    END IF;
    RAISE EXCEPTION '0215: unerwarteter Ausgangszustand – % Versorgungsobjekte vorhanden, Fingerabdruck % statt %. Nichts geändert', vorhanden, ist, soll;
  END IF;
  SELECT string_agg(pruefung || '=' || fehler, ',' ORDER BY pruefung) INTO integ_before FROM public.economy_integrity_check();

  -- 0) sandbox_exec bekommt an neuen Tabellen in public nichts mehr von selbst. Nur der bekannte Stand wird geändert.
  sandbox := EXISTS (SELECT 1 FROM pg_roles r WHERE r.rolname = 'sandbox_exec');
  SELECT string_agg(a.privilege_type || CASE WHEN a.is_grantable THEN '*' ELSE '' END || CASE WHEN d.defaclnamespace = 0 THEN ' (alle Schemas)' ELSE '' END, ', ' ORDER BY a.privilege_type) INTO vorgabe
    FROM pg_default_acl d JOIN pg_roles o ON o.oid = d.defaclrole AND o.rolname = current_user, aclexplode(d.defaclacl) a JOIN pg_roles g ON g.oid = a.grantee AND g.rolname = 'sandbox_exec'
   WHERE d.defaclobjtype = 'r' AND d.defaclnamespace IN (0, 'public'::regnamespace);
  IF vorgabe = 'INSERT, SELECT' THEN
    EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE SELECT, INSERT ON TABLES FROM sandbox_exec', current_user);
    entzogen := true;
  ELSIF vorgabe IS NOT NULL THEN
    RAISE EXCEPTION '0215: unerwartetes Standardrecht von sandbox_exec an neuen Tabellen: % (erwartet INSERT, SELECT oder keines). Nichts geändert', vorgabe;
  END IF;

  -- 1) Tagesbuch. Mengen und Mahlzeiten in ganzen Hundertsteln (wie src/game/versorgung/dorftag.ts).
  --    Brot, Fisch und Wild haben am Tagesende nie einen Bestand (C6); ihre Bewegungen stehen im Beleg.
  CREATE TABLE public.versorgung_tage (
    seed_id uuid NOT NULL REFERENCES public.seeds(id) ON DELETE CASCADE,
    tag integer NOT NULL,
    art text NOT NULL,
    bis timestamptz NOT NULL,
    getreide bigint NOT NULL,
    mehl bigint NOT NULL,
    kaese bigint NOT NULL,
    esser integer NOT NULL,
    gaeste integer NOT NULL,
    bedarf bigint NOT NULL,
    ungedeckt bigint NOT NULL,
    beleg jsonb NOT NULL,
    regel integer NOT NULL,
    gebucht_am timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (seed_id, tag),
    CONSTRAINT versorgung_tage_art CHECK ((art = 'start' AND tag >= 0) OR (art = 'tag' AND tag >= 1)),
    CONSTRAINT versorgung_tage_bestand CHECK (getreide >= 0 AND mehl >= 0 AND kaese >= 0),
    CONSTRAINT versorgung_tage_bedarf CHECK (esser >= 0 AND gaeste >= 0 AND ungedeckt >= 0 AND ungedeckt <= bedarf),
    CONSTRAINT versorgung_tage_start CHECK (art <> 'start' OR (mehl = 0 AND kaese = 0 AND gaeste = 0 AND bedarf = 0)),
    CONSTRAINT versorgung_tage_beleg CHECK (jsonb_typeof(beleg) = 'object'),
    CONSTRAINT versorgung_tage_regel CHECK (regel >= 1),
    CONSTRAINT versorgung_tage_faellig CHECK (art = 'start' OR bis <= gebucht_am)
  );
  -- Die Rollen, die beim Anlegen von selbst Rechte bekommen. Andere werden nicht angefasst; unten bricht jedes unerwartete Recht ab.
  REVOKE ALL ON TABLE public.versorgung_tage FROM PUBLIC, anon, authenticated, service_role;
  IF sandbox THEN REVOKE ALL ON TABLE public.versorgung_tage FROM sandbox_exec; END IF;
  -- Anfangsbestand höchstens einmal je Dorf
  CREATE UNIQUE INDEX versorgung_tage_ein_start ON public.versorgung_tage (seed_id) WHERE art = 'start';
  ALTER TABLE public.versorgung_tage ENABLE ROW LEVEL SECURITY;
  -- Lesen: nur der Besitzer des Dorfs. Der Server hat kein direktes Recht, er nutzt die Funktionen.
  GRANT SELECT ON TABLE public.versorgung_tage TO authenticated;
  CREATE POLICY versorgung_tage_besitzer ON public.versorgung_tage FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = versorgung_tage.seed_id AND s.user_id = (SELECT auth.uid())));
  -- Unveränderlich: dieselben Wächterfunktionen wie bei tax_receipts (0195); eine Zeile geht nur mit ihrem Dorf.
  CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.versorgung_tage FOR EACH ROW EXECUTE FUNCTION public.economy_input_immutable('row');
  CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.versorgung_tage FOR EACH STATEMENT EXECUTE FUNCTION public.economy_input_no_truncate();
  CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.versorgung_tage DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.economy_input_delete_guard('seed', 'seed_id');
  -- Einfügen nur mit den Rechten des Eigentümers: versorgung_book läuft so (SECURITY DEFINER), jede andere Rolle nicht –
  -- auch eine künftige mit INSERT-Recht und BYPASSRLS. SECURITY INVOKER ist Absicht: current_user ist hier der Schreibende.
  CREATE FUNCTION public.versorgung_schreibschutz()
   RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'public'
  AS $fn$
BEGIN
  IF current_user <> (SELECT pg_get_userbyid(c.relowner) FROM pg_class c WHERE c.oid = TG_RELID) THEN
    RAISE EXCEPTION 'versorgung_tage: Buchung nur über versorgung_book';
  END IF;
  RETURN NEW;
END $fn$;
  CREATE TRIGGER versorgung_schreibschutz BEFORE INSERT ON public.versorgung_tage FOR EACH ROW EXECUTE FUNCTION public.versorgung_schreibschutz();
  COMMENT ON TABLE public.versorgung_tage IS 'FT3-3 P1 (0215): Tagesbuch der Versorgung, eine Zeile je Dorf und Dorftag (Tag wie tax_receipts.day), dazu eine Zeile start (E9). Nur anhängend, nur über versorgung_book. Mengen in Hundertsteln. Mangel ist ein Messwert ohne Spielwirkung.';
  -- Merkmal für die Rücknahme
  IF entzogen THEN EXECUTE format('COMMENT ON TABLE public.versorgung_tage IS %L', obj_description('public.versorgung_tage'::regclass, 'pg_class') || ' [0215: Standardrecht SELECT, INSERT von sandbox_exec entzogen]'); END IF;

  -- 2) Schalter: NULL = kein Stichtag, für jede Karte
  CREATE FUNCTION public.versorgung_since(_realm text)
   RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO 'public'
  AS $fn$ SELECT NULL::timestamptz $fn$;
  REVOKE ALL ON FUNCTION public.versorgung_since(text) FROM PUBLIC, anon, authenticated, service_role;
  GRANT EXECUTE ON FUNCTION public.versorgung_since(text) TO service_role;
  COMMENT ON FUNCTION public.versorgung_since(text) IS 'FT3-3 (0215): Stichtag der Versorgung je Karte; NULL = nicht gesetzt (es wird nichts gebucht). Nie zwischen 22. September und 30. November.';

  -- 3) Prüfung einer Zeile gegen ihre Vorgängerin (NULL = keine). Liefert NULL oder den ersten Fehler.
  --    Prüft, was ohne die Spielregeln prüfbar ist: Vollständigkeit, Kette, Erhaltung je Ware. Rechnet keine Regel nach.
  CREATE FUNCTION public.versorgung_zeile_fehler(_z jsonb, _vor jsonb)
   RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path TO 'public'
  AS $fn$
DECLARE b jsonb := _z -> 'beleg'; f text; w text; v numeric; x jsonb; anfang numeric; ende numeric;
BEGIN
  IF jsonb_typeof(_z) IS DISTINCT FROM 'object' THEN RETURN 'zeile fehlt'; END IF;
  FOREACH f IN ARRAY ARRAY['tag', 'getreide', 'mehl', 'kaese', 'esser', 'gaeste', 'bedarf', 'ungedeckt', 'regel'] LOOP
    IF jsonb_typeof(_z -> f) IS DISTINCT FROM 'number' THEN RETURN 'fehlt: ' || f; END IF;
    v := (_z ->> f)::numeric;
    IF v < 0 OR v <> trunc(v) OR v > 9007199254740991 THEN RETURN 'keine ganze Zahl: ' || f; END IF;
  END LOOP;
  IF jsonb_typeof(_z -> 'bis') IS DISTINCT FROM 'string' THEN RETURN 'fehlt: bis'; END IF;
  IF jsonb_typeof(b) IS DISTINCT FROM 'object' THEN RETURN 'fehlt: beleg'; END IF;
  IF length(b::text) > 4000 THEN RETURN 'beleg zu groß'; END IF;

  IF _z ->> 'art' = 'start' THEN
    IF _vor IS NOT NULL THEN RETURN 'start nicht am Anfang'; END IF;
    FOREACH f IN ARRAY ARRAY['monat', 'tage', 'jeTag'] LOOP
      IF jsonb_typeof(b -> f) IS DISTINCT FROM 'number' THEN RETURN 'fehlt: beleg.' || f; END IF;
      v := (b ->> f)::numeric;
      IF v < 0 OR v <> trunc(v) THEN RETURN 'keine ganze Zahl: beleg.' || f; END IF;
    END LOOP;
    IF (b ->> 'monat')::numeric NOT BETWEEN 1 AND 12 THEN RETURN 'monat'; END IF;
    IF (_z ->> 'getreide')::numeric <> (b ->> 'tage')::numeric * (b ->> 'jeTag')::numeric THEN RETURN 'anfangsbestand'; END IF;
    IF (_z ->> 'mehl')::numeric + (_z ->> 'kaese')::numeric + (_z ->> 'gaeste')::numeric + (_z ->> 'bedarf')::numeric + (_z ->> 'ungedeckt')::numeric <> 0 THEN
      RETURN 'start trägt mehr als Getreide';
    END IF;
    RETURN NULL;
  END IF;

  IF _z ->> 'art' IS DISTINCT FROM 'tag' THEN RETURN 'art'; END IF;
  IF _vor IS NULL OR (_vor ->> 'tag')::numeric + 1 <> (_z ->> 'tag')::numeric THEN RETURN 'kette'; END IF;
  IF (_z ->> 'ungedeckt')::numeric > (_z ->> 'bedarf')::numeric THEN RETURN 'ungedeckt über bedarf'; END IF;
  FOREACH f IN ARRAY ARRAY['bewohner', 'waisen', 'grenze', 'milch'] LOOP
    IF jsonb_typeof(b -> f) IS DISTINCT FROM 'number' THEN RETURN 'fehlt: beleg.' || f; END IF;
    v := (b ->> f)::numeric;
    IF v < 0 OR v <> trunc(v) THEN RETURN 'keine ganze Zahl: beleg.' || f; END IF;
  END LOOP;
  IF (b ->> 'bewohner')::numeric + (b ->> 'waisen')::numeric <> (_z ->> 'esser')::numeric THEN RETURN 'esser'; END IF;
  -- E9: der Anfangsbestand ist nach den Essern des ersten Versorgungstags bemessen
  IF _vor ->> 'art' = 'start' AND _vor ->> 'esser' IS DISTINCT FROM _z ->> 'esser' THEN RETURN 'esser des anfangsbestands'; END IF;
  IF (_z ->> 'getreide')::numeric > (b ->> 'grenze')::numeric THEN RETURN 'getreidegrenze'; END IF;

  -- Erhaltung je Ware: Ende = Anfang + erzeugt + aus - ein - verbraucht - verdorben
  FOREACH w IN ARRAY ARRAY['getreide', 'mehl', 'brot', 'fisch', 'wild', 'kaese'] LOOP
    x := b -> 'waren' -> w;
    FOREACH f IN ARRAY ARRAY['erzeugt', 'aus', 'ein', 'verbraucht', 'verdorben'] LOOP
      IF jsonb_typeof(x -> f) IS DISTINCT FROM 'number' THEN RETURN 'fehlt: ' || w || '.' || f; END IF;
      v := (x ->> f)::numeric;
      IF v < 0 OR v <> trunc(v) THEN RETURN 'keine ganze Zahl: ' || w || '.' || f; END IF;
    END LOOP;
    anfang := CASE WHEN w IN ('getreide', 'mehl', 'kaese') THEN (_vor ->> w)::numeric ELSE 0 END;
    ende := CASE WHEN w IN ('getreide', 'mehl', 'kaese') THEN (_z ->> w)::numeric ELSE 0 END;
    IF anfang + (x ->> 'erzeugt')::numeric + (x ->> 'aus')::numeric - (x ->> 'ein')::numeric - (x ->> 'verbraucht')::numeric - (x ->> 'verdorben')::numeric <> ende THEN
      RETURN 'erhaltung: ' || w;
    END IF;
    -- Rohware entsteht nur durch Erzeugung, verarbeitete Ware nur durch Verarbeitung
    IF w IN ('getreide', 'fisch', 'wild') AND (x ->> 'aus')::numeric <> 0 THEN RETURN 'herkunft: ' || w; END IF;
    IF w IN ('mehl', 'brot', 'kaese') AND (x ->> 'erzeugt')::numeric <> 0 THEN RETURN 'herkunft: ' || w; END IF;
  END LOOP;
  x := b -> 'waren';
  IF (x #>> '{mehl,aus}')::numeric > 0 AND (x #>> '{getreide,ein}')::numeric = 0 THEN RETURN 'herkunft: mehl'; END IF;
  IF (x #>> '{brot,aus}')::numeric > 0 AND (x #>> '{mehl,ein}')::numeric = 0 THEN RETURN 'herkunft: brot'; END IF;
  IF (x #>> '{kaese,aus}')::numeric > 0 AND (b ->> 'milch')::numeric = 0 THEN RETURN 'herkunft: kaese'; END IF;
  RETURN NULL;
END $fn$;
  REVOKE ALL ON FUNCTION public.versorgung_zeile_fehler(jsonb, jsonb) FROM PUBLIC, anon, authenticated, service_role;

  -- 4) Buchung: lückenlos an den höchsten gebuchten Tag (_nach_tag, NULL = noch keiner) anschließende Tage.
  --    Erwartbare Lagen sind eine Antwort ('status') und schreiben nichts; fehlerhafte Zeilen sind ein Fehler und nehmen den
  --    ganzen Aufruf zurück. Wartet auf keine Sperre: ist das Dorf gerade belegt, kommt 'besetzt' – so kann die Versorgung
  --    weder in einer Warteschlange vor einem Kauf stehen noch an einer Verklemmung beteiligt sein.
  --    Prüft den Weltstand selbst und nur lesend: economy_world_check (0189) stellte den Schalter der Steuerbuchung scharf.
  CREATE FUNCTION public.versorgung_book(_seed uuid, _rows jsonb, _world_rev bigint, _nach_tag integer)
   RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
  AS $fn$
DECLARE gruendung timestamptz; karte text; seit timestamptz; jetzt timestamptz; letzter integer; erster integer;
  vor jsonb; z jsonb; f text; ende timestamptz; offen boolean := false; n integer := 0; faellig integer := 0; tage integer := 0;
BEGIN
  IF _seed IS NULL OR jsonb_typeof(_rows) IS DISTINCT FROM 'array' OR jsonb_array_length(_rows) NOT BETWEEN 1 AND 32 THEN
    RAISE EXCEPTION 'versorgung: 1 bis 32 Zeilen je Buchung';
  END IF;
  IF NOT pg_try_advisory_xact_lock(public.wedding_lock_key(_seed)) THEN RETURN jsonb_build_object('status', 'besetzt', 'gebucht', 0); END IF;
  SELECT date_trunc('milliseconds', s.created_at), s.realm INTO gruendung, karte FROM public.seeds s WHERE s.id = _seed FOR KEY SHARE SKIP LOCKED;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', CASE WHEN EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = _seed) THEN 'besetzt' ELSE 'kein_dorf' END, 'gebucht', 0);
  END IF;
  seit := date_trunc('milliseconds', public.versorgung_since(karte));
  IF seit IS NULL THEN RETURN jsonb_build_object('status', 'aus', 'gebucht', 0); END IF;
  IF _world_rev IS DISTINCT FROM coalesce((SELECT v.rev FROM public.village_world_rev v WHERE v.seed_id = _seed), 0) THEN
    RETURN jsonb_build_object('status', 'welt_veraltet', 'gebucht', 0);
  END IF;
  IF EXISTS (SELECT 1 FROM public.wedding_quarantine q WHERE q.seed_id = _seed AND q.released_at IS NULL) THEN
    RETURN jsonb_build_object('status', 'quarantaene', 'gebucht', 0);
  END IF;

  SELECT t.tag, to_jsonb(t) INTO letzter, vor FROM public.versorgung_tage t WHERE t.seed_id = _seed ORDER BY t.tag DESC LIMIT 1;
  IF letzter IS NOT NULL AND (_nach_tag IS NULL OR _nach_tag < letzter) THEN
    RETURN jsonb_build_object('status', 'ueberholt', 'gebucht', 0, 'letzter_tag', letzter);
  END IF;
  IF _nach_tag IS DISTINCT FROM letzter THEN RAISE EXCEPTION 'versorgung: Tag % ist nicht gebucht (letzter Tag %)', _nach_tag, letzter; END IF;
  -- erster Versorgungstag: der erste Dorftag, der nach dem Stichtag endet (versorgungstag.ts ersterTag)
  erster := greatest(0, floor(extract(epoch FROM seit - gruendung) / 86400))::integer + 1;

  jetzt := clock_timestamp();
  FOR z IN SELECT e.value FROM jsonb_array_elements(_rows) WITH ORDINALITY e(value, nr) ORDER BY e.nr LOOP
    f := public.versorgung_zeile_fehler(z, vor);
    IF f IS NOT NULL THEN RAISE EXCEPTION 'versorgung: Zeile % ungültig (%)', n + 1, f; END IF;
    IF z ->> 'art' = 'start' AND (z ->> 'tag')::numeric <> erster - 1 THEN
      RAISE EXCEPTION 'versorgung: Anfangsbestand am Tag % statt %', z ->> 'tag', erster - 1;
    END IF;
    ende := gruendung + (z ->> 'tag')::integer * interval '24 hours';
    IF (z ->> 'bis')::timestamptz IS DISTINCT FROM ende THEN RAISE EXCEPTION 'versorgung: Tag % endet nicht um %', z ->> 'tag', z ->> 'bis'; END IF;
    n := n + 1;
    -- Tage, die nach der Datenbankuhr noch nicht vollendet sind, werden nicht gebucht (die Kette steigt, also nur am Schluss)
    IF z ->> 'art' = 'tag' THEN
      IF ende > jetzt THEN offen := true; ELSE tage := tage + 1; END IF;
    END IF;
    IF NOT offen THEN faellig := n; END IF;
    vor := z;
  END LOOP;
  -- der Anfangsbestand wird nur zusammen mit dem ersten Versorgungstag gebucht
  IF tage = 0 THEN RETURN jsonb_build_object('status', 'nichts_faellig', 'gebucht', 0, 'aufgeschoben', n, 'letzter_tag', letzter); END IF;

  INSERT INTO public.versorgung_tage (seed_id, tag, art, bis, getreide, mehl, kaese, esser, gaeste, bedarf, ungedeckt, beleg, regel)
    SELECT _seed, (e.value ->> 'tag')::integer, e.value ->> 'art', (e.value ->> 'bis')::timestamptz,
           (e.value ->> 'getreide')::bigint, (e.value ->> 'mehl')::bigint, (e.value ->> 'kaese')::bigint,
           (e.value ->> 'esser')::integer, (e.value ->> 'gaeste')::integer, (e.value ->> 'bedarf')::bigint, (e.value ->> 'ungedeckt')::bigint,
           e.value -> 'beleg', (e.value ->> 'regel')::integer
      FROM jsonb_array_elements(_rows) WITH ORDINALITY e(value, nr) WHERE e.nr <= faellig ORDER BY e.nr;
  SELECT max(t.tag) INTO letzter FROM public.versorgung_tage t WHERE t.seed_id = _seed;
  RETURN jsonb_build_object('status', 'gebucht', 'gebucht', tage, 'aufgeschoben', n - faellig, 'letzter_tag', letzter);
END $fn$;
  REVOKE ALL ON FUNCTION public.versorgung_book(uuid, jsonb, bigint, integer) FROM PUBLIC, anon, authenticated, service_role;
  GRANT EXECUTE ON FUNCTION public.versorgung_book(uuid, jsonb, bigint, integer) TO service_role;
  COMMENT ON FUNCTION public.versorgung_book(uuid, jsonb, bigint, integer) IS 'FT3-3 P1 (0215): bucht fällige Versorgungstage eines Dorfs lückenlos und ganz oder gar nicht. Antwort status: gebucht, aus, besetzt, kein_dorf, welt_veraltet, quarantaene, ueberholt, nichts_faellig.';

  -- 5) Lesende Prüfung der Historie (_seed NULL = alle Dörfer). art 'fehler' muss 0 sein; 'hinweis' ist zu erklären, kein Fehler;
  --    'angabe' ist eine Zahl zur Auskunft. Findet Brüche in Kette, Tagesgrenze und Warenrechnung, nicht jede Fälschung
  --    (docs/ft3-3-p1-buchung.md, Abschnitt 5).
  CREATE FUNCTION public.versorgung_pruefung(_seed uuid DEFAULT NULL)
   RETURNS TABLE(pruefung text, art text, anzahl bigint) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
  AS $fn$
  WITH zeilen AS MATERIALIZED (
    SELECT t.*, date_trunc('milliseconds', s.created_at) AS gruendung, s.realm,
           public.versorgung_zeile_fehler(to_jsonb(t), lag(to_jsonb(t)) OVER (PARTITION BY t.seed_id ORDER BY t.tag)) AS mangelhaft
      FROM public.versorgung_tage t JOIN public.seeds s ON s.id = t.seed_id
     WHERE _seed IS NULL OR t.seed_id = _seed),
  -- jede Rolle mit jeder Identität, die sie annehmen kann (sie selbst oder per SET ROLE)
  wirksam AS (
    SELECT r.rolname::text AS rolle, i.rolname::text AS ueber, has_table_privilege(i.oid, c.oid, 'SELECT') OR has_any_column_privilege(i.oid, c.oid, 'SELECT') AS liest,
           has_table_privilege(i.oid, c.oid, 'INSERT, UPDATE, DELETE, TRUNCATE') OR has_any_column_privilege(i.oid, c.oid, 'INSERT, UPDATE') AS schreibt
      FROM pg_class c, pg_roles r JOIN pg_roles i ON i.oid = r.oid OR pg_has_role(r.oid, i.oid, 'SET')
     WHERE c.oid = 'public.versorgung_tage'::regclass AND NOT r.rolsuper AND r.rolname !~ '^pg_' AND r.oid <> c.relowner)
  SELECT 'kette', 'fehler', count(*) FROM zeilen z WHERE z.mangelhaft IN ('kette', 'start nicht am Anfang')
  UNION ALL SELECT 'zeile', 'fehler', count(*) FROM zeilen z WHERE z.mangelhaft NOT IN ('kette', 'start nicht am Anfang')
  UNION ALL SELECT 'tagesgrenze', 'fehler', count(*) FROM zeilen z WHERE z.bis IS DISTINCT FROM z.gruendung + z.tag * interval '24 hours'
  UNION ALL SELECT 'start_ohne_tag', 'fehler', count(*) FROM zeilen z WHERE z.art = 'start' AND NOT EXISTS (SELECT 1 FROM zeilen y WHERE y.seed_id = z.seed_id AND y.art = 'tag')
  -- jedes direkte Recht außer dem Lesen der Dorfbesitzer (authenticated, mit Zeilenschutz) und des erlaubten Plattform-Lesers
  UNION ALL SELECT 'fremdes_tabellenrecht', 'fehler', count(*) FROM (
    SELECT a.grantee, a.privilege_type, a.is_grantable, false AS spalte FROM pg_class c, aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
     WHERE c.oid = 'public.versorgung_tage'::regclass AND a.grantee <> c.relowner
    UNION ALL SELECT a.grantee, a.privilege_type, a.is_grantable, true FROM pg_attribute s, aclexplode(s.attacl) a
     WHERE s.attrelid = 'public.versorgung_tage'::regclass AND s.attacl IS NOT NULL) x
   WHERE x.spalte OR x.is_grantable OR x.privilege_type <> 'SELECT' OR x.grantee = 0 OR pg_get_userbyid(x.grantee) NOT IN ('authenticated', 'supabase_read_only_user')
  -- wirksame Rechte, auch geerbt oder nach SET ROLE (ohne Superuser, vordefinierte pg_-Rollen und den Eigentümer)
  UNION ALL SELECT 'sandbox_exec_zugriff', 'fehler', count(*) FROM wirksam w WHERE w.rolle = 'sandbox_exec' AND (w.liest OR w.schreibt)
  UNION ALL SELECT 'fremdes_schreibrecht', 'fehler', count(DISTINCT w.rolle) FROM wirksam w WHERE w.schreibt
  UNION ALL SELECT 'leser_ungeklaert', 'hinweis', count(DISTINCT w.rolle) FROM wirksam w WHERE w.liest AND w.ueber <> 'authenticated'
     AND w.rolle NOT IN ('authenticated', 'supabase_read_only_user', 'supabase_etl_admin', 'sandbox_exec')
  UNION ALL SELECT 'zeilen', 'angabe', count(*) FROM zeilen
  UNION ALL SELECT 'karte_ohne_stichtag', 'hinweis', count(*) FROM zeilen z WHERE public.versorgung_since(z.realm) IS NULL
  UNION ALL SELECT 'waehrend_quarantaene', 'hinweis', count(*) FROM zeilen z WHERE EXISTS (SELECT 1 FROM public.wedding_quarantine q
     WHERE q.seed_id = z.seed_id AND z.gebucht_am >= q.detected_at AND z.gebucht_am < coalesce(q.released_at, 'infinity'))
  UNION ALL SELECT 'einwohner_wie_steuer', 'hinweis', count(*) FROM zeilen z JOIN public.tax_receipts r ON r.seed_id = z.seed_id AND r.day = z.tag
     WHERE z.art = 'tag' AND r.population IS DISTINCT FROM (z.beleg ->> 'bewohner')::numeric
$fn$;
  REVOKE ALL ON FUNCTION public.versorgung_pruefung(uuid) FROM PUBLIC, anon, authenticated, service_role;
  GRANT EXECUTE ON FUNCTION public.versorgung_pruefung(uuid) TO service_role;

  REVOKE ALL ON FUNCTION public.versorgung_schreibschutz() FROM PUBLIC, anon, authenticated, service_role;
  IF sandbox THEN
    FOR fn IN SELECT p.oid::regprocedure FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE 'versorgung\_%' LOOP
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM sandbox_exec', fn);
    END LOOP;
  END IF;

  -- Nachprüfung der Rechte: Abbruch bei jedem nicht vorgesehenen direkten Recht, jedem fremden Schreibrecht und jedem Zugriff von sandbox_exec.
  -- Lesen über pg_read_all_data (supabase_read_only_user und andere Plattformrollen) ist kein Abbruchgrund; zustand.sql weist es aus.
  SELECT string_agg(DISTINCT z, ', ' ORDER BY z) INTO fremd FROM (
    SELECT CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.privilege_type || ' direkt' AS z
      FROM pg_class c, aclexplode(c.relacl) a WHERE c.oid = 'public.versorgung_tage'::regclass AND a.grantee <> c.relowner
       AND (a.grantee = 0 OR pg_get_userbyid(a.grantee) NOT IN ('authenticated', 'supabase_read_only_user') OR a.privilege_type <> 'SELECT' OR a.is_grantable)
    UNION ALL
    SELECT CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' EXECUTE ' || p.proname
      FROM pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE 'versorgung\_%' AND a.grantee <> p.proowner
       AND NOT (a.grantee <> 0 AND pg_get_userbyid(a.grantee) = 'service_role' AND p.proname IN ('versorgung_book', 'versorgung_pruefung', 'versorgung_since'))
    UNION ALL
    SELECT r.rolname || ' ' || v.recht || CASE WHEN i.oid = r.oid THEN ' wirksam' ELSE ' nach SET ROLE ' || i.rolname END
      FROM pg_class c, pg_roles r JOIN pg_roles i ON i.oid = r.oid OR pg_has_role(r.oid, i.oid, 'SET'), (VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE')) v(recht)
     WHERE c.oid = 'public.versorgung_tage'::regclass AND NOT (r.rolsuper AND r.rolname <> 'sandbox_exec') AND r.rolname !~ '^pg_' AND r.oid <> c.relowner
       AND (v.recht <> 'SELECT' OR r.rolname = 'sandbox_exec') AND has_table_privilege(i.oid, c.oid, v.recht)) q;
  IF fremd IS NOT NULL THEN RAISE EXCEPTION '0215: nicht vorgesehene Rechte an versorgung_tage: %. Nichts geändert', fremd; END IF;

  -- Nachprüfung
  SELECT md5(coalesce(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C"), '')) FROM (
      SELECT 'spalte ' || a.attname || ' ' || format_type(a.atttypid, a.atttypmod) || ' ' || a.attnotnull || ' ' || coalesce(pg_get_expr(d.adbin, d.adrelid), '-') AS z
        FROM pg_attribute a LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
       WHERE a.attrelid = to_regclass('public.versorgung_tage') AND a.attnum > 0 AND NOT a.attisdropped
      UNION ALL SELECT 'regel ' || k.conname || ' ' || pg_get_constraintdef(k.oid) || ' ' || k.convalidated
        FROM pg_constraint k WHERE k.conrelid = to_regclass('public.versorgung_tage') AND k.contype <> 'n' AND k.contype <> 't'
      UNION ALL SELECT 'index ' || pg_get_indexdef(i.indexrelid) FROM pg_index i WHERE i.indrelid = to_regclass('public.versorgung_tage')
      UNION ALL SELECT 'trigger ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t WHERE t.tgrelid = to_regclass('public.versorgung_tage') AND NOT t.tgisinternal
      UNION ALL SELECT 'zeilenschutz ' || c.relrowsecurity FROM pg_class c WHERE c.oid = to_regclass('public.versorgung_tage')
      UNION ALL SELECT 'policy ' || p.polname || ' ' || p.polcmd::text || ' ' || (SELECT string_agg(r.rolname, ',' ORDER BY r.rolname) FROM pg_roles r WHERE r.oid = ANY (p.polroles)) || ' ' || pg_get_expr(p.polqual, p.polrelid)
        FROM pg_policy p WHERE p.polrelid = to_regclass('public.versorgung_tage')
      UNION ALL SELECT 'tabellenrecht ' || CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.privilege_type || ' ' || a.is_grantable
        FROM pg_class c, aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a WHERE c.oid = to_regclass('public.versorgung_tage') AND a.grantee <> c.relowner
         AND NOT (a.grantee <> 0 AND pg_get_userbyid(a.grantee) = 'supabase_read_only_user' AND a.privilege_type = 'SELECT' AND NOT a.is_grantable)
      UNION ALL SELECT 'standardrecht sandbox_exec ' || a.privilege_type FROM pg_class c JOIN pg_default_acl d ON d.defaclrole = c.relowner AND d.defaclobjtype = 'r' AND d.defaclnamespace IN (0, c.relnamespace), aclexplode(d.defaclacl) a
       WHERE c.oid = to_regclass('public.versorgung_tage') AND a.grantee <> 0 AND pg_get_userbyid(a.grantee) = 'sandbox_exec'
      UNION ALL SELECT 'spaltenrecht ' || s.attname || ' ' || CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.privilege_type
        FROM pg_attribute s, aclexplode(s.attacl) a WHERE s.attrelid = to_regclass('public.versorgung_tage') AND s.attacl IS NOT NULL
      UNION ALL SELECT 'funktionsrecht ' || p.oid::regprocedure || ' ' || CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.is_grantable
        FROM pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE 'versorgung\_%' AND a.grantee <> p.proowner
      UNION ALL SELECT 'funktion ' || p.oid::regprocedure || ' ' || pg_get_function_result(p.oid) || ' ' || p.prosecdef || ' ' || p.provolatile::text || ' ' || coalesce(array_to_string(p.proconfig, ','), '-')
          || ' ' || CASE WHEN p.proname = 'versorgung_since' THEN 'schalter' ELSE md5(p.prosrc) END
        FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE 'versorgung\_%') q INTO ist;
  IF ist IS DISTINCT FROM soll THEN RAISE EXCEPTION '0215: Fingerabdruck % statt % – nichts geändert', ist, soll; END IF;
  IF EXISTS (SELECT 1 FROM public.seeds s WHERE public.versorgung_since(s.realm) IS NOT NULL) OR public.versorgung_since(NULL) IS NOT NULL THEN
    RAISE EXCEPTION '0215: versorgung_since liefert ein Datum';
  END IF;
  SELECT string_agg(pruefung || '=' || fehler, ',' ORDER BY pruefung) INTO integ_after FROM public.economy_integrity_check();
  IF integ_after IS DISTINCT FROM integ_before THEN RAISE EXCEPTION '0215: economy_integrity_check() hat sich verändert (% -> %)', integ_before, integ_after; END IF;
  PERFORM set_config('search_path', pfad, true);
END $samenland_0215_atomar$;
