-- 0184 Begegnungspaket (Freigabe Stephan 02.12.2026): Obergrenze von sechs Wachstumsboni, drei neue Wachstumsantworten,
-- zwei Rohstoffantworten mit gemeinsamer Pause von 14 Tagen.
-- Spiegel: src/game/encounters.ts (ENCOUNTER_PACK_*, PACK_ANSWERS, boonOf, RES_PAUSE_DAYS). Test: src/lib/begegnungspaket.pg.test.ts.
-- Prüfpaket: docs/sql/0184. Notizen: docs/begegnungspaket.md.
--
-- Stichtage (Entscheidung Stephan 02.12.2026): öffentliche Karten 04.12.2026 00:00 UTC – der gemeinsame Start mit P6
-- (0182) –, lab einen Tag früher, 03.12.2026 00:00 UTC, für den Lab-Test. Änderungen nur gemeinsam mit
-- src/game/encounters.ts und dem Prüfpaket (Hash).
-- Lab-Ausnahme: Wird die Migration erst nach dem Lab-Stichtag eingespielt, gilt das Paket im Lab ab dem Einspielen.
-- Rückwirkend entsteht dabei nichts (nur bezahlte Antworten zählen). Nach dem ÖFFENTLICHEN Stichtag bricht sie ab.
--
-- Alles hängt an EINEM Schalter encounter_pack_since(realm): lab 03.12.2026 00:00 UTC, jede öffentliche Karte
-- 04.12.2026 00:00 UTC, ein Dorf ohne Karte nie. Vor dem Zeitpunkt verhält sich jede Begegnung wie bisher.
-- Ab dem Zeitpunkt:
--  A) Sind sechs Wachstumsboni eines Dorfes aktiv, lehnt der Wächter JEDE weitere Antwort mit Wachstumsbonus ab
--     ('boons full') – bezahlte, kostenlose und solche, die Geld bringen (alle Zeilen von boon_effects, also auch
--     lichtstube:reigen, stoerer:dulden, gast:frei). Laufende Boni werden nie gekürzt: active_boons zählt nur.
--  B) merchant:inn 15 Mark, fair:visit 20 Mark, harvest:feast 20 Mark: je Wachstum +5 % für 72 Stunden.
--  C) merchant:market 60 Mark: 12 Holz und 6 Stein; fair:stall 50 Mark: 10 Holz und 5 Stein – nur bis zur Lagergrenze
--     (was nicht passt, verfällt), nur wo Holz und Stein laufen, nie Ankauf, und frühestens 14 Tage nach dem letzten
--     erfolgreichen Rohstoffgeschäft desselben Dorfes (gemeinsam für Händler und Jahrmarkt; Ablehnungen zählen nicht).
-- Nichts wirkt rückwirkend: Die neuen Antworten zählen als Bonus bzw. Rohstoffgeschäft nur, wenn sie AB dem Zeitpunkt
-- ihrer Karte entstanden sind (created_at >= encounter_pack_since(realm)) UND bezahlt wurden (cost >= min_cost).
-- Altbestand: Aus früheren Preislisten tragen gespeicherte Antworten dieser fünf Wahlen teils einen Preis (live 74
-- Zeilen, Lesecheck 02.12.2026). Sie bleiben unverändert und zählen wegen der Zeitbedingung weder als Bonus noch als
-- Rohstoffgeschäft. Die Migration bricht nur ab, wenn eine solche Zeile mit Preis AB dem Zeitpunkt ihrer Karte liegt.
-- Unverändert: Preise und Wirkungen der elf bestehenden Boni, Krankheitsmodell, Ratsbuch (weiter 2100), P6-Schalter.
--
-- Besitzerprüfung (Entscheidung Stephan 04.12.2026, Datei nach dem Einspielen in Live präzisiert; Live führt sie nicht
-- erneut aus): Die Stichtagsprüfung zählt nur öffentliche Dörfer MIT Besitzer (user_id IS NOT NULL) – rückwirkend
-- betroffen sein kann nur ein Spieler, und jede aus dem Journal gebaute Datenbank enthält die drei besitzerlosen
-- Beispieldörfer aus Migration 0000. Die Prüfung auf Antworten mit Preis ab dem Paketzeitpunkt fragt bewusst NICHT
-- nach dem Besitzer: Sie stoppt die Migration bei jedem Dorf.

DO $do$
DECLARE pub constant timestamptz := timestamptz '2026-12-04 00:00:00+00'; lab constant timestamptz := timestamptz '2026-12-03 00:00:00+00';
BEGIN
  IF to_regprocedure('public.encounter_guard()') IS NULL OR to_regprocedure('public.active_boons(uuid,timestamptz)') IS NULL
     OR to_regclass('public.boon_effects') IS NULL OR to_regprocedure('public.resource_refresh_try(uuid,date)') IS NULL
     OR to_regprocedure('public.resources_since(text)') IS NULL THEN
    RAISE EXCEPTION 'Begegnungspaket 0184: Voraussetzung fehlt (0140, 0141, 0142 oder 0162 nicht eingespielt)'; END IF;
  IF to_regprocedure('public.encounter_pack_since(text)') IS NOT NULL THEN RETURN; END IF;   -- erneuter Lauf
  -- nichts darf rückwirkend beginnen (eine Datenbank ohne öffentliches Dorf mit Besitzer hat nichts, das rückwirkend werden könnte)
  IF now() >= pub AND EXISTS (SELECT 1 FROM public.seeds s WHERE s.realm IS DISTINCT FROM 'lab' AND s.user_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Begegnungspaket 0184: der öffentliche Stichtag 2026-12-04 00:00 UTC ist erreicht (jetzt %) – neuen Stichtag festlegen', now(); END IF;
  -- Altbestand mit Preis (frühere Preislisten) bleibt, wie er ist, und blockiert nicht. Abbruch nur, wenn eine der fünf
  -- Antworten AB dem Paketzeitpunkt ihrer Karte schon einen Preis trägt (gleiche Zeitpunkte wie encounter_pack_since unten).
  IF EXISTS (SELECT 1 FROM public.encounters e LEFT JOIN public.seeds s ON s.id = e.seed_id
              WHERE e.cost <> 0 AND (e.event, e.choice) IN (('merchant','market'),('merchant','inn'),('fair','stall'),('fair','visit'),('harvest','feast'))
                AND e.created_at >= CASE WHEN s.realm = 'lab' THEN lab WHEN s.realm IS NULL OR s.realm = '' THEN timestamptz '2100-01-04 00:00:00+00' ELSE pub END) THEN
    RAISE EXCEPTION 'Begegnungspaket 0184: seit dem Paketzeitpunkt ihrer Karte tragen gespeicherte Antworten des Pakets schon einen Preis'; END IF;
END $do$;

CREATE OR REPLACE FUNCTION public.encounter_pack_since(_realm text) RETURNS timestamptz
 LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $$ SELECT CASE WHEN _realm = 'lab' THEN timestamptz '2026-12-03 00:00:00+00'
  WHEN _realm IS NULL OR _realm = '' THEN timestamptz '2100-01-04 00:00:00+00'
  ELSE timestamptz '2026-12-04 00:00:00+00' END $$;
REVOKE ALL ON FUNCTION public.encounter_pack_since(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.encounter_pack_since(text) TO service_role;

-- Wirkungstabelle: min_cost = 0 zählt immer, wie bisher (die elf bestehenden Boni). min_cost > 0 (Paket) zählt nur, wenn
-- die Antwort ab dem Paketzeitpunkt ihrer Karte entstand und mindestens min_cost gekostet hat.
ALTER TABLE public.boon_effects ADD COLUMN IF NOT EXISTS min_cost integer NOT NULL DEFAULT 0;
INSERT INTO public.boon_effects (event, choice, growth, hours, min_cost) VALUES
  ('merchant', 'inn', 0.05, 72, 15),
  ('fair', 'visit', 0.05, 72, 20),
  ('harvest', 'feast', 0.05, 72, 20)
ON CONFLICT (event, choice) DO UPDATE SET growth = EXCLUDED.growth, hours = EXCLUDED.hours, min_cost = EXCLUDED.min_cost;

CREATE OR REPLACE FUNCTION public.active_boons(_seed uuid, _at timestamptz)
 RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT count(*)::integer FROM public.encounters e
  JOIN public.boon_effects b ON b.event = e.event AND b.choice = e.choice
  WHERE e.seed_id = _seed AND e.created_at <= _at AND _at < e.created_at + make_interval(hours => b.hours)
    AND (b.min_cost = 0 OR (e.cost >= b.min_cost
         AND e.created_at >= public.encounter_pack_since((SELECT s.realm FROM public.seeds s WHERE s.id = _seed))))
$function$;

-- Rohstoffgeschäft einer Begegnung: nur aus dem Wächter heraus (kein eigenes Recht), in dessen Transaktion.
CREATE OR REPLACE FUNCTION public.encounter_resources(_seed uuid, _ref text, _wood integer, _stone integer)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE rm text; st text; gw integer; gs integer;
BEGIN
  SELECT s.realm INTO rm FROM public.seeds s WHERE s.id = _seed;
  IF now() < public.resources_since(rm) THEN RAISE EXCEPTION 'not now'; END IF;
  -- gemeinsame Pause: das letzte bezahlte Rohstoffgeschäft des Dorfes, gleich bei welchem Besucher – nur Geschäfte des
  -- Pakets (ab dem Paketzeitpunkt der Karte); bezahlter Altbestand derselben Wahlen löst keine Pause aus
  IF EXISTS (SELECT 1 FROM public.encounters e WHERE e.seed_id = _seed AND e.cost > 0 AND e.created_at > now() - interval '14 days'
              AND e.created_at >= public.encounter_pack_since(rm)
              AND (e.event, e.choice) IN (('merchant','market'),('fair','stall'))) THEN RAISE EXCEPTION 'resource pause'; END IF;
  -- offene Tage zuerst buchen, damit Bestand und Lagergrenze stimmen
  st := public.resource_refresh_try(_seed, (now() AT TIME ZONE 'UTC')::date);
  IF st = 'pending' THEN RAISE EXCEPTION 'wedding settlement pending'; END IF;
  gw := greatest(0, least(_wood, floor(public.resource_cap(_seed, 'wood', now()) - public.resource_stock(_seed, 'wood'))::integer));
  gs := greatest(0, least(_stone, floor(public.resource_cap(_seed, 'stone', now()) - public.resource_stock(_seed, 'stone'))::integer));
  IF gw + gs <= 0 THEN RAISE EXCEPTION 'store full'; END IF;
  IF gw > 0 THEN PERFORM public.resource_book(_seed, 'wood', gw, 'encounter', _ref, now()); END IF;
  IF gs > 0 THEN PERFORM public.resource_book(_seed, 'stone', gs, 'encounter', _ref, now()); END IF;
END $function$;
REVOKE ALL ON FUNCTION public.encounter_resources(uuid, text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.encounter_resources(uuid, text, integer, integer) TO service_role;

ALTER TABLE public.resource_ledger DROP CONSTRAINT IF EXISTS resource_ledger_kind_check;
ALTER TABLE public.resource_ledger ADD CONSTRAINT resource_ledger_kind_check CHECK (kind IN ('start','prod','kontor','build','civic','encounter'));

-- Wächter: vier Einfügungen in die Live-Definition (gleiches Patch-Muster wie 0162/0180); sonst unverändert.
DO $do$
DECLARE d text; i integer;
  a text[] := ARRAY[
    'since timestamptz; c0 timestamptz; boon boolean; req record;',
    '  NEW.cost := price; NEW.created_at := now();',
    '  boon := EXISTS (SELECT 1 FROM public.boon_effects b WHERE b.event = NEW.event AND b.choice = NEW.choice);',
    '  IF boon AND now() >= since AND public.active_boons(NEW.seed_id, clock_timestamp()) >= 6 THEN RAISE EXCEPTION ''boons full''; END IF;',
    '  RETURN NEW;' || chr(10) || 'END'];
  b text[] := ARRAY[
    'since timestamptz; c0 timestamptz; boon boolean; req record; pack boolean;',
    '  -- Begegnungspaket (0184): ab encounter_pack_since(realm) haben fünf Antworten einen Preis' || chr(10) ||
    '  pack := now() >= public.encounter_pack_since((SELECT s.realm FROM public.seeds s WHERE s.id = NEW.seed_id));' || chr(10) ||
    '  IF pack THEN price := CASE NEW.event || '':'' || NEW.choice WHEN ''merchant:market'' THEN 60 WHEN ''merchant:inn'' THEN 15' || chr(10) ||
    '    WHEN ''fair:stall'' THEN 50 WHEN ''fair:visit'' THEN 20 WHEN ''harvest:feast'' THEN 20 ELSE price END; END IF;' || chr(10) ||
    '  NEW.cost := price; NEW.created_at := now();',
    '  boon := EXISTS (SELECT 1 FROM public.boon_effects b WHERE b.event = NEW.event AND b.choice = NEW.choice AND (b.min_cost = 0 OR pack));',
    '  IF boon AND (now() >= since OR pack) AND public.active_boons(NEW.seed_id, clock_timestamp()) >= 6 THEN RAISE EXCEPTION ''boons full''; END IF;',
    '  -- Begegnungspaket (0184): Rohstoffgeschäft in derselben Transaktion (Pause, Lagergrenze, nie Ankauf)' || chr(10) ||
    '  IF pack AND NEW.event = ''merchant'' AND NEW.choice = ''market'' THEN PERFORM public.encounter_resources(NEW.seed_id, ''encounter:'' || NEW.id::text, 12, 6); END IF;' || chr(10) ||
    '  IF pack AND NEW.event = ''fair'' AND NEW.choice = ''stall'' THEN PERFORM public.encounter_resources(NEW.seed_id, ''encounter:'' || NEW.id::text, 10, 5); END IF;' || chr(10) ||
    '  RETURN NEW;' || chr(10) || 'END'];
BEGIN
  d := pg_get_functiondef('public.encounter_guard()'::regprocedure);
  IF position('encounter_pack_since' in d) > 0 THEN RETURN; END IF;
  FOR i IN 1..array_length(a, 1) LOOP
    IF (length(d) - length(replace(d, a[i], ''))) / length(a[i]) <> 1 THEN RAISE EXCEPTION 'encounter_guard: unexpected body (Stelle %)', i; END IF;
    d := replace(d, a[i], b[i]);
  END LOOP;
  EXECUTE d;
END $do$;
