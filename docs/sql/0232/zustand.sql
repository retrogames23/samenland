-- Migration 0232: Zustand von ritter_sitze, sitz_bauen und dem Schutz der Burgkacheln. NUR LESEND, vor und nach dem Lauf. Liest nur Systemkataloge. Eine Zeile je Prüfpunkt.
-- Vorher: alle vorhanden = false. Nachher: alle vorhanden = true und passt = true. Tests des Rumpfs: src/lib/sitz.pg.test.ts.
-- Bewertet werden die Rechte der vier Spielrollen; weitere Rollen der Plattform nennt die Spalte ist, darüber entscheidet ein Mensch.
BEGIN TRANSACTION READ ONLY;
WITH t AS (SELECT to_regclass('public.ritter_sitze')::oid AS oid),
  f AS (SELECT p.* FROM pg_proc p WHERE p.oid = to_regprocedure('public.sitz_bauen(uuid,uuid,integer,integer,text,timestamptz)')),
  ra AS (SELECT CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END AS rolle, a.privilege_type AS recht
         FROM pg_class c, t, aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a WHERE c.oid = t.oid AND a.grantee <> c.relowner),
  xa AS (SELECT CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END AS rolle
         FROM f, aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) a WHERE a.grantee <> f.proowner),
  r AS (SELECT string_agg(rolle || ' ' || recht, ', ' ORDER BY rolle, recht) FILTER (WHERE rolle IN ('PUBLIC', 'anon', 'authenticated', 'service_role')) AS rechte, string_agg(rolle || ' ' || recht, ', ' ORDER BY rolle, recht) AS alle FROM ra),
  x AS (SELECT string_agg(rolle, ', ' ORDER BY rolle) FILTER (WHERE rolle IN ('PUBLIC', 'anon', 'authenticated', 'service_role')) AS rechte, string_agg(rolle, ', ' ORDER BY rolle) AS alle FROM xa)
SELECT 'Tabelle: Zeilenschutz an, 5 Spalten' AS objekt, t.oid IS NOT NULL AS vorhanden,
       coalesce((SELECT c.relrowsecurity FROM pg_class c WHERE c.oid = t.oid), false)
         AND (SELECT count(*) FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attnum > 0 AND NOT a.attisdropped) = 5 AS passt, NULL::text AS ist FROM t
UNION ALL SELECT 'Tabelle: Rechte nur SELECT für anon, authenticated und service_role', t.oid IS NOT NULL,
       coalesce(r.rechte = 'anon SELECT, authenticated SELECT, service_role SELECT', false), r.alle FROM t, r
UNION ALL SELECT 'Tabelle: genau eine Regel, nur Lesen', EXISTS (SELECT 1 FROM pg_policy p, t WHERE p.polrelid = t.oid),
       coalesce((SELECT count(*) = 1 AND bool_and(p.polcmd = 'r' AND pg_get_expr(p.polqual, p.polrelid) = 'true') FROM pg_policy p, t WHERE p.polrelid = t.oid), false), NULL
UNION ALL SELECT 'Tabelle: Schlüssel Dorf, löscht mit dem Dorf', EXISTS (SELECT 1 FROM pg_constraint k, t WHERE k.conrelid = t.oid AND k.contype = 'p'),
       EXISTS (SELECT 1 FROM pg_constraint k, t WHERE k.conrelid = t.oid AND k.contype = 'p' AND pg_get_constraintdef(k.oid) = 'PRIMARY KEY (seed_id)')
         AND EXISTS (SELECT 1 FROM pg_constraint k, t WHERE k.conrelid = t.oid AND k.contype = 'f' AND k.confrelid = to_regclass('public.seeds') AND k.confdeltype = 'c'), NULL
UNION ALL SELECT 'Tabelle: in der Realtime-Publikation', t.oid IS NOT NULL,
       EXISTS (SELECT 1 FROM pg_publication_tables p WHERE p.pubname = 'supabase_realtime' AND p.schemaname = 'public' AND p.tablename = 'ritter_sitze'), NULL FROM t
UNION ALL SELECT 'sitz_bauen: Rumpf, SECURITY DEFINER, search_path', EXISTS (SELECT 1 FROM f),
       EXISTS (SELECT 1 FROM f WHERE md5(f.prosrc) = 'ce7b255b40037d93bcc41aa17dd31c8d' AND f.prosecdef AND f.proconfig::text LIKE '%search_path=%lock_timeout=5s%'), (SELECT md5(f.prosrc) FROM f)
UNION ALL SELECT 'sitz_bauen: ausführen nur service_role, nur eine Fassung', EXISTS (SELECT 1 FROM f),
       coalesce((SELECT x.rechte = 'service_role' FROM x), false) AND (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'sitz_bauen') = 1, (SELECT x.alle FROM x)
UNION ALL SELECT w.name || ': Rumpf, Art, search_path, für niemanden ausführbar', p.oid IS NOT NULL,
       coalesce(md5(p.prosrc) = w.md5 AND p.prosecdef = w.definer AND p.provolatile = w.art AND p.proconfig = ARRAY['search_path=""']
         AND NOT EXISTS (SELECT 1 FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE a.grantee <> p.proowner), false), md5(p.prosrc)
  FROM (VALUES ('sitz_belegt(text,integer,integer)', '4d7e08cc572ad39a8cef270f49b41004', false, 's'::"char"), ('sitz_guard()', 'f4a33a16d92757d06686b38ff3107fd5', true, 'v'::"char")) w(name, md5, definer, art)
  LEFT JOIN pg_proc p ON p.oid = to_regprocedure('public.' || w.name)
UNION ALL SELECT 'Trigger sitz_guard auf ' || w.name, g.oid IS NOT NULL,
       coalesce(g.tgenabled = 'O' AND g.tgtype = 23 AND g.tgqual IS NULL AND g.tgattr = ''::int2vector AND g.tgfoid = to_regprocedure('public.sitz_guard()'), false), NULL
  FROM unnest(ARRAY['building_moves', 'civic_sites', 'plantings', 'purchases']) w(name)
  LEFT JOIN pg_trigger g ON g.tgrelid = to_regclass('public.' || w.name) AND g.tgname = 'sitz_guard' AND NOT g.tgisinternal
 ORDER BY 1;
ROLLBACK;
