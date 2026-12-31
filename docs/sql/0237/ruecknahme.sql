-- Rücknahme der Migration 0237 (Dorffragen). NUR nach ausdrücklicher Freigabe durch Stephan, zusammen mit dem Code ohne Dorffragen, und
-- nur VOR dem ersten Stichtag (16.01.2027 00:00 UTC). Danach bricht sie ab: gegebene Antworten haben dann schon gewirkt.
DO $ruecknahme$
DECLARE g regprocedure := to_regprocedure('public.encounter_guard()'); d text; a integer; e integer;
BEGIN
  PERFORM set_config('lock_timeout', '5s', true);
  IF (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = g) IS DISTINCT FROM 'bb7e54da10302f88ea0f473e9722b699' THEN RAISE EXCEPTION 'Rücknahme 0237: nicht genau eingespielt – nichts geändert'; END IF;
  IF now() >= public.dorffragen_since('lab') THEN RAISE EXCEPTION 'Rücknahme 0237: der erste Stichtag ist erreicht – nichts geändert'; END IF;
  d := pg_get_functiondef(g);
  d := replace(d, 'boon boolean; req record; pack boolean; df boolean; fa record;', 'boon boolean; req record; pack boolean;');
  d := replace(d, 'AND (b.min_cost = 0 OR pack) AND (NOT b.frage OR df));', 'AND (b.min_cost = 0 OR pack));');
  a := position('  -- Dorffragen (0237): ab' in d); e := position('  NEW.cost := price; NEW.created_at := now();' in d);
  d := left(d, a - 1) || substr(d, e);
  a := position('  -- Dorffragen (0237): Holz' in d); e := position('  RETURN NEW;' || chr(10) || 'END' in d);
  d := left(d, a - 1) || substr(d, e);
  EXECUTE d;
  CREATE OR REPLACE FUNCTION public.active_boons(_seed uuid, _at timestamptz)
 RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT count(*)::integer FROM public.encounters e
  JOIN public.boon_effects b ON b.event = e.event AND b.choice = e.choice
  WHERE e.seed_id = _seed AND e.created_at <= _at AND _at < e.created_at + make_interval(hours => b.hours)
    AND (b.min_cost = 0 OR (e.cost >= b.min_cost
         AND e.created_at >= public.encounter_pack_since((SELECT s.realm FROM public.seeds s WHERE s.id = _seed))))
$function$;
  DELETE FROM public.boon_effects b WHERE b.frage;
  ALTER TABLE public.boon_effects DROP COLUMN frage;
  DROP FUNCTION public.dorffragen_resources(uuid, text, integer, integer, boolean);
  DROP FUNCTION public.dorffragen_answer(text, text);
  DROP FUNCTION public.dorffragen_since(text);
  IF (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = g) <> '751f145a358aec8ce8ce4ffc1580a9ef'
     OR (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.active_boons(uuid,timestamptz)')) <> '0fa4a3c380e7e9ebd5b5eb0fed345df9' THEN
    RAISE EXCEPTION 'Rücknahme 0237: Ergebnis weicht ab – nichts geändert'; END IF;
END $ruecknahme$;
