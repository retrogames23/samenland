-- Rücknahme der Vorlage Ersatzwirkungen. NUR nach ausdrücklicher Freigabe durch Stephan und nur, solange keine Karte einen Stichtag erreicht hat:
-- danach haben Antworten schon Material gebracht, und laufende Boni sind gutgeschrieben.
DO $ruecknahme$
DECLARE g regprocedure := to_regprocedure('public.encounter_guard()'); d text; a integer; e integer;
BEGIN
  PERFORM set_config('lock_timeout', '5s', true);
  IF (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = g) IS DISTINCT FROM '8205df38630bba7be27de63a7b05cd90' THEN RAISE EXCEPTION 'Rücknahme Ersatzwirkungen: nicht genau eingespielt – nichts geändert'; END IF;
  IF EXISTS (SELECT 1 FROM (SELECT DISTINCT s.realm FROM public.seeds s UNION SELECT 'europe') r WHERE now() >= public.ersatz_since(r.realm)) THEN RAISE EXCEPTION 'Rücknahme Ersatzwirkungen: der Stichtag ist erreicht – nichts geändert'; END IF;
  -- Der Schalter wurde seit dem Einspielen ersetzt (ein Stichtag war gesetzt), auch wenn er heute wieder leer ist: Ob er erreicht war, lässt sich
  -- nicht mehr sehen. Alle neuen Funktionen stammen sonst aus derselben Transaktion. Dann ist die Rücknahme eine eigene Entscheidung.
  IF (SELECT count(DISTINCT p.xmin::text) FROM pg_proc p WHERE p.oid IN (to_regprocedure('public.ersatz_since(text)'), to_regprocedure('public.ersatz_answer(text,text)'))) <> 1 THEN
    RAISE EXCEPTION 'Rücknahme Ersatzwirkungen: der Schalter war schon einmal gesetzt – nichts geändert'; END IF;
  d := pg_get_functiondef(g);
  d := replace(d, 'df boolean; fa record; er boolean; ea record;', 'df boolean; fa record;');
  d := replace(d, '  IF boon AND NOT er AND (', '  IF boon AND (');
  a := position('  -- Ersatzwirkungen: ab' in d); e := position('  NEW.cost := price; NEW.created_at := now();' in d); d := left(d, a - 1) || substr(d, e);
  a := position('  IF er AND ea.wood' in d); e := position('  RETURN NEW;' || chr(10) || 'END' in d); d := left(d, a - 1) || substr(d, e);
  EXECUTE d;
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
  DROP FUNCTION public.ersatz_answer(text, text);
  DROP FUNCTION public.ersatz_since(text);
  IF (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = g) <> 'bb7e54da10302f88ea0f473e9722b699'
     OR (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.active_boons(uuid,timestamptz)')) <> 'd896ab7fb6bdf1fb92f822a88e49812b' THEN
    RAISE EXCEPTION 'Rücknahme Ersatzwirkungen: Ergebnis weicht ab – nichts geändert'; END IF;
END $ruecknahme$;
