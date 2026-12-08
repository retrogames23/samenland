-- Migrationen 0199 und 0200 (Härtung H1/H2) – 01 ZUSTAND. NUR LESEND. Vor und nach dem Einspielen ausführbar.
-- Ergebnis 1 – je Funktion eine Zeile, Spalte "stand":
--   vorher     PUBLIC, anon oder authenticated können sie ausführen          -> die Migration entzieht das Recht
--   ziel       keiner der drei kann sie ausführen                             -> die Migration ändert nichts
--   unbekannt  Funktion fehlt, Name mehrfach vorhanden, keine Funktion        -> die Migration bricht ab, ändert NICHTS
--   Spalte "aktion": was die Migration tun wird. "ABBRUCH (service_role …)" heißt: service_role hat das Recht nur über
--   PUBLIC; der Entzug nähme es mit, deshalb bricht die Migration ab. Nichts einspielen, melden.
--   Die Spalte service_role_wirksam muss vorher und nachher denselben Wert zeigen.
-- Erwartung in der Produktion vorher: village_estate_tax "vorher" (authenticated ja, anon nein, PUBLIC nein),
--   tax_receipt_start "vorher" (anon ja, authenticated ja, PUBLIC nein), service_role_wirksam zweimal true, direkt.
-- Erwartung nachher: zweimal "ziel" / "nichts", service_role_wirksam unverändert, rumpf_md5 unverändert.
-- Ergebnis 2 – wer die beiden Funktionen aufruft (erwartet: nur SECURITY-DEFINER-Funktionen, keine Richtlinie).
-- Ergebnis 3 – Rollenmitgliedschaften von anon, authenticated, service_role (erwartet: keine Zeile).
BEGIN TRANSACTION READ ONLY;

WITH soll(nr, name, sig) AS (VALUES
  ('0199', 'village_estate_tax', 'public.village_estate_tax(uuid, timestamp with time zone)'),
  ('0200', 'tax_receipt_start', 'public.tax_receipt_start()')
), lage AS (
  SELECT s.*, to_regprocedure(s.sig) AS f,
         (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public') AND p.proname = s.name) AS signaturen
    FROM soll s
), rechte AS (
  SELECT l.*, p.prokind, p.prosecdef, p.proowner::regrole AS eigentuemer, md5(p.prosrc) AS rumpf_md5,
         has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_x,
         has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_x,
         has_function_privilege('service_role', p.oid, 'EXECUTE') AS svc_x,
         EXISTS (SELECT 1 FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE a.grantee = 0) AS public_x,
         EXISTS (SELECT 1 FROM aclexplode(p.proacl) a WHERE a.grantee = (SELECT oid FROM pg_roles WHERE rolname = 'service_role') AND a.privilege_type = 'EXECUTE') AS svc_direkt,
         coalesce((SELECT string_agg(a.grantee::regrole::text, ',' ORDER BY 1) FROM aclexplode(p.proacl) a
                    WHERE a.grantee <> 0 AND a.grantee <> p.proowner AND a.privilege_type = 'EXECUTE'), '') AS direkte_rechte
    FROM lage l LEFT JOIN pg_proc p ON p.oid = l.f
), bewertet AS (
  SELECT r.*, CASE WHEN r.f IS NULL OR r.signaturen <> 1 OR r.prokind <> 'f' THEN 'unbekannt'
                   WHEN r.anon_x OR r.auth_x OR r.public_x THEN 'vorher' ELSE 'ziel' END AS stand
    FROM rechte r
)
SELECT b.nr AS migration, b.sig AS funktion, b.stand,
       CASE WHEN b.stand = 'unbekannt' THEN 'ABBRUCH (nichts wird geändert)'
            WHEN b.stand = 'ziel' THEN 'nichts'
            WHEN b.svc_x AND NOT b.svc_direkt AND b.eigentuemer::text <> 'service_role' THEN 'ABBRUCH (service_role verlöre das Recht)'
            ELSE 'entziehen' END AS aktion,
       b.signaturen, b.prosecdef AS definer, b.eigentuemer, b.public_x AS public_recht, b.anon_x AS anon_wirksam,
       b.auth_x AS authenticated_wirksam, b.svc_x AS service_role_wirksam, b.svc_direkt AS service_role_direkt,
       b.direkte_rechte, b.rumpf_md5
  FROM bewertet b ORDER BY 1;

WITH fn AS (SELECT p.oid, p.proname AS n, p.prosrc, p.prosecdef AS d FROM pg_proc p
             WHERE p.pronamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public'))
SELECT z.ziel AS funktion, 'funktion' AS art, f.n AS aufrufer, CASE WHEN f.d THEN 'DEFINER' ELSE 'INVOKER' END AS rechte
  FROM (VALUES ('village_estate_tax'), ('tax_receipt_start')) z(ziel) JOIN fn f ON f.n <> z.ziel AND f.prosrc ~ ('\m' || z.ziel || '\s*\(')
UNION ALL
SELECT z.ziel, 'richtlinie', c.relname || ':' || pol.polname, ''
  FROM (VALUES ('village_estate_tax'), ('tax_receipt_start')) z(ziel), pg_policy pol JOIN pg_class c ON c.oid = pol.polrelid
 WHERE coalesce(pg_get_expr(pol.polqual, pol.polrelid), '') || ' ' || coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid), '') ~ ('\m' || z.ziel || '\(')
UNION ALL
SELECT z.ziel, 'sicht', w.viewname, '' FROM (VALUES ('village_estate_tax'), ('tax_receipt_start')) z(ziel), pg_views w
 WHERE w.schemaname = 'public' AND w.definition ~ ('\m' || z.ziel || '\(')
ORDER BY 1, 2, 3;

SELECT r.rolname AS mitglied, m.rolname AS von_rolle
  FROM pg_auth_members a JOIN pg_roles r ON r.oid = a.member JOIN pg_roles m ON m.oid = a.roleid
 WHERE r.rolname IN ('anon', 'authenticated', 'service_role') ORDER BY 1, 2;

ROLLBACK;
