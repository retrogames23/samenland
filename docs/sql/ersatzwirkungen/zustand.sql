-- Ersatzwirkungen (Vorlage) – lesende Zustandsprüfung, unmittelbar vor und nach einem einzeln freigegebenen Lauf. Ändert nichts, nennt kein Dorf.
-- zustand: 'davor', 'danach' (eingespielt, auf jeder Karte aus), 'aktiv' (mindestens eine Karte hat einen Stichtag) oder 'abweichend' -> anhalten, Stephan.
-- antworten_pruefsumme muss vorher und nachher gleich sein, solange dazwischen niemand antwortet.
BEGIN TRANSACTION READ ONLY;
SELECT CASE
    WHEN q.waechter = 'bb7e54da10302f88ea0f473e9722b699' AND q.boni = 'd896ab7fb6bdf1fb92f822a88e49812b' AND q.neu = 0 THEN 'davor'
    WHEN q.waechter = '8205df38630bba7be27de63a7b05cd90' AND q.boni = '482a529ef83acd6785a20b856595fda7' AND q.neu = 2 THEN CASE WHEN q.schalter = '270ddf7e6aaa6b64415346ade04cb218' THEN 'danach' ELSE 'aktiv' END
    ELSE 'abweichend' END AS zustand, q.*,
  (SELECT count(*) FROM public.encounters) AS antworten,
  (SELECT md5(coalesce(string_agg(e.id::text || e.event || e.choice || e.cost::text || e.created_at::text, ',' ORDER BY e.id), '')) FROM public.encounters e) AS antworten_pruefsumme,
  now() AS jetzt
FROM (SELECT
  (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.encounter_guard()')) AS waechter,
  (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.active_boons(uuid,timestamptz)')) AS boni,
  (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.ersatz_since(text)')) AS schalter,
  (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('ersatz_since', 'ersatz_answer')) AS neu,
  (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE 'ersatz\_%'
     AND (has_function_privilege('anon', p.oid, 'EXECUTE') OR has_function_privilege('authenticated', p.oid, 'EXECUTE'))) AS fremde_rechte) q;   -- muss 0 sein
ROLLBACK;
