-- Migration 0237 (Dorffragen) – lesende Zustandsprüfung, unmittelbar vor und nach einem einzeln freigegebenen Lauf. Ändert nichts, nennt kein Dorf.
-- zustand: 'davor', 'danach' oder 'abweichend' -> anhalten, Stephan. antworten_pruefsumme muss vorher und nachher gleich sein
-- (die Migration ändert keine gespeicherte Antwort), solange dazwischen niemand antwortet; neue Antworten zeigt antworten.
BEGIN TRANSACTION READ ONLY;
SELECT CASE
    WHEN q.waechter = '751f145a358aec8ce8ce4ffc1580a9ef' AND q.boni = '0fa4a3c380e7e9ebd5b5eb0fed345df9' AND q.neu = 0 AND q.wirkungen = 14 THEN 'davor'
    WHEN q.waechter = 'bb7e54da10302f88ea0f473e9722b699' AND q.boni = 'd896ab7fb6bdf1fb92f822a88e49812b' AND q.neu = 3 AND q.wirkungen = 44 THEN 'danach'
    ELSE 'abweichend' END AS zustand, q.*,
  now() < timestamptz '2027-01-15 18:00:00+00' AS frist_eingehalten,
  (SELECT count(*) FROM public.encounters) AS antworten,
  (SELECT md5(coalesce(string_agg(e.id::text || e.event || e.choice || e.cost::text || e.created_at::text, ',' ORDER BY e.id), '')) FROM public.encounters e) AS antworten_pruefsumme,
  now() AS jetzt
FROM (SELECT
  (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.encounter_guard()')) AS waechter,
  (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.active_boons(uuid,timestamptz)')) AS boni,
  (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('dorffragen_since', 'dorffragen_answer', 'dorffragen_resources')) AS neu,
  (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE 'dorffragen%'
     AND (has_function_privilege('anon', p.oid, 'EXECUTE') OR has_function_privilege('authenticated', p.oid, 'EXECUTE'))) AS fremde_rechte,   -- muss 0 sein
  (SELECT count(*) FROM public.boon_effects) AS wirkungen) q;
ROLLBACK;
