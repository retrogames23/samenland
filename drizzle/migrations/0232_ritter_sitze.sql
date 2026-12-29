-- Migration 0232: Rittersitz (docs/rittersitz.md). Freigabe des Baus durch Stephan am 29.12.2026, NICHT die Freigabe zum Einspielen.
-- EINE Anweisung (ein DO-Block), unteilbar. Vorbereitet, NICHT eingespielt, bis Stephan es ausdrücklich freigibt. Setzt 0231 voraus.
-- Was auf main im Journal steht, läuft beim nächsten Lauf des Workers mit (docs/lovable-datenbankmigrationen.md). Vergibt Lovable die
-- Nummer 0232 vorher anders, wird DIESE Datei umnummeriert (nächste freie Nummer, späteres `when`), Inhalt sonst unverändert.
--
-- Wirkung: eine Tabelle ritter_sitze (höchstens eine Zeile je Dorf: die vordere Kachel eines Baus von 2 × 2) und eine Funktion sitz_bauen.
-- Keine bestehende Tabelle, Funktion, Zeile und kein bestehendes Recht wird geändert. seeds, knighthoods, story_state und civic_sites
-- werden nur gelesen. Kein Geld, kein Rang, keine Wirkung: Keine Wirtschaftsfunktion liest die Tabelle.
--
-- Rechte: Lesen darf jeder (die Karte zeigt die Burg allen). Schreiben darf niemand direkt; sitz_bauen darf nur die Dienstrolle ausführen.
-- In der Realtime-Publikation, damit offene Karten den Bau sofort zeigen. Eine Zeile verschwindet nur mit ihrem Dorf.
-- Zustände: nichts vorhanden -> angelegt; genau dieser Stand -> nichts getan, Hinweis; alles andere -> Abbruch ohne Änderung.
DO $samenland_0232_sitz$
DECLARE
  rumpf CONSTANT text := $f$
DECLARE
  dorf record;
  z public.ritter_sitze;
BEGIN
  IF _user IS NULL OR _seed IS NULL OR _x IS NULL OR _y IS NULL THEN
    RAISE EXCEPTION 'sitz_bauen: unvollständiger Aufruf';
  END IF;
  -- Den Boden kennt nur der Server (src/game/rittersitz.ts). Hier steht, was nie vom Gelände abhängt.
  SELECT s.user_id, s.realm INTO dorf FROM public.seeds s WHERE s.id = _seed FOR KEY SHARE;
  IF dorf.user_id IS DISTINCT FROM _user OR dorf.realm IS NULL
     OR NOT EXISTS (SELECT 1 FROM public.knighthoods k WHERE k.seed_id = _seed)
     OR NOT EXISTS (SELECT 1 FROM public.story_state t WHERE t.seed_id = _seed AND t.story = 'ritter' AND t.done_at IS NOT NULL) THEN
    RETURN jsonb_build_object('code', 'denied', 'row', NULL);
  END IF;
  -- je Karte nacheinander: Zwei Sitze können sich so nie überdecken
  PERFORM pg_advisory_xact_lock(hashtextextended('ritter_sitze:' || dorf.realm, 0));
  SELECT * INTO z FROM public.ritter_sitze r WHERE r.seed_id = _seed;
  IF FOUND THEN RETURN jsonb_build_object('code', 'placed', 'row', to_jsonb(z)); END IF;
  IF EXISTS (SELECT 1 FROM public.ritter_sitze r WHERE r.realm = dorf.realm AND abs(r.x - _x) < 3 AND abs(r.y - _y) < 3)
     OR EXISTS (SELECT 1 FROM public.civic_sites c WHERE c.realm = dorf.realm AND c.x BETWEEN _x - 1 AND _x AND c.y BETWEEN _y - 1 AND _y) THEN
    RETURN jsonb_build_object('code', 'taken', 'row', NULL);
  END IF;
  INSERT INTO public.ritter_sitze (seed_id, realm, x, y) VALUES (_seed, dorf.realm, _x, _y) RETURNING * INTO z;
  RETURN jsonb_build_object('code', 'ok', 'row', to_jsonb(z));
END
$f$;
  sig CONSTANT text := 'public.sitz_bauen(uuid,uuid,integer,integer)';
  tab CONSTANT regclass := to_regclass('public.ritter_sitze');
  ist text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);

  SELECT p.prosrc INTO ist FROM pg_proc p WHERE p.oid = to_regprocedure(sig);
  IF tab IS NOT NULL OR EXISTS (SELECT 1 FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'sitz_bauen') THEN
    IF tab IS NOT NULL AND ist = rumpf THEN
      RAISE NOTICE '0232: bereits eingespielt – nichts getan';
      RETURN;
    END IF;
    RAISE EXCEPTION '0232: ritter_sitze oder sitz_bauen steht in unerwartetem Stand. Nichts geändert';
  END IF;
  IF to_regclass('public.seeds') IS NULL OR to_regclass('public.knighthoods') IS NULL OR to_regclass('public.story_state') IS NULL
     OR to_regclass('public.civic_sites') IS NULL OR NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    RAISE EXCEPTION '0232: Voraussetzung fehlt (seeds, knighthoods, story_state aus 0231, civic_sites, supabase_realtime). Nichts geändert';
  END IF;

  CREATE TABLE public.ritter_sitze (
    seed_id uuid PRIMARY KEY REFERENCES public.seeds(id) ON DELETE CASCADE,
    realm text NOT NULL,
    x integer NOT NULL CHECK (x >= 2 AND x < 1024),
    y integer NOT NULL CHECK (y >= 2 AND y < 1024),
    created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX ritter_sitze_karte ON public.ritter_sitze (realm);
  REVOKE ALL ON TABLE public.ritter_sitze FROM PUBLIC, anon, authenticated, service_role;
  GRANT SELECT ON TABLE public.ritter_sitze TO anon, authenticated, service_role;
  ALTER TABLE public.ritter_sitze ENABLE ROW LEVEL SECURITY;
  CREATE POLICY "Everyone sees the knights' seats" ON public.ritter_sitze FOR SELECT TO anon, authenticated USING (true);
  ALTER PUBLICATION supabase_realtime ADD TABLE public.ritter_sitze;

  EXECUTE format('CREATE FUNCTION public.sitz_bauen(_user uuid, _seed uuid, _x integer, _y integer)
    RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO ''public'' AS %L', rumpf);
  EXECUTE 'REVOKE ALL ON FUNCTION ' || sig || ' FROM PUBLIC, anon, authenticated';
  EXECUTE 'GRANT EXECUTE ON FUNCTION ' || sig || ' TO service_role';
END
$samenland_0232_sitz$;
