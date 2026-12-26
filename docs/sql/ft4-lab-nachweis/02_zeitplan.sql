-- FT4 E1 – Läufe des Zeitplans `supply-sweep` in den letzten 24 Stunden. NUR LESEND, keine Spieldaten, kein Schlüssel im Ergebnis.
-- Erwartet: 95 bis 97 Läufe, 0 Fehlläufe. HTTP-Antworten hebt die Plattform nur kurz auf; `antworten` ist deshalb kleiner als `laeufe`.
-- Erwartet dort: schlecht = 0, mit_fehler = 0. Nur in der Produktion ausführbar (Schemas cron und net); kein lokaler Test.
BEGIN TRANSACTION READ ONLY;
SELECT (SELECT count(*) FROM cron.job j WHERE j.jobname = 'supply-sweep' AND j.active) AS aktiv, l.laeufe, l.fehllaeufe, l.letzter, h.antworten, h.schlecht, h.mit_fehler, h.laengste_ms, h.tage
FROM (SELECT count(*) AS laeufe, count(*) FILTER (WHERE d.status <> 'succeeded') AS fehllaeufe, max(d.start_time) AS letzter
        FROM cron.job_run_details d JOIN cron.job j ON j.jobid = d.jobid WHERE j.jobname = 'supply-sweep' AND d.start_time > now() - interval '24 hours') l,
     (SELECT count(*) AS antworten, count(*) FILTER (WHERE r.status_code <> 200) AS schlecht, count(*) FILTER (WHERE (r.content::jsonb ->> 'fehler')::int > 0) AS mit_fehler,
             max((r.content::jsonb ->> 'ms')::int) AS laengste_ms, sum((r.content::jsonb ->> 'tage')::int) AS tage
        FROM net._http_response r WHERE r.created > now() - interval '24 hours' AND r.content LIKE '{"dran":%') h;
ROLLBACK;
