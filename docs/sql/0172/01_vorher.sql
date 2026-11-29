-- D15, Migration 0172 (Monumentpreise bis zur Hansestadt) – 01 VORHER-Prüfung. NUR LESEND.
-- Ausführen unmittelbar VOR dem Einspielen von 0172/0173. Jede Zeile der Art "pruefung" muss ok = true zeigen.
-- Bei ok = false: nicht einspielen, nichts reparieren, Befund melden.
BEGIN TRANSACTION READ ONLY;

SELECT 'identitaet' AS art, current_database() AS datenbank,
       (SELECT d.oid FROM pg_database d WHERE d.datname = current_database()) AS datenbank_oid,
       current_setting('server_version') AS version, now() AS zeit,
       (SELECT max(id) FROM drizzle.__drizzle_migrations) AS hoechste_live_id;

SELECT 'pruefung' AS art, p.pruefung, p.ok, p.befund FROM (
  SELECT '0172 noch nicht im Live-Journal' AS pruefung, NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash = '075192ed7fd15fed655c744df39d29ea5def7726eadf32320a98939c8e23169e') AS ok, '-' AS befund
  UNION ALL
  SELECT 'purchase_guard kennt noch keine Monumentraten', position('monument_deposit_price' in pg_get_functiondef('public.purchase_guard()'::regprocedure)) = 0, '-'
  UNION ALL
  SELECT 'die neuen Funktionen gibt es noch nicht', to_regprocedure('public.monument_price_since(text)') IS NULL AND to_regprocedure('public.monument_step_price(uuid,text)') IS NULL, '-'
  UNION ALL
  SELECT 'Patchstelle purchase_guard a) genau einmal', (length(d.g) - length(replace(d.g, '  IF price IS NULL THEN RAISE EXCEPTION ''unknown item''; END IF;', ''))) / length('  IF price IS NULL THEN RAISE EXCEPTION ''unknown item''; END IF;') = 1, '-' FROM (SELECT pg_get_functiondef('public.purchase_guard()'::regprocedure) g) d
  UNION ALL
  SELECT 'Patchstelle purchase_guard b) genau einmal', (length(d.g) - length(replace(d.g, '  IF prev IS NOT NULL AND NOT EXISTS (SELECT 1 FROM purchases WHERE seed_id = NEW.seed_id AND item = prev) THEN RAISE EXCEPTION ''previous step open''; END IF;', ''))) > 0
         AND position('IF prev IS NOT NULL AND NOT EXISTS' in substr(d.g, position('IF prev IS NOT NULL AND NOT EXISTS' in d.g) + 10)) = 0, '-' FROM (SELECT pg_get_functiondef('public.purchase_guard()'::regprocedure) g) d
  UNION ALL
  SELECT 'Patchstelle purchase_material genau einmal', position('    nw := round(NEW.cost::numeric / 40);' in d.g) > 0 AND position('    ns := CASE WHEN NEW.cost >= 500 THEN round(NEW.cost::numeric / 60) ELSE 0 END;' in d.g) > 0
         AND position('NEW.cost::numeric / 40' in substr(d.g, position('NEW.cost::numeric / 40' in d.g) + 10)) = 0, '-' FROM (SELECT pg_get_functiondef('public.purchase_material()'::regprocedure) g) d
  UNION ALL
  SELECT 'quest_guard und princely_task_met tragen die Stiftungs-Ausnahme (Stand 0165)', position('^stift:(spital|waage):' in pg_get_functiondef('public.quest_guard()'::regprocedure)) > 0
         AND position('^stift:(spital|waage):' in pg_get_functiondef('public.princely_task_met(uuid,text,timestamp with time zone)'::regprocedure)) > 0, '-'
  UNION ALL
  SELECT 'keine Zeile sieht schon wie eine Monumentrate aus', (SELECT count(*) FROM public.purchases WHERE item ~ '^(belfry|theater|cathedral|university|exchange|orangery|opera|harvest|guildtower|lighthouse)[1-9]:r') = 0,
         (SELECT count(*)::text FROM public.purchases WHERE item ~ '^(belfry|theater|cathedral|university|exchange|orangery|opera|harvest|guildtower|lighthouse)[1-9]:r')
) p;

-- BESTAND für den Vergleich nach dem Einspielen (gehört ins Protokoll): Zeilen und Summe aller Käufe, Monumentstufen je Welt.
SELECT 'bestand' AS art, count(*) AS kaufzeilen, coalesce(sum(cost), 0) AS summe_cost, md5(string_agg(id::text || ':' || cost::text, ',' ORDER BY id)) AS pruefsumme FROM public.purchases;
SELECT 'monumente' AS art, s.realm AS welt, count(DISTINCT p.seed_id) AS doerfer_mit_begonnenem_monument, count(*) AS gekaufte_stufen
  FROM public.purchases p JOIN public.seeds s ON s.id = p.seed_id
 WHERE p.item ~ '^(belfry|theater|cathedral|university|exchange|orangery|opera|harvest|guildtower|lighthouse)[1-9]$' GROUP BY s.realm ORDER BY s.realm;

ROLLBACK;
