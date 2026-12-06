-- Migration 0192 – 02 RÜCKNAHME, NUR ENTWURF. Kein Teil des Journals, wird von keinem Werkzeug ausgeführt.
-- Nicht freigegeben. Eine Rücknahme in der Produktion wäre eine eigene Migration mit eigener Nummer und eigener
-- Freigabe durch Stephan; dieser Entwurf ist ihre geprüfte Vorlage (src/lib/hochzeit-archiv-0192.pg.test.ts, Fälle U).
--
-- Was er kann – und was bewusst nicht:
--   * Er nimmt die Korrektur NUR für Dörfer zurück, in denen seit 0192 noch KEIN Hochzeitsbeleg dazugekommen ist
--     (Belege exakt wie belegt, genau die Archivzeile von 0192, keine aktive Quarantäne). Dann ist der Zustand danach
--     der vor 0192: keine Archivzeile, eine aktive Quarantäne (legacy_divergent, derselbe Belegindex) – als NEUE Zeile,
--     weil Quarantänezeilen unveränderlich sind; die von 0192 freigegebene Zeile bleibt als Geschichte stehen.
--   * Seit 0192 gebuchte Steuertage bleiben stehen. Sie hängen nicht an der Archivzeile (die Steuer liest sie nicht).
--   * Ist in einem Dorf seit 0192 ein Hochzeitsbeleg dazugekommen, bricht er ab und ändert NICHTS: Diese Belege sind
--     unter dem Kalender MIT der Archivzeile gebucht. Ohne sie wären sie selbst abweichend (anderer Zeitpunkt bzw.
--     Folgetermin). Das zurückzunehmen heißt, das Dorf wissentlich wieder zu sperren – das entscheidet Stephan gesondert
--     (docs/hochzeit-archiv-0192.md, Abschnitt Rücknahme). Belege und Steuerquittungen werden nie gelöscht.
--   * Dörfer im Zustand "davor" (0192 nie gelaufen) und fehlende Dörfer werden übersprungen.
-- Die Archivzeile kann nur gelöscht werden, wenn der Schutz-Trigger road_archive_guard für diese eine Anweisung
-- ausgeschaltet wird (er verweigert jedes Löschen, solange das Dorf besteht). Das geschieht innerhalb der Anweisung
-- und wird in ihr wieder eingeschaltet; jeder Fehler nimmt auch das zurück.
DO $samenland_0192_ruecknahme$
DECLARE
  snapshot CONSTANT timestamptz := timestamptz '2026-12-06 09:20:13.425081+00';
  kasse_ab CONSTANT timestamptz := timestamptz '2026-11-12 00:00:00+00';
  f record;
  belege_fremd integer; archiv integer; q_aktiv integer; abw integer; abw_erwartet integer;
  archiv_id bigint; freigabe record; snap_vor integer; snap_nach integer; neu bigint;
  zurueck integer := 0; davor integer := 0; fehlt integer := 0;
  schutz_aus boolean := false;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  FOR f IN SELECT * FROM (VALUES
    ('048e29db-1c34-4a72-b534-d7f777fa666a'::uuid, 'Thunis Hideout', timestamptz '2026-12-01 03:06:59.922+00', timestamptz '2026-12-01 03:06:59.923+00',
     '[[0, "2026-11-16T14:06:59.922+00:00", 38, null], [1, "2026-12-01T03:06:59.922+00:00", 68, "2026-12-06T16:06:59.922+00:00"]]'::jsonb, 1, 6),
    ('ce7d6d61-3fa1-426d-b5da-6a5351e702c9'::uuid, 'Starigard', timestamptz '2026-11-23 22:19:53.546+00', timestamptz '2026-11-23 22:19:53.547+00',
     '[[0, "2026-11-23T22:19:53.546+00:00", 56, null]]'::jsonb, 0, 71),
    ('d3a5c831-3ae7-4ae2-989a-52c444b23513'::uuid, 'Antifanti', timestamptz '2026-11-22 14:31:04.483+00', timestamptz '2026-11-22 14:31:04.484+00',
     '[[0, "2026-11-22T14:31:04.483+00:00", 50, null]]'::jsonb, 0, 59),
    ('1a691725-6bed-4a41-925b-0a28a3c3c0df'::uuid, 'Hinterwald', timestamptz '2026-11-26 12:07:19.724+00', timestamptz '2026-11-26 12:07:19.725+00',
     '[[0, "2026-11-26T12:07:19.724+00:00", 44, null]]'::jsonb, 0, 6)
  ) AS t(seed, dorf, von, bis, belege, idx, kasse_plus) ORDER BY t.seed
  LOOP
    IF NOT EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = f.seed) THEN
      fehlt := fehlt + 1;
      RAISE NOTICE '0192-Rücknahme: % (%) ist nicht vorhanden – übersprungen', f.dorf, f.seed;
      CONTINUE;
    END IF;
    PERFORM pg_advisory_xact_lock(public.wedding_lock_key(f.seed));
    SELECT count(*) INTO belege_fremd FROM (
      (SELECT r.wedding_index, r.occurred_at, r.dowry, r.next_at FROM public.wedding_receipts r WHERE r.seed_id = f.seed
       EXCEPT SELECT (b->>0)::integer, (b->>1)::timestamptz, (b->>2)::integer, (b->>3)::timestamptz FROM jsonb_array_elements(f.belege) b)
      UNION ALL
      (SELECT (b->>0)::integer, (b->>1)::timestamptz, (b->>2)::integer, (b->>3)::timestamptz FROM jsonb_array_elements(f.belege) b
       EXCEPT SELECT r.wedding_index, r.occurred_at, r.dowry, r.next_at FROM public.wedding_receipts r WHERE r.seed_id = f.seed)) x;
    SELECT count(*) INTO archiv FROM public.road_archive a WHERE a.seed_id = f.seed;
    SELECT count(*) INTO q_aktiv FROM public.wedding_quarantine q WHERE q.seed_id = f.seed AND q.released_at IS NULL;
    SELECT count(*) INTO abw FROM public.wedding_receipt_diff(f.seed) d WHERE d.receipt_at IS NOT NULL;

    -- 0192 ist hier nie gelaufen (oder schon zurückgenommen)
    IF belege_fremd = 0 AND archiv = 0 AND q_aktiv = 1 AND abw = 1 THEN
      davor := davor + 1;
      RAISE NOTICE '0192-Rücknahme: % ist im Zustand vor 0192 – nichts zu tun', f.dorf;
      CONTINUE;
    END IF;

    -- genau der Zustand, den 0192 hinterlassen hat, und seither kein weiterer Hochzeitsbeleg
    SELECT a.id INTO archiv_id FROM public.road_archive a WHERE a.seed_id = f.seed AND a.done_at = f.von AND a.ended_at = f.bis;
    SELECT q.id, q.released_at INTO freigabe FROM public.wedding_quarantine q
     WHERE q.seed_id = f.seed AND q.reason = 'legacy_divergent' AND q.indices = ARRAY[f.idx] AND q.released_at IS NOT NULL
       AND q.release_note = 'Fachliche Freigabe durch Stephan; technische Ausführung mit Migration 0192. Beweisauswertung Phase 3 vom 06.12.2026: Zum Belegzeitpunkt zählte eine inzwischen verlorene fertige Straße.'
     ORDER BY q.id DESC LIMIT 1;
    IF NOT (belege_fremd = 0 AND archiv = 1 AND archiv_id IS NOT NULL AND q_aktiv = 0 AND abw = 0 AND freigabe.id IS NOT NULL) THEN
      RAISE EXCEPTION '0192-Rücknahme: % (%) – keine automatische Rücknahme (Belege abweichend von den belegten: %, Archivzeilen: %, die von 0192: %, aktive Quarantänen: %, abweichende Belege: %, Freigabe durch 0192: %). Seit 0192 ist gebucht worden oder der Zustand ist ein anderer. Nichts geändert',
        f.dorf, f.seed, belege_fremd, archiv, coalesce(archiv_id::text, 'fehlt'), q_aktiv, abw, coalesce(freigabe.id::text, 'fehlt');
    END IF;

    snap_vor := public.village_balance_walk(f.seed, kasse_ab, snapshot);
    IF NOT schutz_aus THEN
      ALTER TABLE public.road_archive DISABLE TRIGGER road_archive_guard;
      schutz_aus := true;
    END IF;
    DELETE FROM public.road_archive a WHERE a.id = archiv_id AND a.seed_id = f.seed AND a.done_at = f.von AND a.ended_at = f.bis;
    INSERT INTO public.village_world_rev (seed_id, rev) VALUES (f.seed, 1)
      ON CONFLICT (seed_id) DO UPDATE SET rev = public.village_world_rev.rev + 1, changed_at = clock_timestamp();

    -- wieder genau die eine belegte Abweichung, die Kasse zum Snapshot wieder um den belegten Betrag niedriger
    SELECT count(*), count(*) FILTER (WHERE d.idx = f.idx AND d.receipt_at = d.sql_at AND d.receipt_dowry - d.sql_dowry = 6) INTO abw, abw_erwartet
      FROM public.wedding_receipt_diff(f.seed) d WHERE d.receipt_at IS NOT NULL;
    snap_nach := public.village_balance_walk(f.seed, kasse_ab, snapshot);
    IF abw <> 1 OR abw_erwartet <> 1 OR snap_vor - snap_nach <> f.kasse_plus THEN
      RAISE EXCEPTION '0192-Rücknahme: % – nach dem Löschen nicht der Zustand vor 0192 (abweichende Belege: %, davon wie belegt: %, Kasse zum Snapshot % -> %). Nichts geändert',
        f.dorf, abw, abw_erwartet, snap_vor, snap_nach;
    END IF;

    -- die Quarantäne wieder setzen: neue Zeile über die reguläre Funktion (unter dem strikten Betrieb mit der Kennung der neuen Pfade)
    PERFORM set_config('samenland.sync_v2', '1', true);
    neu := public.wedding_quarantine_set(f.seed, 'legacy_divergent', ARRAY[f.idx],
      jsonb_build_object('ruecknahme', '0192', 'archivzeile', archiv_id, 'freigegebene_quarantaene', freigabe.id,
                         'changed', jsonb_build_array(jsonb_build_object('index', f.idx, 'fields', jsonb_build_array('dowry')))));
    PERFORM set_config('samenland.sync_v2', '', true);
    zurueck := zurueck + 1;
    RAISE NOTICE '0192-Rücknahme: % zurückgenommen – Archivzeile % gelöscht, neue Quarantäne % (die freigegebene % bleibt stehen), Kasse zum Snapshot % -> %',
      f.dorf, archiv_id, neu, freigabe.id, snap_vor, snap_nach;
  END LOOP;
  IF schutz_aus THEN
    ALTER TABLE public.road_archive ENABLE TRIGGER road_archive_guard;
    IF EXISTS (SELECT 1 FROM public.economy_integrity_check() c WHERE c.fehler <> 0) THEN
      RAISE EXCEPTION '0192-Rücknahme: Integritätsprüfung der Wirtschaft meldet Fehler. Nichts geändert';
    END IF;
  END IF;
  RAISE NOTICE '0192-Rücknahme: fertig – % zurückgenommen, % im Zustand vor 0192, % nicht vorhanden', zurueck, davor, fehlt;
END $samenland_0192_ruecknahme$;
