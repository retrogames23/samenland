-- P6, Migration 0182 (öffentliche Aktivierung der neuen Wirtschaft) – 01 VORHER-Prüfung. NUR LESEND.
-- Ausführen unmittelbar VOR dem Einspielen von 0182/0183. Jede Zeile der Art "pruefung" muss ok = true zeigen.
-- Bei ok = false: nicht einspielen, nichts reparieren, Befund melden.
-- Hash: Die Migrationsdatei wurde am 04.12.2026 präzisiert (Besitzerprüfung der Kalenderprüfungen, siehe Kopf der
-- Datei). Ein Journal trägt den Hash der Datei, wie sie eingespielt wurde: eine neue Umgebung den heutigen (erster
-- Wert), die Live-Datenbank den der Fassung vom Einspielen (zweiter Wert). Beide gelten.
BEGIN TRANSACTION READ ONLY;

SELECT 'identitaet' AS art, current_database() AS datenbank,
       (SELECT d.oid FROM pg_database d WHERE d.datname = current_database()) AS datenbank_oid,
       current_setting('server_version') AS version, now() AS zeit,
       (SELECT max(id) FROM drizzle.__drizzle_migrations) AS hoechste_live_id;

SELECT 'pruefung' AS art, p.pruefung, p.ok, p.befund FROM (
  SELECT '0182 noch nicht im Journal' AS pruefung, NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash IN ('18adaf1026340eb62b725c2220436213f3ba3db4ad0d1298e2fe5bd8906edaef', '95ebb6af60f2d207c30b87ecb919b75879bb227bf0ea1f9f07ac5af0afde5f35')) AS ok, '-' AS befund
  UNION ALL
  SELECT 'der Stichtag 04.12.2026 00:00 UTC liegt noch in der Zukunft', now() < timestamptz '2026-12-04 00:00:00+00', now()::text
  UNION ALL
  SELECT 'G0 (0180) ist eingespielt', to_regclass('public.civic_sites') IS NOT NULL AND to_regprocedure('public.civic_place_redeem(uuid,text)') IS NOT NULL, '-'
  UNION ALL
  SELECT 'lab: Rohstoffe seit 23.11.2026, Stiftungen seit 28.11.2026, Ankauf vor dem Stichtag',
         public.resources_since('lab') = timestamptz '2026-11-23 00:00:00+00' AND public.stift_since('lab') = timestamptz '2026-11-28 00:00:00+00' AND public.ankauf_since('lab') < timestamptz '2026-12-04 00:00:00+00',
         public.ankauf_since('lab')::text
  UNION ALL
  SELECT 'jede öffentliche Karte steht bei allen drei Schaltern auf dem Platzhalter 04.01.2100',
         (SELECT bool_and(public.resources_since(w.welt) = timestamptz '2100-01-04 00:00:00+00' AND public.ankauf_since(w.welt) = timestamptz '2100-01-04 00:00:00+00' AND public.stift_since(w.welt) = timestamptz '2100-01-04 00:00:00+00') FROM (SELECT DISTINCT realm AS welt FROM public.seeds WHERE realm IS NOT NULL AND realm <> '' AND realm <> 'lab' UNION SELECT welt FROM (VALUES ('europe'), ('us-west'), ('us-east'), ('asia'), ('europe-2'), ('us-west-2'), ('us-east-2'), ('asia-2')) v(welt)) w), '-'
  UNION ALL
  SELECT 'keine Rohstoffbuchung auf einer öffentlichen Karte', NOT EXISTS (SELECT 1 FROM public.resource_ledger l JOIN public.seeds s ON s.id = l.seed_id WHERE s.realm IS DISTINCT FROM 'lab'), '-'
  UNION ALL
  SELECT 'keine Gemeindebaustufe und keine Stiftungsstufe auf einer öffentlichen Karte',
         NOT EXISTS (SELECT 1 FROM public.civic_stages c JOIN public.seeds s ON s.id = c.seed_id WHERE s.realm IS DISTINCT FROM 'lab')
         AND NOT EXISTS (SELECT 1 FROM public.stift_stages c JOIN public.seeds s ON s.id = c.seed_id WHERE s.realm IS DISTINCT FROM 'lab'), '-'
  UNION ALL
  SELECT 'keine Kaufzeile der neuen Wirtschaft auf einer öffentlichen Karte (Steingrube, Ankauf, Stiftung, Spital, Waage)',
         NOT EXISTS (SELECT 1 FROM public.purchases p JOIN public.seeds s ON s.id = p.seed_id WHERE s.realm IS DISTINCT FROM 'lab'
                      AND (p.item = 'steingrube' OR p.item LIKE 'ankauf:%' OR p.item LIKE 'stift:%' OR p.item ~ '^(spital|waage)[1-9]')), '-'
) p;

-- BESTAND für den Vergleich (gehört ins Protokoll).
SELECT 'bestand' AS art, count(*) AS kaufzeilen, coalesce(sum(cost), 0) AS summe_cost, md5(string_agg(id::text || ':' || cost::text, ',' ORDER BY id)) AS pruefsumme FROM public.purchases;
SELECT 'doerfer' AS art, s.realm AS welt, count(*) AS doerfer FROM public.seeds s GROUP BY s.realm ORDER BY s.realm;
SELECT 'schalter' AS art, w.welt, public.resources_since(w.welt) AS rohstoffe, public.ankauf_since(w.welt) AS ankauf, public.stift_since(w.welt) AS stiftungen
  FROM (SELECT DISTINCT realm AS welt FROM public.seeds UNION SELECT 'lab' UNION SELECT 'europe') w ORDER BY w.welt;

ROLLBACK;
