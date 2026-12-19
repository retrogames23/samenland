-- Migration 0207: FT2-1 – Ehrenämter kostenlos, Herberge Stufe 2/3 eingestellt (Freigabe Stephan 19.12.2026).
-- EINE Anweisung (ein DO-Block, wie seit 0188). Vorbereitet, NICHT eingespielt, bis Stephan es ausdrücklich freigibt.
-- Die Nummer vergibt Lovable; liegt beim Einspielen schon eine 0207 auf main, wird DIESE Datei umnummeriert (nächste freie
-- Nummer, späteres `when`), Inhalt unverändert (docs/lovable-datenbankmigrationen.md).
--
-- Wirkung (docs/ft2-1.md, src/game/ft2-1.ts):
--   ft2_1_since(text)   der eine Schalter je Karte. Liefert NULL = „kein Stichtag gesetzt“ – für JEDE Karte, solange
--                       Stephan T nicht freigibt. NULL schaltet nie: Die Prüfungen lauten coalesce(now() >= …, false).
--                       Kein Platzhalterdatum. T setzt später eine eigene Aktivierungsmigration, die NUR diese Funktion
--                       ersetzt (CREATE OR REPLACE mit dem Datum), zusammen mit der einen Zeile FT2_1_SINCE in ft2-1.ts.
--   purchase_guard      ab ft2_1_since(Karte des Dorfs), geprüft gegen now() (den Kaufzeitpunkt): title1–title3 kosten
--                       0 Mark (alle übrigen Prüfungen – Charta, Zunftrang, Stadtrang, Reihenfolge, einmalig – bleiben);
--                       herberge2/herberge3 werden mit 'item retired' abgelehnt. Vorher unverändert.
--                       Material: purchase_material rechnet A1-Material aus NEW.cost (nach purchase_guard, Triggerreihenfolge
--                       nach Namen) – bei 0 Mark ist es 0 Holz/0 Stein. purchase_material, die a1-Liste und alle Indizes
--                       bleiben unverändert.
--   quest_guard         Kaufzähler np (build, buy3, buy6) zählt Titelzeilen mit Kosten 0 nicht mit.
--   princely_task_met   Erlass „build“: weder „Kauf nach Annahme“ noch der Bestand ≥ 8 zählt eine Titelzeile mit Kosten 0.
--                       Bezahlte Titel (Kosten ≥ 500, nur vor T möglich) und alle anderen Kaufzeilen zählen wie bisher.
--                       Spiegel: src/game/civic.ts countsAsBuilding(item, cost).
-- Keine Zeile wird geändert oder gelöscht: Käufe, Aufgaben (quest_claims) und Erlasse bleiben, wie sie sind; keine
-- Erstattung. Herbergsstufen, die vor T gekauft wurden, behalten ihre Zeilen und ihre Wirkung (wander.ts unverändert).
--
-- Zustände: davor (ft2_1_since fehlt, jeder Anker genau so oft wie erwartet, keine Marke) -> eingespielt; danach (alles
-- vorhanden und GENAU so) -> nichts getan, Hinweis; alles andere -> Abbruch ohne Änderung mit Angabe, was abweicht.
-- Ebenso Abbruch ohne Änderung: purchases.cost oder seeds.realm fehlt · economy_integrity_check() fehlt oder liefert
-- danach etwas anderes als davor · anon/authenticated/PUBLIC könnten ft2_1_since ausführen · service_role kann es nicht.
-- Sperren: pg_advisory_xact_lock(hashtext('samenland-migration')), lock_timeout 5 s. Ersetzt werden nur Funktionsrümpfe
-- (CREATE OR REPLACE behält Besitzer, Rechte, SECURITY DEFINER und search_path).
-- Reihenfolge: Code und Migration sind unabhängig, solange ft2_1_since NULL liefert (beides „aus“). Vor der Aktivierung
-- müssen beide veröffentlicht bzw. eingespielt sein.
-- Rücknahme (eigene Freigabe, eigene Migration): die drei Rümpfe aus der Ausgangsfassung wiederherstellen (Marken
-- entfernen) und DROP FUNCTION public.ft2_1_since(text). Vor T ändert die Rücknahme am Spiel nichts.
-- Tests: src/lib/ft2-1.pg.test.ts. Lesende Zustandsprüfung: docs/sql/0207/zustand.sql.
-- Eine DO-Anweisung ist unteilbar. Kein EXCEPTION-Teil. Diese Datei NICHT teilen, keine Trennmarke einfügen.
DO $samenland_0207_atomar$
DECLARE
  since_body CONSTANT text := $b$ SELECT NULL::timestamptz $b$;
  -- purchase_guard: Anker unmittelbar vor der Preiszuweisung; der neue Block steht davor
  pg_anchor CONSTANT text := $s$  NEW.cost := price; NEW.created_at := CASE WHEN current_setting('samenland.civic', true) = 'on'$s$;
  pg_block CONSTANT text := $s$  -- FT2-1 (src/game/ft2-1.ts, 0207): from ft2_1_since(realm) the honorary titles cost nothing and Herberge steps 2/3 are retired
  IF NEW.item IN ('title1','title2','title3','herberge2','herberge3') AND coalesce(now() >= public.ft2_1_since((SELECT s.realm FROM public.seeds s WHERE s.id = NEW.seed_id)), false) THEN
    IF NEW.item IN ('herberge2','herberge3') THEN RAISE EXCEPTION 'item retired'; END IF;
    price := 0;
  END IF;
$s$;
  pg_mark CONSTANT text := 'public.ft2_1_since(';
  -- Zähler: Anker = letzter Filter aus 0172 (Monumentraten); die Ausnahme wird direkt dahinter angehängt
  cnt_anchor CONSTANT text := $s$ AND item !~ '^[a-z]+[1-9]:r[1-9][0-9]*$'$s$;
  cnt_add CONSTANT text := $s$ AND NOT (item ~ '^title[1-3]$' AND cost = 0)$s$;
  cnt_mark CONSTANT text := $s$'^title[1-3]$' AND cost = 0$s$;
  d_pg text; d_qg text; d_pt text; d_since text;
  has_since boolean;
  n_pg_a int; n_pg_m int; n_qg_a int; n_qg_m int; n_pt_a int; n_pt_m int;
  before_state boolean; after_state boolean;
  integ_before text; integ_after text;
  cnt int;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);

  -- Voraussetzungen
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'purchases' AND column_name = 'cost')
     OR NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'seeds' AND column_name = 'realm') THEN
    RAISE EXCEPTION '0207: purchases.cost oder seeds.realm fehlt';
  END IF;
  IF to_regprocedure('public.economy_integrity_check()') IS NULL THEN RAISE EXCEPTION '0207: economy_integrity_check() fehlt'; END IF;
  IF to_regprocedure('public.purchase_guard()') IS NULL OR to_regprocedure('public.quest_guard()') IS NULL
     OR to_regprocedure('public.princely_task_met(uuid, text, timestamptz)') IS NULL THEN
    RAISE EXCEPTION '0207: purchase_guard(), quest_guard() oder princely_task_met(uuid, text, timestamptz) fehlt';
  END IF;
  SELECT count(*) INTO cnt FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'ft2_1_since';
  IF cnt > 1 THEN RAISE EXCEPTION '0207: ft2_1_since ist überladen (% Fassungen)', cnt; END IF;

  -- Zustand bestimmen
  d_pg := pg_get_functiondef('public.purchase_guard()'::regprocedure);
  d_qg := pg_get_functiondef('public.quest_guard()'::regprocedure);
  d_pt := pg_get_functiondef('public.princely_task_met(uuid, text, timestamptz)'::regprocedure);
  has_since := to_regprocedure('public.ft2_1_since(text)') IS NOT NULL;
  IF cnt = 1 AND NOT has_since THEN RAISE EXCEPTION '0207: ft2_1_since existiert mit unerwarteter Signatur'; END IF;
  n_pg_a := (length(d_pg) - length(replace(d_pg, pg_anchor, ''))) / length(pg_anchor);
  n_pg_m := (length(d_pg) - length(replace(d_pg, pg_mark, ''))) / length(pg_mark);
  n_qg_a := (length(d_qg) - length(replace(d_qg, cnt_anchor, ''))) / length(cnt_anchor);
  n_qg_m := (length(d_qg) - length(replace(d_qg, cnt_mark, ''))) / length(cnt_mark);
  n_pt_a := (length(d_pt) - length(replace(d_pt, cnt_anchor, ''))) / length(cnt_anchor);
  n_pt_m := (length(d_pt) - length(replace(d_pt, cnt_mark, ''))) / length(cnt_mark);

  before_state := NOT has_since AND n_pg_a = 1 AND n_pg_m = 0 AND n_qg_a = 1 AND n_qg_m = 0 AND n_pt_a = 2 AND n_pt_m = 0;
  IF has_since THEN
    SELECT p.prosrc INTO d_since FROM pg_proc p WHERE p.oid = 'public.ft2_1_since(text)'::regprocedure;
  END IF;
  after_state := has_since AND d_since = since_body
    AND position(pg_block || pg_anchor in d_pg) > 0 AND n_pg_m = 1
    AND position(cnt_anchor || cnt_add in d_qg) > 0 AND n_qg_m = 1
    AND (length(d_pt) - length(replace(d_pt, cnt_anchor || cnt_add, ''))) / length(cnt_anchor || cnt_add) = 2 AND n_pt_m = 2;

  IF after_state THEN
    RAISE NOTICE '0207: bereits eingespielt – nichts getan';
    RETURN;
  END IF;
  IF NOT before_state THEN
    RAISE EXCEPTION '0207: unerwarteter Ausgangszustand – ft2_1_since vorhanden=%, purchase_guard Anker=%/Marke=%, quest_guard Anker=%/Marke=%, princely_task_met Anker=%/Marke=% (erwartet: nein, 1/0, 1/0, 2/0)',
      has_since, n_pg_a, n_pg_m, n_qg_a, n_qg_m, n_pt_a, n_pt_m;
  END IF;

  SELECT string_agg(pruefung || '=' || fehler, ',' ORDER BY pruefung) INTO integ_before FROM public.economy_integrity_check();

  -- 1. Schalter: NULL = kein Stichtag, für jede Karte
  EXECUTE format('CREATE FUNCTION public.ft2_1_since(_realm text) RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO %L AS %L', 'public', since_body);
  REVOKE ALL ON FUNCTION public.ft2_1_since(text) FROM PUBLIC, anon, authenticated;
  GRANT EXECUTE ON FUNCTION public.ft2_1_since(text) TO service_role;
  COMMENT ON FUNCTION public.ft2_1_since(text) IS 'FT2-1 (0207): Stichtag je Karte; NULL = nicht gesetzt (schaltet nie). Spiegel: src/game/ft2-1.ts FT2_1_SINCE.';

  -- 2. purchase_guard
  EXECUTE replace(d_pg, pg_anchor, pg_block || pg_anchor);
  -- 3. Zähler
  EXECUTE replace(d_qg, cnt_anchor, cnt_anchor || cnt_add);
  EXECUTE replace(d_pt, cnt_anchor, cnt_anchor || cnt_add);

  -- Nachprüfung
  d_pg := pg_get_functiondef('public.purchase_guard()'::regprocedure);
  d_qg := pg_get_functiondef('public.quest_guard()'::regprocedure);
  d_pt := pg_get_functiondef('public.princely_task_met(uuid, text, timestamptz)'::regprocedure);
  IF position(pg_block || pg_anchor in d_pg) = 0 OR (length(d_pg) - length(replace(d_pg, pg_mark, ''))) / length(pg_mark) <> 1 THEN
    RAISE EXCEPTION '0207: purchase_guard-Patch nicht wie erwartet'; END IF;
  IF (length(d_qg) - length(replace(d_qg, cnt_mark, ''))) / length(cnt_mark) <> 1 THEN RAISE EXCEPTION '0207: quest_guard-Patch nicht wie erwartet'; END IF;
  IF (length(d_pt) - length(replace(d_pt, cnt_mark, ''))) / length(cnt_mark) <> 2 THEN RAISE EXCEPTION '0207: princely_task_met-Patch nicht wie erwartet'; END IF;
  IF has_function_privilege('anon', 'public.ft2_1_since(text)', 'EXECUTE') OR has_function_privilege('authenticated', 'public.ft2_1_since(text)', 'EXECUTE')
     OR EXISTS (SELECT 1 FROM pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                WHERE p.oid = 'public.ft2_1_since(text)'::regprocedure AND a.grantee = 0 AND a.privilege_type = 'EXECUTE') THEN
    RAISE EXCEPTION '0207: ein Client oder PUBLIC könnte ft2_1_since ausführen';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.ft2_1_since(text)', 'EXECUTE') THEN RAISE EXCEPTION '0207: service_role fehlt EXECUTE auf ft2_1_since'; END IF;
  -- der Schalter ist aus: für keine Karte gesetzt
  IF public.ft2_1_since('europe') IS NOT NULL OR public.ft2_1_since('lab') IS NOT NULL OR public.ft2_1_since(NULL) IS NOT NULL THEN
    RAISE EXCEPTION '0207: ft2_1_since liefert ein Datum';
  END IF;
  SELECT string_agg(pruefung || '=' || fehler, ',' ORDER BY pruefung) INTO integ_after FROM public.economy_integrity_check();
  IF integ_after IS DISTINCT FROM integ_before THEN RAISE EXCEPTION '0207: economy_integrity_check() hat sich verändert (% -> %)', integ_before, integ_after; END IF;
END $samenland_0207_atomar$;
