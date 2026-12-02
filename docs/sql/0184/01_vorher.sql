-- Begegnungspaket, Migration 0184 – 01 VORHER-Prüfung. NUR LESEND.
-- Ausführen unmittelbar VOR dem Einspielen von 0184/0185. Jede Zeile der Art "pruefung" muss ok = true zeigen.
-- Bei ok = false: nicht einspielen, nichts reparieren, Befund melden.
BEGIN TRANSACTION READ ONLY;

SELECT 'identitaet' AS art, current_database() AS datenbank,
       (SELECT d.oid FROM pg_database d WHERE d.datname = current_database()) AS datenbank_oid,
       current_setting('server_version') AS version, now() AS zeit,
       (SELECT max(id) FROM drizzle.__drizzle_migrations) AS hoechste_live_id;

SELECT 'pruefung' AS art, p.pruefung, p.ok, p.befund FROM (
  SELECT '0184 noch nicht im Live-Journal' AS pruefung, NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash = 'bd09f827972c6df17858fc17ffe082cfe2154506a6b6a76ecd9bece3b856fd1f') AS ok, '-' AS befund
  UNION ALL
  SELECT 'der öffentliche Stichtag, 04.12.2026 00:00 UTC, liegt noch in der Zukunft', now() < timestamptz '2026-12-04 00:00:00+00', now()::text
  UNION ALL
  SELECT 'Schalter und Rohstoffgeschäft existieren noch nicht', to_regprocedure('public.encounter_pack_since(text)') IS NULL AND to_regprocedure('public.encounter_resources(uuid,text,integer,integer)') IS NULL, '-'
  UNION ALL
  SELECT 'Wirkungstabelle: genau die elf bestehenden Boni', (SELECT count(*) = 11 FROM public.boon_effects)
         AND (SELECT string_agg(b.event || ':' || b.choice, ',' ORDER BY b.event, b.choice) FROM public.boon_effects b) = 'gast:frei,journeyman:host,journeyman:settle,lichtstube:reigen,monk:copy,orphan:adopt,ruin:shrine,stoerer:dulden,surveyor:map,wedding:feast,widow:shelter',
         (SELECT count(*)::text FROM public.boon_effects)
  UNION ALL
  SELECT 'der Wächter entspricht dem erwarteten Stand: alle Einfügestellen vorhanden, noch ohne Paket',
         (SELECT position('encounter_pack_since' in d) = 0
             AND position('since timestamptz; c0 timestamptz; boon boolean; req record;' in d) > 0
             AND position('  NEW.cost := price; NEW.created_at := now();' in d) > 0
             AND position('boon := EXISTS (SELECT 1 FROM public.boon_effects b WHERE b.event = NEW.event AND b.choice = NEW.choice);' in d) > 0
             AND position('IF boon AND now() >= since AND public.active_boons(NEW.seed_id, clock_timestamp()) >= 6 THEN' in d) > 0
            FROM (SELECT pg_get_functiondef('public.encounter_guard()'::regprocedure) AS d) q), '-'
  UNION ALL
  SELECT 'keine gespeicherte Antwort des Pakets trägt schon einen Preis',
         NOT EXISTS (SELECT 1 FROM public.encounters e WHERE e.cost <> 0 AND (e.event, e.choice) IN (('merchant','market'),('merchant','inn'),('fair','stall'),('fair','visit'),('harvest','feast'))), '-'
  UNION ALL
  SELECT 'der Ratsbuch-Stichtag steht unverändert auf 04.01.2100', public.ratsbuch_since() = timestamptz '2100-01-04 00:00:00+00', public.ratsbuch_since()::text
) p;

-- BESTAND für den Vergleich (gehört ins Protokoll).
SELECT 'bestand' AS art, count(*) AS antworten, coalesce(sum(cost), 0) AS summe_cost, md5(coalesce(string_agg(id::text || ':' || cost::text, ',' ORDER BY id), '')) AS pruefsumme FROM public.encounters;
-- Dörfer mit mehr als sechs laufenden Wachstumsboni (sie behalten alle; neue sind ab dem Stichtag gesperrt, bis weniger als sechs laufen).
SELECT 'ueber_sechs' AS art, s.realm AS welt, count(*) AS doerfer FROM (
  SELECT e.seed_id FROM public.encounters e JOIN public.boon_effects b ON b.event = e.event AND b.choice = e.choice
   WHERE e.created_at <= now() AND now() < e.created_at + make_interval(hours => b.hours) GROUP BY e.seed_id HAVING count(*) > 6) q
  JOIN public.seeds s ON s.id = q.seed_id GROUP BY s.realm ORDER BY s.realm;
SELECT 'laufende_boni' AS art, s.realm AS welt, count(*) AS boni, count(DISTINCT e.seed_id) AS doerfer FROM public.encounters e
  JOIN public.boon_effects b ON b.event = e.event AND b.choice = e.choice JOIN public.seeds s ON s.id = e.seed_id
 WHERE e.created_at <= now() AND now() < e.created_at + make_interval(hours => b.hours) GROUP BY s.realm ORDER BY s.realm;

ROLLBACK;
