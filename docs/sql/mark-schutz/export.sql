-- Schutz der Mark, Abgleich vor der Veröffentlichung: ein Ergebnis (eine Zeile, eine Spalte JSON). NUR LESEND.
-- Liefert Dorfkerne mit Gründungszeit, platzierte und übrige Käufe, Umsetzungen, Pflanzungen, Gemeindebauten und Straßen aller
-- öffentlichen Karten sowie die Eingaben, aus denen das Spiel Wachstum und Bauplätze rechnet. Keine Namen, keine Konten:
-- statt user_id nur, ob das Dorf einen Spieler hat. Das Ergebnis bleibt außerhalb des Repositorys.
-- Auswertung mit altem und neuem Spielcode: docs/mark-schutz.md, Abschnitt „Abgleich vor der Veröffentlichung“.
BEGIN TRANSACTION READ ONLY;
WITH d AS (SELECT s.* FROM public.seeds s WHERE s.realm <> 'lab')
SELECT json_build_object(
  'exportiert', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
  'nur_lesend', current_setting('transaction_read_only'),
  'rolle', current_user,
  'seeds', (SELECT json_agg(json_build_array(d.id, d.realm, d.x, d.y, d.created_at, d.user_id IS NOT NULL) ORDER BY d.created_at, d.id) FROM d),
  'purchases', (SELECT json_agg(json_build_array(t.seed_id, t.item, t.created_at, t.x, t.y) ORDER BY t.created_at, t.id) FROM public.purchases t JOIN d ON d.id = t.seed_id),
  'moves', (SELECT json_agg(json_build_array(t.seed_id, t.item, t.created_at, t.x, t.y) ORDER BY t.created_at, t.id) FROM public.building_moves t JOIN d ON d.id = t.seed_id),
  'plantings', (SELECT json_agg(json_build_array(t.seed_id, t.kind, t.created_at, t.x, t.y) ORDER BY t.created_at, t.id) FROM public.plantings t JOIN d ON d.id = t.seed_id),
  'civic', (SELECT json_agg(json_build_array(t.seed_id, t.chain, t.x, t.y, t.created_at, t.stage, t.build_from, t.build_until) ORDER BY t.created_at, t.seed_id) FROM public.civic_sites t JOIN d ON d.id = t.seed_id),
  'roads', (SELECT json_agg(json_build_array(t.seed_id, t.target_id, t.created_at) ORDER BY t.created_at, t.seed_id, t.target_id) FROM public.first_roads t JOIN d ON d.id = t.seed_id),
  'votes', (SELECT json_agg(json_build_array(t.seed_id, t.partner_id, t.pact, t.created_at) ORDER BY t.created_at, t.seed_id) FROM public.twin_votes t JOIN d ON d.id = t.seed_id),
  'blessings', (SELECT json_agg(json_build_array(t.seed_id, t.created_at) ORDER BY t.created_at, t.seed_id) FROM public.blessings t JOIN d ON d.id = t.seed_id),
  'charters', (SELECT json_agg(json_build_array(t.seed_id, t.path, t.created_at) ORDER BY t.created_at, t.seed_id) FROM public.charters t JOIN d ON d.id = t.seed_id),
  'encounters', (SELECT json_agg(json_build_array(t.seed_id, t.event, t.choice, t.cost, t.created_at) ORDER BY t.created_at, t.seed_id) FROM public.encounters t JOIN d ON d.id = t.seed_id)
) AS export;
ROLLBACK;
