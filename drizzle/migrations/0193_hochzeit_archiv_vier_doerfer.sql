-- Migration 0193: vier historische Hochzeitsabweichungen – je EINE belegte Archivzeile, danach Freigabe der Quarantäne.
-- EINE Anweisung (wie seit 0188). Fachlich freigegeben von Stephan am 06.12.2026; NICHT eingespielt – jeder Schritt in
-- der Produktion bleibt Stephans ausdrückliche Entscheidung. Migration 0191 ist getrennt davor eingespielt (06.12.2026, Begleitmigration 0192).
--
-- Anlass: Vor Migration 0189 löschte die Aufgabe eines Dorfs auch die Straßenzeilen seiner Nachbarn. Vier Dörfer haben
-- deshalb einen gebuchten Hochzeitsbeleg, dessen Mitgift sechs Mark über der heutigen Rechnung liegt, und stehen in der
-- Hochzeitsquarantäne (legacy_divergent). Beweisgrundlage: samenland-beweisauswertung-phase3.zip (06.12.2026,
-- Produktionssnapshot 2026-12-06 09:20:13 UTC, SHA-256 des Exports 8fc3f31d…5777): In jedem der vier Dörfer zählte zum
-- Belegzeitpunkt genau eine zusätzliche fertige Straße.
--
-- Was die Migration tut, je Dorf und nur für diese vier Dorf-IDs:
--   1. prüft den Ausgangszustand exakt (Belege, Quarantäne, keine Archivzeile, die erwartete Abweichung);
--   2. trägt EINE Zeile in road_archive ein: [Belegzeitpunkt, Belegzeitpunkt + 1 Millisekunde). Das ist das engste durch
--      den Beleg gestützte Intervall – ausdrücklich NICHT die tatsächliche Lebensdauer der Straße, die nicht belegbar ist;
--   3. erhöht die Weltstand-Marke des Dorfs (wie der Archiv-Trigger);
--   4. prüft das Ergebnis: jeder gebuchte Beleg stimmt in Zeitpunkt und Mitgift mit dem Kalender der Datenbank überein
--      (bei next_at auch der Folgetermin); die Kasse zum Zeitpunkt des Beweis-Snapshots steigt genau um den belegten
--      Betrag (Thunis +6, Starigard +71, Antifanti +59, Hinterwald +6 Mark – bei Starigard und Antifanti einschließlich
--      der Folgehochzeit, die mit der Straße schon vor dem Snapshot liegt; der bleibende Unterschied ist je 6 Mark);
--      die heutige Kasse ändert sich höchstens um die Änderung des Hochzeitskalenders und nie nach unten;
--   5. gibt die Quarantäne mit Begründung frei (wedding_quarantine_release).
-- Sie ändert KEINEN Hochzeitsbeleg, KEINE Steuerquittung, KEINE Funktion, KEIN anderes Dorf und bucht nichts. Offene
-- Steuertage und Folgehochzeiten bucht danach der reguläre Abgleich des Servers.
--
-- Zustände je Dorf:
--   Dorf fehlt (frische Datenbank, Dorf inzwischen aufgegeben) -> übersprungen, Hinweis
--   Ausgangszustand exakt wie belegt                           -> korrigiert
--   bereits korrigiert (genau diese Archivzeile und die Freigabe dieser Migration)        -> nichts getan, Hinweis;
--                               auch wenn seither regulär weitergebucht wurde (zweiter Lauf durch das Werkzeug)
--   alles andere                                               -> Abbruch; NICHTS wird geändert, auch nicht an den anderen Dörfern
--
-- Eine DO-Anweisung ist unteilbar: Jeder Fehler nimmt alles zurück, auch ohne umgebende Transaktion. Kein
-- EXCEPTION-Teil. Diese Datei NICHT teilen und keine Trennmarke des Migrationswerkzeugs einfügen.
-- Zustand jederzeit lesend prüfbar: docs/sql/0193/01_zustand.sql. Beschreibung: docs/hochzeit-archiv-0193.md.
DO $samenland_0193_atomar$
DECLARE
  food CONSTANT text[] := ARRAY['fisher','hunter','granary','dairy'];
  -- Freigabebegründung (Wortlaut von Stephan, 06.12.2026). Sie steht danach unveränderlich in der Quarantänezeile und
  -- ist zusammen mit der Archivzeile das Kennzeichen 'hier ist 0193 gelaufen'.
  begruendung CONSTANT text := 'Fachliche Freigabe durch Stephan; technische Ausführung mit Migration 0193. Beweisauswertung Phase 3 vom 06.12.2026: Zum Belegzeitpunkt zählte eine inzwischen verlorene fertige Straße.';
  -- Zeitpunkt des Beweis-Snapshots und fester Beginn des Kassengangs (wie in village_balance)
  snapshot CONSTANT timestamptz := timestamptz '2026-12-06 09:20:13.425081+00';
  kasse_ab CONSTANT timestamptz := timestamptz '2026-11-12 00:00:00+00';
  f record;
  archiv integer; archiv_genau integer; q_aktiv integer; q_passend integer;
  abw integer; abw_erwartet integer; belege_fremd integer;
  kasse_vor integer; kasse_nach integer; snap_vor integer; snap_nach integer; summe_vor bigint; summe_nach bigint; anzahl_vor integer; anzahl_nach integer;
  korrigiert integer := 0; fehlt integer := 0; schon integer := 0;
  archiv_id bigint; freigabe bigint; zustand text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);

  FOR f IN
    SELECT * FROM (VALUES
      -- Dorf-ID, Name (nur für Meldungen), Archivzeile von/bis, alle gebuchten Belege [Index, Zeitpunkt, Mitgift, next_at],
      -- abweichender Beleg, Mitgift der heutigen Rechnung, Indizes der aktiven Quarantäne, belegte Kassenänderung zum Snapshot
      ('048e29db-1c34-4a72-b534-d7f777fa666a'::uuid, 'Thunis Hideout',
       timestamptz '2026-12-01 03:06:59.922+00', timestamptz '2026-12-01 03:06:59.923+00',
       '[[0, "2026-11-16T14:06:59.922+00:00", 38, null], [1, "2026-12-01T03:06:59.922+00:00", 68, "2026-12-06T16:06:59.922+00:00"]]'::jsonb, 1, 62, ARRAY[1], 6),
      ('ce7d6d61-3fa1-426d-b5da-6a5351e702c9'::uuid, 'Starigard',
       timestamptz '2026-11-23 22:19:53.546+00', timestamptz '2026-11-23 22:19:53.547+00',
       '[[0, "2026-11-23T22:19:53.546+00:00", 56, null]]'::jsonb, 0, 50, ARRAY[0], 71),
      ('d3a5c831-3ae7-4ae2-989a-52c444b23513'::uuid, 'Antifanti',
       timestamptz '2026-11-22 14:31:04.483+00', timestamptz '2026-11-22 14:31:04.484+00',
       '[[0, "2026-11-22T14:31:04.483+00:00", 50, null]]'::jsonb, 0, 44, ARRAY[0], 59),
      ('1a691725-6bed-4a41-925b-0a28a3c3c0df'::uuid, 'Hinterwald',
       timestamptz '2026-11-26 12:07:19.724+00', timestamptz '2026-11-26 12:07:19.725+00',
       '[[0, "2026-11-26T12:07:19.724+00:00", 44, null]]'::jsonb, 0, 38, ARRAY[0], 6)
    ) AS t(seed, dorf, von, bis, belege, idx, mitgift_heute, q_indizes, kasse_plus)
    ORDER BY t.seed   -- feste Reihenfolge der Dorfsperren
  LOOP
    IF NOT EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = f.seed) THEN
      fehlt := fehlt + 1;
      RAISE NOTICE '0193: % (%) ist nicht vorhanden – übersprungen', f.dorf, f.seed;
      CONTINUE;
    END IF;
    -- dieselbe Dorfsperre wie Buchung, Freigabe und Archiv-Trigger: kein Abgleich läuft dazwischen
    PERFORM pg_advisory_xact_lock(public.wedding_lock_key(f.seed));

    -- 1) Ausgangszustand. Die Belege müssen genau die belegten sein – keiner mehr, keiner weniger, keiner anders.
    SELECT count(*) INTO belege_fremd FROM (
      (SELECT r.wedding_index, r.occurred_at, r.dowry, r.version, r.next_at FROM public.wedding_receipts r WHERE r.seed_id = f.seed
       EXCEPT
       SELECT (e->>0)::integer, (e->>1)::timestamptz, (e->>2)::integer, 1, (e->>3)::timestamptz FROM jsonb_array_elements(f.belege) e)
      UNION ALL
      (SELECT (e->>0)::integer, (e->>1)::timestamptz, (e->>2)::integer, 1, (e->>3)::timestamptz FROM jsonb_array_elements(f.belege) e
       EXCEPT
       SELECT r.wedding_index, r.occurred_at, r.dowry, r.version, r.next_at FROM public.wedding_receipts r WHERE r.seed_id = f.seed)) x;
    SELECT count(*), count(*) FILTER (WHERE a.done_at = f.von AND a.ended_at = f.bis) INTO archiv, archiv_genau
      FROM public.road_archive a WHERE a.seed_id = f.seed;
    SELECT count(*), count(*) FILTER (WHERE q.reason = 'legacy_divergent' AND q.indices = f.q_indizes) INTO q_aktiv, q_passend
      FROM public.wedding_quarantine q WHERE q.seed_id = f.seed AND q.released_at IS NULL;
    -- gebuchte Belege, die nicht zum Kalender der Datenbank passen – und ob es genau die eine belegte Abweichung ist
    SELECT count(*),
           count(*) FILTER (WHERE d.idx = f.idx AND d.receipt_at = d.sql_at AND d.sql_dowry = f.mitgift_heute
                              AND d.receipt_dowry = (SELECT (e->>2)::integer FROM jsonb_array_elements(f.belege) e WHERE (e->>0)::integer = f.idx))
      INTO abw, abw_erwartet
      FROM public.wedding_receipt_diff(f.seed) d WHERE d.receipt_at IS NOT NULL;

    -- Bereits korrigiert: genau diese Archivzeile UND die Freigabe, die diese Migration dazu geschrieben hat. Dann ist
    -- 0193 hier schon gelaufen (etwa wenn das Werkzeug sie ein zweites Mal ausführt). Was seither regulär dazugekommen
    -- ist – Folgehochzeiten, Steuertage, eine spätere Archivzeile, selbst eine neue Quarantäne aus anderem Grund –, ist
    -- nicht Sache dieser Migration: Sie tut nichts und meldet den Stand.
    IF archiv_genau = 1 AND EXISTS (
         SELECT 1 FROM public.wedding_quarantine q JOIN public.road_archive a ON a.seed_id = q.seed_id AND a.done_at = f.von AND a.ended_at = f.bis
          WHERE q.seed_id = f.seed AND q.released_at IS NOT NULL AND q.release_note = begruendung) THEN
      schon := schon + 1;
      RAISE NOTICE '0193: % ist bereits korrigiert (Archivzeile und Freigabe dieser Migration vorhanden; jetzt: Archivzeilen %, aktive Quarantänen %, Belege gegen Kalender abweichend %) – nichts zu tun',
        f.dorf, archiv, q_aktiv, abw;
      CONTINUE;
    END IF;
    IF NOT (belege_fremd = 0 AND archiv = 0 AND q_aktiv = 1 AND q_passend = 1 AND abw = 1 AND abw_erwartet = 1) THEN
      RAISE EXCEPTION '0193: % (%) – Ausgangszustand nicht wie belegt (abweichende Belegzeilen %, Archivzeilen % davon genau diese %, aktive Quarantänen % davon wie erwartet %, Belege gegen Kalender % davon die belegte Abweichung %). Nichts geändert, nichts reparieren, melden',
        f.dorf, f.seed, belege_fremd, archiv, archiv_genau, q_aktiv, q_passend, abw, abw_erwartet;
    END IF;

    kasse_vor := public.village_balance(f.seed);
    snap_vor := public.village_balance_walk(f.seed, kasse_ab, snapshot);
    SELECT count(*), coalesce(sum(l.dowry), 0) INTO anzahl_vor, summe_vor FROM public.village_wedding_list(f.seed, now(), food) l;

    -- 2) die eine Archivzeile, 3) Weltstand-Marke wie beim Archiv-Trigger
    INSERT INTO public.road_archive (seed_id, done_at, ended_at) VALUES (f.seed, f.von, f.bis) RETURNING id INTO archiv_id;
    INSERT INTO public.village_world_rev (seed_id, rev) VALUES (f.seed, 1)
      ON CONFLICT (seed_id) DO UPDATE SET rev = public.village_world_rev.rev + 1, changed_at = clock_timestamp();

    -- 4) Ergebnis: kein gebuchter Beleg weicht mehr ab; ein gespeicherter Folgetermin ist der Folgetermin des Kalenders
    SELECT count(*) INTO abw FROM public.wedding_receipt_diff(f.seed) d WHERE d.receipt_at IS NOT NULL;
    IF abw <> 0 THEN
      RAISE EXCEPTION '0193: % – mit der Archivzeile weichen noch % gebuchte Belege vom Kalender ab', f.dorf, abw;
    END IF;
    SELECT count(*) INTO abw
      FROM jsonb_array_elements(f.belege) e
     WHERE e->>3 IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM (SELECT l.t, lead(l.t) OVER (ORDER BY l.t) AS folge
                                        FROM public.village_wedding_list(f.seed, greatest(now(), (e->>3)::timestamptz), food) l) k
                        WHERE k.t = (e->>1)::timestamptz AND k.folge = (e->>3)::timestamptz);
    IF abw <> 0 THEN
      RAISE EXCEPTION '0193: % – der gespeicherte Folgetermin (next_at) eines Belegs ist nicht der Folgetermin des Kalenders', f.dorf;
    END IF;
    kasse_nach := public.village_balance(f.seed);
    snap_nach := public.village_balance_walk(f.seed, kasse_ab, snapshot);
    SELECT count(*), coalesce(sum(l.dowry), 0) INTO anzahl_nach, summe_nach FROM public.village_wedding_list(f.seed, now(), food) l;
    -- Zum Zeitpunkt des Beweis-Snapshots steigt die Kasse genau um den belegten Betrag (unabhängig vom Tag der Ausführung).
    IF snap_nach - snap_vor <> f.kasse_plus THEN
      RAISE EXCEPTION '0193: % – Kasse zum Snapshot % -> %, belegt ist eine Änderung um % Mark. Nichts geändert', f.dorf, snap_vor, snap_nach, f.kasse_plus;
    END IF;
    -- Heute ändert sich die Kasse höchstens um die Änderung des Hochzeitskalenders und nie nach unten: Die Mitgiftsumme
    -- steigt um mindestens die sechs Mark des Belegs (dazu eine Folgehochzeit, wenn sie mit der Straße schon fällig ist);
    -- Truhengrenze und Nullgrenze der Kasse können die Wirkung nur verkleinern, nie vergrößern oder umkehren.
    IF summe_nach - summe_vor < 6 OR kasse_nach - kasse_vor < 0 OR kasse_nach - kasse_vor > summe_nach - summe_vor THEN
      RAISE EXCEPTION '0193: % – unerwartete Wirkung: Kasse % -> %, Hochzeiten bis jetzt % -> %, Mitgiftsumme % -> %. Nichts geändert',
        f.dorf, kasse_vor, kasse_nach, anzahl_vor, anzahl_nach, summe_vor, summe_nach;
    END IF;

    -- 5) Freigabe der Quarantäne mit Begründung (der Datensatz bleibt erhalten)
    freigabe := public.wedding_quarantine_release(f.seed, begruendung);
    korrigiert := korrigiert + 1;
    RAISE NOTICE '0193: % korrigiert – Archivzeile %, Quarantäne % freigegeben, Kasse zum Snapshot % -> %, Kasse jetzt % -> % (Hochzeiten bis jetzt % -> %)',
      f.dorf, archiv_id, freigabe, snap_vor, snap_nach, kasse_vor, kasse_nach, anzahl_vor, anzahl_nach;
  END LOOP;

  IF korrigiert > 0 AND ((SELECT count(*) FROM public.economy_integrity_check()) <> 9
                         OR EXISTS (SELECT 1 FROM public.economy_integrity_check() c WHERE c.fehler <> 0)) THEN
    RAISE EXCEPTION '0193: Integritätskontrolle nicht bestanden – nichts geändert';
  END IF;
  zustand := format('%s korrigiert, %s bereits korrigiert, %s nicht vorhanden', korrigiert, schon, fehlt);
  RAISE NOTICE '0193: fertig – %', zustand;
END $samenland_0193_atomar$;
