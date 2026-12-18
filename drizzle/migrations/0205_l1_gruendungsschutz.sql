-- Migration 0205: L1-Gründungsschutz in der Datenbank (AP3-14/15/16, Entscheidung Stephan 17.12.2026; Release FT1+AP3,
-- Entscheidung 18.12.2026: das Release enthält den vollständigen L1-Gründungsschutz).
-- EINE Anweisung (wie seit 0188). Vorbereitet, NICHT eingespielt, bis Stephan es ausdrücklich freigibt.
-- Die Nummer vergibt Lovable; liegt beim Einspielen schon eine 0205 auf main, wird DIESE Datei umnummeriert
-- (nächste freie Nummer, späteres `when`), Inhalt unverändert (docs/lovable-datenbankmigrationen.md).
--
-- Wirkung: Jede Gründung durch einen Spieler – ein Insert in public.seeds mit einer Client-Rolle (authenticated/anon,
-- erkannt am JWT über auth.role() UND an der Datenbankrolle der Anfrage) – braucht ein Gründungszertifikat, das nur der
-- Server (service_role, src/lib/founding.server.ts certifyFounding) ausstellen kann. Das gilt auch für Admins, die über die
-- Spieloberfläche gründen, und für jede Funktion, die ein Client aufruft und die ihrerseits in seeds einfügt.
--   founding_certs        Zertifikat je (Spieler, Karte): Dorf-Id, x/y, Prüfzeitpunkt issued_at, Unterschrift des
--                         L1-Weltzustands (SHA-256, 64 Hex-Zeichen). Für Clients weder les- noch schreibbar (kein Recht,
--                         RLS an, keine Richtlinie). Nur service_role schreibt.
--   seeds_founding_cert   BEFORE INSERT auf seeds, nach seed_owner_guard, vor seeds_realm_full. Nimmt die exklusive Sperre
--                         der Karte, löst das Zertifikat ein (löscht es) und lehnt ab: 'founding certificate missing',
--                         'founding certificate mismatch' (anderer Spieler als auth.uid(), andere Id, andere Lage; die Karte
--                         ist Teil des Schlüssels), 'founding certificate expired' (älter als 120 s), 'founding stale'
--                         (Prüfzeitpunkt in der Zukunft der Datenbankuhr oder Weltzustand seit der Prüfung geändert).
--                         Danach Gründungszeit := Prüfzeitpunkt des Servers – auch wenn ein Admin eine Zeit mitschickt.
--   founding_world_sig    Unterschrift des L1-Weltzustands um (x, y); Gegenstück zu src/lib/founding-sig.ts.
--   founding_world_touch  geteilte Kartensperre jeder schreibenden Transaktion auf den zwölf L1-Eingaben (Trigger auf
--                         purchases, building_moves, charters, encounters, blessings, first_roads, twin_votes, twin_works,
--                         gifts, civic_sites, road_archive; seeds nur BEFORE DELETE). Eine Gründung wartet so auf jede
--                         laufende Änderung ihrer Karte; eine Transaktion, die vor einer Gründung im Fenster ihres Dorfs
--                         begann und erst danach schreibt, scheitert mit SQLSTATE 40001 'founding since transaction start'.
--   founding_lock_key     Sperrschlüssel je Karte.
-- Nicht betroffen: Server (service_role), Migrationen und SQL-Editor (keine Client-Rolle). Deren Gründungszeit setzt
-- weiterhin seed_owner_guard auf now() (0133). Keine Zeile wird geändert; bestehende Dörfer, Häuser, Familien,
-- Zuordnungen, Mittellinie, MIN_SEED_DISTANCE = 40, seed_owner_guard, realm_full_guard, die Wächter aus 0195 und die RLS
-- von seeds bleiben, wie sie sind.
--
-- Zustände: davor (kein Objekt dieser Migration vorhanden) -> eingespielt; danach (alles vorhanden und GENAU so) -> nichts
-- getan, Hinweis; alles andere -> Abbruch ohne Änderung. Ebenso Abbruch ohne Änderung: Rolle, Tabelle, Spalte oder
-- auth.uid()/auth.role() fehlt · economy_integrity_check() fehlt oder liefert danach etwas anderes als davor · auf seeds
-- läuft nach seeds_founding_cert ein BEFORE-INSERT-Trigger, der NEW verändern kann · ein Client erhält ein Recht an einem
-- der neuen Objekte · service_role fehlt ein nötiges Recht.
-- Sperren: pg_advisory_xact_lock(hashtext('samenland-migration')), lock_timeout 5 s (Trigger anlegen braucht kurz eine
-- SHARE-ROW-EXCLUSIVE-Sperre auf zwölf Tabellen; ist eine belegt, bricht der Lauf ab und wird später wiederholt).
-- Reihenfolge: ZUERST der Code veröffentlichen (Server stellt Zertifikate aus; ohne Tabelle gibt er nach bestandener
-- Prüfung nur die Id zurück), DANN diese Migration. Umgekehrt scheitert jede Gründung bis zur Veröffentlichung.
-- Lesende Prüfung vorher/nachher: docs/sql/l1-gruendung/LESEPRUEFUNG_gruendungswege.sql und 0205_zustand.sql.
-- Beschreibung: docs/l1-gruendungsschutz.md. Tests: src/lib/l1-migration-0205.pg.test.ts, founding-world.pg.test.ts.
-- Rücknahme (eigene Freigabe, eigene Migration): DROP TRIGGER founding_world_touch auf den zwölf Tabellen und
--   seeds_founding_cert ON public.seeds; DROP FUNCTION public.seed_founding_cert(), public.founding_world_touch(),
--   public.founding_world_sig(text, integer, integer), public.founding_lock_key(text); DROP TABLE public.founding_certs.
-- Eine DO-Anweisung ist unteilbar. Kein EXCEPTION-Teil. Diese Datei NICHT teilen, keine Trennmarke einfügen.
DO $samenland_0205_atomar$
DECLARE
  b_key CONSTANT text := $b$ SELECT hashtextextended('samenland.founding:' || _realm, 0) $b$;
  b_sig CONSTANT text := $b$
  WITH box AS (SELECT s.id FROM public.seeds s WHERE s.realm = _realm AND abs(s.x - _x) <= 300 AND abs(s.y - _y) <= 300),
  lines AS (
    SELECT 's:' || b.id::text AS l FROM box b
    UNION ALL SELECT 'p:' || t.id::text FROM public.purchases t WHERE t.seed_id IN (SELECT id FROM box)
    UNION ALL SELECT 'm:' || t.id::text FROM public.building_moves t WHERE t.seed_id IN (SELECT id FROM box)
    UNION ALL SELECT 'c:' || t.id::text FROM public.charters t WHERE t.seed_id IN (SELECT id FROM box)
    UNION ALL SELECT 'e:' || t.id::text FROM public.encounters t WHERE t.seed_id IN (SELECT id FROM box)
    UNION ALL SELECT 'b:' || t.id::text FROM public.blessings t WHERE t.seed_id IN (SELECT id FROM box)
    UNION ALL SELECT 'r:' || t.id::text FROM public.first_roads t WHERE t.seed_id IN (SELECT id FROM box) OR t.target_id IN (SELECT id FROM box)
    UNION ALL SELECT 'v:' || t.id::text FROM public.twin_votes t WHERE t.seed_id IN (SELECT id FROM box) OR t.partner_id IN (SELECT id FROM box)
    UNION ALL SELECT 'w:' || t.id::text FROM public.twin_works t WHERE t.seed_id IN (SELECT id FROM box) OR t.partner_id IN (SELECT id FROM box)
    UNION ALL SELECT 'g:' || t.id::text FROM public.gifts t WHERE t.kind = 'aid' AND t.to_seed IN (SELECT id FROM box)
    UNION ALL SELECT 'k:' || t.seed_id::text || '|' || t.chain || '|' || t.x || '|' || t.y || '|'
        || floor(extract(epoch FROM t.created_at) * 1000)::bigint || '|' || coalesce(t.stage, '') || '|'
        || coalesce(floor(extract(epoch FROM t.build_from) * 1000)::bigint::text, '') || '|'
        || coalesce(floor(extract(epoch FROM t.build_until) * 1000)::bigint::text, '')
      FROM public.civic_sites t WHERE t.seed_id IN (SELECT id FROM box)
    UNION ALL SELECT 'a:' || t.seed_id::text || '|' || floor(extract(epoch FROM t.done_at) * 1000)::bigint || '|'
        || floor(extract(epoch FROM t.ended_at) * 1000)::bigint
      FROM public.road_archive t WHERE t.seed_id IN (SELECT id FROM box))
  SELECT encode(sha256(convert_to(coalesce(string_agg(l, E'\n' ORDER BY l COLLATE "C"), ''), 'UTF8')), 'hex') FROM lines
$b$;
  b_touch CONSTANT text := $b$
DECLARE r jsonb; c text; v text; rl text; vx integer; vy integer;
BEGIN
  IF TG_TABLE_NAME = 'seeds' THEN
    PERFORM pg_advisory_xact_lock_shared(public.founding_lock_key(OLD.realm));
    RETURN OLD;
  END IF;
  FOR i IN 0 .. TG_NARGS - 1 LOOP
    c := TG_ARGV[i];
    FOREACH r IN ARRAY (CASE TG_OP WHEN 'INSERT' THEN ARRAY[to_jsonb(NEW)] WHEN 'DELETE' THEN ARRAY[to_jsonb(OLD)] ELSE ARRAY[to_jsonb(NEW), to_jsonb(OLD)] END) LOOP
      IF NOT r ? c THEN RAISE EXCEPTION 'founding_world_touch: %.% does not exist', TG_TABLE_NAME, c; END IF;
      v := r ->> c;
      IF v IS NOT NULL THEN
        SELECT s.realm, s.x, s.y INTO rl, vx, vy FROM public.seeds s WHERE s.id = v::uuid;
        IF rl IS NOT NULL THEN
          PERFORM pg_advisory_xact_lock_shared(public.founding_lock_key(rl));
          -- keine rückwirkende Änderung: die Zeile trägt die Zeit des Transaktionsbeginns (now()); ist seither im Fenster
          -- dieses Dorfs ein Dorf gegründet worden (Gründungszeit = dessen Prüfzeitpunkt >= now()), scheitert sie (40001)
          IF TG_OP <> 'DELETE' AND EXISTS (SELECT 1 FROM public.seeds n WHERE n.realm = rl AND n.id <> v::uuid AND n.created_at >= now()
              AND abs(n.x - vx) <= 300 AND abs(n.y - vy) <= 300) THEN
            RAISE EXCEPTION 'founding since transaction start' USING ERRCODE = '40001';
          END IF;
        END IF;
      END IF;
    END LOOP;
  END LOOP;
  RETURN CASE TG_OP WHEN 'DELETE' THEN OLD ELSE NEW END;
END $b$;
  b_cert CONSTANT text := $b$
DECLARE c public.founding_certs;
BEGIN
  -- Client-Anfrage: JWT-Rolle ODER Datenbankrolle der Anfrage ist authenticated/anon. Nur Server (service_role),
  -- Migrationen und SQL-Editor (keine dieser Rollen) gründen ohne Zertifikat.
  IF coalesce(auth.role(), '') NOT IN ('authenticated', 'anon')
     AND coalesce(current_setting('role', true), '') NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  -- Gründungen derselben Karte nacheinander; wartet außerdem auf jede laufende Änderung einer L1-Eingabe dieser Karte
  PERFORM pg_advisory_xact_lock(public.founding_lock_key(NEW.realm));
  DELETE FROM public.founding_certs f WHERE f.user_id = NEW.user_id AND f.realm = NEW.realm RETURNING * INTO c;
  IF c.user_id IS NULL THEN RAISE EXCEPTION 'founding certificate missing'; END IF;
  IF NEW.user_id IS DISTINCT FROM auth.uid() OR c.seed_id IS DISTINCT FROM NEW.id OR c.x IS DISTINCT FROM NEW.x OR c.y IS DISTINCT FROM NEW.y THEN
    RAISE EXCEPTION 'founding certificate mismatch'; END IF;
  IF c.issued_at <= clock_timestamp() - interval '120 seconds' THEN RAISE EXCEPTION 'founding certificate expired'; END IF;
  -- Prüfzeitpunkt der Server-Uhr noch nicht erreicht (Uhrenabweichung): nie eine Gründungszeit in der Zukunft
  IF c.issued_at > now() THEN RAISE EXCEPTION 'founding stale'; END IF;
  -- nach der Sperre: eigene Momentaufnahme, jede festgeschriebene Änderung ist sichtbar (READ COMMITTED)
  IF public.founding_world_sig(NEW.realm, NEW.x, NEW.y) IS DISTINCT FROM c.sig THEN RAISE EXCEPTION 'founding stale'; END IF;
  -- die gegründete Welt ist die geprüfte: Gründungszeit = Prüfzeitpunkt (nach seed_owner_guard, der sie auf now() setzt)
  NEW.created_at := c.issued_at;
  RETURN NEW;
END $b$;
  -- Tabelle, Argumente des Triggers founding_world_touch (Spalten mit Dorf-Ids)
  touch CONSTANT text[][] := ARRAY[
    ['purchases', 'seed_id'], ['building_moves', 'seed_id'], ['charters', 'seed_id'], ['encounters', 'seed_id'],
    ['blessings', 'seed_id'], ['first_roads', 'seed_id,target_id'], ['twin_votes', 'seed_id,partner_id'],
    ['twin_works', 'seed_id,partner_id'], ['gifts', 'to_seed'], ['civic_sites', 'seed_id'], ['road_archive', 'seed_id']];
  -- Spalten, die die neuen Funktionen lesen (Tabelle.Spalte)
  spalten CONSTANT text[] := ARRAY['seeds.id', 'seeds.realm', 'seeds.user_id', 'seeds.x', 'seeds.y', 'seeds.created_at',
    'purchases.id', 'purchases.seed_id', 'building_moves.id', 'building_moves.seed_id', 'charters.id', 'charters.seed_id',
    'encounters.id', 'encounters.seed_id', 'blessings.id', 'blessings.seed_id', 'first_roads.id', 'first_roads.seed_id',
    'first_roads.target_id', 'twin_votes.id', 'twin_votes.seed_id', 'twin_votes.partner_id', 'twin_works.id',
    'twin_works.seed_id', 'twin_works.partner_id', 'gifts.id', 'gifts.to_seed', 'gifts.kind', 'civic_sites.seed_id',
    'civic_sites.chain', 'civic_sites.x', 'civic_sites.y', 'civic_sites.created_at', 'civic_sites.stage',
    'civic_sites.build_from', 'civic_sites.build_until', 'road_archive.seed_id', 'road_archive.done_at', 'road_archive.ended_at'];
  con_soll CONSTANT text := 'CHECK (((x >= 0) AND (x < 1024))) | CHECK (((y >= 0) AND (y < 1024))) | '
                            || 'CHECK ((sig ~ ''^[0-9a-f]{64}$''::text)) | PRIMARY KEY (user_id, realm)';
  tab_soll CONSTANT text := 'user_id uuid t|realm text t|seed_id uuid t|x integer t|y integer t|sig text t|issued_at timestamp with time zone t';
  -- Signatur, Rumpf, SECURITY DEFINER, Volatilität
  fn CONSTANT text[][] := ARRAY[
    ['public.founding_lock_key(text)', 'b_key', 'f', 'i'],
    ['public.founding_world_sig(text, integer, integer)', 'b_sig', 't', 's'],
    ['public.founding_world_touch()', 'b_touch', 't', 'v'],
    ['public.seed_founding_cert()', 'b_cert', 't', 'v']];
  trig_soll text; trig_ist text; integ_vor text; integ_nach text; r text; t text[]; f text[]; rumpf text;
  n_obj integer; ok boolean; befund text; phase integer; p regprocedure; nach_mir text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);

  -- Voraussetzungen
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN RAISE EXCEPTION '0205: Rolle % fehlt – nichts geändert', r; END IF;
  END LOOP;
  IF to_regprocedure('auth.uid()') IS NULL OR to_regprocedure('auth.role()') IS NULL THEN
    RAISE EXCEPTION '0205: auth.uid() oder auth.role() fehlt – nichts geändert'; END IF;
  FOREACH r IN ARRAY spalten LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = to_regclass('public.' || split_part(r, '.', 1))
                     AND a.attname = split_part(r, '.', 2) AND a.attnum > 0 AND NOT a.attisdropped) THEN
      RAISE EXCEPTION '0205: Spalte public.% fehlt – nichts geändert', r; END IF;
  END LOOP;
  IF to_regprocedure('public.economy_integrity_check()') IS NULL THEN
    RAISE EXCEPTION '0205: economy_integrity_check() fehlt (0189/0195 nicht eingespielt) – nichts geändert'; END IF;
  EXECUTE $q$SELECT string_agg(pruefung || '=' || fehler, ',' ORDER BY pruefung) FROM public.economy_integrity_check()$q$ INTO integ_vor;

  -- erwartete Trigger: Tabelle:Name:tgtype:Argumente:Schalter:Funktion
  SELECT string_agg(z, ';' ORDER BY z) INTO trig_soll FROM (
    SELECT touch[i][1] || ':founding_world_touch:31:' || touch[i][2] || ':O:founding_world_touch' AS z FROM generate_subscripts(touch, 1) i
    UNION ALL SELECT 'seeds:founding_world_touch:11::O:founding_world_touch'
    UNION ALL SELECT 'seeds:seeds_founding_cert:7::O:seed_founding_cert') q;

  FOR phase IN 1 .. 2 LOOP
    -- Bestand der Objekte dieser Migration
    SELECT (SELECT count(*) FROM pg_class c WHERE c.oid = to_regclass('public.founding_certs'))
         + (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
              AND p.proname IN ('founding_lock_key', 'founding_world_sig', 'founding_world_touch', 'seed_founding_cert'))
         + (SELECT count(*) FROM pg_trigger g WHERE NOT g.tgisinternal AND g.tgname IN ('founding_world_touch', 'seeds_founding_cert'))
      INTO n_obj;
    befund := NULL;
    -- Tabelle
    IF to_regclass('public.founding_certs') IS NULL THEN befund := 'Tabelle founding_certs fehlt';
    ELSIF (SELECT string_agg(a.attname || ' ' || format_type(a.atttypid, a.atttypmod) || ' ' || CASE WHEN a.attnotnull THEN 't' ELSE 'f' END, '|' ORDER BY a.attnum)
             FROM pg_attribute a WHERE a.attrelid = to_regclass('public.founding_certs') AND a.attnum > 0 AND NOT a.attisdropped) IS DISTINCT FROM tab_soll THEN
      befund := 'Spalten von founding_certs weichen ab';
    ELSIF NOT (SELECT c.relrowsecurity AND NOT c.relforcerowsecurity FROM pg_class c WHERE c.oid = to_regclass('public.founding_certs')) THEN
      befund := 'RLS von founding_certs weicht ab';
    ELSIF EXISTS (SELECT 1 FROM pg_policy WHERE polrelid = to_regclass('public.founding_certs')) THEN
      befund := 'founding_certs hat eine Richtlinie';
    ELSIF (SELECT string_agg(pg_get_constraintdef(k.oid), ' | ' ORDER BY pg_get_constraintdef(k.oid) COLLATE "C")
             FROM pg_constraint k WHERE k.conrelid = to_regclass('public.founding_certs')) IS DISTINCT FROM con_soll THEN
      befund := 'Schlüssel oder Prüfungen von founding_certs weichen ab';
    END IF;
    -- Funktionen
    IF befund IS NULL THEN
      FOREACH f SLICE 1 IN ARRAY fn LOOP
        p := to_regprocedure(f[1]);
        rumpf := CASE f[2] WHEN 'b_key' THEN b_key WHEN 'b_sig' THEN b_sig WHEN 'b_touch' THEN b_touch ELSE b_cert END;
        IF p IS NULL THEN befund := f[1] || ' fehlt'; EXIT; END IF;
        IF (SELECT count(*) FROM pg_proc x WHERE x.pronamespace = 'public'::regnamespace AND x.proname = (SELECT y.proname FROM pg_proc y WHERE y.oid = p)) <> 1 THEN
          befund := f[1] || ' ist mehrfach vorhanden'; EXIT; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_proc x WHERE x.oid = p AND x.prosrc = rumpf AND x.prosecdef = (f[3] = 't')
                         AND x.provolatile = f[4] AND x.proconfig = ARRAY['search_path=public']) THEN
          befund := f[1] || ' weicht ab (Rumpf, SECURITY DEFINER, Volatilität oder search_path)'; EXIT; END IF;
        IF has_function_privilege('anon', p, 'EXECUTE') OR has_function_privilege('authenticated', p, 'EXECUTE')
           OR EXISTS (SELECT 1 FROM pg_proc x, aclexplode(coalesce(x.proacl, acldefault('f', x.proowner))) a WHERE x.oid = p AND a.grantee = 0) THEN
          befund := f[1] || ' ist für Clients oder PUBLIC ausführbar'; EXIT; END IF;
      END LOOP;
    END IF;
    IF befund IS NULL AND NOT has_function_privilege('service_role', 'public.founding_world_sig(text, integer, integer)', 'EXECUTE') THEN
      befund := 'service_role kann founding_world_sig nicht ausführen'; END IF;
    -- Rechte an der Tabelle
    IF befund IS NULL THEN
      FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF has_table_privilege(r, 'public.founding_certs', 'SELECT') OR has_table_privilege(r, 'public.founding_certs', 'INSERT')
           OR has_table_privilege(r, 'public.founding_certs', 'UPDATE') OR has_table_privilege(r, 'public.founding_certs', 'DELETE')
           OR has_table_privilege(r, 'public.founding_certs', 'TRUNCATE') OR has_table_privilege(r, 'public.founding_certs', 'REFERENCES')
           OR has_table_privilege(r, 'public.founding_certs', 'TRIGGER') OR has_any_column_privilege(r, 'public.founding_certs', 'SELECT')
           OR has_any_column_privilege(r, 'public.founding_certs', 'INSERT') OR has_any_column_privilege(r, 'public.founding_certs', 'UPDATE') THEN
          befund := r || ' hat ein Recht an founding_certs'; EXIT; END IF;
      END LOOP;
    END IF;
    IF befund IS NULL AND EXISTS (SELECT 1 FROM pg_class c, aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
                                   WHERE c.oid = to_regclass('public.founding_certs') AND a.grantee = 0) THEN
      befund := 'PUBLIC hat ein Recht an founding_certs'; END IF;
    IF befund IS NULL AND NOT (has_table_privilege('service_role', 'public.founding_certs', 'SELECT')
        AND has_table_privilege('service_role', 'public.founding_certs', 'INSERT') AND has_table_privilege('service_role', 'public.founding_certs', 'UPDATE')
        AND has_table_privilege('service_role', 'public.founding_certs', 'DELETE')) THEN
      befund := 'service_role fehlt ein Recht an founding_certs'; END IF;
    -- Trigger
    IF befund IS NULL THEN
      SELECT string_agg(c.relname || ':' || g.tgname || ':' || g.tgtype || ':' || rtrim(replace(encode(g.tgargs, 'escape'), '\000', ','), ',')
                        || ':' || g.tgenabled::text || ':' || p2.proname, ';' ORDER BY c.relname || ':' || g.tgname || ':' || g.tgtype || ':' || rtrim(replace(encode(g.tgargs, 'escape'), '\000', ','), ',') || ':' || g.tgenabled::text || ':' || p2.proname)
        INTO trig_ist
        FROM pg_trigger g JOIN pg_class c ON c.oid = g.tgrelid JOIN pg_proc p2 ON p2.oid = g.tgfoid
       WHERE NOT g.tgisinternal AND (g.tgname IN ('founding_world_touch', 'seeds_founding_cert') OR g.tgfoid IN
             (SELECT x.oid FROM pg_proc x WHERE x.pronamespace = 'public'::regnamespace AND x.proname IN ('founding_world_touch', 'seed_founding_cert')));
      IF trig_ist IS DISTINCT FROM trig_soll THEN befund := 'Trigger weichen ab: ' || coalesce(trig_ist, '(keine)'); END IF;
    END IF;

    IF phase = 1 THEN
      IF n_obj > 0 AND befund IS NULL THEN
        RAISE NOTICE '0205: L1-Gründungsschutz liegt bereits vollständig in dieser Fassung vor – nichts getan';
        RETURN;
      ELSIF n_obj > 0 THEN
        RAISE EXCEPTION '0205: Teilzustand (% Objekte vorhanden): % – nichts geändert', n_obj, befund;
      END IF;

      -- Einspielen
      EXECUTE $q$CREATE TABLE public.founding_certs (
        user_id uuid NOT NULL,
        realm text NOT NULL,
        seed_id uuid NOT NULL,
        x integer NOT NULL CHECK (x >= 0 AND x < 1024),
        y integer NOT NULL CHECK (y >= 0 AND y < 1024),
        sig text NOT NULL CHECK (sig ~ '^[0-9a-f]{64}$'),
        issued_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (user_id, realm))$q$;
      EXECUTE 'ALTER TABLE public.founding_certs ENABLE ROW LEVEL SECURITY';
      EXECUTE 'REVOKE ALL ON TABLE public.founding_certs FROM PUBLIC, anon, authenticated';
      EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.founding_certs TO service_role';
      EXECUTE $q$COMMENT ON TABLE public.founding_certs IS 'L1 (0205): Gründungszertifikate des Servers, je Spieler und Karte; nur service_role schreibt, der Trigger seeds_founding_cert löst sie ein.'$q$;
      EXECUTE format('CREATE FUNCTION public.founding_lock_key(_realm text) RETURNS bigint LANGUAGE sql IMMUTABLE SET search_path TO public AS %L', b_key);
      EXECUTE format('CREATE FUNCTION public.founding_world_sig(_realm text, _x integer, _y integer) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public AS %L', b_sig);
      EXECUTE format('CREATE FUNCTION public.founding_world_touch() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public AS %L', b_touch);
      EXECUTE format('CREATE FUNCTION public.seed_founding_cert() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public AS %L', b_cert);
      FOREACH f SLICE 1 IN ARRAY fn LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f[1]);
      END LOOP;
      EXECUTE 'GRANT EXECUTE ON FUNCTION public.founding_world_sig(text, integer, integer) TO service_role';
      FOREACH t SLICE 1 IN ARRAY touch LOOP
        EXECUTE format('CREATE TRIGGER founding_world_touch BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.founding_world_touch(%s)',
                       t[1], (SELECT string_agg(quote_literal(a), ', ') FROM unnest(string_to_array(t[2], ',')) a));
      END LOOP;
      EXECUTE 'CREATE TRIGGER founding_world_touch BEFORE DELETE ON public.seeds FOR EACH ROW EXECUTE FUNCTION public.founding_world_touch()';
      EXECUTE 'CREATE TRIGGER seeds_founding_cert BEFORE INSERT ON public.seeds FOR EACH ROW EXECUTE FUNCTION public.seed_founding_cert()';
    ELSE
      -- Nachprüfung in derselben Anweisung
      IF befund IS NOT NULL THEN RAISE EXCEPTION '0205: Nachprüfung: % – alles zurückgenommen', befund; END IF;
      -- kein BEFORE-INSERT-Trigger nach seeds_founding_cert darf NEW verändern (Reihenfolge nach Namen, wie PostgreSQL sie ausführt)
      SELECT string_agg(g.tgname, ', ') INTO nach_mir
        FROM pg_trigger g JOIN pg_proc x ON x.oid = g.tgfoid
       WHERE g.tgrelid = 'public.seeds'::regclass AND NOT g.tgisinternal AND (g.tgtype & 1) = 1 AND (g.tgtype & 2) = 2 AND (g.tgtype & 4) = 4
         AND g.tgname > 'seeds_founding_cert' COLLATE "C"
         AND (x.prosrc ~* '\mNEW\M\s*(\.\s*"?\w+"?\s*)?:=' OR x.prosrc ~* 'populate_record' OR x.prolang <> (SELECT oid FROM pg_language WHERE lanname = 'plpgsql'));
      IF nach_mir IS NOT NULL THEN
        RAISE EXCEPTION '0205: nach seeds_founding_cert läuft ein BEFORE-INSERT-Trigger, der NEW verändern kann (%) – alles zurückgenommen', nach_mir; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_class c WHERE c.oid = 'public.seeds'::regclass AND c.relrowsecurity) THEN
        RAISE EXCEPTION '0205: RLS auf seeds ist aus – alles zurückgenommen'; END IF;
      EXECUTE $q$SELECT string_agg(pruefung || '=' || fehler, ',' ORDER BY pruefung) FROM public.economy_integrity_check()$q$ INTO integ_nach;
      IF integ_nach IS DISTINCT FROM integ_vor THEN
        RAISE EXCEPTION '0205: economy_integrity_check() hat sich geändert (vorher %, nachher %) – alles zurückgenommen', integ_vor, integ_nach; END IF;
    END IF;
  END LOOP;
END $samenland_0205_atomar$;
