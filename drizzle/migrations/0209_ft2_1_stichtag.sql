-- Migration 0209: FT2-1 aktivieren – Stichtag T = 2026-12-21 00:00:00 UTC für JEDE Karte (Entscheidung Stephan 20.12.2026).
-- ENTWURF zur Freigabe. EINE Anweisung (ein DO-Block). Ersetzt AUSSCHLIESSLICH den Rumpf von public.ft2_1_since(text):
-- vorher NULL für jede Karte (0207), danach T für jede Karte mit Namen; ohne Karte (NULL oder '') weiterhin NULL – wie
-- src/game/ft2-1.ts ft21Since (ein Dorf ohne Karte schaltet nie). purchase_guard, quest_guard und princely_task_met bleiben
-- unverändert (0207 liest den Schalter bereits). Kein Datensatz wird geändert.
-- Spiegel im Code: src/game/ft2-1.ts FT2_1_SINCE = Date.UTC(2026, 11, 21) – beide gleich (ft2-1.test.ts / ft2-1.pg.test.ts).
--
-- Zustände: davor (Rumpf genau der aus 0207 = NULL) → ersetzen; danach (Rumpf genau der neue) → nichts tun; sonst Abbruch.
-- Zeitschranke: Die Migration bricht ab, wenn T beim Einspielen nicht mindestens 15 Minuten in der Zukunft liegt
-- (clock_timestamp()) und die Datenbank Dörfer mit Besitzer hat (Muster 0182). Ein verspätetes Einspielen schaltet also nie „sofort“; dann braucht es ein neues T (Entscheidung
-- Stephan) und eine neue Fassung dieser Datei VOR dem Einspielen.
-- Rechte: CREATE OR REPLACE behält Besitzer und Rechte (nur service_role darf ausführen); geprüft wird danach trotzdem.
-- Rücknahme nur VOR T (eigene Freigabe): docs/sql/0209/ruecknahme.sql setzt den Rumpf auf NULL zurück und verweigert sich
-- mit Besitzer-Dörfern ab T − 15 Minuten. Nach T keine automatische Rücknahme (docs/ft2-1.md „Rücknahme“).
-- Lesende Prüfung vorher/nachher: docs/sql/0209/zustand.sql.
-- Eine DO-Anweisung ist unteilbar. Kein EXCEPTION-Teil. Diese Datei NICHT teilen, keine Trennmarke einfügen.
DO $samenland_0209_atomar$
DECLARE
  t CONSTANT timestamptz := timestamptz '2026-12-21 00:00:00+00';
  old_body CONSTANT text := $b$ SELECT NULL::timestamptz $b$;
  new_body CONSTANT text := $b$ SELECT CASE WHEN _realm IS NULL OR _realm = '' THEN NULL::timestamptz ELSE timestamptz '2026-12-21 00:00:00+00' END $b$;
  body text;
  n int;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);

  SELECT count(*) INTO n FROM pg_proc p JOIN pg_namespace s ON s.oid = p.pronamespace WHERE s.nspname = 'public' AND p.proname = 'ft2_1_since';
  IF n <> 1 OR to_regprocedure('public.ft2_1_since(text)') IS NULL THEN
    RAISE EXCEPTION '0209: public.ft2_1_since(text) fehlt oder ist überladen (% Fassungen) – 0207 muss eingespielt sein', n;
  END IF;
  SELECT p.prosrc INTO body FROM pg_proc p WHERE p.oid = 'public.ft2_1_since(text)'::regprocedure;

  IF body = new_body THEN
    RAISE NOTICE '0209: Stichtag bereits gesetzt – nichts getan';
    RETURN;
  END IF;
  IF body IS DISTINCT FROM old_body THEN
    RAISE EXCEPTION '0209: unerwarteter Rumpf von ft2_1_since – nichts geändert: %', body;
  END IF;
  -- wie 0182: nur in einer Datenbank mit Dörfern, die einen Besitzer haben (Produktion). Eine aus dem Journal gebaute
  -- Datenbank (CI, Tests) hält nur die drei besitzerlosen Musterdörfer aus 0000 und wird auch nach T regulär aufgebaut.
  IF clock_timestamp() > t - interval '15 minutes' AND EXISTS (SELECT 1 FROM public.seeds WHERE user_id IS NOT NULL) THEN
    RAISE EXCEPTION '0209: Stichtag % liegt nicht mindestens 15 Minuten in der Zukunft (jetzt %) – nichts geändert', t, clock_timestamp();
  END IF;

  EXECUTE format('CREATE OR REPLACE FUNCTION public.ft2_1_since(_realm text) RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO %L AS %L', 'public', new_body);
  COMMENT ON FUNCTION public.ft2_1_since(text) IS 'FT2-1 (0207, Stichtag 0209): 2026-12-21 00:00 UTC für jede Karte; NULL ohne Karte. Spiegel: src/game/ft2-1.ts FT2_1_SINCE.';

  -- Nachprüfung
  IF public.ft2_1_since('europe') IS DISTINCT FROM t OR public.ft2_1_since('europe-5') IS DISTINCT FROM t OR public.ft2_1_since('lab') IS DISTINCT FROM t
     OR public.ft2_1_since(NULL) IS NOT NULL OR public.ft2_1_since('') IS NOT NULL THEN
    RAISE EXCEPTION '0209: ft2_1_since liefert nicht den Stichtag';
  END IF;
  IF has_function_privilege('anon', 'public.ft2_1_since(text)', 'EXECUTE') OR has_function_privilege('authenticated', 'public.ft2_1_since(text)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.ft2_1_since(text)', 'EXECUTE') THEN
    RAISE EXCEPTION '0209: Rechte an ft2_1_since haben sich verändert';
  END IF;
END $samenland_0209_atomar$;
