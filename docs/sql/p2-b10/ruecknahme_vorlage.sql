-- Rücknahme von P2-B10 (Preis des Meisterrechts). NUR nach ausdrücklicher Freigabe durch Stephan, als eigene Migration und zusammen mit
-- MEISTER_SINCE = null im Code. Nur VOR T; danach bricht sie ab, sobald es Dörfer mit Besitzer gibt.
DO $samenland_p2_b10_ruecknahme$
DECLARE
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
  k text; m text; i integer; eigen text; katalog text; zeilen numeric; t timestamptz;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  PERFORM set_config('search_path', 'public', true);   -- die Fingerabdrücke hängen sonst vom Suchpfad der Sitzung ab; am Ende zurück

  -- 1) Ausgangszustand
  SELECT p.prosrc INTO k FROM pg_proc p WHERE p.oid = kauf;
  SELECT p.prosrc INTO m FROM pg_proc p WHERE p.oid = material;
  IF md5(k) = ANY (ohne) AND md5(m) = '6a4af51f841db4212a46473300a5fd9d' AND to_regprocedure('public.meister_since(text)') IS NULL THEN
    PERFORM set_config('search_path', pfad, true);
    RAISE NOTICE 'P2-B10 Rücknahme: nicht eingespielt – nichts getan'; RETURN;
  END IF;
  i := array_position(mit, md5(k));
  IF i IS NULL OR md5(m) IS DISTINCT FROM '89d9b7213a9446ba978ea00f33655704' OR to_regprocedure('public.meister_since(text)') IS NULL THEN
    RAISE EXCEPTION 'P2-B10 Rücknahme: purchase_guard, purchase_material oder meister_since fehlt oder weicht ab. Nichts geändert'; END IF;
  t := public.meister_since('europe');
  IF clock_timestamp() >= t AND EXISTS (SELECT 1 FROM public.seeds WHERE user_id IS NOT NULL) THEN
    RAISE EXCEPTION 'P2-B10 Rücknahme: Der Stichtag ist vorbei, der Preis gilt schon. Nichts geändert'; END IF;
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

  -- 2) Beide Funktionen auf den Stand davor, dann der Schalter weg. CREATE OR REPLACE erhält Eigentümer, Rechte und Kommentar.
  EXECUTE replace(pg_get_functiondef(kauf), preis_neu, preis_alt);
  EXECUTE replace(pg_get_functiondef(material), stoff_neu, stoff_alt);
  DROP FUNCTION public.meister_since(text);

  -- 3) Nachprüfung: genau diese Fassungen, Eigenschaften und Rechte gleich, alles Übrige in public unverändert, keine Zeile geschrieben
  IF (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = kauf) IS DISTINCT FROM ohne[i] OR (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = material) IS DISTINCT FROM '6a4af51f841db4212a46473300a5fd9d'
    THEN RAISE EXCEPTION 'P2-B10 Rücknahme: Funktion nicht wie vorgesehen. Nichts geändert'; END IF;
  IF eigen IS DISTINCT FROM (SELECT string_agg(concat_ws('|', p.oid, p.proowner, p.prolang, p.prosecdef, p.provolatile, p.prorettype::regtype, p.proconfig, coalesce(p.proacl::text, '-'), pg_get_function_identity_arguments(p.oid), obj_description(p.oid, 'pg_proc')), E'\n' ORDER BY p.oid) FROM pg_proc p WHERE p.oid IN (kauf, material)) THEN RAISE EXCEPTION 'P2-B10 Rücknahme: Eigenschaften oder Rechte haben sich verändert. Nichts geändert'; END IF;
  IF katalog IS DISTINCT FROM (SELECT md5(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C")) FROM (
      SELECT 'funktion ' || p.oid::regprocedure || ' ' || p.proowner || ' ' || md5(CASE WHEN p.prokind = 'a' THEN '' ELSE pg_get_functiondef(p.oid) END) || ' ' || coalesce(p.proacl::text, '-') AS z FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname NOT IN ('purchase_guard', 'purchase_material', 'meister_since')
      UNION ALL SELECT 'objekt ' || c.oid || ' ' || c.relname || ' ' || c.relkind::text || ' ' || c.relowner || ' ' || c.relrowsecurity || ' ' || c.relforcerowsecurity || ' ' || coalesce(c.relacl::text, '-') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'spalte ' || a.attrelid || ' ' || a.attnum || ' ' || a.attname || ' ' || a.atttypid || ' ' || a.attnotnull || ' ' || coalesce(a.attacl::text, '-') FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relnamespace = 'public'::regnamespace AND a.attnum > 0
      UNION ALL SELECT 'regel ' || k.oid || ' ' || pg_get_constraintdef(k.oid) FROM pg_constraint k WHERE k.connamespace = 'public'::regnamespace
      UNION ALL SELECT 'trigger ' || t.oid || ' ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'policy ' || p.oid || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'standardrecht ' || d.defaclrole || ' ' || d.defaclnamespace || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text FROM pg_default_acl d) q) THEN RAISE EXCEPTION 'P2-B10 Rücknahme: ein fremdes Objekt hat sich verändert. Nichts geändert'; END IF;
  IF zeilen IS DISTINCT FROM (SELECT coalesce(sum(s.n_tup_ins + s.n_tup_upd + s.n_tup_del), 0) FROM pg_stat_xact_all_tables s WHERE s.schemaname = 'public') THEN RAISE EXCEPTION 'P2-B10 Rücknahme: es wurden Zeilen geschrieben. Nichts geändert'; END IF;
  PERFORM set_config('search_path', pfad, true);
END $samenland_p2_b10_ruecknahme$;
