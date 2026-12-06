-- Migration 0193 (vier historische Hochzeitsabweichungen) – 01 ZUSTAND. NUR LESEND. Vor und nach dem Einspielen ausführbar.
-- Ergebnis 1 – je Dorf eine Zeile, Spalte "stand":
--   fehlt       das Dorf gibt es nicht (mehr)                                   -> 0193 überspringt es
--   davor       exakt der belegte Ausgangszustand                               -> 0193 korrigiert es
--   danach      genau die belegte Archivzeile und die Freigabe durch 0193, keine aktive Quarantäne, kein abweichender
--               Beleg -> 0193 tut nichts mehr. "danach (regulär weitergebucht)": dasselbe, nachdem der Abgleich
--               Folgehochzeiten gebucht hat. "danach, aber wieder auffällig": 0193 ist gelaufen, das Dorf ist erneut
--               gesperrt oder ein Beleg weicht ab – eigener Fall, melden.
--   abweichend  alles andere -> 0193 bricht ab und ändert NICHTS (auch nicht an den anderen Dörfern). Nichts einspielen,
--               nichts von Hand reparieren, melden.
-- Ergebnis 2 – Gesamtbild (Archivzeilen und Quarantänen insgesamt und außerhalb der vier Dörfer, mit Prüfsumme).
-- Ergebnis 3 – die Funktionen, auf die sich 0193 stützt, gegen den Stand des Repositorys (und des Produktionsexports
--              vom 06.12.2026). "ANDERS" heißt: erst klären, nicht einspielen.
-- Ergebnis 4 – die Integritätsprüfung der Wirtschaft: neun Zeilen (0189), seit Migration 0195 sechsundzwanzig; alle fehler = 0.
-- Die Kassenwerte hängen an der Uhrzeit (kasse_jetzt) bzw. sind fest (kasse_snapshot: Kasse zum Zeitpunkt des
-- Beweis-Snapshots 2026-12-06 09:20:13.425081 UTC, gerechnet mit den Buchungen, die HEUTE dafür vorliegen).
BEGIN TRANSACTION READ ONLY;

WITH ziel(seed, dorf, von, bis, belegt, q_indizes, snapshot_davor, snapshot_danach) AS (VALUES
  ('048e29db-1c34-4a72-b534-d7f777fa666a'::uuid, 'Thunis Hideout', timestamptz '2026-12-01 03:06:59.922+00', timestamptz '2026-12-01 03:06:59.923+00',
   '[[0, "2026-11-16T14:06:59.922+00:00", 38, null], [1, "2026-12-01T03:06:59.922+00:00", 68, "2026-12-06T16:06:59.922+00:00"]]'::jsonb, ARRAY[1], 474, 480),
  ('ce7d6d61-3fa1-426d-b5da-6a5351e702c9'::uuid, 'Starigard', timestamptz '2026-11-23 22:19:53.546+00', timestamptz '2026-11-23 22:19:53.547+00',
   '[[0, "2026-11-23T22:19:53.546+00:00", 56, null]]'::jsonb, ARRAY[0], 413, 484),
  ('d3a5c831-3ae7-4ae2-989a-52c444b23513'::uuid, 'Antifanti', timestamptz '2026-11-22 14:31:04.483+00', timestamptz '2026-11-22 14:31:04.484+00',
   '[[0, "2026-11-22T14:31:04.483+00:00", 50, null]]'::jsonb, ARRAY[0], 194, 253),
  ('1a691725-6bed-4a41-925b-0a28a3c3c0df'::uuid, 'Hinterwald', timestamptz '2026-11-26 12:07:19.724+00', timestamptz '2026-11-26 12:07:19.725+00',
   '[[0, "2026-11-26T12:07:19.724+00:00", 44, null]]'::jsonb, ARRAY[0], 271, 277)
), lage AS (
  SELECT z.*, s.id IS NOT NULL AS vorhanden, s.created_at,
    -- gebuchte Belege gegen die belegten: 0 = genau die belegten (Index, Zeitpunkt, Mitgift, Folgetermin)
    (SELECT count(*) FROM (
       (SELECT r.wedding_index, r.occurred_at, r.dowry, r.next_at FROM public.wedding_receipts r WHERE r.seed_id = z.seed
        EXCEPT SELECT (b->>0)::integer, (b->>1)::timestamptz, (b->>2)::integer, (b->>3)::timestamptz FROM jsonb_array_elements(z.belegt) b)
       UNION ALL
       (SELECT (b->>0)::integer, (b->>1)::timestamptz, (b->>2)::integer, (b->>3)::timestamptz FROM jsonb_array_elements(z.belegt) b
        EXCEPT SELECT r.wedding_index, r.occurred_at, r.dowry, r.next_at FROM public.wedding_receipts r WHERE r.seed_id = z.seed)) x)::integer AS belege_fremd,
    (SELECT count(*) FROM public.wedding_receipts r WHERE r.seed_id = z.seed)::integer AS belege,
    (SELECT count(*) FROM public.road_archive a WHERE a.seed_id = z.seed)::integer AS archivzeilen,
    (SELECT count(*) FROM public.road_archive a WHERE a.seed_id = z.seed AND a.done_at = z.von AND a.ended_at = z.bis)::integer AS archiv_genau,
    (SELECT string_agg(format('%s: [%s, %s)', a.id, to_char(a.done_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS.MS'), to_char(a.ended_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS.MS')), ' | ' ORDER BY a.id)
       FROM public.road_archive a WHERE a.seed_id = z.seed) AS archiv,
    (SELECT count(*) FROM public.wedding_quarantine q WHERE q.seed_id = z.seed AND q.released_at IS NULL)::integer AS q_aktiv,
    (SELECT count(*) FROM public.wedding_quarantine q WHERE q.seed_id = z.seed AND q.released_at IS NULL AND q.reason = 'legacy_divergent' AND q.indices = z.q_indizes)::integer AS q_passend,
    (SELECT string_agg(format('%s: %s %s seit %s%s', q.id, q.reason, q.indices::text, to_char(q.detected_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS'),
              CASE WHEN q.released_at IS NULL THEN ' AKTIV' ELSE ' freigegeben ' || to_char(q.released_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS') || ' – ' || coalesce(q.release_note, '') END), ' | ' ORDER BY q.id)
       FROM public.wedding_quarantine q WHERE q.seed_id = z.seed) AS quarantaenen,
    EXISTS (SELECT 1 FROM public.wedding_quarantine q JOIN public.road_archive a ON a.seed_id = q.seed_id AND a.done_at = z.von AND a.ended_at = z.bis
             WHERE q.seed_id = z.seed AND q.released_at IS NOT NULL AND q.release_note = 'Fachliche Freigabe durch Stephan; technische Ausführung mit Migration 0193. Beweisauswertung Phase 3 vom 06.12.2026: Zum Belegzeitpunkt zählte eine inzwischen verlorene fertige Straße.') AS freigabe_0193,
    (SELECT v.rev FROM public.village_world_rev v WHERE v.seed_id = z.seed) AS weltstand,
    (SELECT count(*) FROM public.tax_receipts t WHERE t.seed_id = z.seed)::integer AS steuertage_gebucht,
    (SELECT max(t.day) FROM public.tax_receipts t WHERE t.seed_id = z.seed) AS letzter_steuertag
  FROM ziel z LEFT JOIN public.seeds s ON s.id = z.seed
), rechnung AS (
  SELECT l.*,
    CASE WHEN l.vorhanden THEN (SELECT count(*) FROM public.wedding_receipt_diff(l.seed) d WHERE d.receipt_at IS NOT NULL)::integer END AS abweichende_belege,
    CASE WHEN l.vorhanden THEN (SELECT count(*) FROM public.wedding_receipt_diff(l.seed) d WHERE d.receipt_at IS NULL)::integer END AS ungebuchte_hochzeiten,
    CASE WHEN l.vorhanden THEN floor(extract(epoch FROM (now() - l.created_at)) / 86400)::integer END AS steuertag_heute,
    CASE WHEN l.vorhanden THEN public.village_balance_walk(l.seed, timestamptz '2026-11-12 00:00:00+00', timestamptz '2026-12-06 09:20:13.425081+00') END AS kasse_snapshot,
    CASE WHEN l.vorhanden THEN public.village_balance(l.seed) END AS kasse_jetzt,
    CASE WHEN l.vorhanden THEN (SELECT string_agg(to_char(w.t AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS.MS') || ' ' || w.dowry, ' | ' ORDER BY w.t)
       FROM public.village_wedding_list(l.seed, now() + interval '14 days', ARRAY['fisher','hunter','granary','dairy']) w) END AS kalender_bis_in_14_tagen
  FROM lage l
)
SELECT 'dorf' AS art, r.dorf, r.seed,
  CASE WHEN NOT r.vorhanden THEN 'fehlt'
       WHEN r.belege_fremd = 0 AND r.archivzeilen = 0 AND r.q_aktiv = 1 AND r.q_passend = 1 AND r.abweichende_belege = 1 THEN 'davor'
       WHEN r.archiv_genau = 1 AND r.freigabe_0193 AND r.belege_fremd = 0 AND r.archivzeilen = 1 AND r.q_aktiv = 0 AND r.abweichende_belege = 0 THEN 'danach'
       -- nach dem ersten Abgleich kommen Belege dazu (später vielleicht auch eine reguläre Archivzeile)
       WHEN r.archiv_genau = 1 AND r.freigabe_0193 AND r.q_aktiv = 0 AND r.abweichende_belege = 0 THEN 'danach (regulär weitergebucht)'
       -- 0193 ist gelaufen, aber das Dorf ist wieder gesperrt oder ein Beleg weicht ab: eigener Fall, melden
       WHEN r.archiv_genau = 1 AND r.freigabe_0193 THEN 'danach, aber wieder auffällig'
       ELSE 'abweichend' END AS stand,
  r.belege AS belege_gebucht, r.belege_fremd, r.abweichende_belege, r.ungebuchte_hochzeiten, r.archivzeilen, r.archiv_genau, r.archiv,
  r.q_aktiv, r.q_passend, r.freigabe_0193, r.quarantaenen, r.weltstand, r.steuertage_gebucht, r.letzter_steuertag, r.steuertag_heute,
  r.kasse_snapshot, r.snapshot_davor AS kasse_snapshot_davor_belegt, r.snapshot_danach AS kasse_snapshot_danach_belegt, r.kasse_jetzt,
  r.kalender_bis_in_14_tagen
FROM rechnung r ORDER BY r.dorf;

WITH ziel(seed) AS (VALUES ('048e29db-1c34-4a72-b534-d7f777fa666a'::uuid), ('ce7d6d61-3fa1-426d-b5da-6a5351e702c9'::uuid),
                           ('d3a5c831-3ae7-4ae2-989a-52c444b23513'::uuid), ('1a691725-6bed-4a41-925b-0a28a3c3c0df'::uuid))
SELECT 'gesamt' AS art,
  (SELECT count(*) FROM public.road_archive) AS archivzeilen,
  (SELECT count(*) FROM public.road_archive a WHERE a.seed_id NOT IN (SELECT seed FROM ziel)) AS archivzeilen_andere,
  (SELECT md5(coalesce(string_agg(a::text, '|' ORDER BY a.id), '')) FROM public.road_archive a WHERE a.seed_id NOT IN (SELECT seed FROM ziel)) AS archiv_andere_pruefsumme,
  (SELECT count(*) FROM public.wedding_quarantine q WHERE q.released_at IS NULL) AS quarantaenen_aktiv,
  (SELECT count(*) FROM public.wedding_quarantine q WHERE q.released_at IS NULL AND q.seed_id NOT IN (SELECT seed FROM ziel)) AS quarantaenen_aktiv_andere,
  (SELECT md5(coalesce(string_agg(q::text, '|' ORDER BY q.id), '')) FROM public.wedding_quarantine q WHERE q.seed_id NOT IN (SELECT seed FROM ziel)) AS quarantaenen_andere_pruefsumme,
  (SELECT count(*) FROM public.village_world_rev v WHERE v.seed_id NOT IN (SELECT seed FROM ziel)) AS weltstand_marken_andere,
  (SELECT md5(coalesce(string_agg(v.seed_id::text || ':' || v.rev, '|' ORDER BY v.seed_id), '')) FROM public.village_world_rev v WHERE v.seed_id NOT IN (SELECT seed FROM ziel)) AS weltstand_andere_pruefsumme;

SELECT 'funktion' AS art, w.sig, coalesce(md5(p.prosrc), 'fehlt') AS md5_ist, w.md5 AS md5_repository,
       CASE WHEN md5(p.prosrc) = w.md5 THEN 'gleich'
            -- seit Migration 0195 trägt die Integritätsprüfung hinter ihrem unveränderten Rumpf die Wächterzeilen
            WHEN w.sig = 'economy_integrity_check()' AND md5(p.prosrc) = 'a5497074f87bac3946ae5aba0f91cdb1' THEN 'gleich (Stand 0195)'
            ELSE 'ANDERS' END AS stand
FROM (VALUES
  ('village_balance(uuid)', 'e6534e30888f45d73abbb612a550b30c'),
  ('village_balance_walk(uuid,timestamptz,timestamptz)', 'bf1c4332f8a48d0220786f9aa0e54426'),
  ('village_wedding_list(uuid,timestamptz,text[])', '186d54e3f9bf1fee6beca8b3d38f8285'),
  ('village_civic_wealth(uuid,timestamptz)', '7997ac7a276fbae209e6063199e90081'),
  ('village_raid_list(uuid,timestamptz,timestamptz)', 'c829e2458341514e2e3b4536a196cd48'),
  ('wedding_receipt_diff(uuid)', 'c9d45f838185ec21c54e99fc5d529bd4'),
  ('wedding_quarantine_release(uuid,text)', '36e6025dbdf1a86c4563e30b09b32eb1'),
  ('wedding_lock_key(uuid)', '426c7558a9333e83b48b77bc05abb489'),
  ('road_archive_guard()', '6aa26948abc4d98a0f1c52b8344cae81'),
  ('economy_integrity_check()', 'ec13cb939a5132dcef9d9cf356478fd4')
) w(sig, md5) LEFT JOIN pg_proc p ON p.oid = to_regprocedure('public.' || w.sig)
ORDER BY 2;

SELECT 'integritaet' AS art, c.* FROM public.economy_integrity_check() c ORDER BY 2;

ROLLBACK;
