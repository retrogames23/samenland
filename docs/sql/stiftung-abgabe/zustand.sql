-- Stiftung mit Abgabe (Vorlage) – lesende Zustandsprüfung, unmittelbar vor und nach einem einzeln freigegebenen Lauf. Ändert nichts, nennt kein Dorf.
-- zustand: 'davor', 'danach' (eingespielt, auf jeder Karte aus), 'aktiv' (mindestens eine Karte hat einen Stichtag) oder 'abweichend' -> anhalten, Stephan.
-- zeilen_pruefsumme muss vorher und nachher gleich sein, solange dazwischen niemand stiftet. fremde_rechte muss 0 sein.
BEGIN TRANSACTION READ ONLY;
SELECT CASE
    WHEN q.row_price = '2e64d0523601ab9d6c812c3ae09702a4' AND q.keep = '5ef28bfc0c566f38ee006ca7fdefa769' AND q.enter = '912c519e1094c2d610cbfd2ab449e93c' AND q.open = 'da101ef8797feaaaf5f1107a1811d630' AND q.close = '5e8094b92bd1eaa69df7e1a26abf4f66' AND q.grenze = 'cef44cfe83a826cfb8cdecf4998ab005' AND q.overview = 'a11d7afee8c3e005657d13df17beaab5' AND q.refresh = 'e6b3324e0b6746f2fa4efddeec531c21' AND q.walk = '712c338de335a6308e584deaa7c5eb3f' AND q.neu = 0 AND NOT q.spalte THEN 'davor'
    WHEN q.row_price = '4e84fc9b9adb8e334eec9aa1f92275b2' AND q.keep = 'af5077f4518d3ada0a98ad8efa35ee89' AND q.enter = 'b8a8006fbb53f8b34835a7e509ac5cb6' AND q.open = '2ed5428806d0c5c1b7da3d744ce78b07' AND q.close = '1f79b503bc45b68b8d267753965bdd11' AND q.grenze = 'fee89245eba3cf2b92b49913c8cca277' AND q.overview = '26bfad37488271be879d8d3ec737d183' AND q.refresh = '382cb7bbf2ddad9602f3acc3bd475c12' AND q.walk = 'e49b761056d16fd15b708421adc1ab3a' AND q.neu = 4 AND q.spalte THEN CASE WHEN q.schalter = '270ddf7e6aaa6b64415346ade04cb218' THEN 'danach' ELSE 'aktiv' END
    ELSE 'abweichend' END AS zustand, q.*,
  (SELECT count(*) FROM public.stift_stages x WHERE x.done_at IS NULL) AS offene_stufen,
  (SELECT md5(coalesce(string_agg(x.seed_id::text || x.bau || x.nr || ':' || x.price || ':' || x.paid || ':' || coalesce(x.done_at::text, '-'), ',' ORDER BY x.seed_id, x.bau, x.nr), '')) FROM public.stift_stages x) AS zeilen_pruefsumme,
  now() AS jetzt
FROM (SELECT
  (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.stift_row_price(uuid,text,integer)')) AS row_price,
  (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.stift_stages_keep()')) AS keep,
  (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.stift_enter(uuid,text,integer)')) AS enter,
  (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.stift_open(uuid,text,integer)')) AS open,
  (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.stift_close(uuid,text,integer,integer)')) AS close,
  (SELECT md5(pg_get_constraintdef(c.oid)) FROM pg_constraint c WHERE c.conrelid = to_regclass('public.stift_stages') AND c.conname = 'stift_stages_until') AS grenze,
  (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.stift_overview(uuid,integer)')) AS overview,
  (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.resource_refresh_try(uuid,date)')) AS refresh,
  (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.village_balance_walk(uuid,timestamptz,timestamptz)')) AS walk,
  (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.stift_abgabe_since(text)')) AS schalter,
  (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('stift_abgabe_since', 'stift_abgabe', 'stift_stufen', 'stift_umstellen')) AS neu,
  EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = to_regclass('public.stift_stages') AND a.attname = 'price_alt' AND NOT a.attisdropped) AS spalte,
  (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('stift_abgabe_since', 'stift_abgabe', 'stift_stufen', 'stift_umstellen')
     AND (has_function_privilege('anon', p.oid, 'EXECUTE') OR has_function_privilege('authenticated', p.oid, 'EXECUTE'))) AS fremde_rechte) q;
ROLLBACK;
