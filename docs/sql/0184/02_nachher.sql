-- Begegnungspaket, Migration 0184 – 02 NACHHER-Prüfung. NUR LESEND.
-- Ausführen unmittelbar NACH dem Einspielen von 0184/0185. Jede Zeile der Art "pruefung" muss ok = true zeigen.
BEGIN TRANSACTION READ ONLY;

SELECT 'identitaet' AS art, current_database() AS datenbank,
       (SELECT d.oid FROM pg_database d WHERE d.datname = current_database()) AS datenbank_oid,
       current_setting('server_version') AS version, now() AS zeit,
       (SELECT max(id) FROM drizzle.__drizzle_migrations) AS hoechste_live_id;

SELECT 'pruefung' AS art, p.pruefung, p.ok, p.befund FROM (
  SELECT '0184 steht im Live-Journal (Hash der Datei im Branch)' AS pruefung, EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash = '02260f7a15ae1c6b92e56b91069cda3f3f4c19b6c440cd25b97932e83c4076b3') AS ok, '-' AS befund
  UNION ALL
  SELECT 'Schalter: lab 05.12.2026, öffentliche Karten 09.12.2026, Dorf ohne Karte nie',
         public.encounter_pack_since('lab') = timestamptz '2026-12-05 00:00:00+00' AND public.encounter_pack_since('europe') = timestamptz '2026-12-09 00:00:00+00'
         AND public.encounter_pack_since('asia-2') = timestamptz '2026-12-09 00:00:00+00' AND public.encounter_pack_since(NULL) = timestamptz '2100-01-04 00:00:00+00', '-'
  UNION ALL
  SELECT 'Wirkungstabelle: elf bestehende Boni unverändert (Schwelle 0), drei neue mit ihrem Preis als Schwelle',
         (SELECT count(*) = 14 AND count(*) FILTER (WHERE b.min_cost = 0) = 11 FROM public.boon_effects b)
         AND (SELECT string_agg(b.event || ':' || b.choice || ':' || b.growth::float8 || ':' || b.hours || ':' || b.min_cost, ',' ORDER BY b.event, b.choice) FROM public.boon_effects b WHERE b.min_cost > 0)
             = 'fair:visit:0.05:72:20,harvest:feast:0.05:72:20,merchant:inn:0.05:72:15', '-'
  UNION ALL
  SELECT 'die elf bestehenden Boni: Rate und Dauer wie zuvor',
         (SELECT string_agg(b.event || ':' || b.choice || ':' || b.growth::float8 || ':' || b.hours, ',' ORDER BY b.event, b.choice) FROM public.boon_effects b WHERE b.min_cost = 0)
           = 'gast:frei:0.04:96,journeyman:host:0.15:72,journeyman:settle:0.08:168,lichtstube:reigen:0.05:120,monk:copy:0.08:120,orphan:adopt:0.05:168,ruin:shrine:0.1:120,stoerer:dulden:0.03:96,surveyor:map:0.05:168,wedding:feast:0.1:120,widow:shelter:0.06:168', '-'
  UNION ALL
  SELECT 'der Wächter trägt das Paket: Preise, Obergrenze und Rohstoffgeschäft je genau einmal',
         (SELECT position('pack := now() >= public.encounter_pack_since(' in d) > 0
             AND position('WHEN ''merchant:market'' THEN 60 WHEN ''merchant:inn'' THEN 15' in d) > 0
             AND position('WHEN ''fair:stall'' THEN 50 WHEN ''fair:visit'' THEN 20 WHEN ''harvest:feast'' THEN 20' in d) > 0
             AND position('IF boon AND (now() >= since OR pack) AND public.active_boons(NEW.seed_id, clock_timestamp()) >= 6 THEN' in d) > 0
             AND (length(d) - length(replace(d, 'public.encounter_resources(', ''))) / 27 = 2
            FROM (SELECT pg_get_functiondef('public.encounter_guard()'::regprocedure) AS d) q), '-'
  UNION ALL
  SELECT 'Rechte: Schalter, Rohstoffgeschäft und Bonuszählung für keinen Spieler ausführbar',
         NOT has_function_privilege('anon', 'public.encounter_pack_since(text)', 'EXECUTE') AND NOT has_function_privilege('authenticated', 'public.encounter_pack_since(text)', 'EXECUTE')
         AND NOT has_function_privilege('anon', 'public.encounter_resources(uuid,text,integer,integer)', 'EXECUTE') AND NOT has_function_privilege('authenticated', 'public.encounter_resources(uuid,text,integer,integer)', 'EXECUTE')
         AND NOT has_function_privilege('anon', 'public.active_boons(uuid,timestamptz)', 'EXECUTE') AND NOT has_function_privilege('authenticated', 'public.active_boons(uuid,timestamptz)', 'EXECUTE'), '-'
  UNION ALL
  SELECT 'Rohstoffbuch kennt die Buchungsart encounter; noch keine solche Buchung vor dem Stichtag',
         EXISTS (SELECT 1 FROM pg_constraint c WHERE c.conname = 'resource_ledger_kind_check' AND pg_get_constraintdef(c.oid) LIKE '%encounter%')
         AND (now() >= timestamptz '2026-12-05 00:00:00+00' OR NOT EXISTS (SELECT 1 FROM public.resource_ledger l WHERE l.kind = 'encounter')), '-'
  UNION ALL
  SELECT 'keine gespeicherte Antwort wurde verändert: vor dem Stichtag trägt keine Antwort des Pakets einen Preis',
         now() >= timestamptz '2026-12-05 00:00:00+00' OR NOT EXISTS (SELECT 1 FROM public.encounters e WHERE e.cost <> 0 AND (e.event, e.choice) IN (('merchant','market'),('merchant','inn'),('fair','stall'),('fair','visit'),('harvest','feast'))), '-'
  UNION ALL
  SELECT 'der Ratsbuch-Stichtag steht unverändert auf 04.01.2100', public.ratsbuch_since() = timestamptz '2100-01-04 00:00:00+00', '-'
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
