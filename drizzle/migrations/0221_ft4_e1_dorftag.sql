-- Migration 0221: FT4 E1 – Dorftag gekoppelter Dörfer lesen und buchen (Auftrag Stephan 25.12.2026; docs/ft4-e1-migration.md).
-- EINE Anweisung (ein DO-Block). Vorbereitet, NICHT eingespielt, bis Stephan es ausdrücklich freigibt. Achtung: Was auf main im
-- Journal steht, läuft beim nächsten Lauf des Workers mit (docs/lovable-datenbankmigrationen.md). Liegt beim Einspielen schon eine
-- andere 0221 auf main, wird DIESE Datei umnummeriert (nächste freie Nummer, späteres `when`), Inhalt sonst unverändert.
--
-- Wirkung: legt genau zwei Funktionen an, beide nur für service_role. Keine Tabelle, keine Spalte, keine Zeile, kein Stichtag,
-- keine bestehende Funktion und kein bestehendes Recht.
--   zuzug_staende(text)   je Dorf einer Karte: letzter gebuchter Versorgungstag und Zulassungen. Kein Vorrat, kein Mangel.
--   dorftag_book(…)       bucht genau einen Dorftag, Zuzug, Versorgung und Steuer in einer Transaktion. Sie ruft versorgung_book (0215) und
--                         tax_receipts_book (0189) unverändert auf. Scheitert die Steuer, ist auch die Versorgung nicht gebucht.
-- Kein veröffentlichter Code ruft sie auf. Solange versorgung_since NULL liefert, bucht dorftag_book nichts (Status „aus“).
-- Die Namen beginnen absichtlich nicht mit „versorgung_“: 0215 erkennt seinen Stand an genau diesen Funktionen.
--
-- Zustände: beide fehlen und alle Voraussetzungen passen -> angelegt; genau diese beiden vorhanden -> nichts getan, Hinweis;
-- alles andere (nur eine, abweichende Fassung oder Rechte, veränderte Voraussetzung, Stichtag oder Versorgungstage) -> Abbruch ohne Änderung.
-- Nachprüfung: Fingerabdruck und wirksame Rechte der neuen Funktionen, alle übrigen Objekte und Rechte in public gleich, keine Zeile geschrieben.
-- Prüfpaket: docs/sql/0221/ (Vorher, Nachher, Rücknahme). Tests: src/lib/ft4-e1-migration.pg.test.ts.
-- Eine DO-Anweisung ist unteilbar. Kein EXCEPTION-Teil. Diese Datei NICHT teilen, keine Trennmarke einfügen.
DO $samenland_0221_atomar$
DECLARE
  soll CONSTANT text := 'fc6d57bcf4ef09a0d3ede062789f6f52';
  pfad CONSTANT text := current_setting('search_path');
  ist text; befund text; fremd text; katalog text; zeilen numeric; integ text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  PERFORM set_config('search_path', 'public', true);   -- die Fingerabdrücke hängen sonst vom Suchpfad der Sitzung ab; am Ende zurück

  -- 1) Schon eingespielt? Ganz oder gar nicht.
  SELECT n.t INTO ist FROM (SELECT string_agg(concat_ws('|', p.proname, pg_get_function_identity_arguments(p.oid), pg_get_function_result(p.oid), l.lanname, p.prosecdef, p.provolatile, p.proretset, p.proconfig, md5(p.prosrc),
        (SELECT string_agg(CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.privilege_type || ' ' || a.is_grantable, ',' ORDER BY a.grantee, a.privilege_type) FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE a.grantee <> p.proowner)), E'\n' ORDER BY p.proname, p.oid)
      AS t FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('dorftag_book', 'zuzug_staende')) n;
  IF ist IS NOT NULL THEN
    IF md5(ist) = soll THEN
      PERFORM set_config('search_path', pfad, true);
      RAISE NOTICE '0221: bereits eingespielt – nichts getan';
      RETURN;
    END IF;
    RAISE EXCEPTION '0221: dorftag_book oder zuzug_staende ist schon vorhanden und weicht ab (% statt %). Nichts geändert', md5(ist), soll;
  END IF;

  -- 2) Voraussetzungen. Dieselbe Abfrage wie docs/sql/0221/01_vorher.sql.
  SELECT string_agg(v.pruefung || ': ' || coalesce(v.ist, 'fehlt') || ' statt ' || v.soll, '; ' ORDER BY v.pruefung) INTO befund FROM (
  SELECT * FROM (VALUES
    ('Versorgung: Tabelle, Funktionen, Rechte (0215)', (SELECT md5(coalesce(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C"), '')) FROM (
      SELECT 'spalte ' || a.attname || ' ' || format_type(a.atttypid, a.atttypmod) || ' ' || a.attnotnull || ' ' || coalesce(pg_get_expr(d.adbin, d.adrelid), '-') AS z
        FROM pg_attribute a LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
       WHERE a.attrelid = to_regclass('public.versorgung_tage') AND a.attnum > 0 AND NOT a.attisdropped
      UNION ALL SELECT 'regel ' || k.conname || ' ' || pg_get_constraintdef(k.oid) || ' ' || k.convalidated
        FROM pg_constraint k WHERE k.conrelid = to_regclass('public.versorgung_tage') AND k.contype <> 'n' AND k.contype <> 't'
      UNION ALL SELECT 'index ' || pg_get_indexdef(i.indexrelid) FROM pg_index i WHERE i.indrelid = to_regclass('public.versorgung_tage')
      UNION ALL SELECT 'trigger ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t WHERE t.tgrelid = to_regclass('public.versorgung_tage') AND NOT t.tgisinternal
      UNION ALL SELECT 'zeilenschutz ' || c.relrowsecurity FROM pg_class c WHERE c.oid = to_regclass('public.versorgung_tage')
      UNION ALL SELECT 'policy ' || p.polname || ' ' || p.polcmd::text || ' ' || (SELECT string_agg(r.rolname, ',' ORDER BY r.rolname) FROM pg_roles r WHERE r.oid = ANY (p.polroles)) || ' ' || pg_get_expr(p.polqual, p.polrelid)
        FROM pg_policy p WHERE p.polrelid = to_regclass('public.versorgung_tage')
      UNION ALL SELECT 'tabellenrecht ' || CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.privilege_type || ' ' || a.is_grantable
        FROM pg_class c, aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a WHERE c.oid = to_regclass('public.versorgung_tage') AND a.grantee <> c.relowner
         AND NOT (a.grantee <> 0 AND pg_get_userbyid(a.grantee) = 'supabase_read_only_user' AND a.privilege_type = 'SELECT' AND NOT a.is_grantable)
      UNION ALL SELECT 'standardrecht sandbox_exec ' || a.privilege_type FROM pg_class c JOIN pg_default_acl d ON d.defaclrole = c.relowner AND d.defaclobjtype = 'r' AND d.defaclnamespace IN (0, c.relnamespace), aclexplode(d.defaclacl) a
       WHERE c.oid = to_regclass('public.versorgung_tage') AND a.grantee <> 0 AND pg_get_userbyid(a.grantee) = 'sandbox_exec'
      UNION ALL SELECT 'spaltenrecht ' || s.attname || ' ' || CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.privilege_type
        FROM pg_attribute s, aclexplode(s.attacl) a WHERE s.attrelid = to_regclass('public.versorgung_tage') AND s.attacl IS NOT NULL
      UNION ALL SELECT 'funktionsrecht ' || p.oid::regprocedure || ' ' || CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.is_grantable
        FROM pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE 'versorgung\_%' AND a.grantee <> p.proowner
      UNION ALL SELECT 'funktion ' || p.oid::regprocedure || ' ' || pg_get_function_result(p.oid) || ' ' || p.prosecdef || ' ' || p.provolatile::text || ' ' || coalesce(array_to_string(p.proconfig, ','), '-')
          || ' ' || CASE WHEN p.proname = 'versorgung_since' THEN 'schalter' ELSE md5(p.prosrc) END
        FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE 'versorgung\_%') q), 'cd44866e6d2bb937f376916262f49fc8'),
    ('versorgungsstand (0219)', (SELECT md5(z.t) FROM (SELECT string_agg(concat_ws('|', pg_get_function_identity_arguments(p.oid), pg_get_function_result(p.oid), l.lanname, p.prosecdef, p.provolatile, p.proretset, p.proconfig, md5(p.prosrc),
        (SELECT string_agg(CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.privilege_type || ' ' || a.is_grantable, ',' ORDER BY a.grantee, a.privilege_type) FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE a.grantee <> p.proowner)), E'\n')
      AS t FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'versorgungsstand') z), '190c86ad799c5503b5fb9c8e6dd85716'),
    ('Stichtag je Karte', (SELECT CASE WHEN btrim(p.prosrc) = 'SELECT NULL::timestamptz' THEN 'keiner' ELSE btrim(p.prosrc) END FROM pg_proc p WHERE p.oid = to_regprocedure('public.versorgung_since(text)')), 'keiner'),
    ('tax_receipts: Spalten, Regeln, Wächter', (SELECT md5(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C")) FROM (
      SELECT 'spalte ' || a.attname || ' ' || format_type(a.atttypid, a.atttypmod) || ' ' || a.attnotnull || ' ' || coalesce(pg_get_expr(d.adbin, d.adrelid), '-') AS z
        FROM pg_attribute a LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum WHERE a.attrelid = to_regclass('public.tax_receipts') AND a.attnum > 0 AND NOT a.attisdropped
      UNION ALL SELECT 'regel ' || k.conname || ' ' || pg_get_constraintdef(k.oid) || ' ' || k.convalidated FROM pg_constraint k WHERE k.conrelid = to_regclass('public.tax_receipts') AND k.contype NOT IN ('n', 't')
      UNION ALL SELECT 'trigger ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t WHERE t.tgrelid = to_regclass('public.tax_receipts') AND NOT t.tgisinternal
      UNION ALL SELECT 'zeilenschutz ' || c.relrowsecurity FROM pg_class c WHERE c.oid = to_regclass('public.tax_receipts')) q), '793a27114703a42388c6fa0747a64ed7'),
    ('seeds: gelesene Spalten', (SELECT string_agg(a.attname || ' ' || format_type(a.atttypid, a.atttypmod) || ' ' || a.attnotnull, ', ' ORDER BY a.attname) FROM pg_attribute a
      WHERE a.attrelid = to_regclass('public.seeds') AND a.attname IN ('id', 'realm', 'created_at') AND NOT a.attisdropped), 'created_at timestamp with time zone true, id uuid true, realm text true'),
    ('ein Eigentümer für alle Tabellen und Buchungen', (SELECT CASE WHEN count(*) = 5 AND count(DISTINCT o.e) = 1 THEN 'ja' ELSE 'nein: ' || string_agg(o.n || ' ' || pg_get_userbyid(o.e), ', ' ORDER BY o.n) END FROM (
      SELECT c.relname::text AS n, c.relowner AS e FROM pg_class c WHERE c.oid IN (to_regclass('public.versorgung_tage'), to_regclass('public.tax_receipts'), to_regclass('public.seeds'))
      UNION ALL SELECT p.proname, p.proowner FROM pg_proc p WHERE p.oid IN (to_regprocedure('public.versorgung_book(uuid,jsonb,bigint,integer)'), to_regprocedure('public.tax_receipts_book(uuid,jsonb,bigint)'))) o), 'ja'),
    ('tax_receipts_book', (SELECT concat_ws('|', p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', pg_get_function_result(p.oid), l.lanname, p.prosecdef, p.provolatile, p.proretset, array_to_string(p.proconfig, ','), md5(p.prosrc),
        concat(has_function_privilege('anon', p.oid, 'EXECUTE')::integer, has_function_privilege('authenticated', p.oid, 'EXECUTE')::integer, has_function_privilege('service_role', p.oid, 'EXECUTE')::integer),
        (SELECT count(*) FROM pg_proc o WHERE o.pronamespace = p.pronamespace AND o.proname = p.proname)) FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang WHERE p.oid = to_regprocedure('public.tax_receipts_book(uuid,jsonb,bigint)')), 'tax_receipts_book(_seed uuid, _rows jsonb, _world_rev bigint)|jsonb|plpgsql|t|v|f|search_path=public|c4e2e82bbe7889e0c0c7b56d3c8e0e30|001|1'),
    ('tax_receipts_sync_guard', (SELECT concat_ws('|', p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', pg_get_function_result(p.oid), l.lanname, p.prosecdef, p.provolatile, p.proretset, array_to_string(p.proconfig, ','), md5(p.prosrc),
        concat(has_function_privilege('anon', p.oid, 'EXECUTE')::integer, has_function_privilege('authenticated', p.oid, 'EXECUTE')::integer, has_function_privilege('service_role', p.oid, 'EXECUTE')::integer),
        (SELECT count(*) FROM pg_proc o WHERE o.pronamespace = p.pronamespace AND o.proname = p.proname)) FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang WHERE p.oid = to_regprocedure('public.tax_receipts_sync_guard()')), 'tax_receipts_sync_guard()|trigger|plpgsql|t|v|f|search_path=public|51a91a4a871641004c94d123642153d3|000|1'),
    ('economy_world_check', (SELECT concat_ws('|', p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', pg_get_function_result(p.oid), l.lanname, p.prosecdef, p.provolatile, p.proretset, array_to_string(p.proconfig, ','), md5(p.prosrc),
        concat(has_function_privilege('anon', p.oid, 'EXECUTE')::integer, has_function_privilege('authenticated', p.oid, 'EXECUTE')::integer, has_function_privilege('service_role', p.oid, 'EXECUTE')::integer),
        (SELECT count(*) FROM pg_proc o WHERE o.pronamespace = p.pronamespace AND o.proname = p.proname)) FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang WHERE p.oid = to_regprocedure('public.economy_world_check(uuid,bigint)')), 'economy_world_check(_seed uuid, _world_rev bigint)|void|plpgsql|t|v|f|search_path=public|972e258febf330f5c8796489a0e4a1b2|000|1'),
    ('wedding_lock_key', (SELECT concat_ws('|', p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', pg_get_function_result(p.oid), l.lanname, p.prosecdef, p.provolatile, p.proretset, array_to_string(p.proconfig, ','), md5(p.prosrc),
        (SELECT count(*) FROM pg_proc o WHERE o.pronamespace = p.pronamespace AND o.proname = p.proname)) FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang WHERE p.oid = to_regprocedure('public.wedding_lock_key(uuid)')), 'wedding_lock_key(_seed uuid)|bigint|sql|f|i|f|search_path=public|426c7558a9333e83b48b77bc05abb489|1')
  ) AS x(pruefung, ist, soll)) v WHERE v.ist IS DISTINCT FROM v.soll;
  IF befund IS NOT NULL THEN RAISE EXCEPTION '0221: unerwarteter Ausgangszustand – %. Nichts geändert', befund; END IF;
  IF to_regprocedure('public.economy_integrity_check()') IS NULL THEN RAISE EXCEPTION '0221: economy_integrity_check() fehlt. Nichts geändert'; END IF;
  -- die neuen Funktionen laufen mit den Rechten ihres Eigentümers; ein anderer sähe wegen des Zeilenschutzes nichts und könnte nicht buchen
  IF NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_roles r ON r.oid = c.relowner WHERE c.oid = 'public.versorgung_tage'::regclass AND r.rolname = current_user) THEN
    RAISE EXCEPTION '0221: % ist nicht Eigentümer von versorgung_tage. Nichts geändert', current_user;
  END IF;
  IF EXISTS (SELECT 1 FROM public.versorgung_tage) THEN RAISE EXCEPTION '0221: versorgung_tage ist nicht leer. Nichts geändert'; END IF;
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
  integ := (SELECT string_agg(pruefung || '=' || fehler, ',' ORDER BY pruefung) FROM public.economy_integrity_check());

  -- 3) Lesen: je Dorf der Karte mit gebuchter Versorgung der letzte Tag und die Zulassungen
  CREATE FUNCTION public.zuzug_staende(_realm text)
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' SET lock_timeout TO '2s'
AS $fn$
  SELECT coalesce(jsonb_agg(jsonb_build_object('seed_id', d.seed_id, 'letzter', d.letzter, 'zulassungen', d.z) ORDER BY d.seed_id), '[]'::jsonb) FROM (
    SELECT t.seed_id, max(t.tag) AS letzter,
           coalesce(jsonb_agg(jsonb_build_array(t.tag, t.beleg #> '{zuzug,haushalte}', t.beleg #> '{zuzug,bau}') ORDER BY t.tag) FILTER (WHERE t.beleg ? 'zuzug'), '[]'::jsonb) AS z
      FROM public.versorgung_tage t JOIN public.seeds s ON s.id = t.seed_id WHERE s.realm = _realm GROUP BY t.seed_id) d
$fn$;

  -- 4) Buchen: genau ein Dorftag. Bucht die Versorgung nicht (besetzt, überholt …), kommt ihre Antwort zurück und nichts ist gebucht.
  CREATE FUNCTION public.dorftag_book(_seed uuid, _rows jsonb, _steuer jsonb, _world_rev bigint, _nach_tag integer)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $fn$
DECLARE a jsonb; b jsonb; t jsonb := _rows -> -1;
BEGIN
  IF jsonb_typeof(_rows) IS DISTINCT FROM 'array' OR (SELECT count(*) FROM jsonb_array_elements(_rows) e WHERE e.value ->> 'art' = 'tag') <> 1 OR t ->> 'art' IS DISTINCT FROM 'tag' THEN
    RAISE EXCEPTION 'dorftag: genau ein Versorgungstag je Buchung';
  END IF;
  IF (_steuer ->> 'day')::integer IS DISTINCT FROM (t ->> 'tag')::integer OR (_steuer ->> 'assessed_at')::timestamptz IS DISTINCT FROM (t ->> 'bis')::timestamptz
     OR (_steuer ->> 'population')::numeric IS DISTINCT FROM (t #>> '{beleg,bewohner}')::numeric THEN
    RAISE EXCEPTION 'dorftag: Steuer und Versorgung meinen nicht denselben Tag und dieselben Einwohner';
  END IF;
  a := public.versorgung_book(_seed, _rows, _world_rev, _nach_tag);
  IF a ->> 'status' <> 'gebucht' THEN RETURN a; END IF;
  b := public.tax_receipts_book(_seed, jsonb_build_array(_steuer), _world_rev);
  IF (b ->> 'inserted')::integer <> 1 THEN RAISE EXCEPTION 'dorftag: Steuertag % ist schon gebucht oder noch nicht fällig', _steuer ->> 'day'; END IF;
  RETURN a;
END $fn$;

  REVOKE ALL ON FUNCTION public.zuzug_staende(text), public.dorftag_book(uuid, jsonb, jsonb, bigint, integer) FROM PUBLIC, anon, authenticated, service_role;
  IF EXISTS (SELECT 1 FROM pg_roles r WHERE r.rolname = 'sandbox_exec') THEN
    REVOKE ALL ON FUNCTION public.zuzug_staende(text), public.dorftag_book(uuid, jsonb, jsonb, bigint, integer) FROM sandbox_exec;
  END IF;
  GRANT EXECUTE ON FUNCTION public.zuzug_staende(text), public.dorftag_book(uuid, jsonb, jsonb, bigint, integer) TO service_role;
  COMMENT ON FUNCTION public.zuzug_staende(text) IS 'FT4 E1 (0221): je Dorf einer Karte letzter gebuchter Versorgungstag und Zulassungen [Tag, Haushalte, Bauziel]. Nur service_role.';
  COMMENT ON FUNCTION public.dorftag_book(uuid, jsonb, jsonb, bigint, integer) IS 'FT4 E1 (0221): bucht genau einen Dorftag gekoppelter Dörfer, Versorgung samt Zulassung und Steuer, ganz oder gar nicht. Nur service_role.';

  -- 5) Nachprüfung: genau diese Funktionen mit genau diesen Rechten, auch wirksam; alles Übrige unverändert; keine Zeile geschrieben
  SELECT n.t INTO ist FROM (SELECT string_agg(concat_ws('|', p.proname, pg_get_function_identity_arguments(p.oid), pg_get_function_result(p.oid), l.lanname, p.prosecdef, p.provolatile, p.proretset, p.proconfig, md5(p.prosrc),
        (SELECT string_agg(CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.privilege_type || ' ' || a.is_grantable, ',' ORDER BY a.grantee, a.privilege_type) FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE a.grantee <> p.proowner)), E'\n' ORDER BY p.proname, p.oid)
      AS t FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('dorftag_book', 'zuzug_staende')) n;
  IF md5(ist) IS DISTINCT FROM soll THEN RAISE EXCEPTION '0221: Funktionen oder Rechte wie nicht vorgesehen (%, %). Nichts geändert', md5(ist), ist; END IF;
  fremd := (SELECT string_agg(f.oid::regprocedure::text || ': ' || r.rolname || CASE WHEN i.oid = r.oid THEN '' ELSE ' nach SET ROLE ' || i.rolname END, ', ' ORDER BY f.proname, r.rolname, i.rolname)
      FROM pg_proc f, pg_roles r JOIN pg_roles i ON i.oid = r.oid OR pg_has_role(r.oid, i.oid, 'SET')
     WHERE f.pronamespace = 'public'::regnamespace AND f.proname IN ('dorftag_book', 'zuzug_staende') AND r.rolname IN ('anon', 'authenticated', 'sandbox_exec') AND has_function_privilege(i.oid, f.oid, 'EXECUTE'));
  IF fremd IS NOT NULL THEN RAISE EXCEPTION '0221: nicht vorgesehenes Ausführungsrecht: %. Nichts geändert', fremd; END IF;
  IF katalog IS DISTINCT FROM (SELECT md5(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C")) FROM (
      SELECT 'funktion ' || p.oid::regprocedure || ' ' || p.proowner || ' ' || md5(CASE WHEN p.prokind = 'a' THEN '' ELSE pg_get_functiondef(p.oid) END) || ' ' || coalesce(p.proacl::text, '-') AS z FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname NOT IN ('dorftag_book', 'zuzug_staende')
      UNION ALL SELECT 'objekt ' || c.oid || ' ' || c.relname || ' ' || c.relkind::text || ' ' || c.relowner || ' ' || c.relrowsecurity || ' ' || c.relforcerowsecurity || ' ' || coalesce(c.relacl::text, '-') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'spalte ' || a.attrelid || ' ' || a.attnum || ' ' || a.attname || ' ' || a.atttypid || ' ' || a.attnotnull || ' ' || coalesce(a.attacl::text, '-') FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relnamespace = 'public'::regnamespace AND a.attnum > 0
      UNION ALL SELECT 'regel ' || k.oid || ' ' || pg_get_constraintdef(k.oid) FROM pg_constraint k WHERE k.connamespace = 'public'::regnamespace
      UNION ALL SELECT 'trigger ' || t.oid || ' ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'policy ' || p.oid || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'standardrecht ' || d.defaclrole || ' ' || d.defaclnamespace || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text FROM pg_default_acl d) q) THEN
    RAISE EXCEPTION '0221: ein bestehendes Objekt oder Recht in public hat sich verändert. Nichts geändert';
  END IF;
  IF zeilen IS DISTINCT FROM (SELECT coalesce(sum(s.n_tup_ins + s.n_tup_upd + s.n_tup_del), 0) FROM pg_stat_xact_all_tables s WHERE s.schemaname = 'public') THEN RAISE EXCEPTION '0221: Zeilen in public geschrieben. Nichts geändert'; END IF;
  IF integ IS DISTINCT FROM (SELECT string_agg(pruefung || '=' || fehler, ',' ORDER BY pruefung) FROM public.economy_integrity_check()) THEN RAISE EXCEPTION '0221: economy_integrity_check() hat sich verändert. Nichts geändert'; END IF;
  PERFORM set_config('search_path', pfad, true);
END $samenland_0221_atomar$;
