-- Migration 0191 (Dorfaufgaben nacheinander) – 01 ZUSTAND. NUR LESEND. Vor und nach dem Einspielen ausführbar.
--   davor     beide Funktionen haben den alten Rumpf  -> 0191 kann eingespielt werden
--   danach    beide Funktionen haben den neuen Rumpf  -> 0191 ist vollständig eingespielt
--   abweichend alles andere (auch: eine alt, eine neu) -> nichts einspielen, nichts reparieren, melden
BEGIN TRANSACTION READ ONLY;
SELECT 'zustand' AS art, w.sig,
       coalesce(md5(p.prosrc), 'fehlt') AS md5_ist, w.alt AS md5_davor, w.neu AS md5_danach,
       CASE WHEN md5(p.prosrc) = w.neu THEN 'danach' WHEN md5(p.prosrc) = w.alt THEN 'davor' ELSE 'abweichend' END AS stand,
       position('pg_advisory_xact_lock(hashtextextended(''samenland.abandon'', 0))' IN coalesce(p.prosrc, '')) > 0 AS sperre_vorhanden,
       p.prosecdef AS security_definer, array_to_string(p.proconfig, ',') AS einstellungen, p.proacl::text AS rechte
FROM (VALUES
  ('abandon_village(uuid)', '3aa3da229510209f95dc32b508f7b496', 'df878dbca9ff93e52005e56470666bc6'),
  ('purge_user_data(uuid)', 'a802db8f3116a11c2a5bef49b1b835e9', '8789098f0e18d424a78c782b6d6707da')
) w(sig, alt, neu) LEFT JOIN pg_proc p ON p.oid = to_regprocedure('public.' || w.sig)
ORDER BY 2;
ROLLBACK;
