-- Migration 0205 (L1-Gründungsschutz): lesende Zustandsprüfung. Nur SELECT, keine Namen, keine Nutzer-Ids, keine Werte
-- aus Zeilen. Ausführen in EINER Transaktion: BEGIN READ ONLY; <diese Abfrage>; ROLLBACK;
-- Direkt VOR dem Lauf (erwartet: zustand = 'davor', alle 18 Objekte fehlen) und direkt DANACH (erwartet: zustand =
-- 'eingespielt', jede Zeile ok = true). Jede andere Antwort: nichts reparieren, Ergebnis an Stephan.
-- Die Sollwerte (md5 der Funktionsrümpfe) gehören zur Datei drizzle/migrations/0205_l1_gruendungsschutz.sql in dieser
-- Fassung; l1-migration-0205.pg.test.ts prüft sie gegen eine frisch eingespielte Datenbank.
WITH soll_fn(sig, md5, secdef, vol) AS (VALUES
    ('public.founding_lock_key(text)', 'a6dd72a8ba26ab6ce7d72e2fffc77c45', false, 'i'),
    ('public.founding_world_sig(text, integer, integer)', 'be2601e5c3f2f76002838aa0098b9b8b', true, 's'),
    ('public.founding_world_touch()', '292381c7d2be1e8bddd833cf6b1ff128', true, 'v'),
    ('public.seed_founding_cert()', '1e65d8524ed5bf1c2b66eea0c86da603', true, 'v')),
soll_tr(tab, name, typ, args) AS (VALUES
    ('purchases', 'founding_world_touch', 31, 'seed_id'), ('building_moves', 'founding_world_touch', 31, 'seed_id'),
    ('charters', 'founding_world_touch', 31, 'seed_id'), ('encounters', 'founding_world_touch', 31, 'seed_id'),
    ('blessings', 'founding_world_touch', 31, 'seed_id'), ('first_roads', 'founding_world_touch', 31, 'seed_id,target_id'),
    ('twin_votes', 'founding_world_touch', 31, 'seed_id,partner_id'), ('twin_works', 'founding_world_touch', 31, 'seed_id,partner_id'),
    ('gifts', 'founding_world_touch', 31, 'to_seed'), ('civic_sites', 'founding_world_touch', 31, 'seed_id'),
    ('road_archive', 'founding_world_touch', 31, 'seed_id'), ('seeds', 'founding_world_touch', 11, ''),
    ('seeds', 'seeds_founding_cert', 7, '')),
fc AS (SELECT to_regclass('public.founding_certs') AS oid),
zeilen(pruefung, ist, soll, ok) AS (
  SELECT 'tabelle founding_certs',
         (SELECT string_agg(a.attname || ' ' || format_type(a.atttypid, a.atttypmod) || ' ' || CASE WHEN a.attnotnull THEN 't' ELSE 'f' END, '|' ORDER BY a.attnum)
            FROM pg_attribute a, fc WHERE a.attrelid = fc.oid AND a.attnum > 0 AND NOT a.attisdropped),
         'user_id uuid t|realm text t|seed_id uuid t|x integer t|y integer t|sig text t|issued_at timestamp with time zone t', NULL::boolean
  UNION ALL
  SELECT 'schluessel founding_certs',
         (SELECT string_agg(pg_get_constraintdef(k.oid), ' | ' ORDER BY pg_get_constraintdef(k.oid) COLLATE "C") FROM pg_constraint k, fc WHERE k.conrelid = fc.oid),
         'CHECK (((x >= 0) AND (x < 1024))) | CHECK (((y >= 0) AND (y < 1024))) | CHECK ((sig ~ ''^[0-9a-f]{64}$''::text)) | PRIMARY KEY (user_id, realm)', NULL
  UNION ALL
  SELECT 'rls founding_certs (an, nicht erzwungen, keine Richtlinie)',
         (SELECT c.relrowsecurity || '/' || c.relforcerowsecurity || '/' || (SELECT count(*) FROM pg_policy p WHERE p.polrelid = c.oid) FROM pg_class c, fc WHERE c.oid = fc.oid),
         'true/false/0', NULL
  UNION ALL
  SELECT 'rechte founding_certs: anon, authenticated, PUBLIC (keine) / service_role (SIUD)',
         (SELECT bool_or(has_table_privilege(r, fc.oid, p) OR has_any_column_privilege(r, fc.oid, CASE WHEN p IN ('SELECT', 'INSERT', 'UPDATE', 'REFERENCES') THEN p ELSE 'SELECT' END))::text
            FROM fc, unnest(ARRAY['anon', 'authenticated']) r, unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p)
         || '/' || (SELECT EXISTS (SELECT 1 FROM pg_class c, fc, aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a WHERE c.oid = fc.oid AND a.grantee = 0))::text
         || '/' || (SELECT (has_table_privilege('service_role', fc.oid, 'SELECT') AND has_table_privilege('service_role', fc.oid, 'INSERT')
                          AND has_table_privilege('service_role', fc.oid, 'UPDATE') AND has_table_privilege('service_role', fc.oid, 'DELETE'))::text FROM fc),
         'false/false/true', NULL
  UNION ALL
  SELECT 'funktion ' || s.sig,
         (SELECT md5(p.prosrc) || ' ' || p.prosecdef || ' ' || p.provolatile::text || ' ' || coalesce(array_to_string(p.proconfig, ','), '')
                 || ' client=' || (has_function_privilege('anon', p.oid, 'EXECUTE') OR has_function_privilege('authenticated', p.oid, 'EXECUTE'))
                 || ' public=' || EXISTS (SELECT 1 FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE a.grantee = 0)
                 || ' anzahl=' || (SELECT count(*) FROM pg_proc x WHERE x.pronamespace = 'public'::regnamespace AND x.proname = p.proname)
            FROM pg_proc p WHERE p.oid = to_regprocedure(s.sig)),
         s.md5 || ' ' || s.secdef || ' ' || s.vol || ' search_path=public client=false public=false anzahl=1', NULL
    FROM soll_fn s
  UNION ALL
  SELECT 'service_role darf founding_world_sig ausführen',
         (SELECT has_function_privilege('service_role', p, 'EXECUTE')::text FROM to_regprocedure('public.founding_world_sig(text, integer, integer)') p WHERE p IS NOT NULL),
         'true', NULL
  UNION ALL
  SELECT 'trigger ' || t.tab || '.' || t.name,
         (SELECT g.tgtype || ' ' || rtrim(replace(encode(g.tgargs, 'escape'), '\000', ','), ',') || ' ' || g.tgenabled::text || ' ' || g.tgfoid::regproc::text
            FROM pg_trigger g WHERE g.tgrelid = to_regclass('public.' || t.tab) AND g.tgname = t.name AND NOT g.tgisinternal),
         t.typ || ' ' || t.args || ' O ' || CASE t.name WHEN 'seeds_founding_cert' THEN 'seed_founding_cert' ELSE 'founding_world_touch' END, NULL
    FROM soll_tr t
  UNION ALL
  SELECT 'trigger dieser migration insgesamt',
         (SELECT count(*)::text FROM pg_trigger g WHERE NOT g.tgisinternal AND (g.tgname IN ('founding_world_touch', 'seeds_founding_cert')
            OR g.tgfoid IN (SELECT x.oid FROM pg_proc x WHERE x.pronamespace = 'public'::regnamespace AND x.proname IN ('founding_world_touch', 'seed_founding_cert')))),
         '13', NULL
  UNION ALL
  SELECT 'before-insert-trigger auf seeds in ausfuehrungsreihenfolge',
         (SELECT string_agg(g.tgname, ', ' ORDER BY g.tgname COLLATE "C") FROM pg_trigger g
           WHERE g.tgrelid = 'public.seeds'::regclass AND NOT g.tgisinternal AND (g.tgtype & 7) = 7),
         'seed_owner_guard, seeds_founding_cert, seeds_realm_full', NULL
  UNION ALL
  SELECT 'rls auf seeds an', (SELECT c.relrowsecurity::text FROM pg_class c WHERE c.oid = 'public.seeds'::regclass), 'true', NULL
),
bewertet AS (SELECT pruefung, ist, soll, ist IS NOT DISTINCT FROM soll AS ok FROM zeilen),
stand AS (SELECT count(*) FILTER (WHERE ok) AS gut, count(*) AS alle,
                 (SELECT count(*) FROM pg_class WHERE oid = to_regclass('public.founding_certs'))
               + (SELECT count(*) FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname IN ('founding_lock_key', 'founding_world_sig', 'founding_world_touch', 'seed_founding_cert'))
               + (SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal AND tgname IN ('founding_world_touch', 'seeds_founding_cert')) AS objekte
            FROM bewertet)
SELECT CASE WHEN s.objekte = 0 THEN 'davor' WHEN s.gut = s.alle THEN 'eingespielt' ELSE 'abweichend' END AS zustand,
       s.objekte AS objekte_von_18, b.pruefung, b.ist, b.soll, b.ok
  FROM bewertet b, stand s
 ORDER BY b.ok, b.pruefung;
