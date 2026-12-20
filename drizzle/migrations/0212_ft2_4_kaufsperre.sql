-- Migration 0212: FT2-4 Kaufsperre – Speicher 3 (granary3) wird serverseitig erst ab dem FT2-4-Stichtag verkauft
-- (Auftrag Stephan 20.12.2026 „Serverseitige Kaufsperre für Speicher 3 vor FT2-4“; docs/ft2-4.md).
-- EINE Anweisung (ein DO-Block). Vorbereitet, NICHT eingespielt, bis Stephan es ausdrücklich freigibt. Gehört in denselben
-- Lovable-Lauf wie 0211 und die Aktivierungsmigration (Reihenfolge 0211 → 0212 → Aktivierung). Die Nummer ist die nächste
-- freie nach 0211; liegt beim Einspielen eine andere 0212 vor, wird diese Datei umnummeriert (Inhalt unverändert).
--
-- Wirkung: purchase_guard lehnt eine Zeile mit item = 'granary3' mit 'item not yet' ab, solange
-- coalesce(now() >= ft2_4_since(Karte des Dorfs), false) nicht gilt – also ohne Stichtag (NULL, 0211) immer, mit
-- Stichtag bis T und ohne Karte immer. now() ist derselbe Zeitpunkt, den purchase_guard als created_at einer gewöhnlichen
-- Kaufzeile setzt; T ist ein UTC-Tagesbeginn (Aktivierungsvorlage), dieselbe Grenze, ab der resource_cap Speicher 3
-- zählt. Ab T gelten für Speicher 3 die bisherigen Regeln (Preis 1000, Stadtrang, Vorstufe, einmal je Dorf, Material).
-- Eine Ablehnung ist ein Fehler im BEFORE-INSERT-Trigger: die Anweisung wird ganz zurückgerollt, keine Zeile, kein
-- Material, keine Mark. Andere Käufe, Speicher 2, resource_cap und 0207 (FT2-1) bleiben unverändert.
--
-- Technik: der neue Block wird unmittelbar VOR den FT2-1-Block aus 0207 gesetzt (Anker = dessen erste Zeile, genau einmal),
-- damit die Marken und die Nachbarschaft, an denen 0207 und docs/sql/0207/zustand.sql ihren Zustand erkennen, unverändert
-- bleiben. CREATE OR REPLACE über pg_get_functiondef behält SECURITY DEFINER, search_path, Besitzer und Rechte; die
-- Rechte von purchase_guard werden vorher/nachher verglichen.
-- Zustände: davor (Anker 1, Marke 'public.ft2_4_since(' 0, ft2_4_since vorhanden) → einspielen; danach (Block + Anker
-- genau einmal, Marke 1) → nichts tun; sonst Abbruch ohne Änderung. Ebenso Abbruch: economy_integrity_check() ändert sich.
-- Rücknahme (eigene Freigabe, eigene Migration): den Block entfernen (replace(block || anker, anker)). Solange kein
-- Stichtag gesetzt ist, verkauft der Code Speicher 3 ohnehin nicht.
-- Tests: src/lib/ft2-4.pg.test.ts (K…). Lesende Zustandsprüfung: docs/sql/0212/zustand.sql.
-- Eine DO-Anweisung ist unteilbar. Kein EXCEPTION-Teil. Diese Datei NICHT teilen, keine Trennmarke einfügen.
DO $samenland_0212_atomar$
DECLARE
  anchor CONSTANT text := $s$  -- FT2-1 (src/game/ft2-1.ts, 0207): from ft2_1_since(realm) the honorary titles cost nothing and Herberge steps 2/3 are retired
$s$;
  block CONSTANT text := $s$  -- FT2-4 (src/game/ft2-4.ts, 0212): Speicher 3 is sold only from ft2_4_since(realm) - the instant from which resource_cap counts it
  IF NEW.item = 'granary3' AND NOT coalesce(now() >= public.ft2_4_since((SELECT s.realm FROM public.seeds s WHERE s.id = NEW.seed_id)), false) THEN
    RAISE EXCEPTION 'item not yet';
  END IF;
$s$;
  mark CONSTANT text := 'public.ft2_4_since(';
  d_pg text; n_a int; n_m int; acl_before text; acl_after text; def_before boolean; def_after boolean;
  integ_before text; integ_after text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);

  IF to_regprocedure('public.economy_integrity_check()') IS NULL THEN RAISE EXCEPTION '0212: economy_integrity_check() fehlt'; END IF;
  IF to_regprocedure('public.purchase_guard()') IS NULL THEN RAISE EXCEPTION '0212: purchase_guard() fehlt'; END IF;
  IF to_regprocedure('public.ft2_4_since(text)') IS NULL THEN RAISE EXCEPTION '0212: ft2_4_since(text) fehlt – 0211 muss vorher eingespielt sein'; END IF;

  d_pg := pg_get_functiondef('public.purchase_guard()'::regprocedure);
  n_a := (length(d_pg) - length(replace(d_pg, anchor, ''))) / length(anchor);
  n_m := (length(d_pg) - length(replace(d_pg, mark, ''))) / length(mark);
  IF n_a = 1 AND n_m = 1 AND position(block || anchor in d_pg) > 0 THEN
    RAISE NOTICE '0212: bereits eingespielt – nichts getan';
    RETURN;
  END IF;
  IF NOT (n_a = 1 AND n_m = 0) THEN
    RAISE EXCEPTION '0212: unerwarteter Ausgangszustand von purchase_guard – Anker=%, Marke=% (erwartet 1/0)', n_a, n_m;
  END IF;

  SELECT string_agg(pruefung || '=' || fehler, ',' ORDER BY pruefung) INTO integ_before FROM public.economy_integrity_check();
  SELECT coalesce(p.proacl::text, ''), p.prosecdef INTO acl_before, def_before FROM pg_proc p WHERE p.oid = 'public.purchase_guard()'::regprocedure;

  EXECUTE replace(d_pg, anchor, block || anchor);

  -- Nachprüfung
  d_pg := pg_get_functiondef('public.purchase_guard()'::regprocedure);
  IF position(block || anchor in d_pg) = 0 OR (length(d_pg) - length(replace(d_pg, mark, ''))) / length(mark) <> 1
     OR (length(d_pg) - length(replace(d_pg, anchor, ''))) / length(anchor) <> 1 THEN
    RAISE EXCEPTION '0212: purchase_guard-Patch nicht wie erwartet';
  END IF;
  SELECT coalesce(p.proacl::text, ''), p.prosecdef INTO acl_after, def_after FROM pg_proc p WHERE p.oid = 'public.purchase_guard()'::regprocedure;
  IF acl_after IS DISTINCT FROM acl_before OR def_after IS DISTINCT FROM def_before THEN
    RAISE EXCEPTION '0212: Rechte oder SECURITY DEFINER von purchase_guard haben sich verändert (% -> %)', acl_before, acl_after;
  END IF;
  SELECT string_agg(pruefung || '=' || fehler, ',' ORDER BY pruefung) INTO integ_after FROM public.economy_integrity_check();
  IF integ_after IS DISTINCT FROM integ_before THEN RAISE EXCEPTION '0212: economy_integrity_check() hat sich verändert (% -> %)', integ_before, integ_after; END IF;
END $samenland_0212_atomar$;
