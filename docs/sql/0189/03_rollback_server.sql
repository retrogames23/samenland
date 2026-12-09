-- Straßenarchiv und Wirtschaftsintegrität, Migration 0189 – 03 ROLLBACK DES SERVERS (alte Buchungswege wieder öffnen).
-- NICHT Teil der Veröffentlichung. Nur ausführen, wenn der neue Server zurückgenommen wird, nur durch Stephan.
-- Die Datenbank bleibt auf dem Stand von 0189; nur der Schalter economy_sync_state.strict_since wird zurückgesetzt.
-- Vollständige Anweisung, Voraussetzungen und Grenzen: docs/strassenarchiv-0189.md, Abschnitt "Rollback".
--
-- REIHENFOLGE (zwingend)
--   1. Prüflauf-Cron (/api/public/wedding-audit) abschalten.
--   2. Die vorherige Server-Fassung veröffentlichen und abwarten, bis keine Instanz der neuen Fassung mehr antwortet.
--      Bis Schritt 4 bucht dann keine Fassung: die alte bekommt 'server outdated' (der Kassenabgleich schlägt fehl,
--      der Client zeigt keinen Kassenstand; es geht kein Geld verloren, es wird nur nichts gebucht).
--   3. TEIL A dieses Skripts ausführen (nur lesend) und die Liste "rollback_quarantaene" ansehen (siehe Grenzen).
--   4. TEIL B ausführen (EINE schreibende Anweisung). Danach arbeiten die alten Buchungswege wieder.
--   5. TEIL C ausführen (nur lesend): strikt_seit muss leer sein und leer BLEIBEN. Ist es nach einigen Minuten wieder
--      gesetzt, antwortet noch eine Instanz des neuen Servers (sie hat erneut geprüft gebucht): zurück zu Schritt 2.
--   Wird TEIL B VOR Schritt 2 ausgeführt, setzt die nächste Buchung des neuen Servers den Schalter sofort wieder.
--
-- WAS DER ROLLBACK NICHT ZURÜCKNIMMT (Grenzen)
--   * Buchungen über die neuen Funktionen bleiben, wie sie sind: Belege, Steuertage und Nachweise stehen in denselben
--     Tabellen und im selben Format wie zuvor; die alte Fassung setzt die Kette fort. Nichts wird umgebucht.
--   * Die alte Server-Fassung kennt das Straßenarchiv nicht. Jedes Dorf der Liste "rollback_quarantaene" (ein gebuchter
--     Beleg liegt im Zeitraum einer archivierten Straße) rechnet sie zehn Wohlstandspunkte zu niedrig und setzt es beim
--     nächsten Kassenabgleich in die Hochzeitsquarantäne (legacy_divergent) – der ursprüngliche Fehler, für genau diese
--     Dörfer. Kein Geld ändert sich; die Quarantäne bleibt aber auch nach einer erneuten Veröffentlichung bestehen,
--     bis sie von Hand freigegeben wird.
--   * Die alte Fassung rechnet die Bauzeit wieder mit Math.hypot. Belege, die der neue Server im Fenster einer
--     betroffenen Straße gebucht hat (01_vorher.sql, Bauzeit-Zeilen), führen bei ihr ebenfalls zur Quarantäne.
--   * Die alte Fassung nennt keine Weltstand-Marke: der Schutz vor Buchungen mit überholtem Stand entfällt wieder.
--   * Archiv, Marken, Protokoll und Prüfstand bleiben in der Datenbank; der Trigger pflegt Archiv und Marken weiter.
--   Erneut vorwärts: neuen Server wieder veröffentlichen; seine erste geprüfte Buchung setzt den Schalter von selbst.

-- ===================================================== TEIL A – nur lesend =====================================================
BEGIN TRANSACTION READ ONLY;

SELECT 'lage' AS art,
       (SELECT strict_since FROM public.economy_sync_state) AS strikt_seit,
       (SELECT count(*) FROM public.road_archive) AS archivzeilen,
       (SELECT count(DISTINCT seed_id) FROM public.road_archive) AS doerfer_mit_archiv,
       (SELECT count(*) FROM public.village_world_rev) AS marken,
       (SELECT max(updated_at) FROM public.wedding_settlement) AS letzter_hochzeitsnachweis,
       (SELECT max(assessed_at) FROM public.tax_receipts) AS letzter_steuertag,
       (SELECT count(*) FROM public.wedding_quarantine WHERE released_at IS NULL) AS aktive_quarantaenen,
       (SELECT count(*) FROM public.wedding_quarantine WHERE released_at IS NULL AND reason = 'sql_divergent') AS davon_sql_divergent;

-- Dörfer, die die ALTE Server-Fassung nach dem Rollback in die Quarantäne setzen würde: ein gebuchter Hochzeitsbeleg
-- liegt im Zeitraum einer archivierten Straße (done_at <= Hochzeit < ended_at). Leer = der Rollback löst über das
-- Archiv keine neue Quarantäne aus. (Dörfer mit mehr als drei gleichzeitig zählenden Straßen stehen hier vorsorglich.)
SELECT 'rollback_quarantaene' AS art, s.id AS dorf, s.name, s.realm,
       (SELECT count(*) FROM public.road_archive a WHERE a.seed_id = s.id) AS archivierte_strassen,
       (SELECT count(*) FROM public.wedding_receipts w WHERE w.seed_id = s.id
           AND EXISTS (SELECT 1 FROM public.road_archive a WHERE a.seed_id = s.id AND a.done_at <= w.occurred_at AND w.occurred_at < a.ended_at)) AS betroffene_belege,
       EXISTS (SELECT 1 FROM public.wedding_quarantine q WHERE q.seed_id = s.id AND q.released_at IS NULL) AS schon_in_quarantaene
  FROM public.seeds s
 WHERE EXISTS (SELECT 1 FROM public.wedding_receipts w JOIN public.road_archive a ON a.seed_id = w.seed_id
                WHERE w.seed_id = s.id AND a.done_at <= w.occurred_at AND w.occurred_at < a.ended_at)
 ORDER BY s.id;

ROLLBACK;

-- ===================================================== TEIL B – EINE schreibende Anweisung =====================================================
-- Öffnet die alten Buchungswege wieder. Ändert keinen Beleg, keinen Steuertag, keinen Kassenstand.
BEGIN;
UPDATE public.economy_sync_state SET strict_since = NULL WHERE singleton AND strict_since IS NOT NULL;
COMMIT;

-- ===================================================== TEIL C – nur lesend =====================================================
BEGIN TRANSACTION READ ONLY;
SELECT 'kontrolle' AS art, (SELECT strict_since FROM public.economy_sync_state) AS strikt_seit,
       (SELECT strict_since IS NULL FROM public.economy_sync_state) AS alte_wege_offen, now() AS zeit;
ROLLBACK;
