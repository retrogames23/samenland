-- P2-B07: Zustand der beiden Funktionen. NUR LESEN. Vor dem Einreihen und vor dem Lauf müssen beide Zeilen "davor" melden, nach dem Lauf beide "danach".
SELECT f.name,
       CASE WHEN p.oid IS NULL THEN 'fehlt'
            WHEN md5(p.prosrc) = f.davor THEN 'davor'
            WHEN md5(replace(p.prosrc, f.neu, f.alt)) = f.davor AND position(f.neu IN p.prosrc) > 0 THEN 'danach'
            ELSE 'abweichend' END AS zustand,
       md5(p.prosrc) AS pruefsumme
FROM (VALUES
  ('monument_deposit_price', 'public.monument_deposit_price(uuid, text, integer)', '9f0fa98467caa1353b2577ae0d8efb96',
   '  IF mstep = 1 THEN' || chr(10) || '    need_rank := CASE mkey', '  IF mstep = 1 AND n = 1 THEN' || chr(10) || '    need_rank := CASE mkey'),
  ('purchase_guard', 'public.purchase_guard()', 'b881509d785080a8fe7fac9a8e130171',
   '  IF mkey IS NOT NULL AND mstep = 1 THEN' || chr(10) || '    need_rank := CASE mkey',
   '  IF mkey IS NOT NULL AND mstep = 1 AND public.monument_paid(NEW.seed_id, NEW.item) = 0 THEN' || chr(10) || '    need_rank := CASE mkey')
) AS f(name, signatur, davor, alt, neu)
LEFT JOIN pg_proc p ON p.oid = to_regprocedure(f.signatur)
ORDER BY f.name;
