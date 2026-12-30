-- Rücknahme der Migration 0234 (Stiftung mit Wachstum). NUR nach ausdrücklicher Freigabe durch Stephan. Setzt stift_open und stift_overview auf die
-- Fassungen aus 0165 zurück und entfernt den Schalter. Nur VOR T (2027-01-09 00:00 UTC) und zusammen mit
-- GELDPAKET_SINCE = null im Code; danach bricht sie ab, sobald es Dörfer mit Besitzer gibt.
DO $samenland_0234_ruecknahme$
DECLARE
  oeffnen CONSTANT text[] := ARRAY[
    $s$  -- neue Regel (0234, stift_neu): voll bezahlt genügt, der Bau muss noch nicht stehen
  IF NOT EXISTS (SELECT 1 FROM public.purchases x WHERE x.seed_id = _seed AND x.item = _bau || '1' AND x.created_at <= now())
     AND NOT (public.stift_neu(_seed) AND EXISTS (SELECT 1 FROM public.civic_stages c WHERE c.seed_id = _seed AND c.item = _bau || '1' AND c.funded_at IS NOT NULL)) THEN$s$, $s$  IF NOT EXISTS (SELECT 1 FROM public.purchases x WHERE x.seed_id = _seed AND x.item = _bau || '1' AND x.created_at <= now()) THEN$s$,
    $s$  p := (CASE WHEN public.stift_neu(_seed) THEN 7 ELSE 4 END) * coalesce(tax, 0);$s$, $s$  p := 4 * coalesce(tax, 0);$s$];
  uebersicht CONSTANT text[] := ARRAY[
    $s$    -- stiftbar: der Bau steht; nach der neuen Regel (0234, stift_neu) genügt voll bezahlt
    built := EXISTS (SELECT 1 FROM public.purchases x WHERE x.seed_id = _seed AND x.item = b || '1' AND x.created_at <= now())
      OR (public.stift_neu(_seed) AND EXISTS (SELECT 1 FROM public.civic_stages c WHERE c.seed_id = _seed AND c.item = b || '1' AND c.funded_at IS NOT NULL));$s$, $s$    built := EXISTS (SELECT 1 FROM public.purchases x WHERE x.seed_id = _seed AND x.item = b || '1' AND x.created_at <= now());$s$,
    $s$    ELSIF coalesce(tax, 0) < 1 THEN lock := 'tax';$s$, $s$    ELSIF 4 * coalesce(tax, 0) < 1 THEN lock := 'tax';$s$,
    $s$'price', (CASE WHEN public.stift_neu(_seed) THEN 7 ELSE 4 END) * coalesce(tax, 0), 'neu', public.stift_neu(_seed),$s$, $s$'price', 4 * coalesce(tax, 0),$s$];
  pfad CONSTANT text := current_setting('search_path');
  a text; b text; eigen text; katalog text; zeilen numeric; i integer; r record; fremd text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  PERFORM set_config('search_path', 'public', true);   -- die Fingerabdrücke hängen sonst vom Suchpfad der Sitzung ab; am Ende zurück

  -- 1) Ausgangszustand
  SELECT p.prosrc INTO a FROM pg_proc p WHERE p.oid = to_regprocedure('public.stift_open(uuid, text, integer)');
  SELECT p.prosrc INTO b FROM pg_proc p WHERE p.oid = to_regprocedure('public.stift_overview(uuid, integer)');
  IF md5(a) = '48cca9fa3134c2232ada32adc6a73062' AND md5(b) = '3c76cc46d640d5abcb887742ae0854a6' AND NOT (to_regprocedure('public.stift_neu(uuid)') IS NOT NULL OR to_regprocedure('public.stift_neu_since(text)') IS NOT NULL) THEN
    PERFORM set_config('search_path', pfad, true);
    RAISE NOTICE 'Rücknahme 0234: nicht eingespielt – nichts getan';
    RETURN;
  END IF;
  IF md5(a) IS DISTINCT FROM 'da101ef8797feaaaf5f1107a1811d630' OR md5(b) IS DISTINCT FROM 'a11d7afee8c3e005657d13df17beaab5' THEN RAISE EXCEPTION 'Rücknahme 0234: stift_open oder stift_overview fehlt oder weicht ab (%, %). Nichts geändert', coalesce(md5(a), 'fehlt'), coalesce(md5(b), 'fehlt'); END IF;
  IF NOT (to_regprocedure('public.stift_neu(uuid)') IS NOT NULL AND to_regprocedure('public.stift_neu_since(text)') IS NOT NULL) THEN RAISE EXCEPTION 'Rücknahme 0234: stift_neu oder stift_neu_since fehlt. Nichts geändert'; END IF;
  IF (SELECT btrim(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.stift_neu_since(text)')) IS DISTINCT FROM $s$SELECT CASE WHEN coalesce(_realm, '') <> '' THEN timestamptz '2027-01-09 00:00:00+00' END$s$ THEN RAISE EXCEPTION 'Rücknahme 0234: stift_neu_since nennt einen anderen Zeitpunkt. Nichts geändert'; END IF;
  IF clock_timestamp() >= timestamptz '2027-01-09 00:00:00+00' AND EXISTS (SELECT 1 FROM public.seeds WHERE user_id IS NOT NULL) THEN RAISE EXCEPTION 'Rücknahme 0234: Die neue Regel gilt schon. Nichts geändert'; END IF;
  eigen := (SELECT string_agg(concat_ws('|', p.oid, p.proowner, p.prolang, p.prosecdef, p.provolatile, p.proretset, p.prorettype::regtype, p.proconfig, coalesce(p.proacl::text, '-'), pg_get_function_identity_arguments(p.oid), obj_description(p.oid, 'pg_proc')), E'\n' ORDER BY p.proname) FROM pg_proc p WHERE p.oid IN (to_regprocedure('public.stift_open(uuid, text, integer)'), to_regprocedure('public.stift_overview(uuid, integer)')));
  katalog := (SELECT md5(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C")) FROM (
      SELECT 'funktion ' || p.oid::regprocedure || ' ' || p.proowner || ' ' || md5(CASE WHEN p.prokind = 'a' THEN '' ELSE pg_get_functiondef(p.oid) END) || ' ' || coalesce(p.proacl::text, '-') AS z FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname NOT IN ('stift_open', 'stift_overview', 'stift_neu_since', 'stift_neu')
      UNION ALL SELECT 'objekt ' || c.oid || ' ' || c.relname || ' ' || c.relkind::text || ' ' || c.relowner || ' ' || c.relrowsecurity || ' ' || c.relforcerowsecurity || ' ' || coalesce(c.relacl::text, '-') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'spalte ' || a.attrelid || ' ' || a.attnum || ' ' || a.attname || ' ' || a.atttypid || ' ' || a.attnotnull || ' ' || coalesce(a.attacl::text, '-') FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relnamespace = 'public'::regnamespace AND a.attnum > 0
      UNION ALL SELECT 'regel ' || k.oid || ' ' || pg_get_constraintdef(k.oid) FROM pg_constraint k WHERE k.connamespace = 'public'::regnamespace
      UNION ALL SELECT 'trigger ' || t.oid || ' ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'policy ' || p.oid || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'standardrecht ' || d.defaclrole || ' ' || d.defaclnamespace || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text FROM pg_default_acl d) q);
  zeilen := (SELECT coalesce(sum(s.n_tup_ins + s.n_tup_upd + s.n_tup_del), 0) FROM pg_stat_xact_all_tables s WHERE s.schemaname = 'public');

  -- 2) 2 Stellen in stift_open, 3 in stift_overview. CREATE OR REPLACE erhält Eigentümer, Rechte und Kommentar.
  FOR i IN 1 .. array_length(oeffnen, 1) / 2 LOOP a := replace(a, oeffnen[2 * i - 1], oeffnen[2 * i]); END LOOP;
  FOR i IN 1 .. array_length(uebersicht, 1) / 2 LOOP b := replace(b, uebersicht[2 * i - 1], uebersicht[2 * i]); END LOOP;
  EXECUTE format('CREATE OR REPLACE FUNCTION public.stift_open(_seed uuid, _bau text, _client integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO %L AS %L', 'public', a);
  EXECUTE format('CREATE OR REPLACE FUNCTION public.stift_overview(_seed uuid, _client integer) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO %L AS %L', 'public', b);
  DROP FUNCTION public.stift_neu(uuid);
  DROP FUNCTION public.stift_neu_since(text);

  -- 3) Nachprüfung: genau diese Fassungen, Eigenschaften und Rechte gleich, alles Übrige in public unverändert, keine Zeile geschrieben
  IF (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.stift_open(uuid, text, integer)')) IS DISTINCT FROM '48cca9fa3134c2232ada32adc6a73062' OR (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.stift_overview(uuid, integer)')) IS DISTINCT FROM '3c76cc46d640d5abcb887742ae0854a6' THEN
    RAISE EXCEPTION 'Rücknahme 0234: Funktionen nicht wie vorgesehen. Nichts geändert'; END IF;
  IF eigen IS DISTINCT FROM (SELECT string_agg(concat_ws('|', p.oid, p.proowner, p.prolang, p.prosecdef, p.provolatile, p.proretset, p.prorettype::regtype, p.proconfig, coalesce(p.proacl::text, '-'), pg_get_function_identity_arguments(p.oid), obj_description(p.oid, 'pg_proc')), E'\n' ORDER BY p.proname) FROM pg_proc p WHERE p.oid IN (to_regprocedure('public.stift_open(uuid, text, integer)'), to_regprocedure('public.stift_overview(uuid, integer)'))) THEN RAISE EXCEPTION 'Rücknahme 0234: Eigenschaften oder Rechte haben sich verändert. Nichts geändert'; END IF;
  IF katalog IS DISTINCT FROM (SELECT md5(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C")) FROM (
      SELECT 'funktion ' || p.oid::regprocedure || ' ' || p.proowner || ' ' || md5(CASE WHEN p.prokind = 'a' THEN '' ELSE pg_get_functiondef(p.oid) END) || ' ' || coalesce(p.proacl::text, '-') AS z FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname NOT IN ('stift_open', 'stift_overview', 'stift_neu_since', 'stift_neu')
      UNION ALL SELECT 'objekt ' || c.oid || ' ' || c.relname || ' ' || c.relkind::text || ' ' || c.relowner || ' ' || c.relrowsecurity || ' ' || c.relforcerowsecurity || ' ' || coalesce(c.relacl::text, '-') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'spalte ' || a.attrelid || ' ' || a.attnum || ' ' || a.attname || ' ' || a.atttypid || ' ' || a.attnotnull || ' ' || coalesce(a.attacl::text, '-') FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relnamespace = 'public'::regnamespace AND a.attnum > 0
      UNION ALL SELECT 'regel ' || k.oid || ' ' || pg_get_constraintdef(k.oid) FROM pg_constraint k WHERE k.connamespace = 'public'::regnamespace
      UNION ALL SELECT 'trigger ' || t.oid || ' ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'policy ' || p.oid || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'standardrecht ' || d.defaclrole || ' ' || d.defaclnamespace || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text FROM pg_default_acl d) q) THEN RAISE EXCEPTION 'Rücknahme 0234: ein anderes Objekt oder Recht in public hat sich verändert. Nichts geändert'; END IF;
  IF zeilen IS DISTINCT FROM (SELECT coalesce(sum(s.n_tup_ins + s.n_tup_upd + s.n_tup_del), 0) FROM pg_stat_xact_all_tables s WHERE s.schemaname = 'public') THEN RAISE EXCEPTION 'Rücknahme 0234: es wurden Zeilen geschrieben. Nichts geändert'; END IF;
  PERFORM set_config('search_path', pfad, true);
END $samenland_0234_ruecknahme$;
