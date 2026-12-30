-- Rücknahme der Migration 0235 (größere Truhe). NUR nach ausdrücklicher Freigabe durch Stephan, als eigene Migration und zusammen mit
-- TRUHE_FAKTOR = 1 im Code. Nur VOR T (2027-01-09 00:00 UTC); danach bricht sie ab, sobald es Dörfer mit Besitzer gibt.
DO $samenland_0235_ruecknahme$
DECLARE
  von CONSTANT text := $s$      cap := CASE WHEN c4 <= e.t THEN 25000 WHEN c3 <= e.t THEN 10000 WHEN c2 <= e.t THEN 4000 ELSE 1200 END
        * CASE WHEN e.t >= timestamptz '2027-01-09 00:00:00+00' THEN 5 ELSE 2 END / 2;   -- 0235: ab dem Geldpaket fasst die Truhe das 2,5-fache (geldpaket.ts truheFaktor)$s$;
  nach CONSTANT text := $s$      cap := CASE WHEN c4 <= e.t THEN 25000 WHEN c3 <= e.t THEN 10000 WHEN c2 <= e.t THEN 4000 ELSE 1200 END;$s$;
  t CONSTANT timestamptz := timestamptz '2027-01-09 00:00:00+00';
  pfad CONSTANT text := current_setting('search_path');
  a text; eigen text; katalog text; zeilen numeric;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  PERFORM set_config('search_path', 'public', true);   -- die Fingerabdrücke hängen sonst vom Suchpfad der Sitzung ab; am Ende zurück

  -- 1) Ausgangszustand
  SELECT p.prosrc INTO a FROM pg_proc p WHERE p.oid = to_regprocedure('public.village_balance_walk(uuid, timestamptz, timestamptz)');
  IF md5(a) = 'bf1c4332f8a48d0220786f9aa0e54426' THEN
    PERFORM set_config('search_path', pfad, true);
    RAISE NOTICE 'Rücknahme 0235: nicht eingespielt – nichts getan';
    RETURN;
  END IF;
  IF md5(a) IS DISTINCT FROM 'cb3ca7a631a1d4d299c4b6e8c1287f19' THEN RAISE EXCEPTION 'Rücknahme 0235: village_balance_walk fehlt oder weicht ab (%). Nichts geändert', md5(a); END IF;
  IF clock_timestamp() >= t AND EXISTS (SELECT 1 FROM public.seeds WHERE user_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Rücknahme 0235: Die größere Truhe gilt schon, Kassenstände würden sinken. Nichts geändert'; END IF;
  eigen := (SELECT concat_ws('|', p.oid, p.proowner, p.prolang, p.prosecdef, p.provolatile, p.prorettype::regtype, p.proconfig, coalesce(p.proacl::text, '-'), pg_get_function_identity_arguments(p.oid), obj_description(p.oid, 'pg_proc')) FROM pg_proc p WHERE p.oid = to_regprocedure('public.village_balance_walk(uuid, timestamptz, timestamptz)'));
  katalog := (SELECT md5(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C")) FROM (
      SELECT 'funktion ' || p.oid::regprocedure || ' ' || p.proowner || ' ' || md5(CASE WHEN p.prokind = 'a' THEN '' ELSE pg_get_functiondef(p.oid) END) || ' ' || coalesce(p.proacl::text, '-') AS z FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname <> 'village_balance_walk'
      UNION ALL SELECT 'objekt ' || c.oid || ' ' || c.relname || ' ' || c.relkind::text || ' ' || c.relowner || ' ' || c.relrowsecurity || ' ' || c.relforcerowsecurity || ' ' || coalesce(c.relacl::text, '-') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'spalte ' || a.attrelid || ' ' || a.attnum || ' ' || a.attname || ' ' || a.atttypid || ' ' || a.attnotnull || ' ' || coalesce(a.attacl::text, '-') FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relnamespace = 'public'::regnamespace AND a.attnum > 0
      UNION ALL SELECT 'regel ' || k.oid || ' ' || pg_get_constraintdef(k.oid) FROM pg_constraint k WHERE k.connamespace = 'public'::regnamespace
      UNION ALL SELECT 'trigger ' || t.oid || ' ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'policy ' || p.oid || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'standardrecht ' || d.defaclrole || ' ' || d.defaclnamespace || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text FROM pg_default_acl d) q);
  zeilen := (SELECT coalesce(sum(s.n_tup_ins + s.n_tup_upd + s.n_tup_del), 0) FROM pg_stat_xact_all_tables s WHERE s.schemaname = 'public');

  -- 2) Eine Stelle. CREATE OR REPLACE erhält Eigentümer, Rechte und Kommentar.
  a := replace(a, von, nach);
  EXECUTE format('CREATE OR REPLACE FUNCTION public.village_balance_walk(_seed uuid, _since timestamptz, _at timestamptz) RETURNS integer LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO %L AS %L', 'public', a);

  -- 3) Nachprüfung: genau diese Fassung, Eigenschaften und Rechte gleich, alles Übrige in public unverändert, keine Zeile geschrieben
  IF (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.village_balance_walk(uuid, timestamptz, timestamptz)')) IS DISTINCT FROM 'bf1c4332f8a48d0220786f9aa0e54426' THEN RAISE EXCEPTION 'Rücknahme 0235: Funktion nicht wie vorgesehen. Nichts geändert'; END IF;
  IF eigen IS DISTINCT FROM (SELECT concat_ws('|', p.oid, p.proowner, p.prolang, p.prosecdef, p.provolatile, p.prorettype::regtype, p.proconfig, coalesce(p.proacl::text, '-'), pg_get_function_identity_arguments(p.oid), obj_description(p.oid, 'pg_proc')) FROM pg_proc p WHERE p.oid = to_regprocedure('public.village_balance_walk(uuid, timestamptz, timestamptz)')) THEN RAISE EXCEPTION 'Rücknahme 0235: Eigenschaften oder Rechte verändert. Nichts geändert'; END IF;
  IF katalog IS DISTINCT FROM (SELECT md5(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C")) FROM (
      SELECT 'funktion ' || p.oid::regprocedure || ' ' || p.proowner || ' ' || md5(CASE WHEN p.prokind = 'a' THEN '' ELSE pg_get_functiondef(p.oid) END) || ' ' || coalesce(p.proacl::text, '-') AS z FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname <> 'village_balance_walk'
      UNION ALL SELECT 'objekt ' || c.oid || ' ' || c.relname || ' ' || c.relkind::text || ' ' || c.relowner || ' ' || c.relrowsecurity || ' ' || c.relforcerowsecurity || ' ' || coalesce(c.relacl::text, '-') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'spalte ' || a.attrelid || ' ' || a.attnum || ' ' || a.attname || ' ' || a.atttypid || ' ' || a.attnotnull || ' ' || coalesce(a.attacl::text, '-') FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relnamespace = 'public'::regnamespace AND a.attnum > 0
      UNION ALL SELECT 'regel ' || k.oid || ' ' || pg_get_constraintdef(k.oid) FROM pg_constraint k WHERE k.connamespace = 'public'::regnamespace
      UNION ALL SELECT 'trigger ' || t.oid || ' ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'policy ' || p.oid || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'standardrecht ' || d.defaclrole || ' ' || d.defaclnamespace || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text FROM pg_default_acl d) q) THEN RAISE EXCEPTION 'Rücknahme 0235: ein fremdes Objekt hat sich verändert. Nichts geändert'; END IF;
  IF zeilen IS DISTINCT FROM (SELECT coalesce(sum(s.n_tup_ins + s.n_tup_upd + s.n_tup_del), 0) FROM pg_stat_xact_all_tables s WHERE s.schemaname = 'public') THEN RAISE EXCEPTION 'Rücknahme 0235: es wurden Zeilen geschrieben. Nichts geändert'; END IF;
  PERFORM set_config('search_path', pfad, true);
END $samenland_0235_ruecknahme$;
