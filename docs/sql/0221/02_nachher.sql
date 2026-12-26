-- Migration 0221 (FT4 E1) – 02 NACHHER. NUR LESEND, direkt nach dem Lauf.
-- Liest nur Systemkataloge und führt keine Funktion des Spiels aus; läuft daher auch mit Lovables lesendem Zugang. Ändert nichts.
-- Erwartet: Abfrage 1 zustand = 'danach', ausfuehrbar_fuer leer. Abfrage 2: zwei Zeilen, security_definer = true, search_path=public,
-- ausfuehren = service_role. Abfrage 3: zehn Zeilen, alle ok = true. Abfrage 4: dieselbe Prüfsumme wie vorher.
-- Dazu docs/sql/ft3-3-p1/zustand.sql und docs/sql/ft3-3-p3/zustand.sql: beide unverändert 'danach'; economy_integrity_check() 26 × 0.
BEGIN TRANSACTION READ ONLY;
SET LOCAL search_path TO public;
SELECT CASE WHEN n.t IS NULL THEN 'davor' WHEN md5(n.t) = 'fc6d57bcf4ef09a0d3ede062789f6f52' AND f.t IS NULL THEN 'danach' ELSE 'abweichend' END AS zustand,
  md5(n.t) AS fingerabdruck, 'fc6d57bcf4ef09a0d3ede062789f6f52' AS fingerabdruck_soll, f.t AS ausfuehrbar_fuer, clock_timestamp() AS jetzt
FROM (SELECT string_agg(concat_ws('|', p.proname, pg_get_function_identity_arguments(p.oid), pg_get_function_result(p.oid), l.lanname, p.prosecdef, p.provolatile, p.proretset, p.proconfig, md5(p.prosrc),
        (SELECT string_agg(CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.privilege_type || ' ' || a.is_grantable, ',' ORDER BY a.grantee, a.privilege_type) FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE a.grantee <> p.proowner)), E'\n' ORDER BY p.proname, p.oid)
      AS t FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('dorftag_book', 'zuzug_staende')) n,
  (SELECT string_agg(f.oid::regprocedure::text || ': ' || r.rolname || CASE WHEN i.oid = r.oid THEN '' ELSE ' nach SET ROLE ' || i.rolname END, ', ' ORDER BY f.proname, r.rolname, i.rolname) AS t
      FROM pg_proc f, pg_roles r JOIN pg_roles i ON i.oid = r.oid OR pg_has_role(r.oid, i.oid, 'SET')
     WHERE f.pronamespace = 'public'::regnamespace AND f.proname IN ('dorftag_book', 'zuzug_staende') AND r.rolname IN ('anon', 'authenticated', 'sandbox_exec') AND has_function_privilege(i.oid, f.oid, 'EXECUTE')) f;
SELECT p.oid::regprocedure AS funktion, p.prosecdef AS security_definer, array_to_string(p.proconfig, ', ') AS einstellungen, p.provolatile AS art, pg_get_userbyid(p.proowner) AS eigentuemer, md5(p.prosrc) AS md5_quelltext,
  (SELECT string_agg(CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END, ', ' ORDER BY a.grantee) FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE a.grantee <> p.proowner) AS ausfuehren
FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('dorftag_book', 'zuzug_staende') ORDER BY p.proname;
SELECT v.pruefung, v.ist IS NOT DISTINCT FROM v.soll AS ok, v.ist, v.soll FROM (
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
  ) AS x(pruefung, ist, soll)) v ORDER BY v.pruefung;
SELECT (SELECT md5(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C")) FROM (
      SELECT 'funktion ' || p.oid::regprocedure || ' ' || p.proowner || ' ' || md5(CASE WHEN p.prokind = 'a' THEN '' ELSE pg_get_functiondef(p.oid) END) || ' ' || coalesce(p.proacl::text, '-') AS z FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname NOT IN ('dorftag_book', 'zuzug_staende')
      UNION ALL SELECT 'objekt ' || c.oid || ' ' || c.relname || ' ' || c.relkind::text || ' ' || c.relowner || ' ' || c.relrowsecurity || ' ' || c.relforcerowsecurity || ' ' || coalesce(c.relacl::text, '-') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'spalte ' || a.attrelid || ' ' || a.attnum || ' ' || a.attname || ' ' || a.atttypid || ' ' || a.attnotnull || ' ' || coalesce(a.attacl::text, '-') FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relnamespace = 'public'::regnamespace AND a.attnum > 0
      UNION ALL SELECT 'regel ' || k.oid || ' ' || pg_get_constraintdef(k.oid) FROM pg_constraint k WHERE k.connamespace = 'public'::regnamespace
      UNION ALL SELECT 'trigger ' || t.oid || ' ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'policy ' || p.oid || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'standardrecht ' || d.defaclrole || ' ' || d.defaclnamespace || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text FROM pg_default_acl d) q) AS katalog;
ROLLBACK;
