-- FT4 E1 – Wartezeit und Takt des Zeitplans `supply-sweep`. NUR LESEND, keine Spieldaten; der Befehl selbst (mit Schlüssel) wird nicht ausgegeben.
-- Frage: Bricht der Aufrufer nach wenigen Sekunden ab? Ein Lauf rechnet bis zu 7 Sekunden (docs/ft4-e1-lasttest.md, Abschnitt 5).
-- `im_auftrag_ms` ist die eingetragene Wartezeit; ist sie leer, gilt die Vorgabe aus `vorgabe`. Nur in der Produktion ausführbar (Schemas cron und net).
BEGIN TRANSACTION READ ONLY;
SELECT j.jobname, j.schedule, j.active, substring(j.command FROM 'timeout_milliseconds\s*(?::=|=>)\s*''?([0-9]+)') AS im_auftrag_ms,
       (SELECT string_agg(substring(pg_get_function_arguments(p.oid) FROM 'timeout_milliseconds[^,]*'), ' | ') FROM pg_proc p WHERE p.pronamespace = 'net'::regnamespace AND p.proname = 'http_post') AS vorgabe,
       (SELECT e.extversion FROM pg_extension e WHERE e.extname = 'pg_net') AS pg_net
FROM cron.job j WHERE j.jobname = 'supply-sweep';
ROLLBACK;
