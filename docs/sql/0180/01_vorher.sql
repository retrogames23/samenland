-- G0, Migration 0180 (Gemeindebauten auf der Karte: Standort und Platzierungszertifikat) – 01 VORHER-Prüfung. NUR LESEND.
-- Ausführen unmittelbar VOR dem Einspielen von 0180/0181. Jede Zeile der Art "pruefung" muss ok = true zeigen.
-- Bei ok = false: nicht einspielen, nichts reparieren, Befund melden.
BEGIN TRANSACTION READ ONLY;

SELECT 'identitaet' AS art, current_database() AS datenbank,
       (SELECT d.oid FROM pg_database d WHERE d.datname = current_database()) AS datenbank_oid,
       current_setting('server_version') AS version, now() AS zeit,
       (SELECT max(id) FROM drizzle.__drizzle_migrations) AS hoechste_live_id;

SELECT 'pruefung' AS art, p.pruefung, p.ok, p.befund FROM (
  SELECT '0180 noch nicht im Live-Journal' AS pruefung, NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash = '0903a58c54d8ff51c8fac988dae7ee113b7ba55202a2b397ec705ccd65d13adc') AS ok, '-' AS befund
  UNION ALL
  SELECT 'civic_sites und civic_place_certs existieren noch nicht', to_regclass('public.civic_sites') IS NULL AND to_regclass('public.civic_place_certs') IS NULL, '-'
  UNION ALL
  SELECT 'civic_place und civic_place_redeem existieren noch nicht', to_regprocedure('public.civic_place(uuid,text)') IS NULL AND to_regprocedure('public.civic_place_redeem(uuid,text)') IS NULL, '-'
  UNION ALL
  SELECT 'civic_open ist vorhanden und noch ohne Platzprüfung', to_regprocedure('public.civic_open(uuid,text,integer)') IS NOT NULL
         AND position('civic_place_redeem' in pg_get_functiondef(to_regprocedure('public.civic_open(uuid,text,integer)'))) = 0, '-'
  UNION ALL
  SELECT 'civic_open enthält die Einfügestelle genau einmal',
         (SELECT (length(d) - length(replace(d, a, ''))) / length(a) = 1 FROM (SELECT pg_get_functiondef(to_regprocedure('public.civic_open(uuid,text,integer)')) AS d,
                 '  INSERT INTO public.civic_stages (seed_id, item, price, budget, need_wood, need_stone, build_days)'::text AS a) q), '-'
  UNION ALL
  SELECT 'Stufenliste: spital 1-3 und waage 1-2 mit Kette und Schritt',
         (SELECT string_agg(d.item || '=' || d.chain || d.step::text, ',' ORDER BY d.item) FROM public.civic_stage_defs d) = 'spital1=spital1,spital2=spital2,spital3=spital3,waage1=waage1,waage2=waage2',
         (SELECT string_agg(d.item || '=' || d.chain || d.step::text, ',' ORDER BY d.item) FROM public.civic_stage_defs d)
) p;

-- BESTAND für den Vergleich nach dem Einspielen (gehört ins Protokoll).
SELECT 'bestand' AS art, count(*) AS kaufzeilen, coalesce(sum(cost), 0) AS summe_cost, md5(string_agg(id::text || ':' || cost::text, ',' ORDER BY id)) AS pruefsumme FROM public.purchases;
SELECT 'stufen' AS art, count(*) AS stufenzeilen, md5(coalesce(string_agg(c.seed_id::text || ':' || c.item || ':' || c.price::text || ':' || coalesce(c.material_at::text, '-') || ':' || coalesce(c.done_at::text, '-'), ',' ORDER BY c.seed_id, c.item), '')) AS pruefsumme FROM public.civic_stages c;
-- Dörfer, die eine Kette schon begonnen haben: sie wählen ihren Platz nach dem Einspielen nachträglich (civic_place).
SELECT 'begonnene_ketten' AS art, s.realm AS welt, d.chain AS kette, count(DISTINCT c.seed_id) AS doerfer
  FROM public.civic_stages c JOIN public.civic_stage_defs d ON d.item = c.item JOIN public.seeds s ON s.id = c.seed_id GROUP BY s.realm, d.chain ORDER BY s.realm, d.chain;

ROLLBACK;
