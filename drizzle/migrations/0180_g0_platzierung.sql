-- G0 (Stephan 27.11.2026, Umsetzung freigegeben 01.12.2026): Gemeindebauten stehen auf der Karte.
--   Der Spieler wählt beim Öffnen der ersten Stufe einer Kette (spital1, waage1) eine Kachel; sie ist ein echter,
--   gespeicherter 1×1-Anspruch (civic_sites), je Kette ein Standort (Modell A). Keine automatische Platzierung.
--   Die Kachel prüft der vertrauenswürdige Server mit denselben TypeScript-Regeln wie die Spielwelt
--   (src/game/civic-site.ts canPlaceCivic) und stellt ein Platzierungszertifikat aus (civic_place_certs): gebunden an
--   auth.uid, Karte, Dorf, Kette und x/y, 15 Minuten gültig, einmalig verwendbar, eine Neuausstellung ersetzt das alte.
--   civic_open löst es in derselben Transaktion ein, in der die Stufe angelegt wird. Dörfer, die ihre erste Stufe vor
--   dieser Migration geöffnet haben (nur lab), wählen den Platz nachträglich mit civic_place.
--   civic_sites ist öffentlich lesbar (die Karte zeigt jedem den Bau) und trägt, von einem Trigger gepflegt, die Stufe
--   in der Bauzeit samt Beginn und Ende: nur für das Bild (Einblenden von unten, E7). Jede Wirkung liest weiter den
--   Fertigstellungsbeleg in purchases.
-- Unberührt: Preise, Material, Kontingent, Raten, civic_day, civic_paid, civic_raise_budget, Stiftungen, alle Schalter.

CREATE TABLE IF NOT EXISTS public.civic_sites (
  seed_id uuid NOT NULL REFERENCES public.seeds(id) ON DELETE CASCADE,
  chain text NOT NULL CHECK (chain IN ('spital', 'waage')),
  realm text NOT NULL,
  x integer NOT NULL CHECK (x >= 0),
  y integer NOT NULL CHECK (y >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  stage text REFERENCES public.civic_stage_defs(item),
  build_from timestamptz,
  build_until timestamptz,
  PRIMARY KEY (seed_id, chain),
  CHECK ((build_from IS NULL) = (build_until IS NULL))
);
-- eine Kachel je Karte höchstens einmal: zwei Zertifikate für dieselbe Kachel können nicht beide eingelöst werden
CREATE UNIQUE INDEX IF NOT EXISTS civic_sites_tile ON public.civic_sites (realm, x, y);
ALTER TABLE public.civic_sites ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Everyone sees Gemeindebau sites" ON public.civic_sites;
CREATE POLICY "Everyone sees Gemeindebau sites" ON public.civic_sites FOR SELECT TO anon, authenticated USING (true);
REVOKE ALL ON public.civic_sites FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.civic_sites TO anon, authenticated;
GRANT ALL ON public.civic_sites TO service_role;

CREATE TABLE IF NOT EXISTS public.civic_place_certs (
  seed_id uuid NOT NULL REFERENCES public.seeds(id) ON DELETE CASCADE,
  chain text NOT NULL CHECK (chain IN ('spital', 'waage')),
  user_id uuid NOT NULL,
  realm text NOT NULL,
  x integer NOT NULL CHECK (x >= 0),
  y integer NOT NULL CHECK (y >= 0),
  issued_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (seed_id, chain)
);
ALTER TABLE public.civic_place_certs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.civic_place_certs FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.civic_place_certs TO service_role;

-- Einlösen: nur aus civic_open / civic_place heraus (kein eigenes Recht). Verbraucht das Zertifikat und legt den
-- Standort an. Fehler: 'place missing' (keins da), 'place expired' (älter als 15 Minuten, anderer Besitzer oder andere
-- Karte), 'place taken' (Kachel inzwischen vergeben). Ein Fehler bricht die ganze Öffnung ab (nichts wird gebucht);
-- das unbrauchbare Zertifikat bleibt dann liegen, bis der Server ein neues ausstellt, das es ersetzt.
CREATE OR REPLACE FUNCTION public.civic_place_redeem(_seed uuid, _chain text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE c public.civic_place_certs; rlm text; owner uuid;
BEGIN
  SELECT s.realm, s.user_id INTO rlm, owner FROM public.seeds s WHERE s.id = _seed;
  DELETE FROM public.civic_place_certs p WHERE p.seed_id = _seed AND p.chain = _chain RETURNING * INTO c;
  IF c.seed_id IS NULL THEN RAISE EXCEPTION 'place missing'; END IF;
  IF c.issued_at <= now() - interval '15 minutes' OR c.issued_at > now() + interval '1 minute'
     OR c.realm IS DISTINCT FROM rlm OR c.user_id IS DISTINCT FROM owner
     OR (coalesce(auth.role(), '') <> 'service_role' AND c.user_id IS DISTINCT FROM auth.uid()) THEN
    RAISE EXCEPTION 'place expired'; END IF;
  BEGIN
    INSERT INTO public.civic_sites (seed_id, chain, realm, x, y) VALUES (_seed, _chain, rlm, c.x, c.y);
  EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'place taken';
  END;
END $function$;
REVOKE ALL ON FUNCTION public.civic_place_redeem(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.civic_place_redeem(uuid, text) TO service_role;

-- civic_open: die erste Stufe einer Kette braucht ein gültiges Zertifikat und legt den Standort mit an; eine spätere
-- Stufe braucht den Standort der Kette. Sonst unverändert (gleiches Patch-Muster wie 0143/0147/0151/0155).
DO $do$
DECLARE d text;
  a text := '  INSERT INTO public.civic_stages (seed_id, item, price, budget, need_wood, need_stone, build_days)';
  b text := '  IF NOT EXISTS (SELECT 1 FROM public.civic_sites cs WHERE cs.seed_id = _seed AND cs.chain = def.chain) THEN
    IF def.step = 1 THEN PERFORM public.civic_place_redeem(_seed, def.chain);
    ELSE RAISE EXCEPTION ''place missing''; END IF;
  END IF;
';
BEGIN
  d := pg_get_functiondef('public.civic_open(uuid,text,integer)'::regprocedure);
  IF position('civic_place_redeem' in d) > 0 THEN RETURN; END IF;
  IF (length(d) - length(replace(d, a, ''))) / length(a) <> 1 THEN RAISE EXCEPTION 'civic_open: unexpected body'; END IF;
  d := replace(d, a, b || a);
  IF position('civic_place_redeem' in d) = 0 THEN RAISE EXCEPTION 'civic_open patch did not apply'; END IF;
  EXECUTE d;
END $do$;

-- Nachträgliche Platzwahl für eine Kette, deren erste Stufe schon vor G0 geöffnet wurde (nur lab betroffen).
CREATE OR REPLACE FUNCTION public.civic_place(_seed uuid, _chain text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE owner uuid; site public.civic_sites;
BEGIN
  SELECT s.user_id INTO owner FROM public.seeds s WHERE s.id = _seed FOR UPDATE;
  IF NOT FOUND OR (coalesce(auth.role(), '') <> 'service_role' AND (auth.uid() IS NULL OR owner IS DISTINCT FROM auth.uid())) THEN
    RAISE EXCEPTION 'not owner'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('purchase:' || _seed::text));
  IF _chain IS NULL OR _chain NOT IN ('spital', 'waage') THEN RAISE EXCEPTION 'unknown item'; END IF;
  IF EXISTS (SELECT 1 FROM public.civic_sites cs WHERE cs.seed_id = _seed AND cs.chain = _chain) THEN RAISE EXCEPTION 'already placed'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.civic_stages c JOIN public.civic_stage_defs d ON d.item = c.item
      WHERE c.seed_id = _seed AND d.chain = _chain) THEN RAISE EXCEPTION 'no stage'; END IF;
  PERFORM public.civic_place_redeem(_seed, _chain);
  -- Stand der Kette nachtragen (die höchste Stufe mit vollständigem Material)
  UPDATE public.civic_sites cs SET stage = q.item, build_from = q.material_at, build_until = q.done_at
    FROM (SELECT c.item, c.material_at, c.done_at FROM public.civic_stages c JOIN public.civic_stage_defs d ON d.item = c.item
          WHERE c.seed_id = _seed AND d.chain = _chain AND c.material_at IS NOT NULL AND c.done_at IS NOT NULL
          ORDER BY d.step DESC LIMIT 1) q
    WHERE cs.seed_id = _seed AND cs.chain = _chain;
  SELECT * INTO site FROM public.civic_sites cs WHERE cs.seed_id = _seed AND cs.chain = _chain;
  RETURN jsonb_build_object('chain', _chain, 'x', site.x, 'y', site.y);
END $function$;
REVOKE ALL ON FUNCTION public.civic_place(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.civic_place(uuid, text) TO authenticated, service_role;

-- Bild-Stand: sobald das Material einer Stufe vollständig ist (material_at und done_at gesetzt), stehen Stufe, Beginn
-- und Ende der Bauzeit öffentlich am Standort. Nur lesend genutzt; keine Buchung, keine Regel hängt daran.
CREATE OR REPLACE FUNCTION public.civic_site_progress()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.material_at IS NOT NULL AND NEW.done_at IS NOT NULL THEN
    UPDATE public.civic_sites cs SET stage = NEW.item, build_from = NEW.material_at, build_until = NEW.done_at
      FROM public.civic_stage_defs d
      WHERE d.item = NEW.item AND cs.seed_id = NEW.seed_id AND cs.chain = d.chain
        AND (cs.stage IS DISTINCT FROM NEW.item OR cs.build_from IS DISTINCT FROM NEW.material_at OR cs.build_until IS DISTINCT FROM NEW.done_at);
  END IF;
  RETURN NULL;
END $function$;
REVOKE ALL ON FUNCTION public.civic_site_progress() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS civic_site_progress ON public.civic_stages;
CREATE TRIGGER civic_site_progress AFTER INSERT OR UPDATE OF material_at, done_at ON public.civic_stages
  FOR EACH ROW EXECUTE FUNCTION public.civic_site_progress();

-- neue Standorte und ihr Baufortschritt erreichen offene Karten sofort
DO $do$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'civic_sites') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.civic_sites;
  END IF;
END $do$;
