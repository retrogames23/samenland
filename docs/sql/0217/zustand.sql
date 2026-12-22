-- FT2-3, Migration 0217 – lesende Zustandsprüfung (docs/ft2-3.md): vor dem Lauf, nach dem Lauf und vor der Veröffentlichung.
-- Ändert nichts (READ ONLY, endet mit ROLLBACK). Erwartung:
--   vorher : zustand = 'davor',  stichtag 'fehlt',      passt = false
--   nachher: zustand = 'danach', stichtag '2027-01-04', passt = true (= FT2_3_DAY im Code dieses Stands)
-- 'abweichend' oder sperre_ok = false → anhalten, Stephan vorlegen.
-- frist_offen: Bis zur ersten Umstellung (Asien, 2027-01-03 15:00 UTC) bleiben mindestens 48 Stunden. Vor dem Lauf und vor der
-- Veröffentlichung muss der Wert true sein.
BEGIN TRANSACTION READ ONLY;
WITH f AS (
  SELECT to_regprocedure('public.ft2_3_since(text)') AS fn, to_regprocedure('public.market_guard()') AS g
), k AS (
  SELECT realm AS r FROM public.seeds UNION SELECT unnest(ARRAY['us-west','us-west-2','us-east','us-east-2','europe','europe-2','europe-3','europe-4','europe-5','asia','asia-2','lab'])
), v AS (
  SELECT r, CASE WHEN (SELECT fn FROM f) IS NULL THEN 'fehlt'
    ELSE coalesce((xpath('/row/s/text()', query_to_xml(format('SELECT public.ft2_3_since(%L)::text AS s', r), false, true, '')))[1]::text, 'NULL') END AS s FROM k
), z AS (
  SELECT (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = f.g) AS waechter_md5, f.fn IS NOT NULL AS hat_schalter,
    (SELECT string_agg(DISTINCT s, ',') FROM v) AS stichtag, (SELECT count(*) FROM v) AS karten,
    CASE WHEN f.fn IS NULL THEN NULL ELSE has_function_privilege('anon', f.fn, 'EXECUTE') OR has_function_privilege('authenticated', f.fn, 'EXECUTE') END AS client_darf,
    CASE WHEN f.fn IS NULL THEN NULL ELSE has_function_privilege('service_role', f.fn, 'EXECUTE') END AS server_darf,
    EXISTS (SELECT 1 FROM pg_constraint c WHERE c.conrelid = 'public.market_sales'::regclass AND c.contype = 'u' AND pg_get_constraintdef(c.oid) = 'UNIQUE (seed_id, day)')
      AND EXISTS (SELECT 1 FROM pg_trigger t WHERE t.tgrelid = 'public.market_sales'::regclass AND t.tgfoid = f.g AND t.tgenabled = 'O') AS sperre_ok
  FROM f
)
SELECT z.*,
  CASE WHEN NOT hat_schalter AND waechter_md5 = 'decd54299569358de468af967a63a708' THEN 'davor'
       WHEN hat_schalter AND waechter_md5 = '0b5ce710b4a8d392e389cd9ff6cd3509' AND stichtag = '2027-01-04' AND NOT client_darf AND server_darf THEN 'danach'
       ELSE 'abweichend' END AS zustand,
  stichtag = '2027-01-04' AS passt,
  clock_timestamp() <= timestamptz '2027-01-03 15:00:00+00' - interval '48 hours' AS frist_offen,
  clock_timestamp() AS jetzt
FROM z;
ROLLBACK;
