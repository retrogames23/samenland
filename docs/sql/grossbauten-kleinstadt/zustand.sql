-- Großbauten ab Kleinstadt (Vorlage) – lesende Zustandsprüfung, unmittelbar vor und nach einem einzeln freigegebenen Lauf. Ändert nichts, nennt kein Dorf.
-- zustand: 'davor', 'danach' (eingespielt, auf jeder Karte aus), 'aktiv' (eine Karte hat einen Stichtag) oder 'abweichend' -> anhalten, Stephan.
-- fremde_rechte muss 0 sein.
BEGIN TRANSACTION READ ONLY;
SELECT CASE
    WHEN q.rate = '464d1321bd442043b366a6401de89521' AND q.kauf = '45b93753cc3710c3df04e59fe8dcab7b' AND q.neu = 0 THEN 'davor'
    WHEN q.rate = 'a6684a6ec4eb8e2e48a6cd292ee4cccf' AND q.kauf = 'ba087ff9de3ee5eb5635a2fb3a8013d7' AND q.neu = 2 THEN CASE WHEN q.schalter = '270ddf7e6aaa6b64415346ade04cb218' THEN 'danach' ELSE 'aktiv' END
    ELSE 'abweichend' END AS zustand, q.*, now() AS jetzt
FROM (SELECT
  (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.monument_deposit_price(uuid,text,integer)')) AS rate,
  (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.purchase_guard()')) AS kauf,
  (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.grossbau_since(text)')) AS schalter,
  (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('grossbau_since', 'grossbau_rang')) AS neu,
  (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('grossbau_since', 'grossbau_rang')
     AND (has_function_privilege('anon', p.oid, 'EXECUTE') OR has_function_privilege('authenticated', p.oid, 'EXECUTE'))) AS fremde_rechte) q;
ROLLBACK;
