-- Straßenarchiv und Wirtschaftsintegrität, Migration 0189 – 04 ROLLBACK DER MIGRATION (Schema zurück auf den Stand vor 0189).
-- NICHT Teil der Veröffentlichung. Nur durch Stephan. Im Normalfall NICHT nötig: Die alte Server-Fassung arbeitet mit
-- der migrierten Datenbank unverändert weiter (siehe 03_rollback_server.sql). Dieses Skript ist nur für den Fall, dass
-- die Migration selbst zurückgenommen werden soll, BEVOR sie gewirkt hat.
-- Vollständige Anweisung und Grenzen: docs/strassenarchiv-0189.md, Abschnitt "Rollback".
--
-- VORAUSSETZUNGEN (V2 bis V5 prüft das Skript selbst und bricht sonst ab, ohne etwas zu ändern)
--   V1  die alte Server-Fassung ist veröffentlicht, der Prüflauf-Cron abgeschaltet
--   V2  economy_sync_state.strict_since ist leer (sonst zuerst 03_rollback_server.sql)
--   V3  road_archive ist leer. Sobald eine archivierte Straße existiert, ist dieser Rollback GESPERRT: mit dem Archiv
--       ginge die Straße endgültig verloren und das überlebende Dorf fiele in den ursprünglichen Fehler zurück.
--       Dann gibt es nur noch den Weg nach vorn (Fehler im neuen Stand beheben) oder die Wiederherstellung einer
--       Datenbanksicherung – die auch alle Buchungen seit der Sicherung verwirft.
--   V4  kein Dorf steht oder stand mit dem Grund sql_divergent in Quarantäne (der Grund wäre danach nicht mehr zulässig)
--   V5  Kasse und SQL-Hochzeitskalender jedes Dorfs mit einer Straße sind nach dem Zurückstellen dieselben wie davor
--       (die alte Bauzeit darf keinen Wert bewegen)
--
-- WAS VERLOREN GEHT: das Protokoll integrity_events, der Prüfstand (wedding_audit_state, wedding_audit_retry) und die
--   Weltstand-Marken. Bei Bedarf vorher exportieren. Belege, Steuertage, Käufe und Quarantänen bleiben unberührt.
-- DANACH: Der Eintrag der Migration im Drizzle-Journal der Datenbank (drizzle.__drizzle_migrations) bleibt stehen.
--   Soll 0189 später erneut eingespielt werden, die Datei von Hand ausführen (sie ist wiederholbar) oder den
--   Journal-Eintrag entfernen. Der Code-Stand mit 0189 arbeitet auch ohne die Tabellen (alte Buchungswege), der
--   Prüflauf aber nicht.
BEGIN;
DO $$
DECLARE def text; fn text; n integer; bad integer; sample text;
  gate constant text := chr(10) || 'BEGIN' || chr(10) ||
    '  IF public.economy_sync_strict() AND coalesce(current_setting(''samenland.sync_v2'', true), '''') <> ''1'' THEN RAISE EXCEPTION ''server outdated''; END IF;' || chr(10);
  old_term constant text := 'wealth := least(30, (SELECT count(DISTINCT CASE WHEN r.seed_id = _seed THEN r.target_id ELSE r.seed_id END)::integer * 10 FROM public.first_roads r WHERE (r.seed_id = _seed OR r.target_id = _seed) AND public.road_done(r.seed_id, r.target_id) <= _at)) + 25 + stage*5';
  new_term constant text := 'wealth := least(30, 10 * ((SELECT count(DISTINCT CASE WHEN r.seed_id = _seed THEN r.target_id ELSE r.seed_id END)::integer FROM public.first_roads r WHERE (r.seed_id = _seed OR r.target_id = _seed) AND public.road_done(r.seed_id, r.target_id) <= _at) + (SELECT count(*)::integer FROM public.road_archive ra WHERE ra.seed_id = _seed AND ra.done_at <= _at AND _at < ra.ended_at))) + 25 + stage*5';
BEGIN
  -- ---- Voraussetzungen ----
  IF to_regclass('public.road_archive') IS NULL OR to_regclass('public.economy_sync_state') IS NULL THEN
    RAISE EXCEPTION 'Rollback 0189: die Migration ist nicht (vollständig) eingespielt';
  END IF;
  IF (SELECT strict_since FROM public.economy_sync_state) IS NOT NULL THEN
    RAISE EXCEPTION 'Rollback 0189: strict_since ist gesetzt – zuerst den Server zurücknehmen (03_rollback_server.sql)';
  END IF;
  IF EXISTS (SELECT 1 FROM public.road_archive) THEN
    RAISE EXCEPTION 'Rollback 0189: road_archive enthält % Straße(n) – gesperrt, die Straßen gingen endgültig verloren', (SELECT count(*) FROM public.road_archive);
  END IF;
  IF EXISTS (SELECT 1 FROM public.wedding_quarantine q WHERE q.reason = 'sql_divergent') THEN
    RAISE EXCEPTION 'Rollback 0189: es gibt Quarantänen mit dem Grund sql_divergent';
  END IF;
  def := pg_get_functiondef('public.road_done(uuid,uuid)'::regprocedure);
  IF position('public.road_finish(' IN def) = 0 THEN RAISE EXCEPTION 'Rollback 0189: road_done hat nicht die Fassung von 0189'; END IF;

  -- ---- Stand vorher ----
  CREATE TEMP TABLE r0189_before AS
    SELECT s.id, public.village_balance(s.id) AS bal,
           (SELECT md5(coalesce(string_agg(l.t::text || '=' || l.dowry::text, ',' ORDER BY l.t), ''))
              FROM public.village_wedding_list(s.id, now(), ARRAY['fisher','hunter','granary','dairy']) l) AS weddings
      FROM public.seeds s
     WHERE EXISTS (SELECT 1 FROM public.first_roads r WHERE r.seed_id = s.id OR r.target_id = s.id);

  -- ---- road_done: Fassung von 0029 ----
  EXECUTE $fn$
CREATE OR REPLACE FUNCTION public.road_done(_a uuid, _b uuid)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE a public.seeds; b public.seeds; ta timestamptz; tb timestamptz; t0 timestamptz; t1 timestamptz; fin timestamptz;
BEGIN
  SELECT * INTO a FROM public.seeds WHERE id = _a;
  SELECT * INTO b FROM public.seeds WHERE id = _b;
  SELECT min(created_at) INTO ta FROM public.first_roads WHERE seed_id = _a AND target_id = _b;
  SELECT min(created_at) INTO tb FROM public.first_roads WHERE seed_id = _b AND target_id = _a;
  t0 := LEAST(ta, tb); t1 := GREATEST(ta, tb);
  IF t0 IS NULL OR a.id IS NULL OR b.id IS NULL THEN RETURN NULL; END IF;
  fin := t0 + make_interval(hours => GREATEST(8, round(sqrt(power(a.x - b.x, 2) + power(a.y - b.y, 2)) * 0.5))::int);
  IF ta IS NOT NULL AND tb IS NOT NULL AND t1 < fin THEN RETURN t1 + (fin - t1) / 2; END IF;
  RETURN fin;
END $function$
  $fn$;

  -- ---- village_civic_wealth: Straßenterm von 0046 ----
  def := pg_get_functiondef('public.village_civic_wealth(uuid,timestamptz)'::regprocedure);
  n := (length(def) - length(replace(def, new_term, ''))) / length(new_term);
  IF n <> 1 THEN RAISE EXCEPTION 'Rollback 0189: village_civic_wealth enthält den Straßenterm von 0189 % mal statt einmal', n; END IF;
  EXECUTE replace(def, new_term, old_term);

  -- ---- die alten Buchungswege: Sperre entfernen ----
  FOREACH fn IN ARRAY ARRAY['public.wedding_receipts_book(uuid,jsonb)', 'public.wedding_settle(uuid,jsonb,timestamptz)',
                            'public.wedding_quarantine_set(uuid,text,integer[],jsonb)'] LOOP
    def := pg_get_functiondef(fn::regprocedure);
    n := (length(def) - length(replace(def, gate, ''))) / length(gate);
    IF n <> 1 THEN RAISE EXCEPTION 'Rollback 0189: % enthält die Sperre % mal statt einmal', fn, n; END IF;
    EXECUTE replace(def, gate, chr(10) || 'BEGIN' || chr(10));
  END LOOP;

  -- ---- Trigger, Funktionen, Tabellen von 0189 ----
  DROP TRIGGER IF EXISTS first_roads_archive ON public.first_roads;
  DROP TRIGGER IF EXISTS tax_receipts_sync_guard ON public.tax_receipts;
  DROP FUNCTION IF EXISTS public.first_roads_archive();
  DROP FUNCTION IF EXISTS public.tax_receipts_sync_guard();
  DROP FUNCTION IF EXISTS public.wedding_receipts_book_v2(uuid, jsonb, bigint);
  DROP FUNCTION IF EXISTS public.wedding_settle_v2(uuid, jsonb, timestamptz, bigint);
  DROP FUNCTION IF EXISTS public.wedding_quarantine_set_v2(uuid, text, integer[], jsonb, bigint);
  DROP FUNCTION IF EXISTS public.tax_receipts_book(uuid, jsonb, bigint);
  DROP FUNCTION IF EXISTS public.economy_integrity_check();
  DROP FUNCTION IF EXISTS public.integrity_event(text, uuid, text, jsonb);
  DROP FUNCTION IF EXISTS public.wedding_audit_advance(text, uuid, uuid);
  DROP FUNCTION IF EXISTS public.wedding_audit_touch(text);
  DROP FUNCTION IF EXISTS public.wedding_audit_retry_set(uuid, text, text);
  DROP FUNCTION IF EXISTS public.wedding_audit_retry_clear(uuid);
  DROP FUNCTION IF EXISTS public.economy_world_check(uuid, bigint);
  DROP FUNCTION IF EXISTS public.economy_sync_strict();
  DROP TABLE IF EXISTS public.wedding_audit_retry;
  DROP TABLE IF EXISTS public.wedding_audit_state;
  DROP TABLE IF EXISTS public.integrity_events;
  DROP TABLE IF EXISTS public.economy_sync_state;
  DROP TABLE IF EXISTS public.village_world_rev;
  DROP TABLE IF EXISTS public.road_archive;
  DROP FUNCTION IF EXISTS public.road_archive_guard();
  DROP FUNCTION IF EXISTS public.road_finish(integer, integer, integer, integer, timestamptz, timestamptz);
  DROP FUNCTION IF EXISTS public.road_hours(integer, integer, integer, integer);

  -- ---- Quarantänegründe wie vor 0189 ----
  ALTER TABLE public.wedding_quarantine DROP CONSTRAINT IF EXISTS wedding_quarantine_reason_check;
  ALTER TABLE public.wedding_quarantine ADD CONSTRAINT wedding_quarantine_reason_check
    CHECK (reason IN ('legacy_divergent', 'unanchored', 'chain_break', 'verify_failed'));

  -- ---- Vergleich: kein Kassenstand und kein SQL-Hochzeitskalender darf sich bewegt haben ----
  SELECT count(*)::integer, string_agg(b.id::text, ', ' ORDER BY b.id) FILTER (WHERE rn <= 5) INTO bad, sample
    FROM (SELECT b0.*, row_number() OVER (ORDER BY b0.id) AS rn FROM r0189_before b0
           WHERE b0.bal IS DISTINCT FROM public.village_balance(b0.id)
              OR b0.weddings IS DISTINCT FROM (SELECT md5(coalesce(string_agg(l.t::text || '=' || l.dowry::text, ',' ORDER BY l.t), ''))
                   FROM public.village_wedding_list(b0.id, now(), ARRAY['fisher','hunter','granary','dairy']) l)) b;
  IF bad > 0 THEN
    RAISE EXCEPTION 'Rollback 0189: die alte Bauzeit würde Kasse oder Hochzeitskalender von % Dorf/Dörfern ändern (z. B. %) — abgebrochen, nichts geändert', bad, sample;
  END IF;
  DROP TABLE r0189_before;
END $$;
COMMIT;
