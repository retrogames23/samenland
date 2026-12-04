-- 0182 Wirtschaftsumbau P6 – öffentliche Aktivierung der neuen Wirtschaft (Entscheidungen Stephan 01.12.2026: D7, D8).
-- Spiegel: src/game/economy-since.ts (ECONOMY_PUBLIC_SINCE), resources.ts, gemeinwesen.ts, stiftungszeit.ts.
-- Test: src/lib/p6-aktivierung.pg.test.ts. Prüfpaket: docs/sql/0182. Notizen: docs/p6-aktivierung.md.
--
-- EINZIGE ÄNDERUNG: Die drei Schalter resources_since, ankauf_since und stift_since geben für JEDE öffentliche Karte
-- (europe, us-west, us-east, asia und sämtliche Überlaufkarten) den gemeinsamen Stichtag 04.12.2026 00:00 UTC zurück.
-- lab behält seine eigenen, früheren Zeitpunkte; ein Dorf ohne Karte (NULL, '') bleibt auf dem Platzhalter.
-- Keine Regel, kein Preis, keine Tabelle, keine Zeile, kein Kontostand, kein Recht und keine andere Funktion wird
-- angefasst. CREATE OR REPLACE erhält Eigentümer und Rechte jeder der drei Funktionen unverändert.
--
-- Damit beginnen am Stichtag gemeinsam: Holz und Stein mit Lager, Startvorrat und Tagesförderung, Material für Bauten,
-- Kontor, Ankauf, Steingrube, Gemeindebauten (Spital, Waage) und Stiftungen. Das Gemeinwesen schaltet am selben
-- Zeitpunkt im Anwendungscode (nur TypeScript).
--
-- Warum nichts rückwirkend oder doppelt gebucht wird: Der Stichtag ist ein UTC-Tageswechsel, der beim Einspielen noch
-- in der Zukunft liegen MUSS – sonst bricht die Migration ohne Änderung ab. Bis dahin lehnen alle Funktionen weiter mit
-- 'not now' ab bzw. buchen nichts (sie vergleichen now() mit dem Schalter). Der Startvorrat (60 Holz, 30 Stein) wird je
-- Dorf genau einmal gebucht (Schlüssel 'start'), die erste Tagesförderung gilt dem 05.12.2026, der erste mögliche
-- Ankauf ebenfalls. Auf keiner öffentlichen Karte existiert vorher eine Rohstoff-, Gemeindebau-, Stiftungs- oder
-- Ankaufzeile – das wird vor der Änderung geprüft.
--
-- Rücknahme: nur VOR dem Stichtag sauber möglich (docs/sql/0182/03_ruecknahme_vor_stichtag.sql setzt die drei Schalter
-- zurück). Nach dem Stichtag sind Startvorrat und Buchungen entstanden; dann nur noch vorwärts korrigieren.
--
-- Besitzerprüfung (Entscheidung Stephan 04.12.2026, Datei nach dem Einspielen in Live präzisiert; Live führt sie nicht
-- erneut aus): Die beiden Kalenderprüfungen – Stichtag erreicht, Lab-Ankauf am oder nach dem Stichtag – zählen nur
-- Dörfer MIT Besitzer (user_id IS NOT NULL). Rückwirkend betroffen sein kann nur ein Spieler. Jede aus dem Journal
-- gebaute Datenbank enthält die drei besitzerlosen Beispieldörfer aus Migration 0000 (Moosbach, Lindenau, Kleeheim,
-- Karte europe seit 0012); ohne diese Unterscheidung ließe sich nach dem Stichtag keine neue Umgebung mehr aufbauen.
-- Die Bestandsprüfungen weiter unten (Rohstoffbuchungen, Gemeindebaustufen, Stiftungsstufen, Kaufzeilen der neuen
-- Wirtschaft auf öffentlichen Karten) fragen bewusst NICHT nach dem Besitzer: Solche Zeilen dürfte es vor der
-- Aktivierung bei keinem Dorf geben, auch bei einem besitzerlosen nicht – sie stoppen die Migration immer.

DO $do$
DECLARE cut constant timestamptz := timestamptz '2026-12-04 00:00:00+00'; ph constant timestamptz := timestamptz '2100-01-04 00:00:00+00';
  ak_lab timestamptz; bad text; n bigint;
BEGIN
  IF to_regprocedure('public.resources_since(text)') IS NULL OR to_regprocedure('public.ankauf_since(text)') IS NULL
     OR to_regprocedure('public.stift_since(text)') IS NULL OR to_regclass('public.stift_stages') IS NULL
     OR to_regclass('public.civic_sites') IS NULL OR to_regprocedure('public.civic_place_redeem(uuid,text)') IS NULL THEN
    RAISE EXCEPTION 'P6 0182: Voraussetzung fehlt (0142, 0151, 0165 oder G0 0180 nicht eingespielt)'; END IF;
  -- schon eingespielt: nichts erneut prüfen, unten werden dieselben Definitionen gesetzt
  IF public.resources_since('europe') = cut AND public.ankauf_since('europe') = cut AND public.stift_since('europe') = cut THEN RETURN; END IF;
  -- (eine Datenbank ohne öffentliches Dorf mit Besitzer – Testaufbau, neue Umgebung – hat nichts, das rückwirkend werden könnte)
  IF now() >= cut AND EXISTS (SELECT 1 FROM public.seeds s WHERE s.realm IS DISTINCT FROM 'lab' AND s.user_id IS NOT NULL) THEN
    RAISE EXCEPTION 'P6 0182: der Stichtag 2026-12-04 00:00 UTC ist erreicht (jetzt %) – nicht rückwirkend einspielen, neuen Stichtag festlegen', now(); END IF;
  IF public.resources_since('lab') <> timestamptz '2026-11-23 00:00:00+00' THEN
    RAISE EXCEPTION 'P6 0182: resources_since(lab) steht unerwartet auf %', public.resources_since('lab'); END IF;
  IF public.stift_since('lab') <> timestamptz '2026-11-28 00:00:00+00' THEN
    RAISE EXCEPTION 'P6 0182: stift_since(lab) steht unerwartet auf %', public.stift_since('lab'); END IF;
  ak_lab := public.ankauf_since('lab');
  -- Der Lab-Ankauf beginnt am UTC-Tageswechsel nach dem Einspielen von 0151. In der Live-Datenbank war das im
  -- November 2026, der Wert liegt also vor dem Stichtag. Nur eine von Grund auf NEU aufgebaute Datenbank (kein Dorf
  -- mit Besitzer) bekommt von 0151 "morgen" – dort darf der Wert am oder nach dem Stichtag liegen und bleibt, wie er ist.
  IF ak_lab IS NULL OR ak_lab < timestamptz '2026-11-23 00:00:00+00' OR ak_lab <> date_trunc('day', ak_lab AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
     OR (ak_lab >= cut AND EXISTS (SELECT 1 FROM public.seeds s WHERE s.user_id IS NOT NULL)) THEN
    RAISE EXCEPTION 'P6 0182: ankauf_since(lab) steht unerwartet auf %', ak_lab; END IF;
  -- für die Nachprüfung unten: der Lab-Wert muss genau dieser bleiben
  PERFORM set_config('samenland.p6_ak_lab', ak_lab::text, true);
  -- jede öffentliche Karte (auch Überlaufkarten) steht bei allen drei Schaltern noch auf dem Platzhalter
  SELECT string_agg(w.realm, ', ') INTO bad
    FROM (SELECT DISTINCT realm FROM public.seeds WHERE realm IS NOT NULL AND realm <> '' AND realm <> 'lab'
          UNION SELECT unnest(ARRAY['europe', 'us-west', 'us-east', 'asia'])) w
   WHERE public.resources_since(w.realm) <> ph OR public.ankauf_since(w.realm) <> ph OR public.stift_since(w.realm) <> ph;
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'P6 0182: öffentliche Karte nicht auf dem Platzhalter: %', bad; END IF;
  -- Bestand: auf keiner öffentlichen Karte existiert schon etwas aus der neuen Wirtschaft
  SELECT count(*) INTO n FROM public.resource_ledger l JOIN public.seeds s ON s.id = l.seed_id WHERE s.realm IS DISTINCT FROM 'lab';
  IF n > 0 THEN RAISE EXCEPTION 'P6 0182: % Rohstoffbuchungen auf öffentlichen Karten', n; END IF;
  SELECT count(*) INTO n FROM public.civic_stages c JOIN public.seeds s ON s.id = c.seed_id WHERE s.realm IS DISTINCT FROM 'lab';
  IF n > 0 THEN RAISE EXCEPTION 'P6 0182: % Gemeindebaustufen auf öffentlichen Karten', n; END IF;
  SELECT count(*) INTO n FROM public.stift_stages c JOIN public.seeds s ON s.id = c.seed_id WHERE s.realm IS DISTINCT FROM 'lab';
  IF n > 0 THEN RAISE EXCEPTION 'P6 0182: % Stiftungsstufen auf öffentlichen Karten', n; END IF;
  SELECT count(*) INTO n FROM public.purchases p JOIN public.seeds s ON s.id = p.seed_id
   WHERE s.realm IS DISTINCT FROM 'lab' AND (p.item = 'steingrube' OR p.item LIKE 'ankauf:%' OR p.item LIKE 'stift:%' OR p.item ~ '^(spital|waage)[1-9]');
  IF n > 0 THEN RAISE EXCEPTION 'P6 0182: % Kaufzeilen der neuen Wirtschaft auf öffentlichen Karten', n; END IF;

  EXECUTE format($f$CREATE OR REPLACE FUNCTION public.ankauf_since(_realm text)
 RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO 'public'
AS $b$ SELECT CASE WHEN _realm = 'lab' THEN %L::timestamptz
  WHEN _realm IS NULL OR _realm = '' THEN '2100-01-04 00:00:00+00'::timestamptz
  ELSE '2026-12-04 00:00:00+00'::timestamptz END $b$$f$, to_char(ak_lab AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS') || '+00');
END $do$;

CREATE OR REPLACE FUNCTION public.resources_since(_realm text)
 RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO 'public'
AS $function$ SELECT CASE WHEN _realm = 'lab' THEN '2026-11-23 00:00:00+00'::timestamptz
  WHEN _realm IS NULL OR _realm = '' THEN '2100-01-04 00:00:00+00'::timestamptz
  ELSE '2026-12-04 00:00:00+00'::timestamptz END $function$;

CREATE OR REPLACE FUNCTION public.stift_since(_realm text) RETURNS timestamptz
 LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $$ SELECT CASE WHEN _realm = 'lab' THEN timestamptz '2026-11-28 00:00:00+00'
  WHEN _realm IS NULL OR _realm = '' THEN timestamptz '2100-01-04 00:00:00+00'
  ELSE timestamptz '2026-12-04 00:00:00+00' END $$;

-- Nachprüfung in derselben Transaktion
DO $$
DECLARE cut constant timestamptz := timestamptz '2026-12-04 00:00:00+00'; r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['europe', 'us-west', 'us-east', 'asia', 'europe-2', 'us-west-2', 'us-east-2', 'asia-2'] LOOP
    IF public.resources_since(r) <> cut OR public.ankauf_since(r) <> cut OR public.stift_since(r) <> cut THEN
      RAISE EXCEPTION 'P6 0182: % steht nicht auf dem Stichtag', r; END IF;
  END LOOP;
  IF public.resources_since('lab') <> timestamptz '2026-11-23 00:00:00+00' OR public.stift_since('lab') <> timestamptz '2026-11-28 00:00:00+00'
     OR (nullif(current_setting('samenland.p6_ak_lab', true), '') IS NOT NULL
         AND public.ankauf_since('lab') <> current_setting('samenland.p6_ak_lab', true)::timestamptz) THEN RAISE EXCEPTION 'P6 0182: lab wurde verändert'; END IF;
  IF public.resources_since(NULL) <> timestamptz '2100-01-04 00:00:00+00' OR public.ankauf_since('') <> timestamptz '2100-01-04 00:00:00+00'
     OR public.stift_since(NULL) <> timestamptz '2100-01-04 00:00:00+00' THEN RAISE EXCEPTION 'P6 0182: Dorf ohne Karte wäre aktiviert'; END IF;
END $$;
