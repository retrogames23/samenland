-- Migration 0230: Zustand der Schutzobjekte. NUR LESEND, vor und nach dem Lauf. Eine Zeile je Prüfpunkt.
-- Vorher: alle vorhanden = false. Nachher: alle vorhanden = true und passt = true.
BEGIN TRANSACTION READ ONLY;
SELECT f.name AS objekt, p.oid IS NOT NULL AS vorhanden,
       p.oid IS NOT NULL AND p.prosecdef = f.definer AND p.provolatile = f.art AND p.proconfig = ARRAY['search_path=""']
         AND NOT EXISTS (SELECT 1 FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE a.grantee <> p.proowner) AS passt
  FROM (VALUES ('mark_blocked(text,integer,integer)', false, 'i'::"char"), ('mark_guard()', true, 'v'::"char")) f(name, definer, art)
  LEFT JOIN pg_proc p ON p.oid = to_regprocedure('public.' || f.name)
UNION ALL
SELECT 'Trigger mark_guard auf ' || t.name, g.oid IS NOT NULL,
       g.oid IS NOT NULL AND g.tgenabled = 'O' AND g.tgtype = t.art AND g.tgfoid = to_regprocedure('public.mark_guard()')
  FROM (VALUES ('purchases', 7), ('building_moves', 7), ('plantings', 23)) t(name, art)
  LEFT JOIN pg_trigger g ON g.tgrelid = to_regclass('public.' || t.name) AND g.tgname = 'mark_guard' AND NOT g.tgisinternal
 ORDER BY 1;
ROLLBACK;
