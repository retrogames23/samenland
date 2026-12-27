-- Migration 0227: FT4 E1 – Stichtag der gekoppelten Versorgung für alle öffentlichen Karten (Auftrag Stephan 27.12.2026; docs/ft4-e1-oeffentlich.md).
-- EINE Anweisung (ein DO-Block). Vorbereitet, NICHT eingespielt, bis Stephan es ausdrücklich freigibt. Achtung: Was auf main im Journal
-- steht, läuft beim nächsten Lauf des Workers mit (docs/lovable-datenbankmigrationen.md). Deshalb erst mergen, wenn E9 abgenommen ist.
-- Liegt beim Merge schon eine andere 0227 auf main, wird DIESE Datei umnummeriert (nächste freie Nummer, späteres `when`), Inhalt sonst unverändert.
--
-- STICHTAG, Planungsziel (Stephan 27.12.2026): Samstag, 09.01.2027, 00:00 UTC. Er steht hier genau einmal (Konstante `neu`), wortgleich in
-- docs/sql/0227/ und als OEFFENTLICH_AB in src/game/versorgung/kopplung.ts (Neuladen alter Tabs). Die Migration muss spätestens am
-- 07.01.2027, 00:00 UTC gelaufen sein, sonst bricht sie ab. Nach dem Einspielen wird diese Datei nie geändert.
--
-- Wirkung: versorgung_since liefert den Stichtag für die elf öffentlichen Karten; `lab` behält den 05.01.2027. Unbekannte Karten: NULL.
-- Keine Tabelle, keine Zeile, keine andere Funktion, kein Recht. Bis zum Stichtag holt der Hintergrundlauf dort nur offene Steuertage nach.
-- Voraussetzung, die die Datenbank nicht sehen kann: Der Code mit den öffentlichen Karten in kopplung.ts MUSS vorher veröffentlicht sein.
-- Sonst bucht der Abgleich ab dem Stichtag ungekoppelte Tage; ein solches Dorf lässt sich nicht nachrüsten.
--
-- Zustände: Stand von 0223 und alle Voraussetzungen passen -> gesetzt; genau dieser Stand -> nichts getan, Hinweis; alles andere -> Abbruch
-- ohne Änderung. Ebenso Abbruch: versorgung_book ist nicht die Fassung aus 0225; ein öffentliches Dorf hat schon einen Versorgungstag; es gibt
-- Dörfer mit Besitzer und bis zum Stichtag bleiben weniger als 48 STUNDEN (die Schranke nicht verkürzen). Gebuchte Tage in `lab` sind erlaubt.
-- Rücknahme nur vor dem Stichtag: docs/sql/0227/ruecknahme.sql. Lesende Prüfung: docs/sql/0227/zustand.sql. Tests: src/lib/ft4-e1-oeffentlich.pg.test.ts.
-- Eine DO-Anweisung ist unteilbar. Kein EXCEPTION-Teil. Diese Datei NICHT teilen, keine Trennmarke einfügen.
DO $samenland_0227_oeffentlich$
DECLARE
  alt CONSTANT text := $a$SELECT CASE WHEN _realm = 'lab' THEN timestamptz '2027-01-05 00:00:00+00' END$a$;
  neu CONSTANT text := $b$SELECT CASE WHEN _realm = 'lab' THEN timestamptz '2027-01-05 00:00:00+00' WHEN _realm IN ('us-west', 'us-west-2', 'us-east', 'us-east-2', 'europe', 'europe-2', 'europe-3', 'europe-4', 'europe-5', 'asia', 'asia-2') THEN timestamptz '2027-01-09 00:00:00+00' END$b$;
  oeffentlich CONSTANT text[] := ARRAY['us-west', 'us-west-2', 'us-east', 'us-east-2', 'europe', 'europe-2', 'europe-3', 'europe-4', 'europe-5', 'asia', 'asia-2'];
  pfad CONSTANT text := current_setting('search_path');
  f CONSTANT oid := to_regprocedure('public.versorgung_since(text)');
  ist text; eigen text; katalog text; ab timestamptz; lab timestamptz; r text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  PERFORM set_config('search_path', 'public', true);   -- die Fingerabdrücke hängen sonst vom Suchpfad der Sitzung ab; am Ende zurück

  -- 1) Ausgangszustand
  SELECT btrim(p.prosrc), concat_ws('|', p.proowner, p.prolang, p.prosecdef, p.provolatile, p.proretset, p.prorettype::regtype, p.proconfig, coalesce(p.proacl::text, '-')) INTO ist, eigen FROM pg_proc p WHERE p.oid = f;
  IF ist = neu THEN
    PERFORM set_config('search_path', pfad, true);
    RAISE NOTICE '0227: bereits eingespielt – nichts getan';
    RETURN;
  END IF;
  IF ist IS DISTINCT FROM alt THEN RAISE EXCEPTION '0227: versorgung_since steht unerwartet auf „%“. Nichts geändert', coalesce(ist, 'fehlt'); END IF;
  IF (SELECT md5(n.t) FROM (SELECT string_agg(concat_ws('|', p.proname, pg_get_function_identity_arguments(p.oid), pg_get_function_result(p.oid), l.lanname, p.prosecdef, p.provolatile, p.proretset, p.proconfig, md5(p.prosrc),
        (SELECT string_agg(CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.privilege_type || ' ' || a.is_grantable, ',' ORDER BY a.grantee, a.privilege_type) FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE a.grantee <> p.proowner)), E'\n' ORDER BY p.proname, p.oid)
      AS t FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('dorftag_book', 'zuzug_staende')) n) IS DISTINCT FROM 'fc6d57bcf4ef09a0d3ede062789f6f52' THEN
    RAISE EXCEPTION '0227: zuzug_staende oder dorftag_book (0221) fehlt oder weicht ab. Nichts geändert';
  END IF;
  IF (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.versorgung_book(uuid, jsonb, bigint, integer)')) IS DISTINCT FROM 'f0ae46c1680b5e9cea1370472e35c2a9' THEN
    RAISE EXCEPTION '0227: versorgung_book ist nicht die Fassung aus 0225 (Schonfrist). Nichts geändert';
  END IF;
  IF EXISTS (SELECT 1 FROM public.versorgung_tage t JOIN public.seeds s ON s.id = t.seed_id WHERE s.realm <> 'lab') THEN RAISE EXCEPTION '0227: ein öffentliches Dorf hat schon einen Versorgungstag. Nichts geändert'; END IF;
  EXECUTE replace(neu, '_realm', quote_literal('europe')) INTO ab;
  IF clock_timestamp() > ab - interval '48 hours' AND EXISTS (SELECT 1 FROM public.seeds s WHERE s.user_id IS NOT NULL) THEN
    RAISE EXCEPTION '0227: weniger als 48 Stunden bis zum Stichtag % (jetzt %) – neues Datum nötig. Nichts geändert', ab, clock_timestamp();
  END IF;
  katalog := (SELECT md5(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C")) FROM (
      SELECT 'funktion ' || p.oid::regprocedure || ' ' || p.proowner || ' ' || md5(CASE WHEN p.prokind = 'a' THEN '' ELSE pg_get_functiondef(p.oid) END) || ' ' || coalesce(p.proacl::text, '-') AS z FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname <> 'versorgung_since'
      UNION ALL SELECT 'objekt ' || c.oid || ' ' || c.relname || ' ' || c.relkind::text || ' ' || c.relowner || ' ' || c.relrowsecurity || ' ' || c.relforcerowsecurity || ' ' || coalesce(c.relacl::text, '-') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'spalte ' || a.attrelid || ' ' || a.attnum || ' ' || a.attname || ' ' || a.atttypid || ' ' || a.attnotnull || ' ' || coalesce(a.attacl::text, '-') FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relnamespace = 'public'::regnamespace AND a.attnum > 0
      UNION ALL SELECT 'regel ' || k.oid || ' ' || pg_get_constraintdef(k.oid) FROM pg_constraint k WHERE k.connamespace = 'public'::regnamespace
      UNION ALL SELECT 'trigger ' || t.oid || ' ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'policy ' || p.oid || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'standardrecht ' || d.defaclrole || ' ' || d.defaclnamespace || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text FROM pg_default_acl d) q);

  -- 2) Der Schalter. CREATE OR REPLACE erhält Eigentümer, Rechte und Kommentar.
  EXECUTE format('CREATE OR REPLACE FUNCTION public.versorgung_since(_realm text) RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO %L AS %L', 'public', ' ' || neu || ' ');

  -- 3) Nachprüfung: jede öffentliche Karte, `lab` wie zuvor, sonst nichts; Eigenschaften und Rechte gleich, alles Übrige in public unverändert
  IF ab IS NULL OR EXISTS (SELECT 1 FROM unnest(oeffentlich) k WHERE public.versorgung_since(k) IS DISTINCT FROM ab) THEN RAISE EXCEPTION '0227: öffentliche Karten nicht wie vorgesehen gesetzt. Nichts geändert'; END IF;
  EXECUTE replace(alt, '_realm', quote_literal('lab')) INTO lab;
  IF lab IS NULL OR public.versorgung_since('lab') IS DISTINCT FROM lab THEN RAISE EXCEPTION '0227: der Stichtag von lab hat sich verändert. Nichts geändert'; END IF;
  FOREACH r IN ARRAY ARRAY['LAB', 'lab-2', 'europe-6', 'EUROPE', '', NULL]
      || (SELECT coalesce(array_agg(DISTINCT s.realm), '{}') FROM public.seeds s WHERE s.realm <> 'lab' AND s.realm <> ALL (oeffentlich)) LOOP
    IF public.versorgung_since(r) IS NOT NULL THEN RAISE EXCEPTION '0227: Karte % hätte einen Stichtag. Nichts geändert', r; END IF;
  END LOOP;
  IF eigen IS DISTINCT FROM (SELECT concat_ws('|', p.proowner, p.prolang, p.prosecdef, p.provolatile, p.proretset, p.prorettype::regtype, p.proconfig, coalesce(p.proacl::text, '-')) FROM pg_proc p WHERE p.oid = f) THEN
    RAISE EXCEPTION '0227: Eigenschaften oder Rechte von versorgung_since haben sich verändert. Nichts geändert';
  END IF;
  IF katalog IS DISTINCT FROM (SELECT md5(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C")) FROM (
      SELECT 'funktion ' || p.oid::regprocedure || ' ' || p.proowner || ' ' || md5(CASE WHEN p.prokind = 'a' THEN '' ELSE pg_get_functiondef(p.oid) END) || ' ' || coalesce(p.proacl::text, '-') AS z FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname <> 'versorgung_since'
      UNION ALL SELECT 'objekt ' || c.oid || ' ' || c.relname || ' ' || c.relkind::text || ' ' || c.relowner || ' ' || c.relrowsecurity || ' ' || c.relforcerowsecurity || ' ' || coalesce(c.relacl::text, '-') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'spalte ' || a.attrelid || ' ' || a.attnum || ' ' || a.attname || ' ' || a.atttypid || ' ' || a.attnotnull || ' ' || coalesce(a.attacl::text, '-') FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relnamespace = 'public'::regnamespace AND a.attnum > 0
      UNION ALL SELECT 'regel ' || k.oid || ' ' || pg_get_constraintdef(k.oid) FROM pg_constraint k WHERE k.connamespace = 'public'::regnamespace
      UNION ALL SELECT 'trigger ' || t.oid || ' ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'policy ' || p.oid || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'standardrecht ' || d.defaclrole || ' ' || d.defaclnamespace || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text FROM pg_default_acl d) q) THEN RAISE EXCEPTION '0227: ein anderes Objekt oder Recht in public hat sich verändert. Nichts geändert'; END IF;
  PERFORM set_config('search_path', pfad, true);
END $samenland_0227_oeffentlich$;
