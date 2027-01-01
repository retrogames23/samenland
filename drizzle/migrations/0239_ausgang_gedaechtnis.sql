-- Migration 0239: Gedächtnis des Ausgangs am Konto (docs/ausgang-gedaechtnis.md). Auftrag Stephan 01.01.2027.
-- EINE Anweisung (ein DO-Block), unteilbar. Vorbereitet, NICHT eingespielt, bis Stephan es ausdrücklich freigibt. Was auf main im Journal
-- steht, läuft beim nächsten Lauf des Workers mit (docs/lovable-datenbankmigrationen.md): erst nach dieser Freigabe mergen.
--
-- Wirkung: eine Tabelle stroll_memory (eine Zeile je Konto) und eine Funktion stroll_memory_keep. Was jemand beim Ausgang geantwortet und
-- verschenkt hat, steht bisher nur im Browser. Reine Atmosphäre: Kein Geld, Rang, Wachstum oder Gut darf je daran hängen; der Inhalt
-- kommt ungeprüft vom Client. Keine bestehende Tabelle, Funktion, Zeile und kein bestehendes Recht wird geändert.
--
-- Rechte: Angemeldete lesen nur die eigene Zeile (RLS) und schreiben nur die eigene, nur über die Funktion. Geht mit dem Konto.
-- Zustände: nichts vorhanden -> angelegt; genau dieser Stand -> nichts getan, Hinweis; alles andere -> Abbruch ohne Änderung.
DO $samenland_0239$
DECLARE
  rumpf CONSTANT text := $f$
DECLARE
  wer CONSTANT uuid := auth.uid();
  neu integer;
BEGIN
  IF wer IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  IF _data IS NULL OR _rev IS NULL OR jsonb_typeof(_data) <> 'object' OR octet_length(_data::text) > 262144 THEN
    RAISE EXCEPTION 'stroll memory refused';
  END IF;
  -- nur auf den Stand, den der Browser gelesen hat; NULL: inzwischen hat ein anderes Gerät geschrieben
  IF _rev = 0 THEN
    INSERT INTO public.stroll_memory (user_id, data, rev, updated_at) VALUES (wer, _data, 1, now()) ON CONFLICT (user_id) DO NOTHING RETURNING rev INTO neu;
  ELSE
    UPDATE public.stroll_memory m SET data = _data, rev = m.rev + 1, updated_at = now() WHERE m.user_id = wer AND m.rev = _rev RETURNING m.rev INTO neu;
  END IF;
  RETURN neu;
END
$f$;
  sig CONSTANT text := 'public.stroll_memory_keep(jsonb,integer)';
  tab CONSTANT regclass := to_regclass('public.stroll_memory');
  ist text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);

  SELECT p.prosrc INTO ist FROM pg_proc p WHERE p.oid = to_regprocedure(sig);
  IF tab IS NOT NULL OR EXISTS (SELECT 1 FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'stroll_memory_keep') THEN
    IF tab IS NOT NULL AND ist = rumpf THEN
      RAISE NOTICE '0239: bereits eingespielt – nichts getan';
      RETURN;
    END IF;
    RAISE EXCEPTION '0239: stroll_memory oder stroll_memory_keep steht in unerwartetem Stand. Nichts geändert';
  END IF;

  CREATE TABLE public.stroll_memory (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    data jsonb NOT NULL CHECK (jsonb_typeof(data) = 'object' AND octet_length(data::text) <= 262144),
    rev integer NOT NULL CHECK (rev >= 1),
    updated_at timestamptz NOT NULL
  );
  REVOKE ALL ON TABLE public.stroll_memory FROM PUBLIC, anon, authenticated, service_role;
  GRANT SELECT ON TABLE public.stroll_memory TO authenticated;
  ALTER TABLE public.stroll_memory ENABLE ROW LEVEL SECURITY;
  CREATE POLICY "Own memory only" ON public.stroll_memory FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

  EXECUTE format('CREATE FUNCTION public.stroll_memory_keep(_data jsonb, _rev integer)
    RETURNS integer LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO ''public'' AS %L', rumpf);
  EXECUTE 'REVOKE ALL ON FUNCTION ' || sig || ' FROM PUBLIC, anon, authenticated, service_role';
  EXECUTE 'GRANT EXECUTE ON FUNCTION ' || sig || ' TO authenticated';
END
$samenland_0239$;
