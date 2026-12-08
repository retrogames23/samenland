-- Begegnungspaket, Migration 0184 – 02 NACHHER-Prüfung. NUR LESEND.
-- Ausführen unmittelbar NACH dem Einspielen von 0184/0185. Jede Zeile der Art "pruefung" muss ok = true zeigen.
-- Hash: Die Migrationsdatei wurde am 04.12.2026 präzisiert (Besitzerprüfung der Kalenderprüfungen, siehe Kopf der
-- Datei). Ein Journal trägt den Hash der Datei, wie sie eingespielt wurde: eine neue Umgebung den heutigen (erster
-- Wert), die Live-Datenbank den der Fassung vom Einspielen (zweiter Wert). Beide gelten.
BEGIN TRANSACTION READ ONLY;

SELECT 'identitaet' AS art, current_database() AS datenbank,
       (SELECT d.oid FROM pg_database d WHERE d.datname = current_database()) AS datenbank_oid,
       current_setting('server_version') AS version, now() AS zeit,
       (SELECT max(id) FROM drizzle.__drizzle_migrations) AS hoechste_live_id;

SELECT 'pruefung' AS art, p.pruefung, p.ok, p.befund FROM (
  SELECT '0184 steht im Journal (Hash der heutigen Datei oder der Fassung vom Live-Einspielen)' AS pruefung, EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash IN ('654a926818b8d6e8cd3e4bb816c7ce5c206dc9cfc1a39822aeb71cb47b8f15fa', 'a0b8d4e687d7320fe32af39d4d983efa3945d24887437e0b26a13e8d3c48719b')) AS ok, '-' AS befund
  UNION ALL
  SELECT 'Schalter: lab 03.12.2026, öffentliche Karten 04.12.2026, Dorf ohne Karte nie',
         public.encounter_pack_since('lab') = timestamptz '2026-12-03 00:00:00+00' AND public.encounter_pack_since('europe') = timestamptz '2026-12-04 00:00:00+00'
         AND public.encounter_pack_since('asia-2') = timestamptz '2026-12-04 00:00:00+00' AND public.encounter_pack_since(NULL) = timestamptz '2100-01-04 00:00:00+00', '-'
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
         AND (now() >= timestamptz '2026-12-03 00:00:00+00' OR NOT EXISTS (SELECT 1 FROM public.resource_ledger l WHERE l.kind = 'encounter')), '-'
  UNION ALL
  SELECT 'Altbestand zählt nicht: Bonuszählung und Rohstoffpause verlangen den Paketzeitpunkt der Karte',
         position('e.created_at >= public.encounter_pack_since((SELECT s.realm FROM public.seeds s WHERE s.id = _seed))' in pg_get_functiondef('public.active_boons(uuid,timestamptz)'::regprocedure)) > 0
         AND position('AND e.created_at >= public.encounter_pack_since(rm)' in pg_get_functiondef('public.encounter_resources(uuid,text,integer,integer)'::regprocedure)) > 0, '-'
  UNION ALL
  SELECT 'kein Altbestand der Paketwahlen läuft als Wachstumsbonus',
         NOT EXISTS (SELECT 1 FROM public.encounters e JOIN public.boon_effects b ON b.event = e.event AND b.choice = e.choice AND b.min_cost > 0 JOIN public.seeds s ON s.id = e.seed_id
                      WHERE e.created_at < public.encounter_pack_since(s.realm) AND public.active_boons(e.seed_id, e.created_at)
                            <> (SELECT count(*) FROM public.encounters o JOIN public.boon_effects ob ON ob.event = o.event AND ob.choice = o.choice AND ob.min_cost = 0
                                 WHERE o.seed_id = e.seed_id AND o.created_at <= e.created_at AND e.created_at < o.created_at + make_interval(hours => ob.hours))), '-'
  UNION ALL
  SELECT 'der Ratsbuch-Stichtag steht unverändert auf 04.01.2100', public.ratsbuch_since() = timestamptz '2100-01-04 00:00:00+00', '-'
) p;

-- ALTBESTAND (gehört ins Protokoll; Zeilen, Summe und Prüfsumme müssen der VORHER-Prüfung gleichen, solange keine Karte ihren Paketzeitpunkt erreicht hat).
SELECT 'altbestand_gesamt' AS art, count(*) AS zeilen, coalesce(sum(e.cost), 0) AS summe_cost, md5(coalesce(string_agg(e.id::text || ':' || e.cost::text || ':' || e.created_at::text, ',' ORDER BY e.id), '')) AS pruefsumme
  FROM public.encounters e LEFT JOIN public.seeds s ON s.id = e.seed_id
 WHERE e.cost <> 0 AND (e.event, e.choice) IN (('merchant','market'),('merchant','inn'),('fair','stall'),('fair','visit'),('harvest','feast')) AND e.created_at < public.encounter_pack_since(s.realm);
-- BESTAND für den Vergleich (gehört ins Protokoll).
SELECT 'bestand' AS art, count(*) AS antworten, coalesce(sum(cost), 0) AS summe_cost, md5(coalesce(string_agg(id::text || ':' || cost::text, ',' ORDER BY id), '')) AS pruefsumme FROM public.encounters;
-- Dörfer mit mehr als sechs laufenden Wachstumsboni (sie behalten alle; neue sind ab dem Stichtag gesperrt, bis weniger als sechs laufen).
SELECT 'ueber_sechs' AS art, s.realm AS welt, count(*) AS doerfer FROM (
  SELECT e.seed_id FROM public.encounters e JOIN public.boon_effects b ON b.event = e.event AND b.choice = e.choice JOIN public.seeds s ON s.id = e.seed_id
   WHERE e.created_at <= now() AND now() < e.created_at + make_interval(hours => b.hours) AND (b.min_cost = 0 OR (e.cost >= b.min_cost AND e.created_at >= public.encounter_pack_since(s.realm))) GROUP BY e.seed_id HAVING count(*) > 6) q
  JOIN public.seeds s ON s.id = q.seed_id GROUP BY s.realm ORDER BY s.realm;
SELECT 'laufende_boni' AS art, s.realm AS welt, count(*) AS boni, count(DISTINCT e.seed_id) AS doerfer FROM public.encounters e
  JOIN public.boon_effects b ON b.event = e.event AND b.choice = e.choice JOIN public.seeds s ON s.id = e.seed_id
 WHERE e.created_at <= now() AND now() < e.created_at + make_interval(hours => b.hours) AND (b.min_cost = 0 OR (e.cost >= b.min_cost AND e.created_at >= public.encounter_pack_since(s.realm))) GROUP BY s.realm ORDER BY s.realm;

ROLLBACK;
