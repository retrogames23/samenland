-- Migration 0231: Zustand von story_state und story_apply. NUR LESEND, vor und nach dem Lauf. Liest nur Systemkataloge. Eine Zeile je Prüfpunkt.
-- Vorher: alle vorhanden = false. Nachher: alle vorhanden = true und passt = true. Der Rumpf-Fingerabdruck belegt, dass genau die
-- getestete Fassung läuft (Wiederholung, Kartentag, Besitz und Ritterschlag stehen im Rumpf; Tests: src/lib/story.pg.test.ts).
-- Bewertet werden die Rechte der vier Spielrollen; weitere Rollen der Plattform nennt die Spalte ist, darüber entscheidet ein Mensch.
BEGIN TRANSACTION READ ONLY;
WITH t AS (SELECT to_regclass('public.story_state')::oid AS oid),
  f AS (SELECT p.* FROM pg_proc p WHERE p.oid = to_regprocedure('public.story_apply(uuid,uuid,text,text,text,text,integer,integer,uuid,jsonb,jsonb)')),
  ra AS (SELECT CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END AS rolle, a.privilege_type AS recht
         FROM pg_class c, t, aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a WHERE c.oid = t.oid AND a.grantee <> c.relowner),
  xa AS (SELECT CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END AS rolle
         FROM f, aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) a WHERE a.grantee <> f.proowner),
  r AS (SELECT string_agg(rolle || ' ' || recht, ', ' ORDER BY rolle, recht) FILTER (WHERE rolle IN ('PUBLIC', 'anon', 'authenticated', 'service_role')) AS rechte, string_agg(rolle || ' ' || recht, ', ' ORDER BY rolle, recht) AS alle FROM ra),
  x AS (SELECT string_agg(rolle, ', ' ORDER BY rolle) FILTER (WHERE rolle IN ('PUBLIC', 'anon', 'authenticated', 'service_role')) AS rechte, string_agg(rolle, ', ' ORDER BY rolle) AS alle FROM xa)
SELECT 'Tabelle: Zeilenschutz an, 13 Spalten' AS objekt, t.oid IS NOT NULL AS vorhanden,
       coalesce((SELECT c.relrowsecurity FROM pg_class c WHERE c.oid = t.oid), false)
         AND (SELECT count(*) FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attnum > 0 AND NOT a.attisdropped) = 13 AS passt, NULL::text AS ist FROM t
UNION ALL SELECT 'Tabelle: Rechte nur SELECT für authenticated und service_role', t.oid IS NOT NULL,
       coalesce(r.rechte = 'authenticated SELECT, service_role SELECT', false), r.alle FROM t, r
UNION ALL SELECT 'Tabelle: genau eine Regel, nur Lesen, Besitz und Ritterschlag', EXISTS (SELECT 1 FROM pg_policy p, t WHERE p.polrelid = t.oid),
       coalesce((SELECT count(*) = 1 AND bool_and(p.polname = 'Own story only' AND p.polcmd = 'r' AND p.polroles = ARRAY[to_regrole('authenticated')::oid]
         AND pg_get_expr(p.polqual, p.polrelid) LIKE '%auth.uid()%' AND pg_get_expr(p.polqual, p.polrelid) LIKE '%knighthoods%') FROM pg_policy p, t WHERE p.polrelid = t.oid), false), NULL
UNION ALL SELECT 'Tabelle: Schlüssel Dorf und Geschichte, löscht mit dem Dorf', EXISTS (SELECT 1 FROM pg_constraint k, t WHERE k.conrelid = t.oid AND k.contype = 'p'),
       EXISTS (SELECT 1 FROM pg_constraint k, t WHERE k.conrelid = t.oid AND k.contype = 'p' AND pg_get_constraintdef(k.oid) = 'PRIMARY KEY (seed_id, story)')
         AND EXISTS (SELECT 1 FROM pg_constraint k, t WHERE k.conrelid = t.oid AND k.contype = 'f' AND k.confrelid = to_regclass('public.seeds') AND k.confdeltype = 'c'), NULL
UNION ALL SELECT 'Tabelle: nicht in einer Realtime-Publikation', t.oid IS NOT NULL,
       t.oid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pg_publication_tables p WHERE p.schemaname = 'public' AND p.tablename = 'story_state'), NULL FROM t
UNION ALL SELECT 'story_apply: Rumpf, SECURITY DEFINER, search_path', EXISTS (SELECT 1 FROM f),
       EXISTS (SELECT 1 FROM f WHERE md5(f.prosrc) = 'b547f143f799fc8822801b364a3a884e' AND f.prosecdef AND f.proconfig::text LIKE '%search_path=%public%'), (SELECT md5(f.prosrc) FROM f)
UNION ALL SELECT 'story_apply: ausführen nur service_role, nur eine Fassung', EXISTS (SELECT 1 FROM f),
       coalesce((SELECT x.rechte = 'service_role' FROM x), false) AND (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'story_apply') = 1, (SELECT x.alle FROM x)
 ORDER BY 1;
ROLLBACK;
