-- P2-B10 (Beschluss Stephan 30.12.2026; docs/meister.md): Ab dem Stichtag T kostet das Meisterrecht (rank3) 2.400 statt 800 Mark.
-- VORLAGE, nicht im Journal und NICHT eingespielt. Sie wird erst mit Stephans Freigabe zur Migration NNNN_p2_b10_meister.sql (nächste freie
-- Nummer, späteres `when`), nach P2-B07 (#266) und vor der Nahrungskopplung (Stephan 01.01.2027): dessen Vorlage kennt purchase_guard nur in der
-- Fassung davor und bräche sonst ab. Diese hier kennt beide Fassungen.
-- T = 2027-01-19 00:00 UTC, bestätigt von Stephan am 30.12.2026. Spiegel: src/game/meister.ts MEISTER_SINCE; beide nur zusammen ändern.
-- PRODUKTIV SPÄTESTENS 2027-01-18 18:00 UTC.
--
-- Das Material bleibt bei 20 Holz und 13 Stein: purchase_material rechnet beim Meister vom bisherigen Preis 800. Der Wohlstandspunkt steht nur im
-- Code (prosperity.ts). Kein Datensatz, kein bestehendes Recht ändert sich; vor T gilt überall der alte Preis.
-- Zustände: davor -> ersetzt; danach mit demselben T -> nichts getan, Hinweis; alles andere -> Abbruch ohne Änderung.
-- Schranke: Gibt es Dörfer mit Besitzer, muss der Lauf mindestens 6 Stunden vor T liegen. Rücknahme nur vor T: ruecknahme_vorlage.sql.
-- EINE Anweisung, kein EXCEPTION-Teil. Diese Datei NICHT teilen, keine Trennmarke einfügen. Test: src/lib/p2-b10.pg.test.ts.
DO $samenland_p2_b10$
DECLARE
  t CONSTANT timestamptz := timestamptz '2027-01-19 00:00:00+00';   -- der Stichtag, ein UTC-Tagesbeginn
  -- Fassungen von purchase_guard: ohne und mit P2-B07 (PR #266)
  ohne CONSTANT text[] := ARRAY['b881509d785080a8fe7fac9a8e130171', '68f9a107b112ed33a20f5afa1571eb1e'];   -- 800 Mark
  mit CONSTANT text[] := ARRAY['662a11b1d9d631ef4ca39d3bb55b7c9f', '45b93753cc3710c3df04e59fe8dcab7b'];    -- 2.400 Mark ab meister_since
  preis_alt CONSTANT text := $s$WHEN 'rank3' THEN 800$s$ || chr(10);
  preis_neu CONSTANT text := $s$WHEN 'rank3' THEN coalesce((SELECT CASE WHEN now() >= public.meister_since(s.realm) THEN 2400 END FROM public.seeds s WHERE s.id = NEW.seed_id), 800)$s$ || chr(10);
  stoff_alt CONSTANT text := $s$coalesce(public.monument_base_price(NEW.item), NEW.cost)$s$;
  stoff_neu CONSTANT text := $s$coalesce(public.monument_base_price(NEW.item), CASE WHEN NEW.item = 'rank3' THEN 800 END, NEW.cost)$s$;
  kauf CONSTANT oid := to_regprocedure('public.purchase_guard()');
  material CONSTANT oid := to_regprocedure('public.purchase_material()');
  pfad CONSTANT text := current_setting('search_path');
  k text; m text; i integer; eigen text; katalog text; zeilen numeric; r record;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  PERFORM set_config('search_path', 'public', true);   -- die Fingerabdrücke hängen sonst vom Suchpfad der Sitzung ab; am Ende zurück

  -- 1) Ausgangszustand
  SELECT p.prosrc INTO k FROM pg_proc p WHERE p.oid = kauf;
  SELECT p.prosrc INTO m FROM pg_proc p WHERE p.oid = material;
  IF t <> date_trunc('day', t AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' THEN RAISE EXCEPTION 'P2-B10: % ist kein UTC-Tagesbeginn. Nichts geändert', t; END IF;
  IF md5(k) = ANY (mit) AND md5(m) = '89d9b7213a9446ba978ea00f33655704' AND to_regprocedure('public.meister_since(text)') IS NOT NULL THEN
    IF public.meister_since('europe') IS DISTINCT FROM t THEN RAISE EXCEPTION 'P2-B10: schon mit einem anderen Stichtag eingespielt. Nichts geändert'; END IF;
    PERFORM set_config('search_path', pfad, true);
    RAISE NOTICE 'P2-B10: bereits eingespielt – nichts getan'; RETURN;
  END IF;
  i := array_position(ohne, md5(k));
  IF i IS NULL THEN RAISE EXCEPTION 'P2-B10: purchase_guard fehlt oder weicht ab (%). Nichts geändert', coalesce(md5(k), 'fehlt'); END IF;
  IF md5(m) IS DISTINCT FROM '6a4af51f841db4212a46473300a5fd9d' THEN RAISE EXCEPTION 'P2-B10: purchase_material fehlt oder weicht ab (%). Nichts geändert', coalesce(md5(m), 'fehlt'); END IF;
  IF to_regprocedure('public.meister_since(text)') IS NOT NULL THEN RAISE EXCEPTION 'P2-B10: meister_since ist unerwartet schon da. Nichts geändert'; END IF;
  -- wie 0234: nur in einer Datenbank mit Dörfern, die einen Besitzer haben (Produktion)
  IF clock_timestamp() > t - interval '6 hours' AND EXISTS (SELECT 1 FROM public.seeds WHERE user_id IS NOT NULL) THEN
    RAISE EXCEPTION 'P2-B10: % liegt nicht mindestens 6 Stunden in der Zukunft (jetzt %). Nichts geändert', t, clock_timestamp(); END IF;
  eigen := (SELECT string_agg(concat_ws('|', p.oid, p.proowner, p.prolang, p.prosecdef, p.provolatile, p.prorettype::regtype, p.proconfig, coalesce(p.proacl::text, '-'), pg_get_function_identity_arguments(p.oid), obj_description(p.oid, 'pg_proc')), E'\n' ORDER BY p.oid) FROM pg_proc p WHERE p.oid IN (kauf, material));
  katalog := (SELECT md5(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C")) FROM (
      SELECT 'funktion ' || p.oid::regprocedure || ' ' || p.proowner || ' ' || md5(CASE WHEN p.prokind = 'a' THEN '' ELSE pg_get_functiondef(p.oid) END) || ' ' || coalesce(p.proacl::text, '-') AS z FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname NOT IN ('purchase_guard', 'purchase_material', 'meister_since')
      UNION ALL SELECT 'objekt ' || c.oid || ' ' || c.relname || ' ' || c.relkind::text || ' ' || c.relowner || ' ' || c.relrowsecurity || ' ' || c.relforcerowsecurity || ' ' || coalesce(c.relacl::text, '-') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'spalte ' || a.attrelid || ' ' || a.attnum || ' ' || a.attname || ' ' || a.atttypid || ' ' || a.attnotnull || ' ' || coalesce(a.attacl::text, '-') FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relnamespace = 'public'::regnamespace AND a.attnum > 0
      UNION ALL SELECT 'regel ' || k.oid || ' ' || pg_get_constraintdef(k.oid) FROM pg_constraint k WHERE k.connamespace = 'public'::regnamespace
      UNION ALL SELECT 'trigger ' || t.oid || ' ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'policy ' || p.oid || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'standardrecht ' || d.defaclrole || ' ' || d.defaclnamespace || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text FROM pg_default_acl d) q);
  zeilen := (SELECT coalesce(sum(s.n_tup_ins + s.n_tup_upd + s.n_tup_del), 0) FROM pg_stat_xact_all_tables s WHERE s.schemaname = 'public');

  -- 2) Stichtag für jede Karte mit Namen; ohne Karte NULL = nie. Spiegel: src/game/meister.ts MEISTER_SINCE
  EXECUTE format('CREATE FUNCTION public.meister_since(_realm text) RETURNS timestamptz LANGUAGE sql IMMUTABLE SET search_path TO %L AS %L', 'public',
    format($q$SELECT CASE WHEN coalesce(_realm, '') <> '' THEN timestamptz %L END$q$, to_char(t AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS') || '+00'));
  COMMENT ON FUNCTION public.meister_since(text) IS 'P2-B10: ab hier kostet das Meisterrecht (rank3) 2.400 statt 800 Mark; NULL ohne Karte. Spiegel: src/game/meister.ts MEISTER_SINCE.';
  FOR r IN SELECT q.rolname FROM pg_roles q WHERE q.rolname IN ('anon', 'authenticated', 'service_role', 'sandbox_exec') LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.meister_since(text) FROM %I', r.rolname);
  END LOOP;
  REVOKE ALL ON FUNCTION public.meister_since(text) FROM PUBLIC;
  GRANT EXECUTE ON FUNCTION public.meister_since(text) TO service_role;

  -- 3) Preis in purchase_guard (1 Stelle), Material aus dem bisherigen Preis in purchase_material (1 Ausdruck, 3-mal). CREATE OR REPLACE erhält Eigentümer, Rechte und Kommentar.
  EXECUTE replace(pg_get_functiondef(kauf), preis_alt, preis_neu);
  EXECUTE replace(pg_get_functiondef(material), stoff_alt, stoff_neu);

  -- 4) Nachprüfung: genau diese Fassungen, Eigenschaften und Rechte gleich, alles Übrige in public unverändert, keine Zeile geschrieben
  IF (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = kauf) IS DISTINCT FROM mit[i] OR (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = material) IS DISTINCT FROM '89d9b7213a9446ba978ea00f33655704'
    THEN RAISE EXCEPTION 'P2-B10: Funktion nicht wie vorgesehen. Nichts geändert'; END IF;
  IF public.meister_since('europe') IS DISTINCT FROM t OR public.meister_since('') IS NOT NULL OR public.meister_since(NULL) IS NOT NULL THEN RAISE EXCEPTION 'P2-B10: Schalter falsch. Nichts geändert'; END IF;
  IF has_function_privilege('anon', 'public.meister_since(text)', 'EXECUTE') OR has_function_privilege('authenticated', 'public.meister_since(text)', 'EXECUTE') THEN RAISE EXCEPTION 'P2-B10: Rechte von meister_since zu weit. Nichts geändert'; END IF;
  IF eigen IS DISTINCT FROM (SELECT string_agg(concat_ws('|', p.oid, p.proowner, p.prolang, p.prosecdef, p.provolatile, p.prorettype::regtype, p.proconfig, coalesce(p.proacl::text, '-'), pg_get_function_identity_arguments(p.oid), obj_description(p.oid, 'pg_proc')), E'\n' ORDER BY p.oid) FROM pg_proc p WHERE p.oid IN (kauf, material)) THEN RAISE EXCEPTION 'P2-B10: Eigenschaften oder Rechte haben sich verändert. Nichts geändert'; END IF;
  IF katalog IS DISTINCT FROM (SELECT md5(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C")) FROM (
      SELECT 'funktion ' || p.oid::regprocedure || ' ' || p.proowner || ' ' || md5(CASE WHEN p.prokind = 'a' THEN '' ELSE pg_get_functiondef(p.oid) END) || ' ' || coalesce(p.proacl::text, '-') AS z FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname NOT IN ('purchase_guard', 'purchase_material', 'meister_since')
      UNION ALL SELECT 'objekt ' || c.oid || ' ' || c.relname || ' ' || c.relkind::text || ' ' || c.relowner || ' ' || c.relrowsecurity || ' ' || c.relforcerowsecurity || ' ' || coalesce(c.relacl::text, '-') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'spalte ' || a.attrelid || ' ' || a.attnum || ' ' || a.attname || ' ' || a.atttypid || ' ' || a.attnotnull || ' ' || coalesce(a.attacl::text, '-') FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relnamespace = 'public'::regnamespace AND a.attnum > 0
      UNION ALL SELECT 'regel ' || k.oid || ' ' || pg_get_constraintdef(k.oid) FROM pg_constraint k WHERE k.connamespace = 'public'::regnamespace
      UNION ALL SELECT 'trigger ' || t.oid || ' ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'policy ' || p.oid || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'standardrecht ' || d.defaclrole || ' ' || d.defaclnamespace || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text FROM pg_default_acl d) q) THEN RAISE EXCEPTION 'P2-B10: ein fremdes Objekt hat sich verändert. Nichts geändert'; END IF;
  IF zeilen IS DISTINCT FROM (SELECT coalesce(sum(s.n_tup_ins + s.n_tup_upd + s.n_tup_del), 0) FROM pg_stat_xact_all_tables s WHERE s.schemaname = 'public') THEN RAISE EXCEPTION 'P2-B10: es wurden Zeilen geschrieben. Nichts geändert'; END IF;
  PERFORM set_config('search_path', pfad, true);
END $samenland_p2_b10$;
