-- P2-B10 – lesende Zustandsprüfung, vor und nach einem einzeln freigegebenen Lauf. Ändert nichts, nennt kein Dorf.
-- zustand: 'davor', 'danach', 'abweichend' -> anhalten, Stephan. p2_b07: ob purchase_guard schon die Fassung von PR #266 hat.
-- Gemeinsamer Lauf, erst P2-B07 (#266), dann P2-B10 (docs/meister.md): vorher 'davor' mit p2_b07 = false, nachher 'danach' mit p2_b07 = true.
-- Dazu docs/sql/p2-b07/zustand.sql aus #266 lesen: vorher zweimal 'davor', nachher zweimal 'danach'.
-- katalog: alles in public außer den drei Funktionen dieser Migration. Läuft P2-B10 allein: vorher aufheben, nachher muss er gleich sein.
-- Im gemeinsamen Lauf ändert er sich zu Recht, weil P2-B07 monument_deposit_price ändert; dort ist er kein Grund anzuhalten.
BEGIN TRANSACTION READ ONLY;
SET LOCAL search_path TO public;
SELECT CASE WHEN x.k IN ('b881509d785080a8fe7fac9a8e130171', '68f9a107b112ed33a20f5afa1571eb1e') AND x.m = '6a4af51f841db4212a46473300a5fd9d' AND x.s IS NULL THEN 'davor'
            WHEN x.k IN ('662a11b1d9d631ef4ca39d3bb55b7c9f', '45b93753cc3710c3df04e59fe8dcab7b') AND x.m = '89d9b7213a9446ba978ea00f33655704' AND x.s IS NOT NULL THEN 'danach' ELSE 'abweichend' END AS zustand,
  x.k IN ('68f9a107b112ed33a20f5afa1571eb1e', '45b93753cc3710c3df04e59fe8dcab7b') AS p2_b07, x.k AS purchase_guard, x.m AS purchase_material, btrim(x.s) AS meister_since,
  (SELECT md5(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C")) FROM (
      SELECT 'funktion ' || p.oid::regprocedure || ' ' || p.proowner || ' ' || md5(CASE WHEN p.prokind = 'a' THEN '' ELSE pg_get_functiondef(p.oid) END) || ' ' || coalesce(p.proacl::text, '-') AS z FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname NOT IN ('purchase_guard', 'purchase_material', 'meister_since')
      UNION ALL SELECT 'objekt ' || c.oid || ' ' || c.relname || ' ' || c.relkind::text || ' ' || c.relowner || ' ' || c.relrowsecurity || ' ' || c.relforcerowsecurity || ' ' || coalesce(c.relacl::text, '-') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'spalte ' || a.attrelid || ' ' || a.attnum || ' ' || a.attname || ' ' || a.atttypid || ' ' || a.attnotnull || ' ' || coalesce(a.attacl::text, '-') FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relnamespace = 'public'::regnamespace AND a.attnum > 0
      UNION ALL SELECT 'regel ' || k.oid || ' ' || pg_get_constraintdef(k.oid) FROM pg_constraint k WHERE k.connamespace = 'public'::regnamespace
      UNION ALL SELECT 'trigger ' || t.oid || ' ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'policy ' || p.oid || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'standardrecht ' || d.defaclrole || ' ' || d.defaclnamespace || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text FROM pg_default_acl d) q) AS katalog, clock_timestamp() AS jetzt
FROM (SELECT (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.purchase_guard()')) AS k,
             (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.purchase_material()')) AS m,
             (SELECT p.prosrc FROM pg_proc p WHERE p.oid = to_regprocedure('public.meister_since(text)')) AS s) x;
ROLLBACK;
