-- Migration 0232: Rittersitz (docs/rittersitz.md). Freigabe des Baus durch Stephan am 29.12.2026, NICHT die Freigabe zum Einspielen.
-- EINE Anweisung (ein DO-Block), unteilbar. Vorbereitet, NICHT eingespielt, bis Stephan es ausdrücklich freigibt. Setzt 0205, 0230 und 0231 voraus.
-- Was auf main im Journal steht, läuft beim nächsten Lauf des Workers mit (docs/lovable-datenbankmigrationen.md). Vergibt Lovable die
-- Nummer 0232 vorher anders, wird DIESE Datei umnummeriert (nächste freie Nummer, späteres `when`), Inhalt sonst unverändert.
--
-- Wirkung: eine Tabelle ritter_sitze (höchstens eine Zeile je Dorf: die vordere Kachel eines Baus von 2 × 2) und drei Funktionen:
--   sitz_belegt  liegt die Kachel unter einer Burg? Dieselben vier Kacheln wie sitzTiles in src/game/sitz-ebene.ts.
--   sitz_guard   Trigger auf purchases, building_moves, plantings und civic_sites, für JEDE Rolle: `seat reserved`. Ergänzt den Schutz der
--                Mark (0230), dessen Funktionen und Trigger unverändert bleiben.
--   sitz_bauen   baut die Burg unter der ausschließlichen Kartensperre der Gründungen (0205). Der Server gibt die Unterschrift der Welt mit,
--                die er geprüft hat; hat sich seither etwas geändert, antwortet sie `stale` und bucht nichts.
-- Keine bestehende Funktion, Zeile und kein bestehendes Recht wird geändert, nichts verschoben oder gelöscht. Kein Geld, kein Rang, keine
-- Wirkung: Keine Wirtschaftsfunktion liest die Tabelle.
--
-- Rechte: Lesen darf jeder (die Karte zeigt die Burg allen). Schreiben darf niemand direkt; sitz_bauen darf nur die Dienstrolle ausführen.
-- In der Realtime-Publikation, damit offene Karten den Bau sofort zeigen. Eine Zeile verschwindet nur mit ihrem Dorf.
-- Zustände: nichts vorhanden -> angelegt; genau dieser Stand -> nichts getan, Hinweis; alles andere -> Abbruch ohne Änderung.
DO $samenland_0232_sitz$
DECLARE
  belegt CONSTANT text := $a$
  SELECT EXISTS (SELECT 1 FROM public.ritter_sitze r
    WHERE r.realm = _realm AND r.x BETWEEN _x AND _x + 1 AND r.y BETWEEN _y AND _y + 1)
$a$;
  waechter CONSTANT text := $b$
DECLARE karte text; gross boolean;
BEGIN
  IF NEW.x IS NULL OR NEW.y IS NULL THEN RETURN NEW; END IF;
  -- Nur READ COMMITTED sieht nach dem Warten auf die Sperre eine eben gebaute Burg
  IF current_setting('transaction_isolation') NOT IN ('read committed', 'read uncommitted') THEN
    RAISE EXCEPTION 'seat check needs read committed' USING ERRCODE = '40001';
  END IF;
  SELECT s.realm INTO karte FROM public.seeds s WHERE s.id = NEW.seed_id;
  IF karte IS NULL THEN RETURN NEW; END IF; -- ohne Dorf scheitert die Zeile am Fremdschlüssel
  PERFORM pg_advisory_xact_lock_shared(public.founding_lock_key(karte));
  -- 2×2-Bauten stehen mit der Vorderkachel auf (x, y) und reichen eine Kachel nach hinten (FOOT2 in src/game/world.ts, wie 0230)
  gross := coalesce(to_jsonb(NEW) ->> 'item', '') IN ('beginen', 'cathedral1', 'orangery1', 'university1');
  IF public.sitz_belegt(karte, NEW.x, NEW.y) OR (gross AND (public.sitz_belegt(karte, NEW.x - 1, NEW.y)
      OR public.sitz_belegt(karte, NEW.x, NEW.y - 1) OR public.sitz_belegt(karte, NEW.x - 1, NEW.y - 1))) THEN
    RAISE EXCEPTION 'seat reserved';
  END IF;
  RETURN NEW;
END $b$;
  rumpf CONSTANT text := $f$
DECLARE
  dorf record;
  z public.ritter_sitze;
  antwort text;
BEGIN
  IF _user IS NULL OR _seed IS NULL OR _x IS NULL OR _y IS NULL OR _sig IS NULL OR _at IS NULL THEN
    RAISE EXCEPTION 'sitz_bauen: unvollständiger Aufruf';
  END IF;
  IF current_setting('transaction_isolation') NOT IN ('read committed', 'read uncommitted') THEN
    RAISE EXCEPTION 'seat check needs read committed' USING ERRCODE = '40001';
  END IF;
  -- Erst die Dorfzeile, dann die Kartensperre: dieselbe Reihenfolge wie bei Kauf und Umsetzung (a_tax_spend_lock vor founding_world_touch)
  SELECT s.user_id, s.realm, s.x, s.y INTO dorf FROM public.seeds s WHERE s.id = _seed FOR KEY SHARE;
  IF dorf.user_id IS DISTINCT FROM _user OR dorf.realm IS NULL
     OR NOT EXISTS (SELECT 1 FROM public.knighthoods k WHERE k.seed_id = _seed)
     OR NOT EXISTS (SELECT 1 FROM public.story_state t WHERE t.seed_id = _seed AND t.story = 'ritter' AND t.done_at IS NOT NULL) THEN
    RETURN jsonb_build_object('code', 'denied', 'row', NULL);
  END IF;
  -- Je Karte allein: wartet auf jede laufende Änderung (founding_world_touch, sitz_guard) und auf Gründungen und andere Burgen.
  -- Jede Abfrage danach sieht deren festgeschriebenen Stand.
  PERFORM pg_advisory_xact_lock(public.founding_lock_key(dorf.realm));
  SELECT * INTO z FROM public.ritter_sitze r WHERE r.seed_id = _seed;
  IF FOUND THEN RETURN jsonb_build_object('code', 'placed', 'row', to_jsonb(z)); END IF;
  -- Boden, Häuser, Wege, Straßen, Bauplan und Kaufbauten hat der Server geprüft (src/game/rittersitz.ts). Das gilt nur für genau diese Welt.
  IF _at < clock_timestamp() - interval '60 seconds' OR _at > clock_timestamp() + interval '30 seconds'
     OR public.founding_world_sig(dorf.realm, _x, _y) IS DISTINCT FROM _sig THEN
    RETURN jsonb_build_object('code', 'stale', 'row', NULL);
  END IF;
  -- Was die Unterschrift nicht enthält oder was für jede Zukunft gelten muss, prüft die Datenbank selbst an allen vier Kacheln
  SELECT CASE
    WHEN bool_or(power(k.x - dorf.x, 2) + power(k.y - dorf.y, 2) > 29 * 29) THEN 'far'
    WHEN bool_or(EXISTS (SELECT 1 FROM public.seeds v WHERE v.realm = dorf.realm AND power(k.x - v.x, 2) + power(k.y - v.y, 2) < 11 * 11)) THEN 'plan'
    WHEN bool_or(public.mark_blocked(dorf.realm, k.x, k.y)) THEN 'ground'
    WHEN bool_or(EXISTS (SELECT 1 FROM public.civic_sites c WHERE c.realm = dorf.realm AND c.x = k.x AND c.y = k.y)
      OR EXISTS (SELECT 1 FROM public.plantings p JOIN public.seeds v ON v.id = p.seed_id WHERE v.realm = dorf.realm AND p.x = k.x AND p.y = k.y)) THEN 'taken'
    END INTO antwort
    FROM (VALUES (_x, _y), (_x - 1, _y), (_x, _y - 1), (_x - 1, _y - 1)) AS k(x, y);
  IF antwort IS NULL AND EXISTS (SELECT 1 FROM public.ritter_sitze r WHERE r.realm = dorf.realm AND abs(r.x - _x) < 3 AND abs(r.y - _y) < 3) THEN
    antwort := 'taken';
  END IF;
  IF antwort IS NOT NULL THEN RETURN jsonb_build_object('code', antwort, 'row', NULL); END IF;
  INSERT INTO public.ritter_sitze (seed_id, realm, x, y) VALUES (_seed, dorf.realm, _x, _y) RETURNING * INTO z;
  RETURN jsonb_build_object('code', 'ok', 'row', to_jsonb(z));
END
$f$;
  sig CONSTANT text := 'public.sitz_bauen(uuid,uuid,integer,integer,text,timestamptz)';
  tab CONSTANT regclass := to_regclass('public.ritter_sitze');
  tabellen CONSTANT text[] := ARRAY['building_moves', 'civic_sites', 'plantings', 'purchases'];
  t text;
  vorhanden integer;
  passend integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);

  -- Voraussetzungen
  FOREACH t IN ARRAY tabellen || ARRAY['seeds', 'knighthoods', 'story_state'] LOOP
    IF to_regclass('public.' || t) IS NULL THEN RAISE EXCEPTION '0232: Voraussetzung fehlt (Tabelle %). Nichts geändert', t; END IF;
  END LOOP;
  IF to_regprocedure('public.founding_lock_key(text)') IS NULL OR to_regprocedure('public.founding_world_sig(text, integer, integer)') IS NULL
     OR (SELECT count(*) FROM pg_trigger g WHERE g.tgname = 'founding_world_touch' AND g.tgenabled = 'O' AND NOT g.tgisinternal) <> 12 THEN
    RAISE EXCEPTION '0232: Voraussetzung fehlt (Gründungsschutz 0205). Nichts geändert';
  END IF;
  IF to_regprocedure('public.mark_blocked(text, integer, integer)') IS NULL
     OR (SELECT count(*) FROM pg_trigger g WHERE g.tgname = 'mark_guard' AND g.tgenabled = 'O' AND NOT g.tgisinternal) <> 3 THEN
    RAISE EXCEPTION '0232: Voraussetzung fehlt (Schutz der Mark 0230). Nichts geändert';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    RAISE EXCEPTION '0232: Voraussetzung fehlt (Publikation supabase_realtime). Nichts geändert';
  END IF;

  -- Schon eingespielt? Genau die Tabelle, drei Funktionen und vier Trigger: nichts tun. Irgendetwas davon in anderer Form: Abbruch.
  SELECT (tab IS NOT NULL)::integer
       + (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('sitz_belegt', 'sitz_guard', 'sitz_bauen'))
       + (SELECT count(*) FROM pg_trigger g WHERE NOT g.tgisinternal AND g.tgname = 'sitz_guard') INTO vorhanden;
  IF vorhanden > 0 THEN
    SELECT (tab IS NOT NULL)::integer
         + (SELECT count(*) FROM pg_proc p WHERE (p.oid = to_regprocedure('public.sitz_belegt(text, integer, integer)') AND p.prosrc = belegt AND p.provolatile = 's' AND NOT p.prosecdef)
              OR (p.oid = to_regprocedure('public.sitz_guard()') AND p.prosrc = waechter AND p.prosecdef)
              OR (p.oid = to_regprocedure(sig) AND p.prosrc = rumpf AND p.prosecdef))
         + (SELECT count(*) FROM pg_trigger g WHERE NOT g.tgisinternal AND g.tgname = 'sitz_guard' AND g.tgenabled = 'O' AND g.tgtype = 23
              AND g.tgqual IS NULL AND g.tgattr = ''::int2vector AND g.tgfoid = to_regprocedure('public.sitz_guard()')
              AND g.tgrelid IN (SELECT to_regclass('public.' || q) FROM unnest(tabellen) q)) INTO passend;
    IF vorhanden = 8 AND passend = 8 THEN
      RAISE NOTICE '0232: bereits eingespielt – nichts getan';
      RETURN;
    END IF;
    RAISE EXCEPTION '0232: Teile des Rittersitzes stehen in unerwartetem Stand. Nichts geändert';
  END IF;

  CREATE TABLE public.ritter_sitze (
    seed_id uuid PRIMARY KEY REFERENCES public.seeds(id) ON DELETE CASCADE,
    realm text NOT NULL,
    x integer NOT NULL CHECK (x >= 2 AND x < 1024),
    y integer NOT NULL CHECK (y >= 2 AND y < 1024),
    created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX ritter_sitze_karte ON public.ritter_sitze (realm, x, y);
  REVOKE ALL ON TABLE public.ritter_sitze FROM PUBLIC, anon, authenticated, service_role;
  GRANT SELECT ON TABLE public.ritter_sitze TO anon, authenticated, service_role;
  ALTER TABLE public.ritter_sitze ENABLE ROW LEVEL SECURITY;
  CREATE POLICY "Everyone sees the knights' seats" ON public.ritter_sitze FOR SELECT TO anon, authenticated USING (true);
  ALTER PUBLICATION supabase_realtime ADD TABLE public.ritter_sitze;

  EXECUTE format('CREATE FUNCTION public.sitz_belegt(_realm text, _x integer, _y integer) RETURNS boolean LANGUAGE sql STABLE SET search_path = '''' AS %L', belegt);
  EXECUTE format('CREATE FUNCTION public.sitz_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '''' AS %L', waechter);
  EXECUTE format('CREATE FUNCTION public.sitz_bauen(_user uuid, _seed uuid, _x integer, _y integer, _sig text, _at timestamptz)
    RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '''' SET lock_timeout = ''5s'' AS %L', rumpf);
  REVOKE ALL ON FUNCTION public.sitz_belegt(text, integer, integer) FROM PUBLIC, anon, authenticated, service_role;
  REVOKE ALL ON FUNCTION public.sitz_guard() FROM PUBLIC, anon, authenticated, service_role;
  EXECUTE 'REVOKE ALL ON FUNCTION ' || sig || ' FROM PUBLIC, anon, authenticated';
  EXECUTE 'GRANT EXECUTE ON FUNCTION ' || sig || ' TO service_role';
  FOREACH t IN ARRAY tabellen LOOP
    EXECUTE format('CREATE TRIGGER sitz_guard BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.sitz_guard()', t);
  END LOOP;
END
$samenland_0232_sitz$;
