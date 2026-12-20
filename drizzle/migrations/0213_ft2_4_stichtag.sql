-- Migration 0213: FT2-4 Stichtag – setzt ft2_4_since auf T = 2026-12-22 00:00:00+00 (2026-12-22 01:00 Berliner Zeit) für jede Karte
-- mit Namen; ohne Karte (NULL oder '') bleibt NULL. Stichtag festgelegt von Stephan am 20.12.2026 (docs/ft2-4.md).
-- Spiegel im Code: src/game/ft2-4.ts FT2_4_SINCE = Date.UTC(2026, 11, 22) = 1797897600000 (gleicher Commit).
-- Erzeugt aus docs/sql/ft2-4-aktivierung/aktivierung_vorlage.sql: der DO-Block ist die Vorlage mit dem Platzhalter an beiden
-- Stellen ersetzt, sonst Zeichen für Zeichen gleich (Test ft2-4.pg.test.ts Z0). Vorbereitet, NICHT eingespielt.
-- Produktiv nur über Lovable, im selben Lauf nach 0211 und 0212, nach Stephans ausdrücklicher Freigabe.
--
-- EINE Anweisung (ein DO-Block). Ersetzt AUSSCHLIESSLICH den Rumpf von public.ft2_4_since(text). resource_cap,
-- purchase_guard, Rechte und Daten bleiben unverändert; die ACL wird vorher/nachher verglichen.
-- Zustände: davor (Rumpf NULL aus 0211, resource_cap genau aus 0211, Kaufsperre aus 0212) → setzen; danach (Rumpf genau
-- der neue) → nichts tun (Hinweis); sonst Abbruch ohne Änderung.
-- Schranken (Abbruch ohne Änderung): ft2_4_since fehlt oder ist überladen · resource_cap ist nicht die Fassung aus 0211 ·
-- die Kaufsperre aus 0212 fehlt in purchase_guard · T ist kein UTC-Tagesbeginn · es gibt Dörfer mit Besitzer und die
-- Ausführung liegt nicht mindestens 6 Stunden vor T – d. h. PRODUKTIV SPÄTESTENS BIS 2026-12-21 18:00 UTC
-- (19:00 Berliner Zeit); danach bricht sie ab und ein neues T ist nötig. Datenbanken ohne Besitzer-Dörfer (CI, aus dem
-- Journal gebaut) setzen T auch, wenn es vorbei ist.
-- Rücknahme nur VOR T: docs/sql/0213/ruecknahme.sql als eigene Migration + FT2_4_SINCE = null.
-- Lesende Prüfung vor der Veröffentlichung: docs/sql/0213/zustand.sql (passt = true: code_muss = FT2_4_SINCE).
-- Eine DO-Anweisung ist unteilbar. Kein EXCEPTION-Teil. Diese Datei NICHT teilen, keine Trennmarke einfügen.
DO $samenland_ft24_stichtag$
DECLARE
  t CONSTANT timestamptz := timestamptz '2026-12-22 00:00:00+00';
  old_body CONSTANT text := $b$ SELECT NULL::timestamptz $b$;
  new_body CONSTANT text := $b$ SELECT CASE WHEN _realm IS NULL OR _realm = '' THEN NULL::timestamptz ELSE timestamptz '2026-12-22 00:00:00+00' END $b$;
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
