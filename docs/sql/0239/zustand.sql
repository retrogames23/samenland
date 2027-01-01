-- Migration 0239: Zustand von stroll_memory und stroll_memory_keep. NUR LESEND, vor und nach dem Lauf. Liest nur Systemkataloge, keinen Inhalt.
-- Vorher: alle vorhanden = false. Nachher: alle vorhanden = true und passt = true. Bewertet werden die Rechte der vier Spielrollen; weitere
-- Rollen der Plattform nennt die Spalte ist, darüber entscheidet ein Mensch.
BEGIN TRANSACTION READ ONLY;
WITH t AS (SELECT to_regclass('public.stroll_memory')::oid AS oid),
  f AS (SELECT p.* FROM pg_proc p WHERE p.oid = to_regprocedure('public.stroll_memory_keep(jsonb,integer)')),
  ra AS (SELECT CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END AS rolle, a.privilege_type AS recht
         FROM pg_class c, t, aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a WHERE c.oid = t.oid AND a.grantee <> c.relowner),
  xa AS (SELECT CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END AS rolle
         FROM f, aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) a WHERE a.grantee <> f.proowner),
  r AS (SELECT string_agg(rolle || ' ' || recht, ', ' ORDER BY rolle, recht) FILTER (WHERE rolle IN ('PUBLIC', 'anon', 'authenticated', 'service_role')) AS rechte,
               string_agg(rolle || ' ' || recht, ', ' ORDER BY rolle, recht) AS alle FROM ra),
  x AS (SELECT string_agg(rolle, ', ' ORDER BY rolle) FILTER (WHERE rolle IN ('PUBLIC', 'anon', 'authenticated', 'service_role')) AS rechte, string_agg(rolle, ', ' ORDER BY rolle) AS alle FROM xa)
SELECT 'Tabelle: Zeilenschutz an, 4 Spalten, eine Zeile je Konto, geht mit dem Konto' AS objekt, t.oid IS NOT NULL AS vorhanden,
       coalesce((SELECT c.relrowsecurity FROM pg_class c WHERE c.oid = t.oid), false)
         AND (SELECT count(*) FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attnum > 0 AND NOT a.attisdropped) = 4
         AND EXISTS (SELECT 1 FROM pg_constraint k WHERE k.conrelid = t.oid AND k.contype = 'p' AND pg_get_constraintdef(k.oid) = 'PRIMARY KEY (user_id)')
         AND EXISTS (SELECT 1 FROM pg_constraint k WHERE k.conrelid = t.oid AND k.contype = 'f' AND k.confrelid = to_regclass('auth.users') AND k.confdeltype = 'c') AS passt, NULL::text AS ist FROM t
UNION ALL SELECT 'Tabelle: Rechte nur SELECT für authenticated', t.oid IS NOT NULL, coalesce(r.rechte = 'authenticated SELECT', false), r.alle FROM t, r
UNION ALL SELECT 'Tabelle: genau eine Regel, nur die eigene Zeile, nicht in Realtime', t.oid IS NOT NULL,
       coalesce((SELECT count(*) = 1 AND bool_and(p.polname = 'Own memory only' AND p.polcmd = 'r' AND p.polroles = ARRAY[to_regrole('authenticated')::oid]
         AND pg_get_expr(p.polqual, p.polrelid) LIKE '%user_id = %auth.uid()%') FROM pg_policy p WHERE p.polrelid = t.oid), false)
         AND NOT EXISTS (SELECT 1 FROM pg_publication_tables p WHERE p.schemaname = 'public' AND p.tablename = 'stroll_memory'), NULL FROM t
UNION ALL SELECT 'stroll_memory_keep: Rumpf, SECURITY DEFINER, search_path', EXISTS (SELECT 1 FROM f),
       EXISTS (SELECT 1 FROM f WHERE md5(f.prosrc) = '72fc3c99fa2ecad704d73daf08504aad' AND f.prosecdef AND f.proconfig = ARRAY['search_path=public']), (SELECT md5(f.prosrc) FROM f)
UNION ALL SELECT 'stroll_memory_keep: ausführen nur authenticated, nur eine Fassung', EXISTS (SELECT 1 FROM f),
       coalesce((SELECT x.rechte = 'authenticated' FROM x), false) AND (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'stroll_memory_keep') = 1, (SELECT x.alle FROM x)
 ORDER BY 1;
ROLLBACK;
