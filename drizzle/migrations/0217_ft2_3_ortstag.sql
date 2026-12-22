-- Migration 0217: FT2-3 Ortstag – der Marktverkauf wird ab dem 04.01.2027 nach dem Kalendertag der KARTE gebucht statt nach dem
-- UTC-Tag (Auftrag und Stichtag Stephan 22.12.2026; docs/ft2-3.md). EINE Anweisung (ein DO-Block).
-- Vorbereitet, NICHT eingespielt, bis Stephan es ausdrücklich freigibt. Produktiv nur über Lovable.
-- Die Nummer ist die nächste freie auf main (184b091); liegt beim Einspielen eine andere 0217 vor, wird DIESE Datei
-- umnummeriert (Inhalt unverändert, späteres `when`, docs/lovable-datenbankmigrationen.md).
--
-- Wirkung:
--   ft2_3_since(text)  der Stichtag als ORTSDATUM (date), für jede Karte 2027-01-04, ohne Karte NULL (schaltet nie). Jede Karte
--                      wechselt mit ihrer eigenen Mitternacht: Asien 03.01. 15:00, Europa und Labor 03.01. 23:00, US Ost
--                      04.01. 05:00, US West 04.01. 08:00 (UTC). Nur für den Server ausführbar. Spiegel: src/game/ft2-3.ts.
--   market_guard       Rumpf aus 0114 unverändert bis auf den Buchungstag: ab dem Stichtag das Ortsdatum, davor der UTC-Tag.
--                      Lohn, Samstag, Mindestalter und created_at bleiben.
-- Doppelverkäufe verhindert weiter allein UNIQUE (seed_id, day). Weil jede Karte um Mitternacht wechselt, liegt kein früherer
-- Verkauf im ersten neuen Ortstag. Keine Zeile, keine Tabelle und kein Index ändert sich; keine Nachbuchung.
--
-- Zustände: davor (ft2_3_since fehlt, market_guard genau aus 0114) → eingespielt; danach (beide genau wie hier) → nichts getan,
-- Hinweis; alles andere → Abbruch ohne Änderung. Ebenso Abbruch: UNIQUE (seed_id, day) oder der Trigger fehlt bzw. ist aus ·
-- Rechte, Besitzer, SECURITY DEFINER oder search_path von market_guard ändern sich · Clientrollen können ft2_3_since ausführen ·
-- es gibt Dörfer mit Besitzer und bis zur ersten Umstellung bleiben weniger als 48 STUNDEN, d. h. PRODUKTIV SPÄTESTENS
-- 2027-01-01 15:00 UTC (16:00 Berliner Zeit). Danach braucht es ein neues Datum; die Schranke nicht verkürzen (Stephan 22.12.2026).
-- Datenbanken ohne Besitzer-Dörfer (CI, aus dem Journal gebaut) spielen auch später ein.
-- Rücknahme nur VOR der ersten Umstellung: docs/sql/0217/ruecknahme.sql. Lesende Prüfung: docs/sql/0217/zustand.sql.
-- Tests: src/lib/ft2-3.pg.test.ts. Kein EXCEPTION-Teil. Diese Datei NICHT teilen, keine Trennmarke einfügen.
DO $samenland_0217_ortstag$
DECLARE
  erste CONSTANT timestamptz := timestamptz '2027-01-03 15:00:00+00';
  since_body CONSTANT text := $b$ SELECT CASE WHEN _realm IS NULL OR _realm = '' THEN NULL::date ELSE DATE '2027-01-04' END $b$;
  guard_alt CONSTANT text := 'decd54299569358de468af967a63a708';
  guard_neu CONSTANT text := '0b5ce710b4a8d392e389cd9ff6cd3509';
  dekl_alt CONSTANT text := $s$DECLARE r text; tz text;
$s$;
  dekl_neu CONSTANT text := $s$DECLARE r text; tz text; lokal date;
$s$;
  tag_alt CONSTANT text := $s$  NEW.day := (now() AT TIME ZONE 'utc')::date;
$s$;
  tag_neu CONSTANT text := $s$  -- FT2-3 (src/game/ft2-3.ts, 0217): from the map's own midnight on ft2_3_since(realm) the booking day is the map's calendar day
  lokal := (now() AT TIME ZONE tz)::date;
  NEW.day := CASE WHEN lokal >= public.ft2_3_since(r) THEN lokal ELSE (now() AT TIME ZONE 'utc')::date END;
$s$;
  g oid; def text; rumpf text; s_rumpf text; hat boolean; cnt int; vorher text; nachher text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);

  -- Voraussetzungen
  g := to_regprocedure('public.market_guard()');
  IF g IS NULL THEN RAISE EXCEPTION '0217: market_guard() fehlt – nichts geändert'; END IF;
  SELECT count(*) INTO cnt FROM pg_proc p JOIN pg_namespace s ON s.oid = p.pronamespace WHERE s.nspname = 'public' AND p.proname = 'ft2_3_since';
  hat := to_regprocedure('public.ft2_3_since(text)') IS NOT NULL;
  IF cnt > 1 OR (cnt = 1 AND NOT hat) THEN RAISE EXCEPTION '0217: ft2_3_since mit unerwarteter Signatur oder überladen (% Fassungen) – nichts geändert', cnt; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger t WHERE t.tgrelid = 'public.market_sales'::regclass AND t.tgfoid = g AND NOT t.tgisinternal
      AND t.tgenabled = 'O' AND pg_get_triggerdef(t.oid) LIKE '%BEFORE INSERT ON public.market_sales FOR EACH ROW EXECUTE FUNCTION market_guard()') THEN
    RAISE EXCEPTION '0217: der Trigger von market_guard auf market_sales fehlt oder ist aus – nichts geändert';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint k WHERE k.conrelid = 'public.market_sales'::regclass AND k.contype = 'u' AND pg_get_constraintdef(k.oid) = 'UNIQUE (seed_id, day)') THEN
    RAISE EXCEPTION '0217: UNIQUE (seed_id, day) auf market_sales fehlt – nichts geändert';
  END IF;

  -- Zustand bestimmen
  SELECT p.prosrc, concat_ws('|', p.proowner, p.prosecdef, p.proconfig::text, p.provolatile, coalesce(p.proacl::text, '')) INTO rumpf, vorher FROM pg_proc p WHERE p.oid = g;
  IF hat THEN SELECT p.prosrc INTO s_rumpf FROM pg_proc p WHERE p.oid = 'public.ft2_3_since(text)'::regprocedure; END IF;
  IF hat AND s_rumpf = since_body AND md5(rumpf) = guard_neu THEN
    RAISE NOTICE '0217: bereits eingespielt – nichts getan';
    RETURN;
  END IF;
  IF hat OR md5(rumpf) <> guard_alt THEN
    RAISE EXCEPTION '0217: unerwarteter Ausgangszustand – ft2_3_since vorhanden=%, market_guard md5=% (erwartet %) – nichts geändert', hat, md5(rumpf), guard_alt;
  END IF;
  -- nur in einer Datenbank mit Dörfern, die einen Besitzer haben (Produktion), wie 0182/0209/0213
  IF clock_timestamp() > erste - interval '48 hours' AND EXISTS (SELECT 1 FROM public.seeds WHERE user_id IS NOT NULL) THEN
    RAISE EXCEPTION '0217: weniger als 48 Stunden bis zur ersten Umstellung % (jetzt %) – neues Datum nötig, nichts geändert', erste, clock_timestamp();
  END IF;

  -- 1. Stichtag
  EXECUTE format('CREATE FUNCTION public.ft2_3_since(_realm text) RETURNS date LANGUAGE sql STABLE SET search_path TO %L AS %L', 'public', since_body);
  REVOKE ALL ON FUNCTION public.ft2_3_since(text) FROM PUBLIC, anon, authenticated;
  GRANT EXECUTE ON FUNCTION public.ft2_3_since(text) TO service_role;
  COMMENT ON FUNCTION public.ft2_3_since(text) IS 'FT2-3 (0217): erster Ortstag, an dem der Marktverkauf nach dem Kalendertag der Karte gebucht wird; NULL ohne Karte. Spiegel: src/game/ft2-3.ts FT2_3_DAY.';

  -- 2. Buchungstag in market_guard
  def := pg_get_functiondef(g);
  IF length(def) - length(replace(def, dekl_alt, '')) <> length(dekl_alt) OR length(def) - length(replace(def, tag_alt, '')) <> length(tag_alt) THEN
    RAISE EXCEPTION '0217: Anker in market_guard nicht genau einmal gefunden – nichts geändert';
  END IF;
  EXECUTE replace(replace(def, dekl_alt, dekl_neu), tag_alt, tag_neu);

  -- Nachprüfung
  SELECT p.prosrc, concat_ws('|', p.proowner, p.prosecdef, p.proconfig::text, p.provolatile, coalesce(p.proacl::text, '')) INTO rumpf, nachher FROM pg_proc p WHERE p.oid = g;
  IF md5(rumpf) <> guard_neu THEN RAISE EXCEPTION '0217: market_guard nicht wie erwartet (md5 %)', md5(rumpf); END IF;
  IF nachher IS DISTINCT FROM vorher THEN RAISE EXCEPTION '0217: Eigenschaften oder Rechte von market_guard haben sich verändert (% -> %)', vorher, nachher; END IF;
  IF has_function_privilege('anon', 'public.ft2_3_since(text)', 'EXECUTE') OR has_function_privilege('authenticated', 'public.ft2_3_since(text)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.ft2_3_since(text)', 'EXECUTE') THEN
    RAISE EXCEPTION '0217: Rechte an ft2_3_since nicht wie erwartet';
  END IF;
  IF public.ft2_3_since('europe') IS DISTINCT FROM DATE '2027-01-04' OR public.ft2_3_since('lab') IS DISTINCT FROM DATE '2027-01-04'
     OR public.ft2_3_since(NULL) IS NOT NULL OR public.ft2_3_since('') IS NOT NULL THEN
    RAISE EXCEPTION '0217: ft2_3_since liefert nicht den Stichtag';
  END IF;
END $samenland_0217_ortstag$;
