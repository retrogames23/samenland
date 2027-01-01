-- VORLAGE, KEINE MIGRATION (docs/ersatzwirkungen.md): Ersatzwirkungen statt Wachstumsboni. Sie steht außerhalb des Journals; Nummer,
-- Stichtag, Übernahme und Lauf brauchen jeweils Stephans Freigabe. Spiegel: src/game/ersatzwirkung.ts. Test: src/lib/ersatzwirkung.pg.test.ts.
-- Auch eingespielt ändert sie nichts: ersatz_since ist auf jeder Karte NULL (aus). Ein Stichtag ist eine eigene Migration, die nur diese eine
-- Funktion ersetzt, zusammen mit ERSATZ_SINCE im Code, für jede Karte derselbe Augenblick wie die Kopplung von Zuzug und Nahrung.
-- Ab dem Stichtag: die Antworten der Tabelle bringen Holz und Stein statt Wachstum (Wohlstand und Gesundheit rechnet nur TypeScript), Besucher
-- teilen eine Pause von 7 Tagen, und laufende Wachstumsboni gelten als gutgeschrieben (active_boons = 0). Preise bleiben, nichts wirkt rückwirkend.
-- Eine Anweisung. Zustand davor -> anwenden, genau eingespielt -> nichts tun, alles andere -> Abbruch.
DO $ersatz$
DECLARE
  g regprocedure := to_regprocedure('public.encounter_guard()'); a regprocedure := to_regprocedure('public.active_boons(uuid,timestamptz)');
  neu integer; d text; i integer;
  alt text[] := ARRAY[
    'df boolean; fa record;',
    '  NEW.cost := price; NEW.created_at := now();',
    '  IF boon AND (now() >= since OR pack) AND public.active_boons(',
    '  RETURN NEW;' || chr(10) || 'END'];
  neus text[] := ARRAY[
    'df boolean; fa record; er boolean; ea record;',
    '  -- Ersatzwirkungen: ab ersatz_since(realm) Material statt Wachstum; Besucher teilen eine Pause von 7 Tagen' || chr(10) ||
    '  er := coalesce(now() >= public.ersatz_since((SELECT s.realm FROM public.seeds s WHERE s.id = NEW.seed_id)), false);' || chr(10) ||
    '  SELECT f.cost, f.wood, f.stone, f.besucher INTO ea FROM public.ersatz_answer(NEW.event, NEW.choice) f;' || chr(10) ||
    '  IF er AND ea.cost IS NOT NULL AND NOT (NEW.event = ''backtag'' AND NEW.choice = ''bake'' AND EXISTS (SELECT 1 FROM public.purchases p WHERE p.seed_id = NEW.seed_id AND p.item = ''backhaus'')) THEN price := ea.cost; END IF;' || chr(10) ||
    '  NEW.cost := price; NEW.created_at := now();',
    '  IF boon AND NOT er AND (now() >= since OR pack) AND public.active_boons(',
    '  IF er AND ea.besucher AND EXISTS (SELECT 1 FROM public.encounters e, public.ersatz_answer(e.event, e.choice) f WHERE e.seed_id = NEW.seed_id AND f.besucher' || chr(10) ||
    '     AND e.created_at > now() - interval ''168 hours'' AND e.created_at >= public.ersatz_since((SELECT s.realm FROM public.seeds s WHERE s.id = NEW.seed_id))) THEN RAISE EXCEPTION ''resource pause''; END IF;' || chr(10) ||
    '  IF er AND ea.wood + ea.stone > 0 THEN PERFORM public.dorffragen_resources(NEW.seed_id, ''encounter:'' || NEW.id::text, ea.wood, ea.stone, price > 0); END IF;' || chr(10) ||
    '  RETURN NEW;' || chr(10) || 'END'];
BEGIN
  PERFORM set_config('lock_timeout', '5s', true);
  IF g IS NULL OR a IS NULL OR to_regprocedure('public.dorffragen_resources(uuid,text,integer,integer,boolean)') IS NULL THEN RAISE EXCEPTION 'Ersatzwirkungen: Voraussetzung fehlt (Dorffragen 0237)'; END IF;
  neu := (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('ersatz_since', 'ersatz_answer'));
  IF neu = 2 AND (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = g) = 'e9c1a0a9d1c110cf7f502be15af8ed39' AND (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = a) = '482a529ef83acd6785a20b856595fda7' THEN RETURN; END IF;   -- schon eingespielt
  IF neu <> 0 OR (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = g) <> 'bb7e54da10302f88ea0f473e9722b699' OR (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = a) <> 'd896ab7fb6bdf1fb92f822a88e49812b' THEN
    RAISE EXCEPTION 'Ersatzwirkungen: unerwarteter Zustand (Wächter oder active_boons weichen ab) – nichts geändert'; END IF;

  CREATE FUNCTION public.ersatz_since(_realm text) RETURNS timestamptz LANGUAGE sql IMMUTABLE SET search_path TO 'public'
  AS $f$ SELECT NULL::timestamptz $f$;

  CREATE FUNCTION public.ersatz_answer(_event text, _choice text) RETURNS TABLE (cost integer, wood integer, stone integer, besucher boolean) LANGUAGE sql IMMUTABLE SET search_path TO 'public'
  AS $f$ SELECT v.cost, v.wood, v.stone, v.besucher FROM (VALUES
      ('journeyman', 'host', 30, 6, 3, true), ('journeyman', 'settle', 80, 16, 8, true), ('ruin', 'shrine', 60, 6, 10, true),
      ('widow', 'shelter', 40, 14, 0, true), ('monk', 'copy', 45, 9, 5, true), ('wedding', 'feast', 60, 21, 0, false),
      ('surveyor', 'map', 40, 5, 6, true), ('orphan', 'adopt', 20, 7, 0, true), ('merchant', 'inn', 15, 6, 0, true),
      ('fair', 'visit', 20, 7, 0, true), ('harvest', 'feast', 20, 7, 0, true), ('hutewald', 'mast', 0, 0, 0, false),
      ('backtag', 'bake', 20, 7, 0, false), ('steg', 'carpenter', 50, 13, 3, false), ('zaun', 'buss', 0, 2, 0, false),
      ('zaun', 'holz', 15, 7, 0, false), ('flur', 'hilfe', 15, 7, 0, false), ('plaggen', 'mass', 0, 3, 0, false),
      ('schelte', 'widerruf', 0, 3, 0, false), ('scharwerk', 'dingen', 40, 10, 4, false), ('pfingsten', 'preis', 25, 9, 0, false),
      ('lichtstube', 'reigen', 0, 2, 0, false), ('besthaupt', 'loesen', 30, 13, 0, false), ('besthaupt', 'bitte', 0, 0, 2, false),
      ('schwarm', 'teilen', 0, 2, 0, false), ('schwarm', 'korb', 10, 5, 0, false), ('funken', 'helfer', 0, 2, 0, false),
      ('funken', 'lehm', 20, 2, 4, false), ('rotte', 'kuhle', 15, 7, 0, false), ('rotte', 'unten', 0, 2, 0, false),
      ('wolfspur', 'stall', 0, 2, 0, false), ('wolfspur', 'fallen', 20, 9, 0, false), ('frevel', 'warn', 0, 2, 0, false),
      ('miete', 'arbeit', 0, 2, 0, false), ('miete', 'korn', 20, 9, 0, false), ('brot', 'spital', 30, 14, 0, false),
      ('stoerer', 'dulden', -10, 3, 0, false), ('bier', 'frei', 0, 8, 0, false), ('torschluss', 'zu', 0, 6, 0, false),
      ('wache', 'pflicht', 0, 8, 0, false), ('kaper', 'geleit', 120, 24, 12, false), ('gast', 'frei', 0, 7, 0, false),
      ('hansetag', 'gefolge', 150, 30, 15, false), ('seuche', 'absondern', 100, 20, 10, false)
    ) v(event, choice, cost, wood, stone, besucher) WHERE v.event = _event AND v.choice = _choice $f$;
  REVOKE ALL ON FUNCTION public.ersatz_since(text), public.ersatz_answer(text, text) FROM PUBLIC, anon, authenticated;
  GRANT EXECUTE ON FUNCTION public.ersatz_since(text), public.ersatz_answer(text, text) TO service_role;

  CREATE OR REPLACE FUNCTION public.active_boons(_seed uuid, _at timestamptz)
   RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
  AS $f$
  SELECT count(*)::integer FROM public.encounters e
  JOIN public.boon_effects b ON b.event = e.event AND b.choice = e.choice
  WHERE e.seed_id = _seed AND e.created_at <= _at AND _at < e.created_at + make_interval(hours => b.hours)
    AND (b.min_cost = 0 OR (e.cost >= b.min_cost
         AND e.created_at >= public.encounter_pack_since((SELECT s.realm FROM public.seeds s WHERE s.id = _seed))))
    AND (NOT b.frage OR e.created_at >= public.dorffragen_since((SELECT s.realm FROM public.seeds s WHERE s.id = _seed)))
    AND coalesce(_at < public.ersatz_since((SELECT s.realm FROM public.seeds s WHERE s.id = _seed)), true)
$f$;

  d := pg_get_functiondef(g);
  FOR i IN 1..array_length(alt, 1) LOOP
    IF (length(d) - length(replace(d, alt[i], ''))) / length(alt[i]) <> 1 THEN RAISE EXCEPTION 'Ersatzwirkungen: encounter_guard weicht ab (Stelle %)', i; END IF;
    d := replace(d, alt[i], neus[i]);
  END LOOP;
  EXECUTE d;
  IF (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = g) <> 'e9c1a0a9d1c110cf7f502be15af8ed39' OR (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = a) <> '482a529ef83acd6785a20b856595fda7' THEN
    RAISE EXCEPTION 'Ersatzwirkungen: Ergebnis weicht ab (% / %) – nichts geändert', (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = g), (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = a); END IF;
END $ersatz$;
