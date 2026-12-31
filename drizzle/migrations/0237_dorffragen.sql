-- 0237 Dorffragen: Preis und Wirkung der 27 Fragen aus dem Dorf (docs/dorffragen.md, Prüfpaket docs/sql/0237).
-- Spiegel: src/game/dorffragen.ts. Test: src/lib/dorffragen.pg.test.ts.
-- Ab dorffragen_since(realm) – lab 16.01.2027, jede öffentliche Karte 19.01.2027, je 00:00 UTC, ohne Karte nie – gelten feste
-- Preise und Einnahmen, 30 weitere Wachstumsantworten und Holz oder Stein als Gabe. Vorher bleibt alles, wie es ist, und nichts wirkt
-- rückwirkend: Eine gespeicherte Antwort zählt nur, wenn sie ab dem Stichtag ihrer Karte entstanden ist.
-- Unverändert: die 14 bestehenden Boni, die Grenze von sechs, der Rhythmus der Fragen, das Begegnungspaket, alle Besucher.
-- Eine Anweisung. Zustand davor -> anwenden, genau eingespielt -> nichts tun, alles andere -> Abbruch.
DO $samenland_0237$
DECLARE
  lab constant timestamptz := timestamptz '2027-01-16 00:00:00+00';
  g regprocedure := to_regprocedure('public.encounter_guard()'); a regprocedure := to_regprocedure('public.active_boons(uuid,timestamptz)');
  neu integer; d text; i integer;
  alt text[] := ARRAY[
    'boon boolean; req record; pack boolean;',
    '  NEW.cost := price; NEW.created_at := now();',
    'AND (b.min_cost = 0 OR pack));',
    '  RETURN NEW;' || chr(10) || 'END'];
  neus text[] := ARRAY[
    'boon boolean; req record; pack boolean; df boolean; fa record;',
    '  -- Dorffragen (0237): ab dorffragen_since(realm) feste Preise und Gaben; der Backtag bleibt mit eigenem Backhaus kostenlos' || chr(10) ||
    '  df := coalesce(now() >= public.dorffragen_since((SELECT s.realm FROM public.seeds s WHERE s.id = NEW.seed_id)), false);' || chr(10) ||
    '  SELECT f.cost, f.wood, f.stone INTO fa FROM public.dorffragen_answer(NEW.event, NEW.choice) f;' || chr(10) ||
    '  df := df AND fa.cost IS NOT NULL;' || chr(10) ||
    '  IF df AND NOT (NEW.event = ''backtag'' AND NEW.choice = ''bake'' AND EXISTS (SELECT 1 FROM public.purchases p WHERE p.seed_id = NEW.seed_id AND p.item = ''backhaus'')) THEN price := fa.cost; END IF;' || chr(10) ||
    '  NEW.cost := price; NEW.created_at := now();',
    'AND (b.min_cost = 0 OR pack) AND (NOT b.frage OR df));',
    '  -- Dorffragen (0237): Holz und Stein in derselben Transaktion' || chr(10) ||
    '  IF df AND fa.wood + fa.stone > 0 THEN PERFORM public.dorffragen_resources(NEW.seed_id, ''encounter:'' || NEW.id::text, fa.wood, fa.stone, price > 0); END IF;' || chr(10) ||
    '  RETURN NEW;' || chr(10) || 'END'];
BEGIN
  PERFORM set_config('lock_timeout', '5s', true);
  IF g IS NULL OR a IS NULL OR to_regclass('public.boon_effects') IS NULL OR to_regprocedure('public.encounter_resources(uuid,text,integer,integer)') IS NULL THEN
    RAISE EXCEPTION '0237: Voraussetzung fehlt (Begegnungspaket 0184)'; END IF;
  neu := (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('dorffragen_since', 'dorffragen_answer', 'dorffragen_resources'));
  IF neu = 3 AND (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = g) = 'bb7e54da10302f88ea0f473e9722b699' AND (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = a) = 'd896ab7fb6bdf1fb92f822a88e49812b'
     AND (SELECT count(*) FROM public.boon_effects) = 44 THEN RETURN; END IF;   -- schon eingespielt
  IF neu <> 0 OR (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = g) <> '751f145a358aec8ce8ce4ffc1580a9ef' OR (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = a) <> '0fa4a3c380e7e9ebd5b5eb0fed345df9'
     OR (SELECT count(*) FROM public.boon_effects) <> 14 THEN RAISE EXCEPTION '0237: unerwarteter Zustand (Wächter, active_boons oder boon_effects weichen ab) – nichts geändert'; END IF;
  -- Code und Migration müssen beide vor dem ersten Stichtag da sein; eine Datenbank ohne Dorf mit Besitzer hat nichts, das rückwirkend werden könnte
  IF now() > lab - interval '6 hours' AND EXISTS (SELECT 1 FROM public.seeds s WHERE s.user_id IS NOT NULL) THEN
    RAISE EXCEPTION '0237: der erste Stichtag % liegt weniger als 6 Stunden voraus (jetzt %) – neuen Stichtag festlegen', lab, now(); END IF;

  CREATE FUNCTION public.dorffragen_since(_realm text) RETURNS timestamptz LANGUAGE sql IMMUTABLE SET search_path TO 'public'
  AS $f$ SELECT CASE WHEN _realm = 'lab' THEN timestamptz '2027-01-16 00:00:00+00' WHEN _realm <> '' THEN timestamptz '2027-01-19 00:00:00+00' END $f$;

  -- Preis (negativ: bringt Mark), Holz, Stein je Antwort; keine Zeile: keine Dorffrage
  CREATE FUNCTION public.dorffragen_answer(_event text, _choice text) RETURNS TABLE (cost integer, wood integer, stone integer) LANGUAGE sql IMMUTABLE SET search_path TO 'public'
  AS $f$ SELECT v.cost, v.wood, v.stone FROM (VALUES
      ('hutewald', 'mast', 0, 0, 0), ('hutewald', 'wild', 0, 4, 0),
      ('backtag', 'bake', 20, 0, 0), ('backtag', 'home', 0, 0, 0),
      ('steg', 'together', 0, 4, 0), ('steg', 'carpenter', 50, 0, 0),
      ('zaun', 'buss', 0, 0, 0), ('zaun', 'holz', 15, 0, 0), ('zaun', 'pfand', -10, 0, 0),
      ('flur', 'schau', -10, 0, 0), ('flur', 'hilfe', 15, 0, 0),
      ('plaggen', 'mass', 0, 0, 0), ('plaggen', 'laub', -8, 0, 0),
      ('schelte', 'widerruf', 0, 0, 0), ('schelte', 'spende', -10, 0, 0),
      ('scharwerk', 'aufgebot', 0, 4, 0), ('scharwerk', 'dingen', 40, 0, 0),
      ('pfingsten', 'preis', 25, 0, 0), ('pfingsten', 'reigen', -10, 0, 0),
      ('lichtstube', 'reigen', 0, 0, 0), ('lichtstube', 'andacht', -15, 0, 0),
      ('besthaupt', 'loesen', 30, 0, 0), ('besthaupt', 'bitte', 0, 0, 0), ('besthaupt', 'geben', 0, 5, 0),
      ('schwarm', 'teilen', 0, 0, 0), ('schwarm', 'korb', 10, 0, 0), ('schwarm', 'pfarrer', -8, 0, 0),
      ('funken', 'kalt', -8, 0, 0), ('funken', 'helfer', 0, 0, 0), ('funken', 'lehm', 20, 0, 0),
      ('rotte', 'kuhle', 15, 0, 0), ('rotte', 'unten', 0, 0, 0), ('rotte', 'bier', -10, 0, 0),
      ('wolfspur', 'treib', -12, 0, 0), ('wolfspur', 'stall', 0, 0, 0), ('wolfspur', 'fallen', 20, 0, 0),
      ('frevel', 'pflanz', 15, 8, 0), ('frevel', 'pfand', 0, 3, 0), ('frevel', 'warn', 0, 0, 0),
      ('miete', 'arbeit', 0, 0, 0), ('miete', 'korn', 20, 0, 0), ('miete', 'stein', -12, 0, 0),
      ('brot', 'busse', -25, 0, 0), ('brot', 'spital', 30, 0, 0),
      ('stoerer', 'zunft', 0, 5, 2), ('stoerer', 'dulden', -10, 0, 0),
      ('bier', 'zoll', -30, 0, 0), ('bier', 'frei', 0, 0, 0),
      ('torschluss', 'zu', 0, 0, 0), ('torschluss', 'nachzoll', -20, 0, 0),
      ('wache', 'pflicht', 0, 0, 0), ('wache', 'loskauf', -30, 0, 0),
      ('kaper', 'geleit', 120, 0, 0), ('kaper', 'selbst', 0, 0, 0),
      ('gast', 'streng', -25, 0, 0), ('gast', 'frei', 0, 0, 0),
      ('hansetag', 'gefolge', 150, 0, 0), ('hansetag', 'vollmacht', 0, 0, 0),
      ('strand', 'berge', 25, 10, 0), ('strand', 'fischer', 0, 3, 0),
      ('seuche', 'absondern', 100, 0, 0), ('seuche', 'offen', -30, 0, 0)
    ) v(event, choice, cost, wood, stone) WHERE v.event = _event AND v.choice = _choice $f$;

  -- Gabe ins Lager: offene Tage zuerst, nur bis zur Lagergrenze. Eine bezahlte Antwort, von der nichts passt, wird abgelehnt; eine
  -- kostenlose nie, sonst bliebe die Frage bei vollem Lager liegen. Keine Pause: Fragen kommen höchstens alle sieben Tage.
  CREATE FUNCTION public.dorffragen_resources(_seed uuid, _ref text, _wood integer, _stone integer, _paid boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
  AS $f$
  DECLARE rm text; gw integer; gs integer;
  BEGIN
    SELECT s.realm INTO rm FROM public.seeds s WHERE s.id = _seed;
    IF coalesce(now() < public.resources_since(rm), true) THEN RAISE EXCEPTION 'not now'; END IF;
    IF public.resource_refresh_try(_seed, (now() AT TIME ZONE 'UTC')::date) = 'pending' THEN RAISE EXCEPTION 'wedding settlement pending'; END IF;
    gw := greatest(0, least(_wood, floor(public.resource_cap(_seed, 'wood', now()) - public.resource_stock(_seed, 'wood'))::integer));
    gs := greatest(0, least(_stone, floor(public.resource_cap(_seed, 'stone', now()) - public.resource_stock(_seed, 'stone'))::integer));
    IF _paid AND gw + gs <= 0 THEN RAISE EXCEPTION 'store full'; END IF;
    IF gw > 0 THEN PERFORM public.resource_book(_seed, 'wood', gw, 'encounter', _ref, now()); END IF;
    IF gs > 0 THEN PERFORM public.resource_book(_seed, 'stone', gs, 'encounter', _ref, now()); END IF;
  END $f$;
  REVOKE ALL ON FUNCTION public.dorffragen_since(text), public.dorffragen_answer(text, text), public.dorffragen_resources(uuid, text, integer, integer, boolean) FROM PUBLIC, anon, authenticated;
  GRANT EXECUTE ON FUNCTION public.dorffragen_since(text), public.dorffragen_answer(text, text), public.dorffragen_resources(uuid, text, integer, integer, boolean) TO service_role;

  -- frage = true: zählt nur ab dem Stichtag der Karte
  ALTER TABLE public.boon_effects ADD COLUMN frage boolean NOT NULL DEFAULT false;
  INSERT INTO public.boon_effects (event, choice, growth, hours, min_cost, frage) VALUES
    ('hutewald', 'mast', 0.04, 72, 0, true), ('backtag', 'bake', 0.05, 120, 0, true), ('steg', 'carpenter', 0.08, 168, 0, true), ('zaun', 'buss', 0.03, 72, 0, true),
    ('zaun', 'holz', 0.05, 96, 0, true), ('flur', 'hilfe', 0.05, 96, 0, true), ('plaggen', 'mass', 0.03, 96, 0, true), ('schelte', 'widerruf', 0.03, 72, 0, true),
    ('scharwerk', 'dingen', 0.08, 120, 0, true), ('pfingsten', 'preis', 0.08, 96, 0, true), ('besthaupt', 'loesen', 0.08, 96, 0, true), ('besthaupt', 'bitte', 0.03, 72, 0, true),
    ('schwarm', 'teilen', 0.03, 72, 0, true), ('schwarm', 'korb', 0.05, 72, 0, true), ('funken', 'helfer', 0.03, 72, 0, true), ('funken', 'lehm', 0.06, 120, 0, true),
    ('rotte', 'kuhle', 0.05, 96, 0, true), ('rotte', 'unten', 0.03, 72, 0, true), ('wolfspur', 'stall', 0.03, 72, 0, true), ('wolfspur', 'fallen', 0.06, 120, 0, true),
    ('frevel', 'warn', 0.03, 72, 0, true), ('miete', 'arbeit', 0.03, 72, 0, true), ('miete', 'korn', 0.06, 120, 0, true), ('brot', 'spital', 0.06, 120, 0, true),
    ('bier', 'frei', 0.04, 96, 0, true), ('torschluss', 'zu', 0.03, 72, 0, true), ('wache', 'pflicht', 0.03, 96, 0, true), ('kaper', 'geleit', 0.1, 120, 0, true),
    ('hansetag', 'gefolge', 0.12, 120, 0, true), ('seuche', 'absondern', 0.08, 120, 0, true);

  CREATE OR REPLACE FUNCTION public.active_boons(_seed uuid, _at timestamptz)
   RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
  AS $f$
  SELECT count(*)::integer FROM public.encounters e
  JOIN public.boon_effects b ON b.event = e.event AND b.choice = e.choice
  WHERE e.seed_id = _seed AND e.created_at <= _at AND _at < e.created_at + make_interval(hours => b.hours)
    AND (b.min_cost = 0 OR (e.cost >= b.min_cost
         AND e.created_at >= public.encounter_pack_since((SELECT s.realm FROM public.seeds s WHERE s.id = _seed))))
    AND (NOT b.frage OR e.created_at >= public.dorffragen_since((SELECT s.realm FROM public.seeds s WHERE s.id = _seed)))
$f$;

  d := pg_get_functiondef(g);
  FOR i IN 1..array_length(alt, 1) LOOP
    IF (length(d) - length(replace(d, alt[i], ''))) / length(alt[i]) <> 1 THEN RAISE EXCEPTION '0237: encounter_guard weicht ab (Stelle %)', i; END IF;
    d := replace(d, alt[i], neus[i]);
  END LOOP;
  EXECUTE d;
  IF (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = g) <> 'bb7e54da10302f88ea0f473e9722b699' OR (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = a) <> 'd896ab7fb6bdf1fb92f822a88e49812b' THEN
    RAISE EXCEPTION '0237: Ergebnis weicht ab – nichts geändert'; END IF;
END $samenland_0237$;
