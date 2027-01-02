-- VORLAGE, NICHT EINGEREIHT: Zwillingsbau, „Sperre zuerst“ (Produktentscheidung Stephan, 31.12.2026; docs/zwillingsbau-absicherung.md).
-- Liegt absichtlich außerhalb von drizzle/migrations: Was auf main im Journal steht, läuft beim nächsten Lauf des Workers mit.
-- Zum Einreihen braucht es Stephans Freigabe, die nächste freie Nummer, eine Begleitmigration und den Stichtag. Er ersetzt den Platzhalter
-- unten und ist der gemeinsame Zeitpunkt KOPPLUNGSSTART in src/game/versorgung/kopplungsstart.ts. Mit dem Platzhalter bricht die Datei ab und ändert nichts.
--
-- EINE Anweisung (ein DO-Block), unteilbar, ohne EXCEPTION-Zweig. Setzt 0162, 0195, 0205, 0230 und 0232 voraus.
-- Ein eigener Lauf, so spät wie möglich vor dem Stichtag: Ab dem Einspielen bis zum Stichtag ist kein Zwillingsbau kaufbar. Unmittelbar davor mit
-- zustand.sql die bezahlten Hälften zählen. Steht dort nicht 0, bräche dieser Lauf ab und mit ihm jede andere Migration desselben Laufs.
-- ZUERST sperrt sie twin_works und prüft, ob es bezahlte Hälften gibt. Gibt es auch nur eine: Abbruch, nichts geändert.
--
-- Wirkung, ab dem Einspielen:
--   twin_sites          eine Zeile je Dorfpaar: der verbindlich vergebene Platz (1 × 1). Unveränderlich, geht nur mit einem der beiden Dörfer.
--   twin_site_since     der Stichtag; vorher nimmt twin_work_pay keine Zahlung an.
--   twin_work_pay       prüft, vergibt den Platz und bucht die Hälfte in EINER Transaktion unter der ausschließlichen Kartensperre (0205).
--   twin_site_required  Trigger auf twin_works, für JEDE Rolle: ohne vergebenen Platz keine Zahlung (`twin site missing`). Gilt sofort, auch
--                       vor dem Stichtag: So entsteht zwischen Einspielen und Stichtag keine Hälfte ohne Platz.
--   twin_site_guard     Trigger auf purchases, building_moves, plantings, civic_sites und ritter_sitze, für JEDE Rolle: `site reserved`.
--   twin_site_founding  Trigger auf seeds, für jede Gründung OHNE Zertifikat (service_role, SQL-Editor, Datenbankfunktion): im Umkreis von 300
--                       Feldern um einen vergebenen Platz abgelehnt (`founding near reserved site`). Clients, auch Admins, gründen nur mit
--                       Zertifikat (seeds_founding_cert, 0205); dort hat der Server den Platz schon geprüft.
-- Keine bestehende Funktion, Zeile und kein bestehendes Recht wird geändert. Die Kasse (village_balance_walk) bleibt unberührt.
-- Zustände: nichts vorhanden -> angelegt; genau dieser Stand -> nichts getan, Hinweis; alles andere -> Abbruch ohne Änderung.
DO $samenland_zwilling$
DECLARE
  stichtag CONSTANT timestamptz := '__STICHTAG__';
  seit CONSTANT text := format($a$ SELECT CASE WHEN _realm IS NULL THEN NULL ELSE to_timestamp(%s) END $a$, extract(epoch FROM stichtag)::bigint);
  pflicht CONSTANT text := $b$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.twin_sites t WHERE t.a_seed = least(NEW.seed_id, NEW.partner_id)
                   AND t.b_seed = greatest(NEW.seed_id, NEW.partner_id) AND t.work = NEW.work) THEN
    RAISE EXCEPTION 'twin site missing';
  END IF;
  RETURN NEW;
END $b$;
  waechter CONSTANT text := $c$
DECLARE karte text; tief integer;
BEGIN
  IF NEW.x IS NULL OR NEW.y IS NULL THEN RETURN NEW; END IF;
  -- Nur READ COMMITTED sieht nach dem Warten auf die Sperre einen eben vergebenen Platz
  IF current_setting('transaction_isolation') NOT IN ('read committed', 'read uncommitted') THEN
    RAISE EXCEPTION 'site check needs read committed' USING ERRCODE = '40001';
  END IF;
  SELECT s.realm INTO karte FROM public.seeds s WHERE s.id = NEW.seed_id;
  IF karte IS NULL THEN RETURN NEW; END IF; -- ohne Dorf scheitert die Zeile am Fremdschlüssel
  PERFORM pg_advisory_xact_lock_shared(public.founding_lock_key(karte));
  -- 2×2-Bauten und Burgen stehen mit der Vorderkachel auf (x, y) und reichen eine Kachel nach hinten (FOOT2 in src/game/world.ts, wie 0232)
  tief := CASE WHEN TG_TABLE_NAME = 'ritter_sitze'
    OR coalesce(to_jsonb(NEW) ->> 'item', '') IN ('beginen', 'cathedral1', 'orangery1', 'university1') THEN 1 ELSE 0 END;
  IF EXISTS (SELECT 1 FROM public.twin_sites t WHERE t.realm = karte AND t.x BETWEEN NEW.x - tief AND NEW.x AND t.y BETWEEN NEW.y - tief AND NEW.y) THEN
    RAISE EXCEPTION 'site reserved';
  END IF;
  -- Die Zeile trägt die Zeit des Transaktionsbeginns. Wurde seither in der Nähe ein Platz vergeben, läge sie vor dessen Prüfung: neuer Versuch
  IF TG_OP = 'INSERT' AND EXISTS (SELECT 1 FROM public.twin_sites t WHERE t.realm = karte AND t.created_at >= now()
      AND abs(t.x - NEW.x) <= 300 AND abs(t.y - NEW.y) <= 300) THEN
    RAISE EXCEPTION 'site reserved since transaction start' USING ERRCODE = '40001';
  END IF;
  RETURN NEW;
END $c$;
  gruendung CONSTANT text := $e$
BEGIN
  -- Genau die Bedingung, unter der seeds_founding_cert (0205, läuft vorher) ein Zertifikat eingelöst hat: Client-Anfragen, auch die von Admins
  IF coalesce(auth.role(), '') IN ('authenticated', 'anon') OR coalesce(current_setting('role', true), '') IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF NEW.realm IS NULL THEN RETURN NEW; END IF; -- steht auf keiner Karte
  IF current_setting('transaction_isolation') NOT IN ('read committed', 'read uncommitted') THEN
    RAISE EXCEPTION 'site check needs read committed' USING ERRCODE = '40001';
  END IF;
  -- wie eine geprüfte Gründung: ausschließlich, damit twin_work_pay sie abwartet und dann in seiner Unterschrift sieht
  PERFORM pg_advisory_xact_lock(public.founding_lock_key(NEW.realm));
  -- Ob ein Dorf hier eine Wohnung kostet, kann nur der Server rechnen (checkFounding). Ohne seine Prüfung gilt das ganze Fenster als gesperrt
  IF EXISTS (SELECT 1 FROM public.twin_sites t WHERE t.realm = NEW.realm AND abs(t.x - NEW.x) <= 300 AND abs(t.y - NEW.y) <= 300) THEN
    RAISE EXCEPTION 'founding near reserved site';
  END IF;
  RETURN NEW;
END $e$;
  rumpf CONSTANT text := $f$
DECLARE
  a record; b record; karte text; lo uuid; hi uuid;
  z public.twin_works;
  s public.twin_sites;
BEGIN
  IF _user IS NULL OR _seed IS NULL OR _partner IS NULL OR _work IS NULL THEN
    RAISE EXCEPTION 'twin_work_pay: unvollständiger Aufruf';
  END IF;
  IF current_setting('transaction_isolation') NOT IN ('read committed', 'read uncommitted') THEN
    RAISE EXCEPTION 'site check needs read committed' USING ERRCODE = '40001';
  END IF;
  -- Erst beide Dorfzeilen in fester Reihenfolge, dann die Kartensperre: Zwei Zahlungen desselben Paars warten aufeinander statt sich zu
  -- verklemmen, und jede andere Ausgabe des Zahlers (a_tax_spend_lock) wartet auf diese
  PERFORM 1 FROM public.seeds v WHERE v.id IN (_seed, _partner) ORDER BY v.id FOR UPDATE;
  SELECT v.id, v.user_id, v.realm, v.x, v.y INTO a FROM public.seeds v WHERE v.id = _seed;
  SELECT v.id, v.user_id, v.realm, v.x, v.y INTO b FROM public.seeds v WHERE v.id = _partner;
  IF a.id IS NULL OR b.id IS NULL OR _seed = _partner OR a.user_id IS DISTINCT FROM _user OR a.realm IS NULL OR a.realm IS DISTINCT FROM b.realm THEN
    RETURN jsonb_build_object('code', 'denied');
  END IF;
  karte := a.realm; lo := least(_seed, _partner); hi := greatest(_seed, _partner);
  IF coalesce(clock_timestamp() < public.twin_site_since(karte), true) THEN RETURN jsonb_build_object('code', 'early'); END IF;
  -- Je Karte allein: wartet auf jede laufende Änderung (founding_world_touch, sitz_guard, twin_site_guard), auf Gründungen, Burgen und
  -- andere Zwillingspaare. Jede Abfrage danach sieht deren festgeschriebenen Stand.
  PERFORM pg_advisory_xact_lock(public.founding_lock_key(karte));
  SELECT * INTO s FROM public.twin_sites t WHERE t.a_seed = lo AND t.b_seed = hi;
  SELECT * INTO z FROM public.twin_works w WHERE w.seed_id = _seed AND w.partner_id = _partner;
  -- Wiederholung nach verlorener Antwort: nichts wird noch einmal gebucht
  IF z.id IS NOT NULL THEN RETURN jsonb_build_object('code', 'paid', 'row', to_jsonb(z), 'site', to_jsonb(s)); END IF;
  IF s.a_seed IS NOT NULL THEN
    IF s.work <> _work THEN RETURN jsonb_build_object('code', 'work', 'site', to_jsonb(s)); END IF;
  ELSE
    -- Erste Hälfte: Häuser, Plan, Wege, Straßen und Kaufbauten hat der Server geprüft (src/game/zwillingsplatz.ts), an der Welt mit genau
    -- dieser Unterschrift. Sie deckt das Rechteck der gemeinsamen Straße und 300 Felder darum (vier Fenster an seinen Ecken).
    IF _x IS NULL OR _y IS NULL OR _box IS NULL OR _sig IS NULL OR _at IS NULL THEN RETURN jsonb_build_object('code', 'stale'); END IF;
    IF array_length(_box, 1) IS DISTINCT FROM 4 OR _box[3] - _box[1] > 400 OR _box[4] - _box[2] > 400
       OR least(a.x, b.x, _x) < _box[1] OR least(a.y, b.y, _y) < _box[2] OR greatest(a.x, b.x, _x) > _box[3] OR greatest(a.y, b.y, _y) > _box[4] THEN
      RAISE EXCEPTION 'twin_work_pay: Gebiet passt nicht';
    END IF;
    IF _at < clock_timestamp() - interval '60 seconds' OR _at > clock_timestamp() + interval '30 seconds'
       OR _sig IS DISTINCT FROM public.founding_world_sig(karte, _box[1], _box[2]) || public.founding_world_sig(karte, _box[3], _box[2])
                             || public.founding_world_sig(karte, _box[1], _box[4]) || public.founding_world_sig(karte, _box[3], _box[4])
       -- was die Unterschrift nicht enthält: Bäume und Burgen; dazu jede Kachel, die schon jemandem gehört
       OR public.mark_blocked(karte, _x, _y) OR public.sitz_belegt(karte, _x, _y)
       OR EXISTS (SELECT 1 FROM public.plantings p JOIN public.seeds v ON v.id = p.seed_id WHERE v.realm = karte AND p.x = _x AND p.y = _y)
       OR EXISTS (SELECT 1 FROM public.civic_sites c WHERE c.realm = karte AND c.x = _x AND c.y = _y)
       OR EXISTS (SELECT 1 FROM public.twin_sites t WHERE t.realm = karte AND t.x = _x AND t.y = _y) THEN
      RETURN jsonb_build_object('code', 'stale');
    END IF;
    INSERT INTO public.twin_sites (a_seed, b_seed, realm, work, x, y, created_at) VALUES (lo, hi, karte, _work, _x, _y, _at) RETURNING * INTO s;
  END IF;
  -- Preis, gleiche Wahl und Kasse prüft twin_work_guard wie immer. Lehnt er ab, rollt auch die Vergabe zurück: beides oder nichts.
  INSERT INTO public.twin_works (seed_id, partner_id, user_id, work, cost) VALUES (_seed, _partner, _user, _work, 0) RETURNING * INTO z;
  RETURN jsonb_build_object('code', 'ok', 'row', to_jsonb(z), 'site', to_jsonb(s));
END
$f$;
  sig CONSTANT text := 'public.twin_work_pay(uuid,uuid,uuid,text,integer,integer,integer[],text,timestamptz)';
  tabellen CONSTANT text[] := ARRAY['building_moves', 'civic_sites', 'plantings', 'purchases', 'ritter_sitze'];
  spalten CONSTANT text := 'a_seed uuid|b_seed uuid|realm text|work text|x integer|y integer|created_at timestamp with time zone';
  t text; vorhanden integer; passend integer; haelften bigint;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);

  -- Voraussetzungen
  FOREACH t IN ARRAY tabellen || ARRAY['seeds', 'twin_works'] LOOP
    IF to_regclass('public.' || t) IS NULL THEN RAISE EXCEPTION 'Zwillingsbau: Voraussetzung fehlt (Tabelle %). Nichts geändert', t; END IF;
  END LOOP;
  FOREACH t IN ARRAY ARRAY['founding_lock_key(text)', 'founding_world_sig(text, integer, integer)', 'mark_blocked(text, integer, integer)', 'sitz_belegt(text, integer, integer)',
      'economy_input_immutable()', 'economy_input_no_truncate()', 'economy_input_delete_guard()', 'wedding_money_check(uuid, integer)', 'seed_founding_cert()'] LOOP
    IF to_regprocedure('public.' || t) IS NULL THEN RAISE EXCEPTION 'Zwillingsbau: Voraussetzung fehlt (Funktion %). Nichts geändert', t; END IF;
  END LOOP;
  IF (SELECT string_agg(g.tgname, ',' ORDER BY g.tgname) FROM pg_trigger g WHERE g.tgrelid = 'public.twin_works'::regclass AND NOT g.tgisinternal AND g.tgenabled = 'O'
        AND g.tgname IN ('a_tax_spend_lock', 'founding_world_touch', 'twin_work_guard')) IS DISTINCT FROM 'a_tax_spend_lock,founding_world_touch,twin_work_guard'
     OR NOT EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = 'public.seeds'::regclass AND g.tgname = 'seeds_founding_cert' AND g.tgenabled = 'O')
     OR NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    RAISE EXCEPTION 'Zwillingsbau: Voraussetzung fehlt (Wächter von twin_works oder seeds, oder Publikation). Nichts geändert';
  END IF;

  -- Schon eingespielt? Genau die Tabelle, fünf Funktionen und zehn Trigger: nichts tun. Irgendetwas davon in anderer Form: Abbruch.
  SELECT (to_regclass('public.twin_sites') IS NOT NULL)::integer
       + (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('twin_site_since', 'twin_site_required', 'twin_site_guard', 'twin_site_founding', 'twin_work_pay'))
       + (SELECT count(*) FROM pg_trigger g WHERE NOT g.tgisinternal AND (g.tgname LIKE 'twin\_site%')) INTO vorhanden;
  IF vorhanden > 0 THEN
    SELECT ((SELECT string_agg(a.attname || ' ' || format_type(a.atttypid, a.atttypmod), '|' ORDER BY a.attnum) FROM pg_attribute a
               WHERE a.attrelid = to_regclass('public.twin_sites') AND a.attnum > 0 AND NOT a.attisdropped) = spalten)::integer
         + (SELECT count(*) FROM pg_proc p WHERE (p.oid = to_regprocedure('public.twin_site_since(text)') AND p.prosrc = seit)
              OR (p.oid = to_regprocedure('public.twin_site_required()') AND p.prosrc = pflicht AND p.prosecdef)
              OR (p.oid = to_regprocedure('public.twin_site_guard()') AND p.prosrc = waechter AND p.prosecdef)
              OR (p.oid = to_regprocedure('public.twin_site_founding()') AND p.prosrc = gruendung AND p.prosecdef)
              OR (p.oid = to_regprocedure(sig) AND p.prosrc = rumpf AND p.prosecdef))
         + (SELECT count(*) FROM pg_trigger g WHERE NOT g.tgisinternal AND g.tgenabled = 'O' AND (
                (g.tgname = 'twin_site_required' AND g.tgtype = 7 AND g.tgrelid = 'public.twin_works'::regclass AND g.tgfoid = to_regprocedure('public.twin_site_required()'))
             OR (g.tgname = 'twin_site_founding' AND g.tgtype = 7 AND g.tgrelid = 'public.seeds'::regclass AND g.tgfoid = to_regprocedure('public.twin_site_founding()'))
             OR (g.tgname = 'twin_site_guard' AND g.tgtype = 23 AND g.tgfoid = to_regprocedure('public.twin_site_guard()')
                   AND g.tgrelid IN (SELECT to_regclass('public.' || q) FROM unnest(tabellen) q))
             OR (g.tgname IN ('twin_sites_immutable', 'twin_sites_no_truncate', 'twin_sites_delete_guard') AND g.tgrelid = to_regclass('public.twin_sites')))) INTO passend;
    IF vorhanden = 16 AND passend = 16 THEN
      RAISE NOTICE 'Zwillingsbau: bereits eingespielt – nichts getan';
      RETURN;
    END IF;
    RAISE EXCEPTION 'Zwillingsbau: Teile stehen in unerwartetem Stand (% vorhanden, % passend). Nichts geändert', vorhanden, passend;
  END IF;

  -- VOR jeder Änderung: Gibt es bezahlte Hälften? Die Sperre hält bis zum Ende jede neue Zahlung auf und wartet auf jede laufende.
  LOCK TABLE public.twin_works IN SHARE ROW EXCLUSIVE MODE;
  SELECT count(*) INTO haelften FROM public.twin_works;
  IF haelften > 0 THEN
    RAISE EXCEPTION 'Zwillingsbau: % bezahlte Hälften ohne vergebenen Platz vorhanden. Nichts geändert', haelften;
  END IF;
  IF EXISTS (SELECT 1 FROM public.seeds v WHERE v.user_id IS NOT NULL) AND stichtag < clock_timestamp() + interval '15 minutes' THEN
    RAISE EXCEPTION 'Zwillingsbau: Stichtag % liegt nicht mindestens 15 Minuten voraus. Nichts geändert', stichtag;
  END IF;

  CREATE TABLE public.twin_sites (
    a_seed uuid NOT NULL REFERENCES public.seeds(id) ON DELETE CASCADE,
    b_seed uuid NOT NULL REFERENCES public.seeds(id) ON DELETE CASCADE,
    realm text NOT NULL,
    work text NOT NULL CHECK (work IN ('bridge', 'hall', 'tower')),
    x integer NOT NULL CHECK (x >= 0 AND x < 1024),
    y integer NOT NULL CHECK (y >= 0 AND y < 1024),
    created_at timestamptz NOT NULL,
    PRIMARY KEY (a_seed, b_seed),
    UNIQUE (realm, x, y),
    CHECK (a_seed < b_seed)
  );
  CREATE INDEX twin_sites_b ON public.twin_sites (b_seed);
  REVOKE ALL ON TABLE public.twin_sites FROM PUBLIC, anon, authenticated, service_role;
  GRANT SELECT ON TABLE public.twin_sites TO anon, authenticated, service_role;
  ALTER TABLE public.twin_sites ENABLE ROW LEVEL SECURITY;
  CREATE POLICY "Everyone sees reserved twin sites" ON public.twin_sites FOR SELECT TO anon, authenticated USING (true);
  ALTER PUBLICATION supabase_realtime ADD TABLE public.twin_sites;

  EXECUTE format('CREATE FUNCTION public.twin_site_since(_realm text) RETURNS timestamptz LANGUAGE sql STABLE SET search_path = '''' AS %L', seit);
  EXECUTE format('CREATE FUNCTION public.twin_site_required() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '''' AS %L', pflicht);
  EXECUTE format('CREATE FUNCTION public.twin_site_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '''' AS %L', waechter);
  EXECUTE format('CREATE FUNCTION public.twin_site_founding() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '''' AS %L', gruendung);
  EXECUTE format('CREATE FUNCTION public.twin_work_pay(_user uuid, _seed uuid, _partner uuid, _work text, _x integer, _y integer, _box integer[], _sig text, _at timestamptz)
    RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '''' SET lock_timeout = ''5s'' AS %L', rumpf);
  REVOKE ALL ON FUNCTION public.twin_site_since(text) FROM PUBLIC, anon, authenticated, service_role;
  GRANT EXECUTE ON FUNCTION public.twin_site_since(text) TO service_role;   -- der Server vergleicht den Stichtag mit dem Code (src/lib/versorgung.server.ts)
  REVOKE ALL ON FUNCTION public.twin_site_required() FROM PUBLIC, anon, authenticated, service_role;
  REVOKE ALL ON FUNCTION public.twin_site_guard() FROM PUBLIC, anon, authenticated, service_role;
  REVOKE ALL ON FUNCTION public.twin_site_founding() FROM PUBLIC, anon, authenticated, service_role;
  EXECUTE 'REVOKE ALL ON FUNCTION ' || sig || ' FROM PUBLIC, anon, authenticated';
  EXECUTE 'GRANT EXECUTE ON FUNCTION ' || sig || ' TO service_role';

  -- Der Platz ist so unveränderlich wie die Zahlung (Wächter aus 0195, eigene Namen)
  CREATE TRIGGER twin_sites_immutable AFTER UPDATE ON public.twin_sites FOR EACH ROW EXECUTE FUNCTION public.economy_input_immutable('row');
  CREATE TRIGGER twin_sites_no_truncate BEFORE TRUNCATE ON public.twin_sites FOR EACH STATEMENT EXECUTE FUNCTION public.economy_input_no_truncate();
  CREATE CONSTRAINT TRIGGER twin_sites_delete_guard AFTER DELETE ON public.twin_sites DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION public.economy_input_delete_guard('pair', 'a_seed', 'b_seed');
  CREATE TRIGGER twin_site_required BEFORE INSERT ON public.twin_works FOR EACH ROW EXECUTE FUNCTION public.twin_site_required();
  CREATE TRIGGER twin_site_founding BEFORE INSERT ON public.seeds FOR EACH ROW EXECUTE FUNCTION public.twin_site_founding();
  FOREACH t IN ARRAY tabellen LOOP
    EXECUTE format('CREATE TRIGGER twin_site_guard BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.twin_site_guard()', t);
  END LOOP;
END
$samenland_zwilling$;
