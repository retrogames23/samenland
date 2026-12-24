-- FT3-3 E9 Bestandsdörfer – Stufe 2: Export der Welt einer Karte (docs/ft3-3-e9-bestandspruefung.md). NUR LESEN.
-- Ändert nichts (READ ONLY, endet mit ROLLBACK). Eine Zeile mit einem JSON-Dokument: die Eingaben, aus denen der Server
-- die Welt der Steuer baut (treasury.server.ts calculateTreasury → loadEconomyInput(realm) → loadEconomyRows), mit
-- denselben Filtern und derselben Reihenfolge, dazu die gebuchte Bevölkerung ('steuer') für den Abgleich.
-- Abweichungen vom Server, beide beabsichtigt:
--   seeds: der Server liest alle Spalten; exportiert werden nur die, die die Berechnung verwendet. Statt user_id steht
--     hat_spieler (ja/nein): Dörfer mit und ohne Spieler wachsen nach verschiedenen Regeln, die Kennung selbst zählt nicht.
--     Kein owner, kein user_id, kein Dorfname, keine Angaben zum Schulzen.
--   encounters: der Server liest alle Spalten; exportiert wird alles außer user_id.
-- fassung und anzahl: Zeilenzahl je Datensatz, eigens gezählt. Daran erkennt die Auswertung (scripts/e9-bestand) eine beim
--   Übertragen gekürzte Datei. Fassung 1 (Export vom 21.12.2026) hatte beides nicht.
-- building_moves fehlt, weil die Steuer es nicht lädt (Begründung im Prüfplan).
-- Der Kartenname in p ist ein Platzhalter (hier 'europe'); je Karte einmal ausführen. Erst nach Freigabe durch Stephan.
BEGIN TRANSACTION READ ONLY;
WITH p AS (SELECT 'europe'::text AS realm),
ids AS (SELECT id FROM public.seeds WHERE realm = (SELECT realm FROM p))
SELECT json_build_object(
  'fassung', 2,
  'realm', (SELECT realm FROM p),
  'exportiert', now(),
  'anzahl', json_build_object(
    'seeds', (SELECT count(*) FROM public.seeds x WHERE x.id IN (SELECT id FROM ids)),
    'purchases', (SELECT count(*) FROM public.purchases x WHERE x.seed_id IN (SELECT id FROM ids)),
    'blessings', (SELECT count(*) FROM public.blessings x WHERE x.seed_id IN (SELECT id FROM ids)),
    'charters', (SELECT count(*) FROM public.charters x WHERE x.seed_id IN (SELECT id FROM ids)),
    'encounters', (SELECT count(*) FROM public.encounters x WHERE x.seed_id IN (SELECT id FROM ids)),
    'roads', (SELECT count(*) FROM public.first_roads x WHERE x.seed_id IN (SELECT id FROM ids)),
    'votes', (SELECT count(*) FROM public.twin_votes x WHERE x.seed_id IN (SELECT id FROM ids)),
    'works', (SELECT count(*) FROM public.twin_works x WHERE x.seed_id IN (SELECT id FROM ids)),
    'gifts', (SELECT count(*) FROM public.gifts x WHERE x.to_seed IN (SELECT id FROM ids)),
    'civic', (SELECT count(*) FROM public.civic_sites x WHERE x.realm = (SELECT realm FROM p)),
    'roadArchive', (SELECT count(*) FROM public.road_archive x WHERE x.seed_id IN (SELECT id FROM ids)),
    'worldRev', (SELECT count(*) FROM public.village_world_rev x WHERE x.seed_id IN (SELECT id FROM ids)),
    'steuer', (SELECT count(*) FROM public.tax_receipts x WHERE x.seed_id IN (SELECT id FROM ids))),
  'seeds', (SELECT coalesce(json_agg(json_build_object('id', x.id, 'x', x.x, 'y', x.y, 'realm', x.realm, 'created_at', x.created_at, 'hat_spieler', x.user_id IS NOT NULL) ORDER BY x.created_at, x.id), '[]') FROM public.seeds x WHERE x.id IN (SELECT id FROM ids)),
  'purchases', (SELECT coalesce(json_agg(json_build_object('id', x.id, 'seed_id', x.seed_id, 'item', x.item, 'created_at', x.created_at, 'x', x.x, 'y', x.y) ORDER BY x.created_at, x.id), '[]') FROM public.purchases x WHERE x.seed_id IN (SELECT id FROM ids)),
  'blessings', (SELECT coalesce(json_agg(json_build_object('id', x.id, 'seed_id', x.seed_id, 'created_at', x.created_at) ORDER BY x.id), '[]') FROM public.blessings x WHERE x.seed_id IN (SELECT id FROM ids)),
  'charters', (SELECT coalesce(json_agg(json_build_object('id', x.id, 'seed_id', x.seed_id, 'path', x.path, 'created_at', x.created_at) ORDER BY x.id), '[]') FROM public.charters x WHERE x.seed_id IN (SELECT id FROM ids)),
  'encounters', (SELECT coalesce(json_agg(json_build_object('id', x.id, 'seed_id', x.seed_id, 'event', x.event, 'choice', x.choice, 'cost', x.cost, 'created_at', x.created_at, 'request_id', x.request_id) ORDER BY x.created_at, x.id), '[]') FROM public.encounters x WHERE x.seed_id IN (SELECT id FROM ids)),
  'roads', (SELECT coalesce(json_agg(json_build_object('id', x.id, 'seed_id', x.seed_id, 'target_id', x.target_id, 'created_at', x.created_at) ORDER BY x.created_at, x.id), '[]') FROM public.first_roads x WHERE x.seed_id IN (SELECT id FROM ids)),
  'votes', (SELECT coalesce(json_agg(json_build_object('id', x.id, 'seed_id', x.seed_id, 'partner_id', x.partner_id, 'pact', x.pact, 'created_at', x.created_at) ORDER BY x.id), '[]') FROM public.twin_votes x WHERE x.seed_id IN (SELECT id FROM ids)),
  'works', (SELECT coalesce(json_agg(json_build_object('id', x.id, 'seed_id', x.seed_id, 'partner_id', x.partner_id, 'work', x.work, 'cost', x.cost, 'created_at', x.created_at) ORDER BY x.id), '[]') FROM public.twin_works x WHERE x.seed_id IN (SELECT id FROM ids)),
  'gifts', (SELECT coalesce(json_agg(json_build_object('id', x.id, 'from_seed', x.from_seed, 'to_seed', x.to_seed, 'kind', x.kind, 'created_at', x.created_at) ORDER BY x.id), '[]') FROM public.gifts x WHERE x.to_seed IN (SELECT id FROM ids)),
  'civic', (SELECT coalesce(json_agg(json_build_object('seed_id', x.seed_id, 'chain', x.chain, 'x', x.x, 'y', x.y, 'created_at', x.created_at, 'stage', x.stage, 'build_from', x.build_from, 'build_until', x.build_until) ORDER BY x.seed_id, x.chain), '[]') FROM public.civic_sites x WHERE x.realm = (SELECT realm FROM p)),
  'roadArchive', (SELECT coalesce(json_agg(json_build_object('seed_id', x.seed_id, 'done_at', x.done_at, 'ended_at', x.ended_at) ORDER BY x.id), '[]') FROM public.road_archive x WHERE x.seed_id IN (SELECT id FROM ids)),
  'worldRev', (SELECT coalesce(json_agg(json_build_object('seed_id', x.seed_id, 'rev', x.rev) ORDER BY x.seed_id), '[]') FROM public.village_world_rev x WHERE x.seed_id IN (SELECT id FROM ids)),
  'steuer', (SELECT coalesce(json_agg(json_build_object('seed_id', x.seed_id, 'day', x.day, 'population', x.population, 'assessed_at', x.assessed_at) ORDER BY x.seed_id, x.day), '[]') FROM public.tax_receipts x WHERE x.seed_id IN (SELECT id FROM ids))
) AS welt;
ROLLBACK;
