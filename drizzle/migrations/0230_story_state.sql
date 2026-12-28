-- Migration 0230: Rollenspiel – Fortschritt der Geschichten (docs/rittergeschichte.md). Auftrag Stephan 28.12.2026.
-- EINE Anweisung (ein DO-Block), unteilbar. Vorbereitet, NICHT eingespielt, bis Stephan es ausdrücklich freigibt. Achtung: Was auf main im
-- Journal steht, läuft beim nächsten Lauf des Workers mit (docs/lovable-datenbankmigrationen.md). Deshalb erst mergen, wenn 0227 mit ihrer
-- Begleitmigration und 0229 (Mark-Schutz) erledigt sind. Vergibt Lovable die Nummer 0230 vorher anders, wird DIESE Datei umnummeriert
-- (nächste freie Nummer, späteres `when`), Inhalt sonst unverändert.
--
-- Wirkung: eine Tabelle story_state (eine Zeile je Dorf und Geschichte, entsteht mit der ersten Aktion) und eine Funktion story_apply.
-- Keine bestehende Tabelle, Funktion, Zeile und kein bestehendes Recht wird geändert. knighthoods wird nur gelesen. Kein Geld, kein Rang.
--
-- Rechte: Lesen darf angemeldet nur der Besitzer des Dorfs, bei access = 'knight' nur mit Ritterschlag (RLS). Schreiben darf niemand
-- direkt; story_apply darf nur die Dienstrolle ausführen. Nicht in der Realtime-Publikation.
-- Zustände: nichts vorhanden -> angelegt; genau dieser Stand -> nichts getan, Hinweis; alles andere -> Abbruch ohne Änderung.
DO $samenland_0230_story$
DECLARE
  rumpf CONSTANT text := $f$
DECLARE
  z public.story_state;
  besitzer uuid;
  neu boolean;
  schritt text;
  fakten jsonb;
  folge text;
  ereignisse jsonb;
  beginn timestamptz;
  jetzt CONSTANT timestamptz := clock_timestamp();
  requires CONSTANT jsonb := coalesce(_t->'requires', '{}'::jsonb);
  absent CONSTANT text[] := ARRAY(SELECT jsonb_array_elements_text(coalesce(_t->'absent', '[]'::jsonb)));
  weg CONSTANT text[] := ARRAY(SELECT jsonb_array_elements_text(coalesce(_t->'drop', '[]'::jsonb)));
  dazu CONSTANT jsonb := coalesce(_t->'set', '{}'::jsonb);
BEGIN
  -- Die Regeln kennt nur der Server (src/game/story/regeln). Hier steht, was nie vom Inhalt abhängt.
  IF _user IS NULL OR _seed IS NULL OR _action IS NULL OR _rev IS NULL OR _version IS NULL OR _story IS NULL
     OR _access NOT IN ('owner', 'knight') OR _access IS NULL OR _t->>'step' IS NULL OR _t->>'next' IS NULL THEN
    RAISE EXCEPTION 'story_apply: unvollständiger Aufruf';
  END IF;
  -- je Dorf und Geschichte nacheinander; die Dorfzeile kann bis zum Ende nicht verschwinden
  PERFORM pg_advisory_xact_lock(hashtextextended('story:' || _story || ':' || _seed::text, 0));
  SELECT s.user_id INTO besitzer FROM public.seeds s WHERE s.id = _seed FOR KEY SHARE;
  IF besitzer IS DISTINCT FROM _user
     OR (_access = 'knight' AND NOT EXISTS (SELECT 1 FROM public.knighthoods k WHERE k.seed_id = _seed)) THEN
    RETURN jsonb_build_object('code', 'denied', 'row', NULL);
  END IF;

  SELECT * INTO z FROM public.story_state x WHERE x.seed_id = _seed AND x.story = _story;
  neu := NOT FOUND;
  IF NOT neu AND _action = ANY (z.applied_actions) THEN RETURN jsonb_build_object('code', 'already', 'row', to_jsonb(z)); END IF;
  schritt := CASE WHEN neu THEN _first ELSE z.step END;
  fakten := CASE WHEN neu THEN '{}'::jsonb ELSE z.facts END;
  IF NOT neu AND z.story_version <> _version THEN
    -- Überführung: nur von genau der genannten älteren Fassung und Revision, in derselben Transaktion wie die Aktion
    IF _basis IS NULL OR (_basis->>'version')::int IS DISTINCT FROM z.story_version OR z.story_version > _version THEN
      RETURN jsonb_build_object('code', 'reload', 'row', to_jsonb(z));
    END IF;
    schritt := _basis->>'step';
    fakten := _basis->'facts';
  END IF;
  IF _rev <> (CASE WHEN neu THEN 0 ELSE z.rev END) OR schritt IS DISTINCT FROM _t->>'step' OR (NOT neu AND z.done_at IS NOT NULL) THEN
    RETURN jsonb_build_object('code', 'stale', 'row', CASE WHEN neu THEN NULL ELSE to_jsonb(z) END);
  END IF;
  IF NOT fakten @> requires OR EXISTS (SELECT 1 FROM unnest(absent) k WHERE fakten -> k IS NOT NULL) THEN
    RETURN jsonb_build_object('code', 'denied', 'row', CASE WHEN neu THEN NULL ELSE to_jsonb(z) END);
  END IF;
  beginn := CASE WHEN neu THEN NULL ELSE z.task_started_at END;
  IF coalesce((_t->>'startsTask')::boolean, false) THEN
    IF _pace = 'one_task_per_realm_day' AND beginn >= public.realm_day_start(_seed) THEN
      RETURN jsonb_build_object('code', 'wait', 'row', to_jsonb(z));
    END IF;
    beginn := jetzt;
  END IF;

  -- alles geprüft: erst entfernen, dann setzen, dann der Schritt
  fakten := (fakten - weg) || dazu;
  ereignisse := CASE WHEN neu THEN '[]'::jsonb ELSE z.events END;
  IF _t->>'event' IS NOT NULL THEN ereignisse := ereignisse || jsonb_build_object('key', _t->>'event', 'at', jetzt); END IF;
  folge := _t->>'next';
  IF folge = 'stay' THEN
    folge := schritt;
    IF jsonb_typeof(_t->'complete') = 'object' AND fakten @> (_t->'complete'->'when') THEN
      folge := _t->'complete'->>'next';
      IF _t->'complete'->>'event' IS NOT NULL THEN ereignisse := ereignisse || jsonb_build_object('key', _t->'complete'->>'event', 'at', jetzt); END IF;
    END IF;
  END IF;

  INSERT INTO public.story_state AS x (seed_id, story, access, story_version, step, facts, events, rev, applied_actions, task_started_at, started_at, updated_at, done_at)
  VALUES (_seed, _story, _access, _version, folge, fakten, ereignisse, 1, ARRAY[_action], beginn, jetzt, jetzt, CASE WHEN folge = 'end' THEN jetzt END)
  ON CONFLICT (seed_id, story) DO UPDATE SET
    access = excluded.access, story_version = excluded.story_version, step = excluded.step, facts = excluded.facts, events = excluded.events,
    rev = x.rev + 1, applied_actions = (excluded.applied_actions || x.applied_actions)[1:8], task_started_at = excluded.task_started_at,
    updated_at = excluded.updated_at, done_at = excluded.done_at
  RETURNING * INTO z;
  RETURN jsonb_build_object('code', 'ok', 'row', to_jsonb(z));
END
$f$;
  sig CONSTANT text := 'public.story_apply(uuid,uuid,text,text,text,text,integer,integer,uuid,jsonb,jsonb)';
  tab CONSTANT regclass := to_regclass('public.story_state');
  ist text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);

  SELECT p.prosrc INTO ist FROM pg_proc p WHERE p.oid = to_regprocedure(sig);
  IF tab IS NOT NULL OR ist IS NOT NULL OR EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'story_apply') THEN
    IF tab IS NOT NULL AND ist = rumpf THEN
      RAISE NOTICE '0230: bereits eingespielt – nichts getan';
      RETURN;
    END IF;
    RAISE EXCEPTION '0230: story_state oder story_apply steht in unerwartetem Stand. Nichts geändert';
  END IF;
  IF to_regclass('public.knighthoods') IS NULL OR to_regclass('public.seeds') IS NULL OR to_regprocedure('public.realm_day_start(uuid)') IS NULL THEN
    RAISE EXCEPTION '0230: Voraussetzung fehlt (seeds, knighthoods, realm_day_start). Nichts geändert';
  END IF;

  CREATE TABLE public.story_state (
    seed_id uuid NOT NULL REFERENCES public.seeds(id) ON DELETE CASCADE,
    story text NOT NULL CHECK (story ~ '^[a-z][a-z0-9_]{0,39}$'),
    access text NOT NULL CHECK (access IN ('owner', 'knight')),
    story_version integer NOT NULL CHECK (story_version >= 1),
    step text NOT NULL CHECK (step ~ '^[a-z][a-z0-9_]{0,39}$'),
    facts jsonb NOT NULL CHECK (jsonb_typeof(facts) = 'object' AND octet_length(facts::text) <= 8192),
    events jsonb NOT NULL CHECK (jsonb_typeof(events) = 'array' AND jsonb_array_length(events) <= 64),
    rev integer NOT NULL CHECK (rev >= 1),
    applied_actions uuid[] NOT NULL CHECK (cardinality(applied_actions) BETWEEN 1 AND 8),
    task_started_at timestamptz,
    started_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL,
    done_at timestamptz,
    PRIMARY KEY (seed_id, story),
    CHECK ((done_at IS NOT NULL) = (step = 'end'))
  );
  REVOKE ALL ON TABLE public.story_state FROM PUBLIC, anon, authenticated, service_role;
  GRANT SELECT ON TABLE public.story_state TO authenticated, service_role;
  ALTER TABLE public.story_state ENABLE ROW LEVEL SECURITY;
  CREATE POLICY "Own story only" ON public.story_state FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = story_state.seed_id AND s.user_id = (SELECT auth.uid()))
    AND (access = 'owner' OR EXISTS (SELECT 1 FROM public.knighthoods k WHERE k.seed_id = story_state.seed_id))
  );

  EXECUTE format('CREATE FUNCTION public.story_apply(_user uuid, _seed uuid, _story text, _access text, _pace text, _first text, _version integer, _rev integer, _action uuid, _t jsonb, _basis jsonb DEFAULT NULL)
    RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO ''public'' AS %L', rumpf);
  EXECUTE 'REVOKE ALL ON FUNCTION ' || sig || ' FROM PUBLIC, anon, authenticated';
  EXECUTE 'GRANT EXECUTE ON FUNCTION ' || sig || ' TO service_role';
END
$samenland_0230_story$;
