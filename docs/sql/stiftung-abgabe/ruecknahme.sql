-- Rücknahme der Vorlage Stiftung mit Abgabe. NUR nach ausdrücklicher Freigabe durch Stephan und nur, solange keine Karte einen Stichtag erreicht
-- hat: danach sind Stufen umgestellt, Gutschriften gebucht und Stufen zum neuen Preis verkauft.
DO $ruecknahme$
DECLARE r record; d text; i integer;
BEGIN
  PERFORM set_config('lock_timeout', '5s', true);
  CREATE TEMP TABLE stiftabgabe_plan ON COMMIT DROP AS SELECT * FROM (
    VALUES ('stift_row_price(uuid,text,integer)', '2e64d0523601ab9d6c812c3ae09702a4', '4e84fc9b9adb8e334eec9aa1f92275b2', ARRAY[$s$st record; cnt integer; summe bigint;$s$, $s$st record; cnt integer;$s$, $s$  IF NOT FOUND OR st.done_at IS NOT NULL THEN RAISE EXCEPTION 'stage not open'; END IF;
  -- Gutschrift (stift_umstellen): eine negative Einzahlung, nach der genau der neue Preis eingezahlt ist
  IF _cost < 0 AND kind ~ '^r' AND st.price_alt IS NOT NULL THEN
    SELECT count(*), coalesce(sum(p.cost), 0) INTO cnt, summe FROM public.purchases p WHERE p.seed_id = _seed AND p.item ~ ('^stift:' || b || ':' || n || ':r[0-9]+$');
    IF substring(kind from 2)::integer <> cnt + 1 OR summe + _cost <> st.price THEN RAISE EXCEPTION 'bad amount'; END IF;
    RETURN _cost;
  END IF;
$s$, $s$  IF NOT FOUND OR st.done_at IS NOT NULL THEN RAISE EXCEPTION 'stage not open'; END IF;
$s$]),
           ('stift_stages_keep()', '5ef28bfc0c566f38ee006ca7fdefa769', 'af5077f4518d3ada0a98ad8efa35ee89', ARRAY[$s$  -- Umstellung auf den neuen Preis (stift_umstellen), genau einmal je Stufe
  IF OLD.price_alt IS NULL AND NEW.price_alt = OLD.price AND NEW.price = greatest(1, OLD.price * 4 / 7) AND NEW.paid = least(OLD.paid, NEW.price)
     AND NEW.seed_id = OLD.seed_id AND NEW.bau = OLD.bau AND NEW.nr = OLD.nr AND NEW.opened_at = OLD.opened_at AND NEW.done_at IS NULL
     AND (OLD.funded_at IS NULL OR NEW.funded_at = OLD.funded_at) THEN RETURN NEW; END IF;
  IF NEW.price_alt IS DISTINCT FROM OLD.price_alt THEN RAISE EXCEPTION 'stift stage is fixed'; END IF;
  IF NEW.seed_id IS DISTINCT$s$, $s$  IF NEW.seed_id IS DISTINCT$s$]),
           ('stift_enter(uuid,text,integer)', '912c519e1094c2d610cbfd2ab449e93c', 'b8a8006fbb53f8b34835a7e509ac5cb6', ARRAY[$s$  PERFORM public.stift_umstellen(_seed);   -- angefangene Stufen zum neuen Preis, ab stift_abgabe_since
  RETURN owner;$s$, $s$  RETURN owner;$s$]),
           ('stift_open(uuid,text,integer)', 'da101ef8797feaaaf5f1107a1811d630', '2ed5428806d0c5c1b7da3d744ce78b07', ARRAY[$s$CASE WHEN public.stift_neu(_seed) AND NOT public.stift_abgabe(_seed) THEN 7$s$, $s$CASE WHEN public.stift_neu(_seed) THEN 7$s$, $s$  IF NOT public.stift_abgabe(_seed) AND rest > interval '14 days' THEN$s$, $s$  IF rest > interval '14 days' THEN$s$, $s$  -- Abgabe statt Wachstum: beliebig viele Stufen ohne Pause und ohne Grenze der Stiftungszeit; je Bau bleibt eine zugleich offen (oben)
  IF NOT public.stift_abgabe(_seed) AND EXISTS (SELECT 1 FROM public.stift_stages s WHERE s.seed_id = _seed AND s.bau = _bau AND s.opened_at > now() - interval '7 days') THEN$s$, $s$  IF EXISTS (SELECT 1 FROM public.stift_stages s WHERE s.seed_id = _seed AND s.bau = _bau AND s.opened_at > now() - interval '7 days') THEN$s$]),
           ('stift_close(uuid,text,integer,integer)', '5e8094b92bd1eaa69df7e1a26abf4f66', '1f79b503bc45b68b8d267753965bdd11', ARRAY[$s$  IF NOT public.stift_abgabe(_seed) AND nu > done + interval '28 days' THEN$s$, $s$  IF nu > done + interval '28 days' THEN$s$]),
           ('stift_overview(uuid,integer)', 'a11d7afee8c3e005657d13df17beaab5', '26bfad37488271be879d8d3ec737d183', ARRAY[$s$'price', (CASE WHEN public.stift_neu(_seed) AND NOT public.stift_abgabe(_seed) THEN 7 ELSE 4 END) * coalesce(tax, 0),
    'abgabe', public.stift_abgabe(_seed), 'wirksam', public.stift_stufen(_seed),$s$, $s$'price', (CASE WHEN public.stift_neu(_seed) THEN 7 ELSE 4 END) * coalesce(tax, 0),$s$, $s$        'full', NOT public.stift_abgabe(_seed) AND until - now() > interval '14 days');$s$, $s$        'full', until - now() > interval '14 days');$s$, $s$    ELSIF NOT public.stift_abgabe(_seed) AND until - now() > interval '14 days' THEN$s$, $s$    ELSIF until - now() > interval '14 days' THEN$s$, $s$    ELSIF NOT public.stift_abgabe(_seed) AND last_open > now() - interval '7 days' THEN$s$, $s$    ELSIF last_open > now() - interval '7 days' THEN$s$]),
           ('resource_refresh_try(uuid,date)', 'e6b3324e0b6746f2fa4efddeec531c21', 'b2403f9ab2eb3217edec4021158440c8', ARRAY[$s$  -- angefangene Stiftungen zum neuen Preis, ab stift_abgabe_since: vor der Frage nach dem Tag, damit eine um Mitternacht vorgehende Serveruhr sie nicht
  -- um einen Tag verschiebt. Scheitert es, läuft die Buchung des Lagers trotzdem; der nächste Aufruf und jeder Schritt an der Stiftung versuchen es neu
  BEGIN PERFORM public.stift_umstellen(_seed); EXCEPTION WHEN OTHERS THEN RAISE WARNING 'stift_umstellen: %', SQLERRM; END;
  SELECT st.through_day INTO thru FROM public.resource_state st WHERE st.seed_id = _seed;
  IF thru IS NOT NULL AND thru >= _today THEN RETURN 'current'; END IF;
  SELECT s.created_at$s$, $s$  SELECT st.through_day INTO thru FROM public.resource_state st WHERE st.seed_id = _seed;
  IF thru IS NOT NULL AND thru >= _today THEN RETURN 'current'; END IF;
  SELECT s.created_at$s$]),
           ('village_balance_walk(uuid,timestamptz,timestamptz)', '712c338de335a6308e584deaa7c5eb3f', 'e49b761056d16fd15b708421adc1ab3a', ARRAY[$s$    ELSIF e.k LIKE 's%' THEN bal := bal + e.v;   -- Gutschrift einer Stiftung: kommt ganz an, auch über der Grenze
    ELSIF e.v > 0 THEN$s$, $s$    ELSIF e.v > 0 THEN$s$, $s$SELECT created_at t, -cost v, CASE WHEN cost < 0 AND item ~ '^stift:' THEN 's' ELSE 'p' END||id k FROM public.purchases$s$, $s$SELECT created_at t, -cost v, 'p'||id k FROM public.purchases$s$])) v(fn, alt, neu, stellen);
  FOR r IN SELECT p.*, (SELECT md5(f.prosrc) FROM pg_proc f WHERE f.oid = to_regprocedure('public.' || p.fn)) AS ist FROM stiftabgabe_plan p LOOP
    IF r.ist IS DISTINCT FROM r.neu THEN RAISE EXCEPTION 'Rücknahme Stiftung mit Abgabe: % nicht genau eingespielt – nichts geändert', r.fn; END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM (SELECT DISTINCT s.realm FROM public.seeds s UNION SELECT 'europe') k WHERE now() >= public.stift_abgabe_since(k.realm))
     OR EXISTS (SELECT 1 FROM public.stift_stages x WHERE x.price_alt IS NOT NULL) THEN RAISE EXCEPTION 'Rücknahme Stiftung mit Abgabe: der Stichtag ist erreicht – nichts geändert'; END IF;
  -- Der Schalter wurde seit dem Einspielen ersetzt (ein Stichtag war gesetzt), auch wenn er heute wieder leer ist: Ob er erreicht war, lässt sich
  -- nicht mehr sehen. Alle neuen Funktionen stammen sonst aus derselben Transaktion. Dann ist die Rücknahme eine eigene Entscheidung.
  IF (SELECT count(DISTINCT p.xmin::text) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('stift_abgabe_since', 'stift_abgabe', 'stift_stufen', 'stift_umstellen')) <> 1 THEN RAISE EXCEPTION 'Rücknahme Stiftung mit Abgabe: der Schalter war schon einmal gesetzt – nichts geändert'; END IF;
  FOR r IN SELECT * FROM stiftabgabe_plan LOOP
    d := pg_get_functiondef(to_regprocedure('public.' || r.fn));
    FOR i IN 1 .. array_length(r.stellen, 1) / 2 LOOP d := replace(d, r.stellen[2 * i - 1], r.stellen[2 * i]); END LOOP;
    EXECUTE d;
    IF (SELECT md5(f.prosrc) FROM pg_proc f WHERE f.oid = to_regprocedure('public.' || r.fn)) <> r.alt THEN RAISE EXCEPTION 'Rücknahme Stiftung mit Abgabe: % weicht ab – nichts geändert', r.fn; END IF;
  END LOOP;
  DROP FUNCTION public.stift_abgabe_since(text), public.stift_abgabe(uuid), public.stift_stufen(uuid), public.stift_umstellen(uuid);
  ALTER TABLE public.stift_stages DROP COLUMN price_alt;
  ALTER TABLE public.stift_stages DROP CONSTRAINT stift_stages_until, ADD CONSTRAINT stift_stages_until CHECK (until_at IS NULL OR (until_at >= done_at + interval '14 days' AND until_at <= done_at + interval '28 days'));
  DROP TABLE stiftabgabe_plan;
END $ruecknahme$;
