-- 0199 Härtung H1 – village_estate_tax: Ausführungsrecht für PUBLIC, anon und authenticated entziehen (Entscheidung Stephan 07.12.2026).
-- Test: src/lib/haertung-0199-0200.pg.test.ts. Prüfpaket (nur lesend): docs/sql/0199/01_zustand.sql. Notizen: docs/haertung-0199-0200.md.
--
-- Befund (C-X-Audit 07.12.2026): Die Funktion läuft mit Eigentümerrechten und gibt jedem angemeldeten Spieler die
-- Steuersumme JEDES Dorfs zurück, obwohl tax_receipts per RLS nur der Besitzer lesen darf. Seit 0053 (village_balance
-- rechnet mit village_capped_tax) hat sie keinen Aufrufer mehr – weder SQL noch Client noch Server.
--
-- Wirkung: REVOKE ALL ON FUNCTION public.village_estate_tax(uuid, timestamp with time zone) FROM PUBLIC, anon, authenticated. Sonst nichts:
--   - Der Funktionskörper, SECURITY DEFINER, search_path, Eigentümer und jede andere Funktion bleiben, wie sie sind.
--   - service_role wird weder etwas gewährt noch etwas genommen. Die Migration stellt vorher fest, ob service_role die
--     Funktion ausführen kann, und bricht ab, wenn sich das durch den Entzug ändern würde (das wäre der Fall, wenn
--     service_role das Recht nur über PUBLIC oder über eine Mitgliedschaft in anon/authenticated hätte).
-- Abbruch ohne jede Änderung (eine unteilbare Anweisung): Rolle fehlt · Funktion fehlt · Name mehrfach vorhanden ·
--   keine gewöhnliche Funktion · anon oder authenticated können sie danach weiterhin ausführen (anderer Rechteweg) ·
--   PUBLIC hält danach noch ein Recht · der Zustand von service_role hat sich geändert.
-- Erneutes Ausführen ändert nichts. Rücknahme: GRANT EXECUTE ON FUNCTION … TO <rolle>, mit eigener Freigabe.
DO $do$
DECLARE
  sig constant text := 'public.village_estate_tax(uuid, timestamp with time zone)';
  f regprocedure; n integer; svc_vorher boolean; svc_nachher boolean; r text;
BEGIN
  -- 1) Ausgangszustand prüfen, bevor etwas geändert wird
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      RAISE EXCEPTION '0199: Rolle % fehlt – nichts geändert', r; END IF;
  END LOOP;
  f := to_regprocedure(sig);
  IF f IS NULL THEN RAISE EXCEPTION '0199: Funktion % fehlt – nichts geändert', sig; END IF;
  SELECT count(*) INTO n FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'village_estate_tax';
  IF n <> 1 THEN RAISE EXCEPTION '0199: village_estate_tax ist % mal vorhanden (erwartet: genau eine Signatur) – nichts geändert', n; END IF;
  IF (SELECT p.prokind FROM pg_proc p WHERE p.oid = f) <> 'f' THEN
    RAISE EXCEPTION '0199: % ist keine gewöhnliche Funktion – nichts geändert', sig; END IF;
  svc_vorher := has_function_privilege('service_role', f, 'EXECUTE');

  -- 2) Entzug. Nichts wird gewährt.
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);

  -- 3) Nachprüfung in derselben Transaktion: wirksame Rechte (PUBLIC und Mitgliedschaften eingeschlossen)
  IF has_function_privilege('anon', f, 'EXECUTE') THEN
    RAISE EXCEPTION '0199: anon kann % weiterhin ausführen (anderer Rechteweg) – alles zurückgenommen', sig; END IF;
  IF has_function_privilege('authenticated', f, 'EXECUTE') THEN
    RAISE EXCEPTION '0199: authenticated kann % weiterhin ausführen (anderer Rechteweg) – alles zurückgenommen', sig; END IF;
  IF EXISTS (SELECT 1 FROM pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
              WHERE p.oid = f AND a.grantee = 0) THEN
    RAISE EXCEPTION '0199: PUBLIC hält weiterhin ein Recht an % – alles zurückgenommen', sig; END IF;
  svc_nachher := has_function_privilege('service_role', f, 'EXECUTE');
  IF svc_nachher IS DISTINCT FROM svc_vorher THEN
    RAISE EXCEPTION '0199: das Recht von service_role an % hätte sich geändert (vorher %, nachher %) – alles zurückgenommen',
      sig, svc_vorher, svc_nachher; END IF;
END $do$;
