-- VORLAGE, KEINE MIGRATION: FT4 E1 Regelfassung 3 (docs/ft4-e1-grunddorf.md) – Lesefunktion grunddorfstand(uuid).
-- Steht absichtlich nicht im Journal. Erst mit Stephans gesonderter Freigabe wird daraus eine Migration mit der dann nächsten freien Nummer
-- (docs/lovable-datenbankmigrationen.md). Sie muss VOR dem Tag eingespielt sein, ab dem KOPPLUNGSSTART (src/game/versorgung/kopplungsstart.ts) gilt; ohne sie bucht der Server ab
-- dem zweiten Tag nach neuer Regel nichts (Fehler im Protokoll, kein halber Tag).
--
-- Wirkung: legt genau eine Lesefunktion an, nur für service_role. Keine Tabelle, keine Spalte, keine Zeile, kein Stichtag, keine bestehende
-- Funktion, kein bestehendes Recht. Gebucht wird weiter über dorftag_book (0221): Der Beleg eines Tages erlaubt weitere Angaben (0215).
-- Zustände: fehlt -> angelegt; genau so vorhanden -> nichts getan; weicht ab oder eine Voraussetzung fehlt -> Abbruch ohne Änderung.
-- Der Name beginnt absichtlich nicht mit „versorgung_“: 0215 erkennt seinen Stand an genau diesen Funktionen.
DO $samenland_grunddorf$
DECLARE
  quelle CONSTANT text := $q$
  WITH t AS (
    SELECT v.tag, v.beleg -> 'grund' AS g, lag(jsonb_build_array(v.beleg #> '{grund,haushalte}', v.beleg #> '{grund,bau}')) OVER (ORDER BY v.tag) AS davor
      FROM public.versorgung_tage v WHERE v.seed_id = _seed AND v.beleg ? 'grund'
  )
  SELECT CASE WHEN l.g IS NULL THEN NULL ELSE l.g || jsonb_build_object('tag', l.tag, 'verlauf',
           (SELECT jsonb_agg(jsonb_build_array(t.tag, t.g -> 'haushalte', t.g -> 'bau') ORDER BY t.tag) FROM t WHERE t.davor IS DISTINCT FROM jsonb_build_array(t.g -> 'haushalte', t.g -> 'bau'))) END
    FROM (SELECT v.tag, v.beleg -> 'grund' AS g FROM public.versorgung_tage v WHERE v.seed_id = _seed ORDER BY v.tag DESC LIMIT 1) l
$q$;
  f oid := to_regprocedure('public.grunddorfstand(uuid)'); rolle text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  IF to_regclass('public.versorgung_tage') IS NULL OR to_regprocedure('public.dorftag_book(uuid, jsonb, jsonb, bigint, integer)') IS NULL OR to_regprocedure('public.versorgungsstand(uuid)') IS NULL THEN
    RAISE EXCEPTION 'grunddorf: Voraussetzung fehlt (0215, 0219 oder 0221). Nichts geändert';
  END IF;
  IF (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'grunddorfstand') > (f IS NOT NULL)::int THEN
    RAISE EXCEPTION 'grunddorf: grunddorfstand gibt es mit anderer Signatur. Nichts geändert';
  END IF;
  IF f IS NULL THEN
    EXECUTE format('CREATE FUNCTION public.grunddorfstand(_seed uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO %L SET lock_timeout TO %L AS %L', 'public', '2s', quelle);
    REVOKE ALL ON FUNCTION public.grunddorfstand(uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.grunddorfstand(uuid) TO service_role;
    f := 'public.grunddorfstand(uuid)'::regprocedure;
  END IF;
  -- angelegt oder schon vorhanden: dieselbe Prüfung
  IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang WHERE p.oid = f AND p.prosrc = quelle AND l.lanname = 'sql' AND p.prosecdef AND p.provolatile = 's'
      AND p.proconfig = ARRAY['search_path=public', 'lock_timeout=2s'] AND p.prorettype = 'jsonb'::regtype) THEN
    RAISE EXCEPTION 'grunddorf: grunddorfstand weicht ab. Nichts geändert';
  END IF;
  FOREACH rolle IN ARRAY ARRAY['anon', 'authenticated', 'sandbox_exec'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = rolle) AND has_function_privilege(rolle, f, 'EXECUTE') THEN RAISE EXCEPTION 'grunddorf: % darf grunddorfstand ausführen. Nichts geändert', rolle; END IF;
  END LOOP;
  IF NOT has_function_privilege('service_role', f, 'EXECUTE') THEN RAISE EXCEPTION 'grunddorf: service_role darf grunddorfstand nicht ausführen. Nichts geändert'; END IF;
END
$samenland_grunddorf$;
