-- Migration 0221 (FT4 E1) – 03 RÜCKNAHME. VORLAGE für eine eigene Migration mit eigener Freigabe, NICHT eingespielt.
-- Entfernt genau die beiden Funktionen aus 0221, ohne CASCADE, und nur wenn
--   * beide vorhanden sind und ihr Fingerabdruck samt Rechten exakt stimmt,
--   * keine Zeile in versorgung_tage eine Zulassung trägt,
--   * keine Karte einen Stichtag hat. Die Liste gekoppelter Karten steht im Code (kopplung.ts) und ist hier nicht sichtbar; gekoppelt
--     rechnet eine Karte aber erst ab ihrem Stichtag. Deshalb sperrt jeder Stichtag, auch ein künftiger.
-- Vorher muss die veröffentlichte Anwendung ohne gekoppelte Karte laufen (docs/ft4-e1-migration.md, Abschnitt 5).
-- Sind beide Funktionen schon weg, geschieht nichts. Prüfen davor und danach: 04_ruecknahme_pruefung.sql.
DO $ruecknahme_0221$
DECLARE
  soll CONSTANT text := 'fc6d57bcf4ef09a0d3ede062789f6f52';
  pfad CONSTANT text := current_setting('search_path');
  ist text; n bigint; katalog text; zeilen numeric;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  PERFORM set_config('search_path', 'public', true);
  SELECT n0.t INTO ist FROM (SELECT string_agg(concat_ws('|', p.proname, pg_get_function_identity_arguments(p.oid), pg_get_function_result(p.oid), l.lanname, p.prosecdef, p.provolatile, p.proretset, p.proconfig, md5(p.prosrc),
        (SELECT string_agg(CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.privilege_type || ' ' || a.is_grantable, ',' ORDER BY a.grantee, a.privilege_type) FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE a.grantee <> p.proowner)), E'\n' ORDER BY p.proname, p.oid)
      AS t FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('dorftag_book', 'zuzug_staende')) n0;
  IF ist IS NULL THEN
    PERFORM set_config('search_path', pfad, true);
    RAISE NOTICE 'Rücknahme 0221: Funktionen nicht vorhanden – nichts getan';
    RETURN;
  END IF;
  IF md5(ist) <> soll THEN RAISE EXCEPTION 'Rücknahme 0221: Funktionen oder Rechte weichen ab (% statt %). Nichts geändert', md5(ist), soll; END IF;
  -- wartet laufende Buchungen ab und lässt bis zum Ende keine neue zu: sonst käme zwischen Prüfung und Entfernen noch eine Zulassung dazu
  LOCK TABLE public.versorgung_tage IN SHARE ROW EXCLUSIVE MODE;
  SELECT count(*) INTO n FROM public.versorgung_tage t WHERE t.beleg ? 'zuzug';
  IF n > 0 THEN RAISE EXCEPTION 'Rücknahme 0221: % gespeicherte Zulassungen. Nichts geändert', n; END IF;
  IF (SELECT btrim(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.versorgung_since(text)')) IS DISTINCT FROM 'SELECT NULL::timestamptz' THEN
    RAISE EXCEPTION 'Rücknahme 0221: eine Karte hat einen Stichtag. Nichts geändert';
  END IF;
  katalog := (SELECT md5(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C")) FROM (
      SELECT 'funktion ' || p.oid::regprocedure || ' ' || p.proowner || ' ' || md5(CASE WHEN p.prokind = 'a' THEN '' ELSE pg_get_functiondef(p.oid) END) || ' ' || coalesce(p.proacl::text, '-') AS z FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname NOT IN ('dorftag_book', 'zuzug_staende')
      UNION ALL SELECT 'objekt ' || c.oid || ' ' || c.relname || ' ' || c.relkind::text || ' ' || c.relowner || ' ' || c.relrowsecurity || ' ' || c.relforcerowsecurity || ' ' || coalesce(c.relacl::text, '-') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'spalte ' || a.attrelid || ' ' || a.attnum || ' ' || a.attname || ' ' || a.atttypid || ' ' || a.attnotnull || ' ' || coalesce(a.attacl::text, '-') FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relnamespace = 'public'::regnamespace AND a.attnum > 0
      UNION ALL SELECT 'regel ' || k.oid || ' ' || pg_get_constraintdef(k.oid) FROM pg_constraint k WHERE k.connamespace = 'public'::regnamespace
      UNION ALL SELECT 'trigger ' || t.oid || ' ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'policy ' || p.oid || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'standardrecht ' || d.defaclrole || ' ' || d.defaclnamespace || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text FROM pg_default_acl d) q);
  zeilen := (SELECT coalesce(sum(s.n_tup_ins + s.n_tup_upd + s.n_tup_del), 0) FROM pg_stat_xact_all_tables s WHERE s.schemaname = 'public');
  DROP FUNCTION public.dorftag_book(uuid, jsonb, jsonb, bigint, integer) RESTRICT;
  DROP FUNCTION public.zuzug_staende(text) RESTRICT;
  IF katalog IS DISTINCT FROM (SELECT md5(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C")) FROM (
      SELECT 'funktion ' || p.oid::regprocedure || ' ' || p.proowner || ' ' || md5(CASE WHEN p.prokind = 'a' THEN '' ELSE pg_get_functiondef(p.oid) END) || ' ' || coalesce(p.proacl::text, '-') AS z FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname NOT IN ('dorftag_book', 'zuzug_staende')
      UNION ALL SELECT 'objekt ' || c.oid || ' ' || c.relname || ' ' || c.relkind::text || ' ' || c.relowner || ' ' || c.relrowsecurity || ' ' || c.relforcerowsecurity || ' ' || coalesce(c.relacl::text, '-') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'spalte ' || a.attrelid || ' ' || a.attnum || ' ' || a.attname || ' ' || a.atttypid || ' ' || a.attnotnull || ' ' || coalesce(a.attacl::text, '-') FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relnamespace = 'public'::regnamespace AND a.attnum > 0
      UNION ALL SELECT 'regel ' || k.oid || ' ' || pg_get_constraintdef(k.oid) FROM pg_constraint k WHERE k.connamespace = 'public'::regnamespace
      UNION ALL SELECT 'trigger ' || t.oid || ' ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'policy ' || p.oid || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'standardrecht ' || d.defaclrole || ' ' || d.defaclnamespace || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text FROM pg_default_acl d) q) THEN
    RAISE EXCEPTION 'Rücknahme 0221: ein anderes Objekt oder Recht in public hat sich verändert. Nichts geändert';
  END IF;
  IF zeilen IS DISTINCT FROM (SELECT coalesce(sum(s.n_tup_ins + s.n_tup_upd + s.n_tup_del), 0) FROM pg_stat_xact_all_tables s WHERE s.schemaname = 'public') THEN RAISE EXCEPTION 'Rücknahme 0221: Zeilen in public geschrieben. Nichts geändert'; END IF;
  PERFORM set_config('search_path', pfad, true);
END $ruecknahme_0221$;
