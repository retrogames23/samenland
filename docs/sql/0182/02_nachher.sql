-- P6, Migration 0182 (öffentliche Aktivierung der neuen Wirtschaft) – 02 NACHHER-Prüfung. NUR LESEND.
-- Ausführen unmittelbar NACH dem Einspielen von 0182/0183. Jede Zeile der Art "pruefung" muss ok = true zeigen.
-- Hash: Die Migrationsdatei wurde am 04.12.2026 präzisiert (Besitzerprüfung der Kalenderprüfungen, siehe Kopf der
-- Datei). Ein Journal trägt den Hash der Datei, wie sie eingespielt wurde: eine neue Umgebung den heutigen (erster
-- Wert), die Live-Datenbank den der Fassung vom Einspielen (zweiter Wert). Beide gelten.
BEGIN TRANSACTION READ ONLY;

SELECT 'identitaet' AS art, current_database() AS datenbank,
       (SELECT d.oid FROM pg_database d WHERE d.datname = current_database()) AS datenbank_oid,
       current_setting('server_version') AS version, now() AS zeit,
       (SELECT max(id) FROM drizzle.__drizzle_migrations) AS hoechste_live_id;

SELECT 'pruefung' AS art, p.pruefung, p.ok, p.befund FROM (
  SELECT '0182 steht im Journal (Hash der heutigen Datei oder der Fassung vom Live-Einspielen)' AS pruefung, EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash IN ('18adaf1026340eb62b725c2220436213f3ba3db4ad0d1298e2fe5bd8906edaef', '95ebb6af60f2d207c30b87ecb919b75879bb227bf0ea1f9f07ac5af0afde5f35')) AS ok, '-' AS befund
  UNION ALL
  SELECT 'jede öffentliche Karte (auch jede Überlaufkarte) steht bei allen drei Schaltern auf 04.12.2026 00:00 UTC',
         (SELECT bool_and(public.resources_since(w.welt) = timestamptz '2026-12-04 00:00:00+00' AND public.ankauf_since(w.welt) = timestamptz '2026-12-04 00:00:00+00' AND public.stift_since(w.welt) = timestamptz '2026-12-04 00:00:00+00') FROM (SELECT DISTINCT realm AS welt FROM public.seeds WHERE realm IS NOT NULL AND realm <> '' AND realm <> 'lab' UNION SELECT welt FROM (VALUES ('europe'), ('us-west'), ('us-east'), ('asia'), ('europe-2'), ('us-west-2'), ('us-east-2'), ('asia-2')) v(welt)) w), '-'
  UNION ALL
  SELECT 'lab unverändert: Rohstoffe 23.11.2026, Stiftungen 28.11.2026, Ankauf vor dem Stichtag',
         public.resources_since('lab') = timestamptz '2026-11-23 00:00:00+00' AND public.stift_since('lab') = timestamptz '2026-11-28 00:00:00+00' AND public.ankauf_since('lab') < timestamptz '2026-12-04 00:00:00+00',
         public.ankauf_since('lab')::text
  UNION ALL
  SELECT 'ein Dorf ohne Karte bleibt abgeschaltet', public.resources_since(NULL) = timestamptz '2100-01-04 00:00:00+00' AND public.ankauf_since('') = timestamptz '2100-01-04 00:00:00+00' AND public.stift_since(NULL) = timestamptz '2100-01-04 00:00:00+00', '-'
  UNION ALL
  SELECT 'vor dem Stichtag ist auf öffentlichen Karten weiter nichts gebucht (nach dem Stichtag entfällt diese Prüfung)',
         now() >= timestamptz '2026-12-04 00:00:00+00' OR (NOT EXISTS (SELECT 1 FROM public.resource_ledger l JOIN public.seeds s ON s.id = l.seed_id WHERE s.realm IS DISTINCT FROM 'lab')
           AND NOT EXISTS (SELECT 1 FROM public.civic_stages c JOIN public.seeds s ON s.id = c.seed_id WHERE s.realm IS DISTINCT FROM 'lab')), now()::text
  UNION ALL
  SELECT 'Rechte unverändert: stift_since und ankauf_since nicht für Spieler ausführbar',
         NOT has_function_privilege('anon', 'public.stift_since(text)', 'EXECUTE') AND NOT has_function_privilege('authenticated', 'public.stift_since(text)', 'EXECUTE')
         AND NOT has_function_privilege('anon', 'public.ankauf_since(text)', 'EXECUTE') AND NOT has_function_privilege('authenticated', 'public.ankauf_since(text)', 'EXECUTE'), '-'
) p;

-- BESTAND für den Vergleich (gehört ins Protokoll).
SELECT 'bestand' AS art, count(*) AS kaufzeilen, coalesce(sum(cost), 0) AS summe_cost, md5(string_agg(id::text || ':' || cost::text, ',' ORDER BY id)) AS pruefsumme FROM public.purchases;
SELECT 'doerfer' AS art, s.realm AS welt, count(*) AS doerfer FROM public.seeds s GROUP BY s.realm ORDER BY s.realm;
SELECT 'schalter' AS art, w.welt, public.resources_since(w.welt) AS rohstoffe, public.ankauf_since(w.welt) AS ankauf, public.stift_since(w.welt) AS stiftungen
  FROM (SELECT DISTINCT realm AS welt FROM public.seeds UNION SELECT 'lab' UNION SELECT 'europe') w ORDER BY w.welt;

ROLLBACK;
