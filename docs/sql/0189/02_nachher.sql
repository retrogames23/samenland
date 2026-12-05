-- Straßenarchiv und Wirtschaftsintegrität, Migration 0189 – 02 NACHHER-Prüfung. NUR LESEND.
-- Ausführen unmittelbar NACH dem Einspielen von 0189 (und noch einmal nach der Veröffentlichung des Servers).
-- Jede Zeile der Art "pruefung" muss ok = true zeigen. Bei ok = false: nichts reparieren, Befund melden.
BEGIN TRANSACTION READ ONLY;

SELECT 'identitaet' AS art, current_database() AS datenbank,
       (SELECT d.oid FROM pg_database d WHERE d.datname = current_database()) AS datenbank_oid,
       current_setting('server_version') AS version, now() AS zeit,
       (SELECT max(id) FROM drizzle.__drizzle_migrations) AS hoechste_live_id;

-- die Integritätskontrolle der Migration: jede Zeile muss fehler = 0 zeigen
SELECT 'integritaet' AS art, c.pruefung, c.fehler, c.fehler = 0 AS ok FROM public.economy_integrity_check() c;

SELECT 'pruefung' AS art, p.pruefung, p.ok, p.befund FROM (
  SELECT 'road_done rechnet mit road_finish (Ganzzahl-Stunden, Millisekunden)' AS pruefung,
         position('public.road_finish(' IN pg_get_functiondef('public.road_done(uuid,uuid)'::regprocedure)) > 0 AS ok, '-' AS befund
  UNION ALL
  SELECT 'village_civic_wealth zählt lebende und archivierte Straßen gemeinsam bis 30',
         position('FROM public.road_archive ra WHERE ra.seed_id = _seed AND ra.done_at <= _at AND _at < ra.ended_at' IN pg_get_functiondef('public.village_civic_wealth(uuid,timestamptz)'::regprocedure)) > 0, '-'
  UNION ALL
  SELECT 'der Archiv-Trigger steht auf first_roads und ist aktiv',
         EXISTS (SELECT 1 FROM pg_trigger t WHERE t.tgrelid = 'public.first_roads'::regclass AND t.tgname = 'first_roads_archive' AND t.tgenabled = 'O'), '-'
  UNION ALL
  SELECT 'die geprüften Buchungswege bestehen', to_regprocedure('public.wedding_settle_v2(uuid,jsonb,timestamptz,bigint)') IS NOT NULL
           AND to_regprocedure('public.wedding_receipts_book_v2(uuid,jsonb,bigint)') IS NOT NULL AND to_regprocedure('public.tax_receipts_book(uuid,jsonb,bigint)') IS NOT NULL
           AND to_regprocedure('public.wedding_quarantine_set_v2(uuid,text,integer[],jsonb,bigint)') IS NOT NULL, '-'
  UNION ALL
  SELECT 'kein Client darf Archiv, Marke, Protokoll oder Prüfstand lesen oder schreiben (außer Administratoren das Protokoll lesen)',
         NOT has_table_privilege('anon', 'public.road_archive', 'SELECT') AND NOT has_table_privilege('authenticated', 'public.road_archive', 'SELECT')
           AND NOT has_table_privilege('anon', 'public.village_world_rev', 'SELECT') AND NOT has_table_privilege('authenticated', 'public.village_world_rev', 'SELECT')
           AND NOT has_table_privilege('authenticated', 'public.integrity_events', 'INSERT') AND NOT has_table_privilege('anon', 'public.integrity_events', 'SELECT')
           AND NOT has_table_privilege('service_role', 'public.road_archive', 'INSERT') AND NOT has_table_privilege('service_role', 'public.road_archive', 'UPDATE')
           AND NOT has_table_privilege('service_role', 'public.road_archive', 'DELETE') AND has_table_privilege('service_role', 'public.road_archive', 'SELECT'), '-'
  UNION ALL
  SELECT 'kein Client darf die neuen Funktionen ausführen',
         NOT EXISTS (SELECT 1 FROM pg_proc f WHERE f.pronamespace = 'public'::regnamespace
           AND f.proname IN ('road_hours', 'road_finish', 'road_archive_guard', 'economy_sync_strict', 'economy_world_check', 'first_roads_archive', 'wedding_receipts_book_v2',
                             'wedding_settle_v2', 'wedding_quarantine_set_v2', 'tax_receipts_book', 'tax_receipts_sync_guard', 'integrity_event', 'wedding_audit_advance', 'wedding_audit_touch',
                             'wedding_audit_retry_set', 'wedding_audit_retry_clear', 'economy_integrity_check')
           AND (has_function_privilege('anon', f.oid, 'EXECUTE') OR has_function_privilege('authenticated', f.oid, 'EXECUTE'))), '-'
  UNION ALL
  SELECT 'der Quarantänegrund sql_divergent ist zugelassen',
         EXISTS (SELECT 1 FROM pg_constraint c WHERE c.conrelid = 'public.wedding_quarantine'::regclass AND c.contype = 'c' AND pg_get_constraintdef(c.oid) LIKE '%sql_divergent%'), '-'
) p;

-- Befund "belege_gegen_sql": Dörfer, deren gebuchte Hochzeitsbelege NICHT zum SQL-Kalender passen – jetzt mit der
--   einheitlichen Bauzeit, also nach derselben Regel, nach der die neue Server-Fassung prüft.
--   VERÖFFENTLICHUNGSSCHUTZ (Stopp-Regel S5 aus 01_vorher.sql): Jedes hier genannte Dorf mit schon_in_quarantaene = false
--   würde vom Prüflauf der neuen Server-Fassung in die Hochzeitsquarantäne gesetzt. Vor der Veröffentlichung entscheiden;
--   nichts reparieren. Erwartet sind hier die bekannten historischen Fälle (drei in Quarantäne, Hinterwald ohne).
--   Leer nach der Veröffentlichung heißt nichts: dann stehen die Dörfer in der Quarantäne und im Protokoll.
SELECT 'belege_gegen_sql' AS art, s.id AS dorf, s.name, s.realm,
       (SELECT count(*) FROM public.wedding_receipt_diff(s.id) d WHERE d.receipt_at IS NOT NULL) AS abweichende_belege,
       (SELECT min(d.idx) FROM public.wedding_receipt_diff(s.id) d WHERE d.receipt_at IS NOT NULL) AS erster_index,
       EXISTS (SELECT 1 FROM public.wedding_quarantine q WHERE q.seed_id = s.id AND q.released_at IS NULL) AS schon_in_quarantaene
  FROM public.seeds s
 WHERE EXISTS (SELECT 1 FROM public.wedding_receipts w WHERE w.seed_id = s.id)
   AND EXISTS (SELECT 1 FROM public.wedding_receipt_diff(s.id) d WHERE d.receipt_at IS NOT NULL)
 ORDER BY s.id;

-- Befund: Stand von Archiv, Marken, Schalter, Protokoll und Prüflauf.
--   Direkt nach der Migration: archiv = 0, marken = 0, strikt_seit leer. Nach der Veröffentlichung des Servers und dem
--   ersten Kassenabgleich eines Spielers: strikt_seit gesetzt (die alten Buchungswege sind dann geschlossen).
SELECT 'befund' AS art,
       (SELECT count(*) FROM public.road_archive) AS archivzeilen,
       (SELECT count(*) FROM public.village_world_rev) AS marken,
       (SELECT strict_since FROM public.economy_sync_state) AS strikt_seit,
       (SELECT count(*) FROM public.integrity_events) AS protokollzeilen,
       (SELECT count(*) FROM public.wedding_quarantine WHERE released_at IS NULL) AS aktive_quarantaenen,
       (SELECT jsonb_object_agg(a.realm, jsonb_build_object('nach', a.after_seed, 'runden', a.rounds, 'zuletzt', a.updated_at)) FROM public.wedding_audit_state a) AS prueflauf,
       (SELECT count(*) FROM public.wedding_audit_retry) AS offene_wiederholungen;

-- Befund: Dörfer, deren Hochzeitsprüfung fehlschlug und die der nächste Prüflauf zuerst wiederholt (leer = nichts offen)
--   ohne_besitzer = true: das Dorf hat keinen Besitzer mehr und wird deshalb nicht geprüft; der Vermerk bleibt stehen
--   und wird wieder wirksam, sobald das Dorf einen Besitzer hat.
SELECT 'wiederholung' AS art, r.seed_id, r.realm, r.attempts AS versuche, r.message AS meldung, r.first_failed AS zuerst, r.last_failed AS zuletzt,
       (SELECT s.user_id IS NULL FROM public.seeds s WHERE s.id = r.seed_id) AS ohne_besitzer
  FROM public.wedding_audit_retry r ORDER BY r.last_failed;

-- Befund: das Protokoll (neueste zuerst)
SELECT 'protokoll' AS art, e.kind, e.seed_id, e.fingerprint, e.first_seen, e.last_seen, e.seen FROM public.integrity_events e ORDER BY e.last_seen DESC LIMIT 50;

ROLLBACK;
