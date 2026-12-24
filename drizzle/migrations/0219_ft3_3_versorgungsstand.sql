-- Migration 0219: FT3-3 P3 – der letzte gebuchte Versorgungsstand eines Dorfs für den Server (Auftrag Stephan 24.12.2026;
-- docs/ft3-3-p3-kassenabgleich.md). EINE Anweisung (ein DO-Block). Vorbereitet, NICHT eingespielt, bis Stephan es ausdrücklich
-- freigibt. Achtung: Was auf main im Journal steht, läuft beim nächsten Lauf des Workers mit (docs/lovable-datenbankmigrationen.md).
-- Liegt beim Einspielen schon eine andere 0219 auf main, wird DIESE Datei umnummeriert, Inhalt sonst unverändert.
--
-- Wirkung: legt genau eine Funktion an. Keine Tabelle, keine Zeile, kein Tabellenrecht, kein Stichtag, keine bestehende Funktion.
--   versorgungsstand(uuid)  liefert tag, getreide, mehl, kaese des höchsten gebuchten Versorgungstags – sonst nichts. NULL heißt
--                           ausschließlich: für dieses Dorf ist noch kein Tag gebucht. Ein fehlendes Argument oder ein
--                           Anfangsbestand ohne Tag ist ein Fehler. Nur service_role darf sie ausführen.
-- Sie läuft mit den Rechten des Eigentümers (SECURITY DEFINER), weil service_role die Tabelle nicht lesen darf und das so bleibt (0215).
-- Der Name beginnt absichtlich nicht mit „versorgung_“: 0215 und docs/sql/ft3-3-p1/zustand.sql erkennen ihren Stand an genau diesen
-- Funktionen und bleiben so unverändert gültig.
-- Sie wartet höchstens zwei Sekunden auf eine Sperre (Tabellenumbau durch eine andere Migration), nie auf eine Buchung.
--
-- Zustände: Funktion fehlt -> angelegt; genau diese vorhanden -> nichts getan, Hinweis; alles andere -> Abbruch ohne Änderung.
-- Rücknahme: docs/sql/ft3-3-p3/ruecknahme.sql. Lesende Zustandsprüfung: docs/sql/ft3-3-p3/zustand.sql. Tests: src/lib/ft3-3-p3.pg.test.ts.
-- Eine DO-Anweisung ist unteilbar. Kein EXCEPTION-Teil. Diese Datei NICHT teilen, keine Trennmarke einfügen.
DO $samenland_0219_atomar$
DECLARE
  soll CONSTANT text := '190c86ad799c5503b5fb9c8e6dd85716';
  ist text; fremd text; davor text; danach text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  IF to_regclass('public.versorgung_tage') IS NULL OR to_regprocedure('public.versorgung_book(uuid, jsonb, bigint, integer)') IS NULL
     OR to_regprocedure('public.versorgung_since(text)') IS NULL OR to_regprocedure('public.economy_integrity_check()') IS NULL THEN
    RAISE EXCEPTION '0219: Voraussetzung fehlt (0189 oder 0215 nicht eingespielt). Nichts geändert';
  END IF;

  SELECT string_agg(concat_ws('|', pg_get_function_identity_arguments(p.oid), pg_get_function_result(p.oid), l.lanname, p.prosecdef, p.provolatile, p.proretset, p.proconfig, md5(p.prosrc),
        (SELECT string_agg(CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.privilege_type || ' ' || a.is_grantable, ',' ORDER BY a.grantee, a.privilege_type) FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE a.grantee <> p.proowner)), E'\n')
      INTO ist FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'versorgungsstand';
  IF ist IS NOT NULL THEN
    IF md5(ist) = soll THEN RAISE NOTICE '0219: bereits eingespielt – nichts getan'; RETURN; END IF;
    RAISE EXCEPTION '0219: versorgungsstand ist schon vorhanden und weicht ab (%). Nichts geändert', md5(ist);
  END IF;
  SELECT string_agg(pruefung || '=' || fehler, ',' ORDER BY pruefung) INTO davor FROM public.economy_integrity_check();

  CREATE FUNCTION public.versorgungsstand(_seed uuid)
   RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' SET lock_timeout TO '2s'
  AS $fn$
DECLARE z record;
BEGIN
  IF _seed IS NULL THEN RAISE EXCEPTION 'versorgungsstand: Dorf fehlt'; END IF;
  SELECT t.tag, t.art, t.getreide, t.mehl, t.kaese INTO z FROM public.versorgung_tage t WHERE t.seed_id = _seed ORDER BY t.tag DESC LIMIT 1;
  IF NOT FOUND THEN RETURN NULL; END IF;
  -- 0215 bucht den Anfangsbestand nur zusammen mit dem ersten Tag: steht er allein, ist die Historie beschädigt
  IF z.art <> 'tag' THEN RAISE EXCEPTION 'versorgungsstand: Anfangsbestand ohne Versorgungstag'; END IF;
  RETURN jsonb_build_object('tag', z.tag, 'getreide', z.getreide, 'mehl', z.mehl, 'kaese', z.kaese);
END $fn$;
  REVOKE ALL ON FUNCTION public.versorgungsstand(uuid) FROM PUBLIC, anon, authenticated, service_role;
  IF EXISTS (SELECT 1 FROM pg_roles r WHERE r.rolname = 'sandbox_exec') THEN REVOKE ALL ON FUNCTION public.versorgungsstand(uuid) FROM sandbox_exec; END IF;
  GRANT EXECUTE ON FUNCTION public.versorgungsstand(uuid) TO service_role;
  COMMENT ON FUNCTION public.versorgungsstand(uuid) IS 'FT3-3 P3 (0219): letzter gebuchter Versorgungstag eines Dorfs mit Endbestand (tag, getreide, mehl, kaese in Hundertsteln); NULL = noch kein Tag gebucht. Nur service_role.';

  -- Nachprüfung: genau diese Funktion mit genau diesen Rechten, auch wirksam; sonst Abbruch
  SELECT string_agg(concat_ws('|', pg_get_function_identity_arguments(p.oid), pg_get_function_result(p.oid), l.lanname, p.prosecdef, p.provolatile, p.proretset, p.proconfig, md5(p.prosrc),
        (SELECT string_agg(CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END || ' ' || a.privilege_type || ' ' || a.is_grantable, ',' ORDER BY a.grantee, a.privilege_type) FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE a.grantee <> p.proowner)), E'\n')
      INTO ist FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'versorgungsstand';
  IF md5(ist) IS DISTINCT FROM soll THEN RAISE EXCEPTION '0219: Funktion oder Rechte wie nicht vorgesehen (%, %). Nichts geändert', md5(ist), ist; END IF;
  SELECT string_agg(r.rolname || CASE WHEN i.oid = r.oid THEN '' ELSE ' nach SET ROLE ' || i.rolname END, ', ' ORDER BY r.rolname, i.rolname) INTO fremd FROM pg_roles r JOIN pg_roles i ON i.oid = r.oid OR pg_has_role(r.oid, i.oid, 'SET')
   WHERE r.rolname IN ('anon', 'authenticated', 'sandbox_exec') AND has_function_privilege(i.oid, 'public.versorgungsstand(uuid)'::regprocedure, 'EXECUTE');
  IF fremd IS NOT NULL THEN RAISE EXCEPTION '0219: nicht vorgesehenes Ausführungsrecht: %. Nichts geändert', fremd; END IF;
  SELECT string_agg(pruefung || '=' || fehler, ',' ORDER BY pruefung) INTO danach FROM public.economy_integrity_check();
  IF danach IS DISTINCT FROM davor THEN RAISE EXCEPTION '0219: economy_integrity_check() hat sich verändert (% -> %)', davor, danach; END IF;
END $samenland_0219_atomar$;
