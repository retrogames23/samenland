-- FT3-3 P1 – Rücknahme von Migration 0215. VORLAGE für eine eigene Migration mit eigener Freigabe, NICHT eingespielt.
-- Nur möglich, solange keine Karte einen Stichtag hat und keine Zeile gebucht ist; sonst Abbruch ohne Änderung.
-- Danach ist der Stand von vor 0215 wiederhergestellt. Zurückgegeben wird ausschließlich, was 0215 selbst entzogen hat: das Standardrecht
-- SELECT, INSERT von sandbox_exec an neuen Tabellen in public – und nur, wenn der Tabellenkommentar den Entzug vermerkt und seither niemand
-- dieses Standardrecht verändert hat. Andere Rollen, Tabellen und Plattformrechte bleiben unberührt.
DO $ruecknahme_0215$
DECLARE entzogen boolean; ersteller text; vorgabe text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  LOCK TABLE public.versorgung_tage IN ACCESS EXCLUSIVE MODE;
  IF EXISTS (SELECT 1 FROM public.versorgung_tage) THEN RAISE EXCEPTION 'Rücknahme 0215: es sind Versorgungstage gebucht. Nichts geändert'; END IF;
  IF public.versorgung_since(NULL) IS NOT NULL OR EXISTS (SELECT 1 FROM public.seeds s WHERE public.versorgung_since(s.realm) IS NOT NULL) THEN
    RAISE EXCEPTION 'Rücknahme 0215: eine Karte hat einen Stichtag. Nichts geändert';
  END IF;
  SELECT coalesce(obj_description(c.oid, 'pg_class'), '') LIKE '%[0215: Standardrecht SELECT, INSERT von sandbox\_exec entzogen]%', pg_get_userbyid(c.relowner)
    INTO entzogen, ersteller FROM pg_class c WHERE c.oid = 'public.versorgung_tage'::regclass;
  IF entzogen AND EXISTS (SELECT 1 FROM pg_roles r WHERE r.rolname = 'sandbox_exec') THEN
    SELECT string_agg(a.privilege_type, ', ' ORDER BY a.privilege_type) INTO vorgabe FROM pg_default_acl d, aclexplode(d.defaclacl) a
     WHERE pg_get_userbyid(d.defaclrole) = ersteller AND d.defaclobjtype = 'r' AND d.defaclnamespace IN (0, 'public'::regnamespace) AND a.grantee <> 0 AND pg_get_userbyid(a.grantee) = 'sandbox_exec';
    IF vorgabe IS NOT NULL THEN RAISE EXCEPTION 'Rücknahme 0215: Standardrecht von sandbox_exec wurde seither verändert (%). Nichts geändert', vorgabe; END IF;
    EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public GRANT SELECT, INSERT ON TABLES TO sandbox_exec', ersteller);
  END IF;
  DROP FUNCTION public.versorgung_pruefung(uuid);
  DROP FUNCTION public.versorgung_book(uuid, jsonb, bigint, integer);
  DROP FUNCTION public.versorgung_zeile_fehler(jsonb, jsonb);
  DROP FUNCTION public.versorgung_since(text);
  DROP TABLE public.versorgung_tage;
  DROP FUNCTION public.versorgung_schreibschutz();
END $ruecknahme_0215$;
