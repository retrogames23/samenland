-- Migration 0211: FT2-4 – Speicher 3 (granary3) erhöht die Lagergrenze für Holz und Stein um je 150 (Beschluss: Dossier 2.3,
-- Entscheidungsgrundlage 2b E3b, Fassung 4.1; Fahrplan FT3–FT5 Fassung 3; Auftrag Stephan 20.12.2026; docs/ft2-4.md).
-- EINE Anweisung (ein DO-Block). Vorbereitet, NICHT eingespielt, bis Stephan es ausdrücklich freigibt.
-- Die Nummer vergibt Lovable; liegt beim Einspielen schon eine 0211 auf main, wird DIESE Datei umnummeriert (nächste freie
-- Nummer, späteres `when`), Inhalt unverändert (docs/lovable-datenbankmigrationen.md).
--
-- Wirkung:
--   ft2_4_since(text)  der eine Schalter je Karte. Liefert NULL = „kein Stichtag gesetzt“ – für JEDE Karte. NULL schaltet
--                      nie (coalesce(… >= …, false)). Kein Platzhalterdatum. Einen Stichtag setzt später eine eigene
--                      Aktivierungsmigration, die NUR diese Funktion ersetzt, zusammen mit src/game/ft2-4.ts FT2_4_SINCE.
--                      Ausführbar für anon/authenticated/service_role, weil resource_cap (mit den Rechten des Aufrufers,
--                      für anon ausführbar, 0142) ihn aufruft; reine Rechenregel ohne Tabellenzugriff, STABLE
--                      (src/lib/client-rpc-registry.ts EXECUTABLE_NOT_CALLED).
--   resource_cap       Rumpf aus 0155 unverändert, dazu EINE Zeile: +150 für granary3, wenn die Zeile vor `_at` gekauft
--                      wurde UND `_at` ab ft2_4_since(Karte des Dorfs) liegt. granary und granary2 (+150 je, seit 0142/0155)
--                      bleiben genau so; nichts zählt doppelt. Spiegel: src/game/resources.ts resourceRates(…, ft24).
-- Keine Zeile wird geändert oder gelöscht: resource_ledger (Bestände), Ankauf-Zeilen und gebuchte Tage bleiben. Die neue
-- Grenze gilt nur für Tage ab dem Stichtag, die danach gebucht werden – solange ft2_4_since NULL liefert, für keinen.
--
-- Zustände: davor (ft2_4_since fehlt, resource_cap-Rumpf genau der aus 0155) -> eingespielt; danach (ft2_4_since mit
-- NULL-Rumpf und resource_cap-Rumpf genau der neue) -> nichts getan, Hinweis; alles andere -> Abbruch ohne Änderung.
-- Ebenso Abbruch: economy_integrity_check() fehlt oder liefert danach etwas anderes als davor · Rechte an resource_cap
-- ändern sich · service_role kann ft2_4_since nicht ausführen · ft2_4_since liefert ein Datum.
-- Sperren: pg_advisory_xact_lock(hashtext('samenland-migration')), lock_timeout 5 s. CREATE OR REPLACE behält Besitzer und
-- Rechte von resource_cap.
-- Reihenfolge: Code und Migration sind unabhängig, solange ft2_4_since NULL liefert (beides „aus“).
-- Rücknahme (eigene Freigabe, eigene Migration, nur solange kein Stichtag gesetzt ist): resource_cap-Rumpf aus 0155
-- wiederherstellen und DROP FUNCTION public.ft2_4_since(text). Am Spiel ändert sie dann nichts.
-- Tests: src/lib/ft2-4.pg.test.ts. Lesende Zustandsprüfung: docs/sql/0211/zustand.sql.
-- Eine DO-Anweisung ist unteilbar. Kein EXCEPTION-Teil. Diese Datei NICHT teilen, keine Trennmarke einfügen.
DO $samenland_0211_atomar$
DECLARE
  since_body CONSTANT text := $b$ SELECT NULL::timestamptz $b$;
  old_cap CONSTANT text := $b$ SELECT 100
    + CASE WHEN _resource = 'wood' THEN 200 * (EXISTS (SELECT 1 FROM public.purchases p WHERE p.seed_id = _seed AND p.item = 'woodcamp' AND p.created_at < _at))::integer ELSE 0 END
    + 150 * (EXISTS (SELECT 1 FROM public.purchases p WHERE p.seed_id = _seed AND p.item = 'granary' AND p.created_at < _at))::integer
    + 150 * (EXISTS (SELECT 1 FROM public.purchases p WHERE p.seed_id = _seed AND p.item = 'granary2' AND p.created_at < _at))::integer
    + 100 * (EXISTS (SELECT 1 FROM public.purchases p WHERE p.seed_id = _seed AND p.item = 'waage2' AND p.created_at < _at))::integer $b$;
  new_cap CONSTANT text := $b$ SELECT 100
    + CASE WHEN _resource = 'wood' THEN 200 * (EXISTS (SELECT 1 FROM public.purchases p WHERE p.seed_id = _seed AND p.item = 'woodcamp' AND p.created_at < _at))::integer ELSE 0 END
    + 150 * (EXISTS (SELECT 1 FROM public.purchases p WHERE p.seed_id = _seed AND p.item = 'granary' AND p.created_at < _at))::integer
    + 150 * (EXISTS (SELECT 1 FROM public.purchases p WHERE p.seed_id = _seed AND p.item = 'granary2' AND p.created_at < _at))::integer
    + 150 * (EXISTS (SELECT 1 FROM public.purchases p WHERE p.seed_id = _seed AND p.item = 'granary3' AND p.created_at < _at)
      AND coalesce(_at >= public.ft2_4_since((SELECT s.realm FROM public.seeds s WHERE s.id = _seed)), false))::integer
    + 100 * (EXISTS (SELECT 1 FROM public.purchases p WHERE p.seed_id = _seed AND p.item = 'waage2' AND p.created_at < _at))::integer $b$;
  cap_oid oid; cap_body text; d_since text; has_since boolean; cnt int;
  cap_acl_before text; cap_acl_after text;
  integ_before text; integ_after text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);

  -- Voraussetzungen
  IF to_regprocedure('public.economy_integrity_check()') IS NULL THEN RAISE EXCEPTION '0211: economy_integrity_check() fehlt'; END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'seeds' AND column_name = 'realm') THEN
    RAISE EXCEPTION '0211: seeds.realm fehlt';
  END IF;
  SELECT count(*) INTO cnt FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'resource_cap';
  cap_oid := to_regprocedure('public.resource_cap(uuid, text, timestamptz)');
  IF cnt <> 1 OR cap_oid IS NULL THEN RAISE EXCEPTION '0211: resource_cap(uuid, text, timestamptz) fehlt oder ist überladen (% Fassungen)', cnt; END IF;
  SELECT count(*) INTO cnt FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'ft2_4_since';
  has_since := to_regprocedure('public.ft2_4_since(text)') IS NOT NULL;
  IF cnt > 1 OR (cnt = 1 AND NOT has_since) THEN RAISE EXCEPTION '0211: ft2_4_since mit unerwarteter Signatur oder überladen (% Fassungen)', cnt; END IF;

  -- Zustand bestimmen
  SELECT p.prosrc INTO cap_body FROM pg_proc p WHERE p.oid = cap_oid;
  IF has_since THEN SELECT p.prosrc INTO d_since FROM pg_proc p WHERE p.oid = 'public.ft2_4_since(text)'::regprocedure; END IF;
  IF has_since AND d_since = since_body AND cap_body = new_cap THEN
    RAISE NOTICE '0211: bereits eingespielt – nichts getan';
    RETURN;
  END IF;
  IF has_since OR cap_body IS DISTINCT FROM old_cap THEN
    RAISE EXCEPTION '0211: unerwarteter Ausgangszustand – ft2_4_since vorhanden=%, resource_cap-Rumpf wie 0155=%, wie 0211=%',
      has_since, cap_body = old_cap, cap_body = new_cap;
  END IF;

  SELECT string_agg(pruefung || '=' || fehler, ',' ORDER BY pruefung) INTO integ_before FROM public.economy_integrity_check();
  SELECT coalesce(p.proacl::text, '') INTO cap_acl_before FROM pg_proc p WHERE p.oid = cap_oid;

  -- 1. Schalter: NULL = kein Stichtag, für jede Karte
  EXECUTE format('CREATE FUNCTION public.ft2_4_since(_realm text) RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO %L AS %L', 'public', since_body);
  REVOKE ALL ON FUNCTION public.ft2_4_since(text) FROM PUBLIC;
  GRANT EXECUTE ON FUNCTION public.ft2_4_since(text) TO anon, authenticated, service_role;
  COMMENT ON FUNCTION public.ft2_4_since(text) IS 'FT2-4 (0211): Stichtag je Karte für die Lagerwirkung von Speicher 3; NULL = nicht gesetzt (schaltet nie). Spiegel: src/game/ft2-4.ts FT2_4_SINCE.';

  -- 2. resource_cap: eine Zeile für granary3 hinter dem Schalter
  EXECUTE format('CREATE OR REPLACE FUNCTION public.resource_cap(_seed uuid, _resource text, _at timestamptz) RETURNS integer LANGUAGE sql STABLE SET search_path TO %L AS %L', 'public', new_cap);

  -- Nachprüfung
  IF (SELECT p.prosrc FROM pg_proc p WHERE p.oid = cap_oid) IS DISTINCT FROM new_cap THEN RAISE EXCEPTION '0211: resource_cap nicht wie erwartet'; END IF;
  SELECT coalesce(p.proacl::text, '') INTO cap_acl_after FROM pg_proc p WHERE p.oid = cap_oid;
  IF cap_acl_after IS DISTINCT FROM cap_acl_before THEN RAISE EXCEPTION '0211: Rechte an resource_cap haben sich verändert (% -> %)', cap_acl_before, cap_acl_after; END IF;
  IF NOT has_function_privilege('service_role', 'public.ft2_4_since(text)', 'EXECUTE') THEN RAISE EXCEPTION '0211: service_role fehlt EXECUTE auf ft2_4_since'; END IF;
  IF public.ft2_4_since('europe') IS NOT NULL OR public.ft2_4_since('lab') IS NOT NULL OR public.ft2_4_since(NULL) IS NOT NULL THEN
    RAISE EXCEPTION '0211: ft2_4_since liefert ein Datum';
  END IF;
  SELECT string_agg(pruefung || '=' || fehler, ',' ORDER BY pruefung) INTO integ_after FROM public.economy_integrity_check();
  IF integ_after IS DISTINCT FROM integ_before THEN RAISE EXCEPTION '0211: economy_integrity_check() hat sich verändert (% -> %)', integ_before, integ_after; END IF;
END $samenland_0211_atomar$;
