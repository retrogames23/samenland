-- VORLAGE, KEINE MIGRATION (docs/grossbauten-kleinstadt.md, Beschluss B von Stephan, 02.01.2027): Dom, Universität, Börse und Klostergarten ab Kleinstadt
-- statt ab Handelsstadt. Sie steht außerhalb des Journals; Nummer, Stichtag, Übernahme und Lauf brauchen jeweils Stephans Freigabe.
-- Spiegel: src/game/grossbau-ab.ts. Test: src/lib/grossbauten-kleinstadt.pg.test.ts.
-- Auch eingespielt ändert sie nichts: grossbau_since ist auf jeder Karte NULL (aus), grossbau_rang gibt dann 4. Ein Stichtag ist eine eigene Migration,
-- die nur grossbau_since ersetzt, zusammen mit KOPPLUNGSSTART im Code, für jede Karte derselbe Augenblick, immer ein UTC-Tagesbeginn.
-- Geändert wird allein der verlangte Rang für die erste Stufe (Kauf und erste Rate). Preise, Material, Reihenfolge und jede gebuchte Zeile bleiben.
-- Eine Anweisung. Zustand davor -> anwenden, genau eingespielt -> nichts tun, alles andere -> Abbruch.
DO $grossbau$
DECLARE
  rate CONSTANT oid := to_regprocedure('public.monument_deposit_price(uuid,text,integer)'); kauf CONSTANT oid := to_regprocedure('public.purchase_guard()');
  alt CONSTANT text := $s$need_rank := CASE mkey WHEN 'cathedral' THEN 4 WHEN 'university' THEN 4 WHEN 'exchange' THEN 4 WHEN 'orangery' THEN 4 WHEN 'opera' THEN 5 ELSE 3 END;$s$; r text; k text; neu integer;
BEGIN
  PERFORM set_config('lock_timeout', '5s', true);
  r := (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = rate); k := (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = kauf);
  neu := (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('grossbau_since', 'grossbau_rang'));
  IF r = 'a6684a6ec4eb8e2e48a6cd292ee4cccf' AND k = 'ba087ff9de3ee5eb5635a2fb3a8013d7' AND neu = 2 AND (SELECT md5(string_agg(concat_ws('|', p.proname, pg_get_function_identity_arguments(p.oid), pg_get_function_result(p.oid), l.lanname, p.prosecdef, p.proretset, p.proconfig, CASE WHEN p.proname LIKE '%\_since' THEN '' ELSE p.provolatile::text || md5(p.prosrc) END), E'\n' ORDER BY p.proname COLLATE "C", p.oid))
     FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('grossbau_since', 'grossbau_rang')) = '88720cc3419e7c8ed9a16aef5f05b416' THEN RETURN; END IF;   -- schon eingespielt
  IF r IS DISTINCT FROM '464d1321bd442043b366a6401de89521' OR k IS DISTINCT FROM '45b93753cc3710c3df04e59fe8dcab7b' OR neu <> 0 THEN RAISE EXCEPTION 'Großbauten ab Kleinstadt: unerwarteter Zustand – nichts geändert'; END IF;

  CREATE FUNCTION public.grossbau_since(_realm text) RETURNS timestamptz LANGUAGE sql IMMUTABLE SET search_path TO 'public'
  AS $f$ SELECT NULL::timestamptz $f$;
  -- der Rang für die erste Stufe der vier Großbauten: 3 Kleinstadt ab dem Stichtag, davor 4 Handelsstadt
  CREATE FUNCTION public.grossbau_rang(_seed uuid) RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
  AS $f$ SELECT CASE WHEN coalesce((SELECT now() >= public.grossbau_since(s.realm) FROM public.seeds s WHERE s.id = _seed), false) THEN 3 ELSE 4 END $f$;
  REVOKE ALL ON FUNCTION public.grossbau_since(text), public.grossbau_rang(uuid) FROM PUBLIC, anon, authenticated;
  GRANT EXECUTE ON FUNCTION public.grossbau_since(text) TO service_role;

  EXECUTE replace(pg_get_functiondef(rate), alt, $s$need_rank := CASE WHEN mkey IN ('cathedral', 'university', 'exchange', 'orangery') THEN public.grossbau_rang(_seed) WHEN mkey = 'opera' THEN 5 ELSE 3 END;$s$);
  EXECUTE replace(pg_get_functiondef(kauf), alt, $s$need_rank := CASE WHEN mkey IN ('cathedral', 'university', 'exchange', 'orangery') THEN public.grossbau_rang(NEW.seed_id) WHEN mkey = 'opera' THEN 5 ELSE 3 END;$s$);
  IF (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = rate) <> 'a6684a6ec4eb8e2e48a6cd292ee4cccf' OR (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = kauf) <> 'ba087ff9de3ee5eb5635a2fb3a8013d7' THEN
    RAISE EXCEPTION 'Großbauten ab Kleinstadt: Nachprüfung fehlgeschlagen – nichts geändert'; END IF;
END $grossbau$;
