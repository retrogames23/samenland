-- Migration 0228: FT4 E1 – Schonfrist 45 statt 30 Tage; endet sie nach dem 15. September oder nach dem 10. Oktober, läuft sie bis zum nächsten
-- Monatsersten (UTC). Vorschlag vom 29.12.2026 zu N1, docs/ft4-e1-schonfrist.md.
-- EINE Anweisung (ein DO-Block). Vorbereitet, NICHT eingespielt, bis Stephan es ausdrücklich freigibt. Achtung: Was auf main im Journal
-- steht, läuft beim nächsten Lauf des Workers mit (docs/lovable-datenbankmigrationen.md). Liegt beim Merge schon eine andere 0228 auf main,
-- wird DIESE Datei umnummeriert (nächste freie Nummer, späteres `when`). Nach dem Einspielen wird sie nie geändert.
--
-- Reihenfolge: muss NACH 0227 laufen; 0227 verlangt versorgung_book in der Fassung aus 0225. Vor dem 09.01.2027, 00:00 UTC.
-- Wirkung: versorgung_book erwartet den Anfangsbestand frühestens am Dorftag 45, den ersten Versorgungstag also frühestens an Tag 46.
-- Eine Stelle in einer Funktion. Keine Tabelle, keine Zeile, kein Recht, kein Stichtag. Dörfer, deren Schonfrist am Stichtag vorbei ist,
-- rechnen wie bisher. Die Vorratstage der E9-Tabelle (November 67) stehen nur im Code; die Datenbank kennt sie nicht.
-- Zuerst den Code mit SCHONFRIST_TAGE = 45 veröffentlichen, unmittelbar danach diese Migration. Dazwischen (und umgekehrt) lehnt die
-- Datenbank nur den ersten Tag gekoppelter Dörfer in der Schonfrist ab; es entsteht keine falsche Zeile, der nächste Lauf holt nach.
--
-- Zustände: Fassung aus 0225 -> ersetzt; schon diese Fassung -> nichts getan, Hinweis; alles andere -> Abbruch ohne Änderung. Ebenso Abbruch,
-- wenn schon ein Dorf vor Tag 45 begonnen hat. Prüfung: docs/sql/0228/zustand.sql. Rücknahme: docs/sql/0228/ruecknahme.sql.
-- Tests: src/lib/ft4-e1-schonfrist.pg.test.ts. Kein EXCEPTION-Teil. Diese Datei NICHT teilen, keine Trennmarke einfügen.
DO $samenland_0228_schonfrist$
DECLARE
  von CONSTANT text := $von$
  -- erster Versorgungstag (versorgungstag.ts versorgungAb, ersterTag): der Dorftag, der am Stichtag läuft, für ein jüngeres Dorf der am Ende der
  -- Schonfrist (0225): 30 Tage ab Gründung; endet sie nach dem 15. September oder 15. Oktober (UTC), dann erst am nächsten Monatsersten
  erster := (SELECT floor(extract(epoch FROM greatest(seit, (CASE WHEN extract(month FROM e.ende) IN (9, 10) AND extract(day FROM e.ende) > 15
      THEN date_trunc('month', e.ende) + interval '1 month' ELSE e.ende END) AT TIME ZONE 'UTC') - gruendung) / 86400)::integer + 1
    FROM (SELECT (gruendung + interval '720 hours') AT TIME ZONE 'UTC' AS ende) e);$von$;
  nach CONSTANT text := $nach$
  -- erster Versorgungstag (versorgungstag.ts versorgungAb, ersterTag): der Dorftag, der am Stichtag läuft, für ein jüngeres Dorf der am Ende der
  -- Schonfrist (0228): 45 Tage ab Gründung; endet sie nach dem 15. September oder 10. Oktober (UTC), dann erst am nächsten Monatsersten
  erster := (SELECT floor(extract(epoch FROM greatest(seit, (CASE WHEN extract(day FROM e.ende) > CASE extract(month FROM e.ende) WHEN 9 THEN 15 WHEN 10 THEN 10 ELSE 31 END
      THEN date_trunc('month', e.ende) + interval '1 month' ELSE e.ende END) AT TIME ZONE 'UTC') - gruendung) / 86400)::integer + 1
    FROM (SELECT (gruendung + interval '1080 hours') AT TIME ZONE 'UTC' AS ende) e);$nach$;
  pfad CONSTANT text := current_setting('search_path');
  f CONSTANT oid := to_regprocedure('public.versorgung_book(uuid, jsonb, bigint, integer)');
  ist text; eigen text; katalog text; zeilen numeric;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  PERFORM set_config('search_path', 'public', true);   -- die Fingerabdrücke hängen sonst vom Suchpfad der Sitzung ab; am Ende zurück

  -- 1) Ausgangszustand
  SELECT p.prosrc, concat_ws('|', p.proowner, p.prolang, p.prosecdef, p.provolatile, p.proretset, p.prorettype::regtype, p.proconfig, coalesce(p.proacl::text, '-'), pg_get_function_identity_arguments(p.oid), obj_description(p.oid, 'pg_proc')) INTO ist, eigen FROM pg_proc p WHERE p.oid = f;
  IF md5(ist) = 'f7eb52f4031f35fb356a512f9a94c32f' THEN
    PERFORM set_config('search_path', pfad, true);
    RAISE NOTICE '0228: bereits eingespielt – nichts getan';
    RETURN;
  END IF;
  IF md5(ist) IS DISTINCT FROM 'f0ae46c1680b5e9cea1370472e35c2a9' THEN RAISE EXCEPTION '0228: versorgung_book fehlt oder weicht ab (%). Nichts geändert', coalesce(md5(ist), 'fehlt'); END IF;
  IF EXISTS (SELECT 1 FROM public.versorgung_tage t WHERE t.art = 'start' AND t.tag < 45) THEN RAISE EXCEPTION '0228: ein Dorf hat seine Versorgung schon vor Tag 45 begonnen. Nichts geändert'; END IF;
  katalog := (SELECT md5(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C")) FROM (
      SELECT 'funktion ' || p.oid::regprocedure || ' ' || p.proowner || ' ' || md5(CASE WHEN p.prokind = 'a' THEN '' ELSE pg_get_functiondef(p.oid) END) || ' ' || coalesce(p.proacl::text, '-') AS z FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname <> 'versorgung_book'
      UNION ALL SELECT 'objekt ' || c.oid || ' ' || c.relname || ' ' || c.relkind::text || ' ' || c.relowner || ' ' || c.relrowsecurity || ' ' || c.relforcerowsecurity || ' ' || coalesce(c.relacl::text, '-') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'spalte ' || a.attrelid || ' ' || a.attnum || ' ' || a.attname || ' ' || a.atttypid || ' ' || a.attnotnull || ' ' || coalesce(a.attacl::text, '-') FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relnamespace = 'public'::regnamespace AND a.attnum > 0
      UNION ALL SELECT 'regel ' || k.oid || ' ' || pg_get_constraintdef(k.oid) FROM pg_constraint k WHERE k.connamespace = 'public'::regnamespace
      UNION ALL SELECT 'trigger ' || t.oid || ' ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'policy ' || p.oid || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'standardrecht ' || d.defaclrole || ' ' || d.defaclnamespace || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text FROM pg_default_acl d) q);
  zeilen := (SELECT coalesce(sum(s.n_tup_ins + s.n_tup_upd + s.n_tup_del), 0) FROM pg_stat_xact_all_tables s WHERE s.schemaname = 'public');

  -- 2) Genau eine Stelle. CREATE OR REPLACE erhält Eigentümer, Rechte und Kommentar.
  EXECUTE format('CREATE OR REPLACE FUNCTION public.versorgung_book(_seed uuid, _rows jsonb, _world_rev bigint, _nach_tag integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO %L AS %L', 'public', replace(ist, von, nach));

  -- 3) Nachprüfung: genau diese Fassung, Eigenschaften und Rechte gleich, alles Übrige in public unverändert, keine Zeile geschrieben
  IF (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = f) IS DISTINCT FROM 'f7eb52f4031f35fb356a512f9a94c32f' THEN RAISE EXCEPTION '0228: versorgung_book nicht wie vorgesehen. Nichts geändert'; END IF;
  IF eigen IS DISTINCT FROM (SELECT concat_ws('|', p.proowner, p.prolang, p.prosecdef, p.provolatile, p.proretset, p.prorettype::regtype, p.proconfig, coalesce(p.proacl::text, '-'), pg_get_function_identity_arguments(p.oid), obj_description(p.oid, 'pg_proc')) FROM pg_proc p WHERE p.oid = f) THEN
    RAISE EXCEPTION '0228: Eigenschaften oder Rechte von versorgung_book haben sich verändert. Nichts geändert';
  END IF;
  IF katalog IS DISTINCT FROM (SELECT md5(string_agg(q.z, E'\n' ORDER BY q.z COLLATE "C")) FROM (
      SELECT 'funktion ' || p.oid::regprocedure || ' ' || p.proowner || ' ' || md5(CASE WHEN p.prokind = 'a' THEN '' ELSE pg_get_functiondef(p.oid) END) || ' ' || coalesce(p.proacl::text, '-') AS z FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace AND p.proname <> 'versorgung_book'
      UNION ALL SELECT 'objekt ' || c.oid || ' ' || c.relname || ' ' || c.relkind::text || ' ' || c.relowner || ' ' || c.relrowsecurity || ' ' || c.relforcerowsecurity || ' ' || coalesce(c.relacl::text, '-') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'spalte ' || a.attrelid || ' ' || a.attnum || ' ' || a.attname || ' ' || a.atttypid || ' ' || a.attnotnull || ' ' || coalesce(a.attacl::text, '-') FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relnamespace = 'public'::regnamespace AND a.attnum > 0
      UNION ALL SELECT 'regel ' || k.oid || ' ' || pg_get_constraintdef(k.oid) FROM pg_constraint k WHERE k.connamespace = 'public'::regnamespace
      UNION ALL SELECT 'trigger ' || t.oid || ' ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'policy ' || p.oid || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL SELECT 'standardrecht ' || d.defaclrole || ' ' || d.defaclnamespace || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text FROM pg_default_acl d) q) THEN RAISE EXCEPTION '0228: ein anderes Objekt oder Recht in public hat sich verändert. Nichts geändert'; END IF;
  IF zeilen IS DISTINCT FROM (SELECT coalesce(sum(s.n_tup_ins + s.n_tup_upd + s.n_tup_del), 0) FROM pg_stat_xact_all_tables s WHERE s.schemaname = 'public') THEN RAISE EXCEPTION '0228: es wurden Zeilen geschrieben. Nichts geändert'; END IF;
  PERFORM set_config('search_path', pfad, true);
END $samenland_0228_schonfrist$;