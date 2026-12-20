-- FT2-4 AKTIVIERUNG – VORLAGE (nicht im Journal). Wird erst mit Stephans Stichtag zur Migration NNNN_ft2_4_stichtag.sql:
-- __FT2_4_T__ an BEIDEN Stellen durch denselben UTC-Tagesbeginn ersetzen (Form 'YYYY-MM-DD 00:00:00+00'), zusammen mit
-- src/game/ft2-4.ts FT2_4_SINCE = Date.UTC(YYYY, M-1, D) im selben Commit (docs/ft2-4.md „Ablauf“). Nummer erst beim Anlegen
-- aus drizzle/migrations bestimmen (nächste freie), Journal-`when` später als der letzte Eintrag.
-- EINE Anweisung (ein DO-Block). Ersetzt AUSSCHLIESSLICH den Rumpf von public.ft2_4_since(text): vorher NULL für jede
-- Karte (0211), danach T für jede Karte mit Namen; ohne Karte (NULL oder '') weiterhin NULL – wie ft2-4.ts ft24Since.
-- resource_cap bleibt unverändert (0211 liest den Schalter bereits). Kein Datensatz wird geändert. Rechte: CREATE OR
-- REPLACE behält Besitzer und ACL; die ACL wird vorher/nachher verglichen.
-- Zustände: davor (Rumpf NULL aus 0211, resource_cap genau aus 0211, Kaufsperre aus 0212) → setzen; danach (Rumpf genau der neue) → nichts
-- tun; sonst Abbruch ohne Änderung.
-- Schranken (Abbruch ohne Änderung): T ist kein UTC-Tagesbeginn (die Lagergrenze wird je gebuchtem UTC-Tag mit dessen
-- Beginn gefragt; ein T mitten am Tag ließe Text und Grenze bis Mitternacht auseinanderlaufen) · T liegt beim Einspielen
-- nicht mindestens 6 Stunden in der Zukunft und es gibt Dörfer mit Besitzer (Produktion; Zeit für Prüfung und
-- Veröffentlichung des Codes VOR T) · 0211 fehlt oder ist verändert · die Kaufsperre aus 0212 fehlt in purchase_guard
-- (sonst wäre Speicher 3 nach der Aktivierung vor T für alte Clients kaufbar).
-- Rücknahme nur VOR T: ruecknahme_vorlage.sql (mit demselben T). Lesende Prüfung: zustand_aktivierung.sql.
-- Eine DO-Anweisung ist unteilbar. Kein EXCEPTION-Teil. Diese Datei NICHT teilen, keine Trennmarke einfügen.
DO $samenland_ft24_stichtag$
DECLARE
  t CONSTANT timestamptz := timestamptz '__FT2_4_T__';
  old_body CONSTANT text := $b$ SELECT NULL::timestamptz $b$;
  new_body CONSTANT text := $b$ SELECT CASE WHEN _realm IS NULL OR _realm = '' THEN NULL::timestamptz ELSE timestamptz '__FT2_4_T__' END $b$;
  cap_md5_0211 CONSTANT text := '2aafe8b68dc3928de125375cfa9d2d6b';
  body text; cap_md5 text; acl_before text; acl_after text; n int;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);

  SELECT count(*) INTO n FROM pg_proc p JOIN pg_namespace s ON s.oid = p.pronamespace WHERE s.nspname = 'public' AND p.proname = 'ft2_4_since';
  IF n <> 1 OR to_regprocedure('public.ft2_4_since(text)') IS NULL THEN
    RAISE EXCEPTION 'FT2-4-Stichtag: public.ft2_4_since(text) fehlt oder ist überladen (% Fassungen) – 0211 muss eingespielt sein', n;
  END IF;
  SELECT md5(p.prosrc) INTO cap_md5 FROM pg_proc p WHERE p.oid = to_regprocedure('public.resource_cap(uuid, text, timestamptz)');
  IF cap_md5 IS DISTINCT FROM cap_md5_0211 THEN
    RAISE EXCEPTION 'FT2-4-Stichtag: resource_cap ist nicht die Fassung aus 0211 (md5 %) – nichts geändert', cap_md5;
  END IF;
  IF position($s$IF NEW.item = 'granary3' AND NOT coalesce(now() >= public.ft2_4_since($s$ in pg_get_functiondef('public.purchase_guard()'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'FT2-4-Stichtag: Kaufsperre aus 0212 fehlt in purchase_guard – nichts geändert';
  END IF;
  SELECT p.prosrc, coalesce(p.proacl::text, '') INTO body, acl_before FROM pg_proc p WHERE p.oid = 'public.ft2_4_since(text)'::regprocedure;

  IF body = new_body THEN
    RAISE NOTICE 'FT2-4-Stichtag: bereits gesetzt – nichts getan';
    RETURN;
  END IF;
  IF body IS DISTINCT FROM old_body THEN
    RAISE EXCEPTION 'FT2-4-Stichtag: unerwarteter Rumpf von ft2_4_since – nichts geändert: %', body;
  END IF;
  IF t <> date_trunc('day', t AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' THEN
    RAISE EXCEPTION 'FT2-4-Stichtag: % ist kein UTC-Tagesbeginn – nichts geändert', t;
  END IF;
  -- wie 0182/0209: nur in einer Datenbank mit Dörfern, die einen Besitzer haben (Produktion)
  IF clock_timestamp() > t - interval '6 hours' AND EXISTS (SELECT 1 FROM public.seeds WHERE user_id IS NOT NULL) THEN
    RAISE EXCEPTION 'FT2-4-Stichtag: % liegt nicht mindestens 6 Stunden in der Zukunft (jetzt %) – nichts geändert', t, clock_timestamp();
  END IF;

  EXECUTE format('CREATE OR REPLACE FUNCTION public.ft2_4_since(_realm text) RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO %L AS %L', 'public', new_body);
  COMMENT ON FUNCTION public.ft2_4_since(text) IS 'FT2-4 (0211, Stichtag gesetzt): T für jede Karte; NULL ohne Karte. Spiegel: src/game/ft2-4.ts FT2_4_SINCE.';

  -- Nachprüfung
  IF public.ft2_4_since('europe') IS DISTINCT FROM t OR public.ft2_4_since('europe-5') IS DISTINCT FROM t OR public.ft2_4_since('lab') IS DISTINCT FROM t
     OR public.ft2_4_since(NULL) IS NOT NULL OR public.ft2_4_since('') IS NOT NULL THEN
    RAISE EXCEPTION 'FT2-4-Stichtag: ft2_4_since liefert nicht den Stichtag';
  END IF;
  SELECT coalesce(p.proacl::text, '') INTO acl_after FROM pg_proc p WHERE p.oid = 'public.ft2_4_since(text)'::regprocedure;
  IF acl_after IS DISTINCT FROM acl_before THEN RAISE EXCEPTION 'FT2-4-Stichtag: Rechte an ft2_4_since haben sich verändert (% -> %)', acl_before, acl_after; END IF;
END $samenland_ft24_stichtag$;
