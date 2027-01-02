-- Rücknahme der Vorlage Großbauten ab Kleinstadt. NUR nach ausdrücklicher Freigabe durch Stephan und nur, solange keine Karte den Stichtag erreicht
-- hat: danach können Kleinstädte schon einen dieser Bauten begonnen haben.
DO $ruecknahme$
DECLARE
  rate CONSTANT oid := to_regprocedure('public.monument_deposit_price(uuid,text,integer)'); kauf CONSTANT oid := to_regprocedure('public.purchase_guard()');
  alt CONSTANT text := $s$need_rank := CASE mkey WHEN 'cathedral' THEN 4 WHEN 'university' THEN 4 WHEN 'exchange' THEN 4 WHEN 'orangery' THEN 4 WHEN 'opera' THEN 5 ELSE 3 END;$s$;
BEGIN
  PERFORM set_config('lock_timeout', '5s', true);
  IF (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = rate) IS DISTINCT FROM 'a6684a6ec4eb8e2e48a6cd292ee4cccf' OR (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = kauf) IS DISTINCT FROM 'ba087ff9de3ee5eb5635a2fb3a8013d7' THEN
    RAISE EXCEPTION 'Rücknahme Großbauten: nicht genau eingespielt – nichts geändert'; END IF;
  IF EXISTS (SELECT 1 FROM (SELECT DISTINCT s.realm FROM public.seeds s UNION SELECT 'europe') x WHERE now() >= public.grossbau_since(x.realm)) THEN
    RAISE EXCEPTION 'Rücknahme Großbauten: der Stichtag ist erreicht – nichts geändert'; END IF;
  -- Der Schalter wurde seit dem Einspielen ersetzt (ein Stichtag war gesetzt), auch wenn er heute wieder leer ist: Ob er erreicht war, lässt sich
  -- nicht mehr sehen. Alle neuen Funktionen stammen sonst aus derselben Transaktion. Dann ist die Rücknahme eine eigene Entscheidung.
  IF (SELECT count(DISTINCT p.xmin::text) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('grossbau_since', 'grossbau_rang')) <> 1 THEN
    RAISE EXCEPTION 'Rücknahme Großbauten: der Schalter war schon einmal gesetzt – nichts geändert'; END IF;
  EXECUTE replace(pg_get_functiondef(rate), $s$need_rank := CASE WHEN mkey IN ('cathedral', 'university', 'exchange', 'orangery') THEN public.grossbau_rang(_seed) WHEN mkey = 'opera' THEN 5 ELSE 3 END;$s$, alt);
  EXECUTE replace(pg_get_functiondef(kauf), $s$need_rank := CASE WHEN mkey IN ('cathedral', 'university', 'exchange', 'orangery') THEN public.grossbau_rang(NEW.seed_id) WHEN mkey = 'opera' THEN 5 ELSE 3 END;$s$, alt);
  IF (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = rate) <> '464d1321bd442043b366a6401de89521' OR (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = kauf) <> '45b93753cc3710c3df04e59fe8dcab7b' THEN
    RAISE EXCEPTION 'Rücknahme Großbauten: Nachprüfung fehlgeschlagen – nichts geändert'; END IF;
  DROP FUNCTION public.grossbau_rang(uuid), public.grossbau_since(text);
END $ruecknahme$;
