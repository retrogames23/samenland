-- Straßenarchiv und Wirtschaftsintegrität, Migrationen 0188 und 0189 – 05 ZUSTAND. NUR LESEND.
-- Stellt fest, ob 0188 und 0189 nicht, vollständig oder nur teilweise eingespielt sind. Jederzeit ausführbar,
-- insbesondere nach einem Verbindungsabbruch oder unklaren Ergebnis eines Migrationslaufs.
--   * Zeile "laeuft": laeuft_noch > 0 heißt, eine Migration arbeitet auf dem Server noch (ein Verbindungsabbruch
--     beendet sie nicht sofort) – warten, erneut ausführen, NICHTS wiederholen. laeuft_noch_verlaesslich = false heißt:
--     diese Rolle sieht fremde Sitzungen nicht; dann zweimal im Abstand einiger Minuten ausführen.
--   * Die Zustandsabfrage läuft ZWEIMAL (zustand_1, zustand_2). Das Urteil gilt nur, wenn beide Zeilen gleich sind.
--   * Bricht das Skript mit "canceling statement due to lock timeout" ab, hält eine laufende Migration noch Sperren:
--     einige Minuten warten und erneut ausführen. Nie aus einem einzelnen Lauf während einer Migration schließen.
--   * Urteil zu 0189: 32 erwartete Stellen (6 Tabellen, 17 Funktionen, 3 Trigger, 6 Umstellungen) UND der
--     Registereintrag mit dem Hash der Migrationsdatei (c87de72ff2d2…) und ihrem Journal-Zeitpunkt.
--       "nicht eingespielt"            0 von 32, kein Registereintrag – vollständig zurückgerollt oder nie ausgeführt
--       "vollständig committed"        32 von 32 und registriert
--       "TEILZUSTAND"                  alles andere – STOPP, nichts ausführen, nichts reparieren, melden
--     Die Migration 0189 selbst weigert sich bei einem Teilzustand (1 bis 31 von 32) und tut bei 32 von 32 nichts.
BEGIN TRANSACTION READ ONLY;
SET LOCAL lock_timeout = '3s';

SELECT 'laeuft' AS art,
       (SELECT count(*) FROM pg_stat_activity a WHERE a.pid <> pg_backend_pid() AND a.state <> 'idle'
           AND (a.query LIKE '%$samenland_018%_atomar$%' OR a.query LIKE '%m0189_patch%' OR a.query LIKE '%road_archive%')) AS laeuft_noch,
       (SELECT r.rolsuper OR pg_has_role(current_user, 'pg_read_all_stats', 'MEMBER') FROM pg_roles r WHERE r.rolname = current_user) AS laeuft_noch_verlaesslich;

WITH erwartet(art, name) AS (VALUES
  ('tabelle','road_archive'),('tabelle','village_world_rev'),('tabelle','economy_sync_state'),('tabelle','integrity_events'),
  ('tabelle','wedding_audit_state'),('tabelle','wedding_audit_retry'),
  ('funktion','road_hours'),('funktion','road_finish'),('funktion','road_archive_guard'),('funktion','economy_sync_strict'),
  ('funktion','economy_world_check'),('funktion','first_roads_archive'),('funktion','wedding_receipts_book_v2'),
  ('funktion','wedding_settle_v2'),('funktion','wedding_quarantine_set_v2'),('funktion','tax_receipts_book'),
  ('funktion','tax_receipts_sync_guard'),('funktion','integrity_event'),('funktion','wedding_audit_advance'),
  ('funktion','wedding_audit_touch'),('funktion','wedding_audit_retry_set'),('funktion','wedding_audit_retry_clear'),
  ('funktion','economy_integrity_check'),
  ('trigger','first_roads_archive'),('trigger','road_archive_guard'),('trigger','tax_receipts_sync_guard'),
  ('umstellung','road_done nutzt road_finish'),('umstellung','village_civic_wealth liest road_archive'),
  ('umstellung','Sperre in wedding_receipts_book'),('umstellung','Sperre in wedding_settle'),('umstellung','Sperre in wedding_quarantine_set'),
  ('umstellung','Quarantänegrund sql_divergent')
), ist AS (
  SELECT e.art, e.name, CASE e.art
    WHEN 'tabelle' THEN to_regclass('public.' || e.name) IS NOT NULL
    WHEN 'funktion' THEN EXISTS (SELECT 1 FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = e.name)
    WHEN 'trigger' THEN EXISTS (SELECT 1 FROM pg_trigger t WHERE NOT t.tgisinternal AND t.tgname = e.name
           AND t.tgrelid IN ('public.first_roads'::regclass, 'public.tax_receipts'::regclass, to_regclass('public.road_archive')))
    ELSE CASE e.name
      WHEN 'road_done nutzt road_finish' THEN position('public.road_finish(' IN pg_get_functiondef('public.road_done(uuid,uuid)'::regprocedure)) > 0
      WHEN 'village_civic_wealth liest road_archive' THEN position('public.road_archive' IN pg_get_functiondef('public.village_civic_wealth(uuid,timestamptz)'::regprocedure)) > 0
      WHEN 'Sperre in wedding_receipts_book' THEN position('samenland.sync_v2' IN pg_get_functiondef('public.wedding_receipts_book(uuid,jsonb)'::regprocedure)) > 0
      WHEN 'Sperre in wedding_settle' THEN position('samenland.sync_v2' IN pg_get_functiondef('public.wedding_settle(uuid,jsonb,timestamptz)'::regprocedure)) > 0
      WHEN 'Sperre in wedding_quarantine_set' THEN position('samenland.sync_v2' IN pg_get_functiondef('public.wedding_quarantine_set(uuid,text,integer[],jsonb)'::regprocedure)) > 0
      ELSE EXISTS (SELECT 1 FROM pg_constraint c WHERE c.conrelid = 'public.wedding_quarantine'::regclass AND c.contype = 'c' AND pg_get_constraintdef(c.oid) LIKE '%sql_divergent%')
    END END AS vorhanden
  FROM erwartet e
), z AS (
  SELECT count(*) AS soll, count(*) FILTER (WHERE vorhanden) AS da,
         EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash = 'c87de72ff2d2691bd736519005f6e8c294f58f2a53b9b626d56e107287ef8d8f' AND m.created_at = 1796405371232) AS reg189,
         EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash = 'a15e5cc498436481f04729b3bdaea44522a5635e58902826503d87b8efc0be1e' AND m.created_at = 1796380701635) AS reg188,
         public.move_price('steingrube') AS preis
  FROM ist
)
SELECT 'zustand_1' AS art,
       (SELECT count(*) FROM pg_stat_activity a WHERE a.pid <> pg_backend_pid() AND a.state <> 'idle'
           AND (a.query LIKE '%$samenland_018%_atomar$%' OR a.query LIKE '%m0189_patch%' OR a.query LIKE '%road_archive%')) AS laeuft_noch,
       (SELECT r.rolsuper OR pg_has_role(current_user, 'pg_read_all_stats', 'MEMBER') FROM pg_roles r WHERE r.rolname = current_user) AS laeuft_noch_verlaesslich,
       CASE WHEN z.reg188 AND z.preis = 50 THEN 'eingespielt und registriert'
            WHEN NOT z.reg188 AND z.preis IS NULL THEN 'nicht eingespielt'
            ELSE 'WIDERSPRUCH: registriert=' || z.reg188 || ', move_price(steingrube)=' || coalesce(z.preis::text, 'NULL') END AS migration_0188,
       CASE WHEN z.reg189 AND z.da = z.soll THEN 'eingespielt und registriert (vollständig committed)'
            WHEN NOT z.reg189 AND z.da = 0 THEN 'nicht eingespielt (vollständig zurückgerollt oder nie ausgeführt)'
            ELSE 'TEILZUSTAND: registriert=' || z.reg189 || ', Objekte ' || z.da || ' von ' || z.soll || ' – STOPP, nichts ausführen, melden' END AS migration_0189,
       z.da AS objekte_vorhanden, z.soll AS objekte_erwartet,
       (SELECT max(created_at) FROM drizzle.__drizzle_migrations) AS letzte_registrierung,
       EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.created_at = 1796405371232) AS register_0189_created_at,
       EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.created_at = 1796380701635) AS register_0188_created_at
  FROM z;

WITH erwartet(art, name) AS (VALUES
  ('tabelle','road_archive'),('tabelle','village_world_rev'),('tabelle','economy_sync_state'),('tabelle','integrity_events'),
  ('tabelle','wedding_audit_state'),('tabelle','wedding_audit_retry'),
  ('funktion','road_hours'),('funktion','road_finish'),('funktion','road_archive_guard'),('funktion','economy_sync_strict'),
  ('funktion','economy_world_check'),('funktion','first_roads_archive'),('funktion','wedding_receipts_book_v2'),
  ('funktion','wedding_settle_v2'),('funktion','wedding_quarantine_set_v2'),('funktion','tax_receipts_book'),
  ('funktion','tax_receipts_sync_guard'),('funktion','integrity_event'),('funktion','wedding_audit_advance'),
  ('funktion','wedding_audit_touch'),('funktion','wedding_audit_retry_set'),('funktion','wedding_audit_retry_clear'),
  ('funktion','economy_integrity_check'),
  ('trigger','first_roads_archive'),('trigger','road_archive_guard'),('trigger','tax_receipts_sync_guard'),
  ('umstellung','road_done nutzt road_finish'),('umstellung','village_civic_wealth liest road_archive'),
  ('umstellung','Sperre in wedding_receipts_book'),('umstellung','Sperre in wedding_settle'),('umstellung','Sperre in wedding_quarantine_set'),
  ('umstellung','Quarantänegrund sql_divergent')
), ist AS (
  SELECT e.art, e.name, CASE e.art
    WHEN 'tabelle' THEN to_regclass('public.' || e.name) IS NOT NULL
    WHEN 'funktion' THEN EXISTS (SELECT 1 FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = e.name)
    WHEN 'trigger' THEN EXISTS (SELECT 1 FROM pg_trigger t WHERE NOT t.tgisinternal AND t.tgname = e.name
           AND t.tgrelid IN ('public.first_roads'::regclass, 'public.tax_receipts'::regclass, to_regclass('public.road_archive')))
    ELSE CASE e.name
      WHEN 'road_done nutzt road_finish' THEN position('public.road_finish(' IN pg_get_functiondef('public.road_done(uuid,uuid)'::regprocedure)) > 0
      WHEN 'village_civic_wealth liest road_archive' THEN position('public.road_archive' IN pg_get_functiondef('public.village_civic_wealth(uuid,timestamptz)'::regprocedure)) > 0
      WHEN 'Sperre in wedding_receipts_book' THEN position('samenland.sync_v2' IN pg_get_functiondef('public.wedding_receipts_book(uuid,jsonb)'::regprocedure)) > 0
      WHEN 'Sperre in wedding_settle' THEN position('samenland.sync_v2' IN pg_get_functiondef('public.wedding_settle(uuid,jsonb,timestamptz)'::regprocedure)) > 0
      WHEN 'Sperre in wedding_quarantine_set' THEN position('samenland.sync_v2' IN pg_get_functiondef('public.wedding_quarantine_set(uuid,text,integer[],jsonb)'::regprocedure)) > 0
      ELSE EXISTS (SELECT 1 FROM pg_constraint c WHERE c.conrelid = 'public.wedding_quarantine'::regclass AND c.contype = 'c' AND pg_get_constraintdef(c.oid) LIKE '%sql_divergent%')
    END END AS vorhanden
  FROM erwartet e
), z AS (
  SELECT count(*) AS soll, count(*) FILTER (WHERE vorhanden) AS da,
         EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash = 'c87de72ff2d2691bd736519005f6e8c294f58f2a53b9b626d56e107287ef8d8f' AND m.created_at = 1796405371232) AS reg189,
         EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash = 'a15e5cc498436481f04729b3bdaea44522a5635e58902826503d87b8efc0be1e' AND m.created_at = 1796380701635) AS reg188,
         public.move_price('steingrube') AS preis
  FROM ist
)
SELECT 'zustand_2' AS art,
       (SELECT count(*) FROM pg_stat_activity a WHERE a.pid <> pg_backend_pid() AND a.state <> 'idle'
           AND (a.query LIKE '%$samenland_018%_atomar$%' OR a.query LIKE '%m0189_patch%' OR a.query LIKE '%road_archive%')) AS laeuft_noch,
       (SELECT r.rolsuper OR pg_has_role(current_user, 'pg_read_all_stats', 'MEMBER') FROM pg_roles r WHERE r.rolname = current_user) AS laeuft_noch_verlaesslich,
       CASE WHEN z.reg188 AND z.preis = 50 THEN 'eingespielt und registriert'
            WHEN NOT z.reg188 AND z.preis IS NULL THEN 'nicht eingespielt'
            ELSE 'WIDERSPRUCH: registriert=' || z.reg188 || ', move_price(steingrube)=' || coalesce(z.preis::text, 'NULL') END AS migration_0188,
       CASE WHEN z.reg189 AND z.da = z.soll THEN 'eingespielt und registriert (vollständig committed)'
            WHEN NOT z.reg189 AND z.da = 0 THEN 'nicht eingespielt (vollständig zurückgerollt oder nie ausgeführt)'
            ELSE 'TEILZUSTAND: registriert=' || z.reg189 || ', Objekte ' || z.da || ' von ' || z.soll || ' – STOPP, nichts ausführen, melden' END AS migration_0189,
       z.da AS objekte_vorhanden, z.soll AS objekte_erwartet,
       (SELECT max(created_at) FROM drizzle.__drizzle_migrations) AS letzte_registrierung,
       EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.created_at = 1796405371232) AS register_0189_created_at,
       EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.created_at = 1796380701635) AS register_0188_created_at
  FROM z;

ROLLBACK;
