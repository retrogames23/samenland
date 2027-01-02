-- VORLAGE, KEINE MIGRATION (docs/stiftung-abgabe.md): dauerhafte Abgabe statt Wachstum für Stiftungen. Sie steht außerhalb des Journals; Nummer,
-- Stichtag, Übernahme und Lauf brauchen jeweils Stephans Freigabe. Spiegel: src/game/stiftungszeit.ts. Test: src/lib/stiftung-abgabe.pg.test.ts.
-- Auch eingespielt ändert sie nichts: stift_abgabe_since ist auf jeder Karte NULL (aus). Ein Stichtag ist eine eigene Migration, die nur diese
-- eine Funktion ersetzt, zusammen mit KOPPLUNGSSTART im Code, für jede Karte derselbe Augenblick, immer ein UTC-Tagesbeginn.
-- Ab dem Stichtag: eine neue Stufe kostet 4 statt 7 Tagessteuern; beliebig viele Stufen ohne Wartezeit (je Bau eine zugleich offen, Stiftungszeit ohne Grenze); angefangene Stufen bekommen den neuen Preis, und
-- was darüber eingezahlt ist, bucht stift_umstellen einmal als negative Einzahlung zurück. Die Gutschrift kommt ganz an, auch bei voller Truhe.
-- Die Abgabe selbst rechnet nur TypeScript mit der Tagessteuer. Abgeschlossene Stufen, ihre Stiftungszeit und jede gebuchte Zeile bleiben.
-- Eine Anweisung. Zustand davor -> anwenden, genau eingespielt -> nichts tun, alles andere -> Abbruch.
DO $stiftabgabe$
DECLARE r record; d text; i integer; neu integer; spalte text; inhalt text; grenze text; davor integer := 0; danach integer := 0;
BEGIN
  PERFORM set_config('lock_timeout', '5s', true);
  grenze := (SELECT md5(pg_get_constraintdef(c.oid)) FROM pg_constraint c WHERE c.conrelid = to_regclass('public.stift_stages') AND c.conname = 'stift_stages_until');
  neu := (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('stift_abgabe_since', 'stift_abgabe', 'stift_stufen', 'stift_umstellen'));
  spalte := (SELECT CASE WHEN count(*) = 0 THEN 'fehlt' WHEN bool_and(a.atttypid = 'integer'::regtype AND NOT a.attnotnull AND NOT a.atthasdef) AND (SELECT count(*) = 1 FROM pg_constraint c WHERE c.conrelid = to_regclass('public.stift_stages') AND pg_get_constraintdef(c.oid) = 'CHECK ((price_alt >= 1))') THEN 'richtig' ELSE 'falsch' END
     FROM pg_attribute a WHERE a.attrelid = to_regclass('public.stift_stages') AND a.attname = 'price_alt' AND NOT a.attisdropped);
  inhalt := (SELECT md5(string_agg(concat_ws('|', p.proname, pg_get_function_identity_arguments(p.oid), pg_get_function_result(p.oid), l.lanname, p.prosecdef, p.proretset, p.proconfig, CASE WHEN p.proname LIKE '%\_since' THEN '' ELSE p.provolatile::text || md5(p.prosrc) END), E'\n' ORDER BY p.proname COLLATE "C", p.oid))
     FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('stift_abgabe_since', 'stift_abgabe', 'stift_stufen', 'stift_umstellen'));
  CREATE TEMP TABLE stiftabgabe_plan ON COMMIT DROP AS SELECT * FROM (
    VALUES ('stift_row_price(uuid,text,integer)', '2e64d0523601ab9d6c812c3ae09702a4', '4e84fc9b9adb8e334eec9aa1f92275b2', ARRAY[$s$  IF NOT FOUND OR st.done_at IS NOT NULL THEN RAISE EXCEPTION 'stage not open'; END IF;
$s$, $s$  IF NOT FOUND OR st.done_at IS NOT NULL THEN RAISE EXCEPTION 'stage not open'; END IF;
  -- Gutschrift (stift_umstellen): eine negative Einzahlung, nach der genau der neue Preis eingezahlt ist
  IF _cost < 0 AND kind ~ '^r' AND st.price_alt IS NOT NULL THEN
    SELECT count(*), coalesce(sum(p.cost), 0) INTO cnt, summe FROM public.purchases p WHERE p.seed_id = _seed AND p.item ~ ('^stift:' || b || ':' || n || ':r[0-9]+$');
    IF substring(kind from 2)::integer <> cnt + 1 OR summe + _cost <> st.price THEN RAISE EXCEPTION 'bad amount'; END IF;
    RETURN _cost;
  END IF;
$s$, $s$st record; cnt integer;$s$, $s$st record; cnt integer; summe bigint;$s$]),
           ('stift_stages_keep()', '5ef28bfc0c566f38ee006ca7fdefa769', 'af5077f4518d3ada0a98ad8efa35ee89', ARRAY[$s$  IF NEW.seed_id IS DISTINCT$s$, $s$  -- Umstellung auf den neuen Preis (stift_umstellen), genau einmal je Stufe
  IF OLD.price_alt IS NULL AND NEW.price_alt = OLD.price AND NEW.price = greatest(1, OLD.price * 4 / 7) AND NEW.paid = least(OLD.paid, NEW.price)
     AND NEW.seed_id = OLD.seed_id AND NEW.bau = OLD.bau AND NEW.nr = OLD.nr AND NEW.opened_at = OLD.opened_at AND NEW.done_at IS NULL
     AND (OLD.funded_at IS NULL OR NEW.funded_at = OLD.funded_at) THEN RETURN NEW; END IF;
  IF NEW.price_alt IS DISTINCT FROM OLD.price_alt THEN RAISE EXCEPTION 'stift stage is fixed'; END IF;
  IF NEW.seed_id IS DISTINCT$s$]),
           ('stift_enter(uuid,text,integer)', '912c519e1094c2d610cbfd2ab449e93c', 'b8a8006fbb53f8b34835a7e509ac5cb6', ARRAY[$s$  RETURN owner;$s$, $s$  PERFORM public.stift_umstellen(_seed);   -- angefangene Stufen zum neuen Preis, ab stift_abgabe_since
  RETURN owner;$s$]),
           ('stift_open(uuid,text,integer)', 'da101ef8797feaaaf5f1107a1811d630', '2ed5428806d0c5c1b7da3d744ce78b07', ARRAY[$s$  IF EXISTS (SELECT 1 FROM public.stift_stages s WHERE s.seed_id = _seed AND s.bau = _bau AND s.opened_at > now() - interval '7 days') THEN$s$, $s$  -- Abgabe statt Wachstum: beliebig viele Stufen ohne Pause und ohne Grenze der Stiftungszeit; je Bau bleibt eine zugleich offen (oben)
  IF NOT public.stift_abgabe(_seed) AND EXISTS (SELECT 1 FROM public.stift_stages s WHERE s.seed_id = _seed AND s.bau = _bau AND s.opened_at > now() - interval '7 days') THEN$s$, $s$  IF rest > interval '14 days' THEN$s$, $s$  IF NOT public.stift_abgabe(_seed) AND rest > interval '14 days' THEN$s$, $s$CASE WHEN public.stift_neu(_seed) THEN 7$s$, $s$CASE WHEN public.stift_neu(_seed) AND NOT public.stift_abgabe(_seed) THEN 7$s$]),
           ('stift_close(uuid,text,integer,integer)', '5e8094b92bd1eaa69df7e1a26abf4f66', '1f79b503bc45b68b8d267753965bdd11', ARRAY[$s$  IF nu > done + interval '28 days' THEN$s$, $s$  IF NOT public.stift_abgabe(_seed) AND nu > done + interval '28 days' THEN$s$]),
           ('stift_overview(uuid,integer)', 'a11d7afee8c3e005657d13df17beaab5', '26bfad37488271be879d8d3ec737d183', ARRAY[$s$    ELSIF last_open > now() - interval '7 days' THEN$s$, $s$    ELSIF NOT public.stift_abgabe(_seed) AND last_open > now() - interval '7 days' THEN$s$, $s$    ELSIF until - now() > interval '14 days' THEN$s$, $s$    ELSIF NOT public.stift_abgabe(_seed) AND until - now() > interval '14 days' THEN$s$, $s$        'full', until - now() > interval '14 days');$s$, $s$        'full', NOT public.stift_abgabe(_seed) AND until - now() > interval '14 days');$s$, $s$'price', (CASE WHEN public.stift_neu(_seed) THEN 7 ELSE 4 END) * coalesce(tax, 0),$s$, $s$'price', (CASE WHEN public.stift_neu(_seed) AND NOT public.stift_abgabe(_seed) THEN 7 ELSE 4 END) * coalesce(tax, 0),
    'abgabe', public.stift_abgabe(_seed), 'wirksam', public.stift_stufen(_seed),$s$]),
           ('resource_refresh_try(uuid,date)', 'e6b3324e0b6746f2fa4efddeec531c21', 'b2403f9ab2eb3217edec4021158440c8', ARRAY[$s$  SELECT st.through_day INTO thru FROM public.resource_state st WHERE st.seed_id = _seed;
  IF thru IS NOT NULL AND thru >= _today THEN RETURN 'current'; END IF;
  SELECT s.created_at$s$, $s$  -- angefangene Stiftungen zum neuen Preis, ab stift_abgabe_since: vor der Frage nach dem Tag, damit eine um Mitternacht vorgehende Serveruhr sie nicht
  -- um einen Tag verschiebt. Scheitert es, läuft die Buchung des Lagers trotzdem; der nächste Aufruf und jeder Schritt an der Stiftung versuchen es neu
  BEGIN PERFORM public.stift_umstellen(_seed); EXCEPTION WHEN OTHERS THEN RAISE WARNING 'stift_umstellen: %', SQLERRM; END;
  SELECT st.through_day INTO thru FROM public.resource_state st WHERE st.seed_id = _seed;
  IF thru IS NOT NULL AND thru >= _today THEN RETURN 'current'; END IF;
  SELECT s.created_at$s$]),
           ('village_balance_walk(uuid,timestamptz,timestamptz)', '712c338de335a6308e584deaa7c5eb3f', 'e49b761056d16fd15b708421adc1ab3a', ARRAY[$s$SELECT created_at t, -cost v, 'p'||id k FROM public.purchases$s$, $s$SELECT created_at t, -cost v, CASE WHEN cost < 0 AND item ~ '^stift:' THEN 's' ELSE 'p' END||id k FROM public.purchases$s$, $s$    ELSIF e.v > 0 THEN$s$, $s$    ELSIF e.k LIKE 's%' THEN bal := bal + e.v;   -- Gutschrift einer Stiftung: kommt ganz an, auch über der Grenze
    ELSIF e.v > 0 THEN$s$])) v(fn, alt, neu, stellen);
  FOR r IN SELECT p.*, (SELECT md5(f.prosrc) FROM pg_proc f WHERE f.oid = to_regprocedure('public.' || p.fn)) AS ist FROM stiftabgabe_plan p LOOP
    davor := davor + (r.ist IS NOT DISTINCT FROM r.alt)::integer; danach := danach + (r.ist IS NOT DISTINCT FROM r.neu)::integer;
  END LOOP;
  IF danach = 8 AND neu = 4 AND inhalt = '980eb83d6664f0851944b40f4de22408' AND spalte = 'richtig' AND grenze = 'fee89245eba3cf2b92b49913c8cca277' THEN DROP TABLE stiftabgabe_plan; RETURN; END IF;   -- schon eingespielt
  IF davor <> 8 OR neu <> 0 OR spalte <> 'fehlt' OR grenze IS DISTINCT FROM 'cef44cfe83a826cfb8cdecf4998ab005' THEN RAISE EXCEPTION 'Stiftung mit Abgabe: unerwarteter Zustand (% von 8 Funktionen wie vorher, % neue da, Spalte %) – nichts geändert', davor, neu, spalte; END IF;

  -- der Preis vor der Umstellung; NULL = nie umgestellt
  ALTER TABLE public.stift_stages ADD COLUMN price_alt integer CHECK (price_alt >= 1);
  -- die Stiftungszeit hat keine obere Grenze mehr; vor dem Stichtag hält stift_close die 28 Tage weiter ein
  ALTER TABLE public.stift_stages DROP CONSTRAINT stift_stages_until, ADD CONSTRAINT stift_stages_until CHECK (until_at IS NULL OR until_at >= done_at + interval '14 days');
  IF (SELECT md5(pg_get_constraintdef(c.oid)) FROM pg_constraint c WHERE c.conrelid = 'public.stift_stages'::regclass AND c.conname = 'stift_stages_until') <> 'fee89245eba3cf2b92b49913c8cca277' THEN RAISE EXCEPTION 'Stiftung mit Abgabe: Tabellenregel weicht ab – nichts geändert'; END IF;

  CREATE FUNCTION public.stift_abgabe_since(_realm text) RETURNS timestamptz LANGUAGE sql IMMUTABLE SET search_path TO 'public'
  AS $f$ SELECT NULL::timestamptz $f$;
  CREATE FUNCTION public.stift_abgabe(_seed uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
  AS $f$ SELECT coalesce((SELECT now() >= public.stift_abgabe_since(s.realm) FROM public.seeds s WHERE s.id = _seed), false) $f$;
  -- Stufen mit Abgabe: alle ab dem Stichtag abgeschlossenen, ohne Obergrenze
  CREATE FUNCTION public.stift_stufen(_seed uuid) RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
  AS $f$ SELECT count(*)::integer FROM public.stift_stages x JOIN public.seeds s ON s.id = x.seed_id WHERE x.seed_id = _seed AND x.done_at >= public.stift_abgabe_since(s.realm) $f$;
  -- Angefangene Stufen zum neuen Preis, je Stufe genau einmal. Nur Stufen zum siebenfachen Preis (ab stift_neu_since geöffnet); ältere kosten schon vier.
  CREATE FUNCTION public.stift_umstellen(_seed uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
  AS $f$
DECLARE ab timestamptz; ab7 timestamptz; besitzer uuid; st record; p integer; zuviel integer; m integer; summe integer := 0; vorher text := current_setting('samenland.stift', true);
BEGIN
  SELECT public.stift_abgabe_since(s.realm), public.stift_neu_since(s.realm), s.user_id INTO ab, ab7, besitzer FROM public.seeds s WHERE s.id = _seed;
  IF besitzer IS NULL OR NOT coalesce(now() >= ab, false)
     OR NOT EXISTS (SELECT 1 FROM public.stift_stages x WHERE x.seed_id = _seed AND x.done_at IS NULL AND x.price_alt IS NULL AND x.opened_at < ab AND x.opened_at >= ab7) THEN RETURN 0; END IF;
  PERFORM 1 FROM public.seeds s WHERE s.id = _seed FOR UPDATE;
  PERFORM pg_advisory_xact_lock(hashtext('purchase:' || _seed::text));
  FOR st IN SELECT * FROM public.stift_stages x WHERE x.seed_id = _seed AND x.done_at IS NULL AND x.price_alt IS NULL AND x.opened_at < ab AND x.opened_at >= ab7 ORDER BY x.bau FOR UPDATE LOOP
    p := greatest(1, st.price * 4 / 7); zuviel := greatest(0, st.paid - p);
    UPDATE public.stift_stages x SET price_alt = x.price, price = p, paid = least(x.paid, p), funded_at = coalesce(x.funded_at, CASE WHEN x.paid >= p THEN now() END)
      WHERE x.seed_id = _seed AND x.bau = st.bau AND x.nr = st.nr;
    IF zuviel > 0 THEN
      SELECT count(*) INTO m FROM public.purchases q WHERE q.seed_id = _seed AND q.item ~ ('^stift:' || st.bau || ':' || st.nr || ':r[0-9]+$');
      PERFORM set_config('samenland.stift', 'on', true);
      INSERT INTO public.purchases (seed_id, user_id, item, cost) VALUES (_seed, besitzer, 'stift:' || st.bau || ':' || st.nr || ':r' || (m + 1), -zuviel);
      PERFORM set_config('samenland.stift', coalesce(vorher, 'off'), true);
      summe := summe + zuviel;
    END IF;
  END LOOP;
  RETURN summe;
END $f$;
  REVOKE ALL ON FUNCTION public.stift_abgabe_since(text), public.stift_abgabe(uuid), public.stift_stufen(uuid), public.stift_umstellen(uuid) FROM PUBLIC, anon, authenticated;
  GRANT EXECUTE ON FUNCTION public.stift_abgabe_since(text) TO service_role;

  FOR r IN SELECT * FROM stiftabgabe_plan LOOP
    d := pg_get_functiondef(to_regprocedure('public.' || r.fn));
    FOR i IN 1 .. array_length(r.stellen, 1) / 2 LOOP
      IF (length(d) - length(replace(d, r.stellen[2 * i - 1], ''))) <> length(r.stellen[2 * i - 1]) THEN RAISE EXCEPTION 'Stiftung mit Abgabe: Stelle % in % nicht genau einmal – nichts geändert', i, r.fn; END IF;
      d := replace(d, r.stellen[2 * i - 1], r.stellen[2 * i]);
    END LOOP;
    EXECUTE d;
    IF (SELECT md5(f.prosrc) FROM pg_proc f WHERE f.oid = to_regprocedure('public.' || r.fn)) <> r.neu THEN RAISE EXCEPTION 'Stiftung mit Abgabe: % weicht nach der Änderung ab – nichts geändert', r.fn; END IF;
  END LOOP;
  DROP TABLE stiftabgabe_plan;
END $stiftabgabe$;
