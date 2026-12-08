-- D15 – Monumentpreise bis zur Hansestadt (Wirtschaftsumbau; src/game/monument-price.ts). Entscheidung Stephan, 29.11.2026.
--
-- Was diese Migration tut:
--   Schalter        monument_price_since(realm): lab = 01.12.2026 00:00 UTC, jede andere Karte der Platzhalter 04.01.2100
--                   (öffentliche Aktivierung: eigene Migration mit eigener Freigabe, P6 / D7).
--   Preise          Ein Monument, dessen erste Stufe ab dem Stichtag gekauft wird, kostet die neuen Preise (Variante F):
--                   Glockenturm unverändert, Leuchtturm-Stufe 1 unverändert (450), übrige Kleinstadt-Monumente ×10,
--                   Handelsstadt-Monumente ×35. Die Oper (Hansestadt-Phase) bleibt unverändert.
--   Bestandsschutz  Gekaufte Stufen behalten ihre Zeile. Ein vor dem Stichtag begonnenes Monument (Zeile der Stufe 1 ist
--                   älter als der Stichtag) wird zu den alten Preisen fertiggestellt (monument_step_price).
--   Raten           Zeilen `<stufe>:r<n>` mit dem Betrag als cost (Muster der Gemeindebauten): beliebige Teilbeträge von
--                   1 Mark bis zum Rest, nur ab dem Stichtag; die Stufenzeile selbst kostet dann den Rest. Fertig ist die
--                   Stufe erst mit ihrer eigenen Zeile.
--   Material        bleibt auf dem alten Preis (monument_base_price): purchase_material rechnet Holz Preis/40 und Stein
--                   Preis/60 für Monumentstufen aus dem Basispreis, nicht aus dem neuen Preis und nicht aus dem Rest.
--   Kaufzählung     quest_guard und princely_task_met zählen keine Ratenzeile.
--
-- Geänderte Bestandsfunktionen (aus der LIVE-Definition gepatcht, Muster 0147/0165): purchase_guard, purchase_material,
-- quest_guard, princely_task_met. Fehlt eine erwartete Stelle, bricht die Migration VOR jeder Änderung ab.
-- Bestand: keine Zeile, kein Kontostand, kein Steuerbeleg wird angefasst. Vor dem Stichtag und auf jeder öffentlichen
-- Karte rechnet jeder Kauf exakt wie zuvor (alter Preis, kein Ratenweg, Material aus demselben Preis).
-- Die Wirkungen von Dom, Universität und Klostergarten rechnet der vertrauenswürdige Server in TypeScript
-- (sickness.ts, households.ts, prosperity.ts); dafür braucht es keine Datenbankänderung.

-- 0) Vorprüfung der Live-Definitionen — vor jeder Änderung -------------------------------------------------------------
CREATE OR REPLACE FUNCTION pg_temp.d15_patch(_fn text, _pairs text[], _times integer[])
 RETURNS text LANGUAGE plpgsql AS $$
DECLARE def text; i integer; n integer;
BEGIN
  IF to_regprocedure(_fn) IS NULL THEN RAISE EXCEPTION 'D15 0172: Funktion % fehlt', _fn; END IF;
  def := pg_get_functiondef(_fn::regprocedure);
  FOR i IN 1 .. array_length(_pairs, 1) / 2 LOOP
    n := (length(def) - length(replace(def, _pairs[2 * i - 1], ''))) / length(_pairs[2 * i - 1]);
    IF n <> _times[i] THEN
      RAISE EXCEPTION 'D15 0172: % enthält die erwartete Stelle % mal statt % mal: %', _fn, n, _times[i], _pairs[2 * i - 1]; END IF;
    def := replace(def, _pairs[2 * i - 1], _pairs[2 * i]);
  END LOOP;
  RETURN def;
END $$;
CREATE OR REPLACE FUNCTION pg_temp.d15_plan(OUT fn text, OUT pairs text[], OUT times integer[])
 RETURNS SETOF record LANGUAGE sql AS $$
  SELECT 'public.purchase_guard()', ARRAY[
    -- a) Ratenzeile einer Monumentstufe: Betrag, Reihenfolge, Rang und Rest prüft monument_deposit_price
    '  IF price IS NULL THEN RAISE EXCEPTION ''unknown item''; END IF;',
    '  -- D15 (src/game/monument-price.ts, 0172): instalment towards a monument step; monument_deposit_price checks step, rank, order and rest' || chr(10) ||
    '  IF NEW.item ~ ''^(belfry|theater|cathedral|university|exchange|orangery|opera|harvest|guildtower|lighthouse)[1-9]:r[1-9][0-9]*$'' THEN' || chr(10) ||
    '    IF NEW.x IS NOT NULL OR NEW.y IS NOT NULL THEN RAISE EXCEPTION ''bad position''; END IF;' || chr(10) ||
    '    price := public.monument_deposit_price(NEW.seed_id, NEW.item, NEW.cost);' || chr(10) ||
    '  END IF;' || chr(10) ||
    '  IF price IS NULL THEN RAISE EXCEPTION ''unknown item''; END IF;',
    -- b) die Stufenzeile kostet den Stufenpreis dieses Dorfes (alt oder neu) abzüglich der schon gezahlten Raten
    '  IF prev IS NOT NULL AND NOT EXISTS (SELECT 1 FROM purchases WHERE seed_id = NEW.seed_id AND item = prev) THEN RAISE EXCEPTION ''previous step open''; END IF;',
    '  IF prev IS NOT NULL AND NOT EXISTS (SELECT 1 FROM purchases WHERE seed_id = NEW.seed_id AND item = prev) THEN RAISE EXCEPTION ''previous step open''; END IF;' || chr(10) ||
    '  -- D15 (0172): a monument step costs this village''s step price (old for monuments begun before the cut-over) minus its instalments' || chr(10) ||
    '  IF mkey IS NOT NULL THEN price := public.monument_step_price(NEW.seed_id, NEW.item) - public.monument_paid(NEW.seed_id, NEW.item); END IF;'
  ], ARRAY[1, 1]
  UNION ALL SELECT 'public.purchase_material()', ARRAY[
    -- Material der Monumentstufen aus dem Basispreis (Ränge und Titel wie bisher aus ihrem Preis)
    '    nw := round(NEW.cost::numeric / 40);' || chr(10) ||
    '    ns := CASE WHEN NEW.cost >= 500 THEN round(NEW.cost::numeric / 60) ELSE 0 END;',
    '    -- D15 (0172): monument steps keep the material of their old price (monument_base_price), never of the new price or the rest' || chr(10) ||
    '    nw := round(coalesce(public.monument_base_price(NEW.item), NEW.cost)::numeric / 40);' || chr(10) ||
    '    ns := CASE WHEN coalesce(public.monument_base_price(NEW.item), NEW.cost) >= 500 THEN round(coalesce(public.monument_base_price(NEW.item), NEW.cost)::numeric / 60) ELSE 0 END;'
  ], ARRAY[1]
  UNION ALL SELECT 'public.quest_guard()', ARRAY[
    'item !~ ''^stift:(spital|waage):[1-9][0-9]*(:r[1-9][0-9]*|:k)?$''',
    'item !~ ''^stift:(spital|waage):[1-9][0-9]*(:r[1-9][0-9]*|:k)?$'' AND item !~ ''^[a-z]+[1-9]:r[1-9][0-9]*$'''
  ], ARRAY[1]
  UNION ALL SELECT 'public.princely_task_met(uuid,text,timestamp with time zone)', ARRAY[
    'item !~ ''^stift:(spital|waage):[1-9][0-9]*(:r[1-9][0-9]*|:k)?$''',
    'item !~ ''^stift:(spital|waage):[1-9][0-9]*(:r[1-9][0-9]*|:k)?$'' AND item !~ ''^[a-z]+[1-9]:r[1-9][0-9]*$'''
  ], ARRAY[2]
$$;
DO $$
DECLARE r record;
BEGIN
  -- schon eingespielt (purchase_guard kennt die Ratenzeilen): nichts erneut prüfen
  IF position('monument_deposit_price' in pg_get_functiondef('public.purchase_guard()'::regprocedure)) > 0 THEN RETURN; END IF;
  FOR r IN SELECT * FROM pg_temp.d15_plan() LOOP PERFORM pg_temp.d15_patch(r.fn, r.pairs, r.times); END LOOP;
  IF to_regprocedure('public.wedding_money_check(uuid,integer)') IS NULL OR to_regclass('public.rank_certificates') IS NULL THEN
    RAISE EXCEPTION 'D15 0172: Voraussetzungen fehlen'; END IF;
END $$;

-- 1) Schalter ----------------------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.monument_price_since(_realm text) RETURNS timestamptz
 LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $$ SELECT CASE WHEN _realm = 'lab' THEN timestamptz '2026-12-01 00:00:00+00' ELSE timestamptz '2100-01-04 00:00:00+00' END $$;

-- 2) Preislisten: alter Preis (auch Materialbasis) und neuer Preis (Variante F) -----------------------------------------
CREATE OR REPLACE FUNCTION public.monument_base_price(_item text) RETURNS integer
 LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $$ SELECT CASE _item
    WHEN 'belfry1' THEN 400 WHEN 'belfry2' THEN 500 WHEN 'belfry3' THEN 600 WHEN 'belfry4' THEN 700
    WHEN 'theater1' THEN 500 WHEN 'theater2' THEN 700 WHEN 'theater3' THEN 900
    WHEN 'cathedral1' THEN 800 WHEN 'cathedral2' THEN 1000 WHEN 'cathedral3' THEN 1200 WHEN 'cathedral4' THEN 1400 WHEN 'cathedral5' THEN 1600
    WHEN 'university1' THEN 700 WHEN 'university2' THEN 900 WHEN 'university3' THEN 1100 WHEN 'university4' THEN 1300
    WHEN 'exchange1' THEN 700 WHEN 'exchange2' THEN 900 WHEN 'exchange3' THEN 1100 WHEN 'exchange4' THEN 1300
    WHEN 'orangery1' THEN 500 WHEN 'orangery2' THEN 700 WHEN 'orangery3' THEN 900
    WHEN 'opera1' THEN 1200 WHEN 'opera2' THEN 1500 WHEN 'opera3' THEN 1800 WHEN 'opera4' THEN 2100
    WHEN 'harvest1' THEN 450 WHEN 'harvest2' THEN 600 WHEN 'harvest3' THEN 750
    WHEN 'guildtower1' THEN 450 WHEN 'guildtower2' THEN 600 WHEN 'guildtower3' THEN 750
    WHEN 'lighthouse1' THEN 450 WHEN 'lighthouse2' THEN 600 WHEN 'lighthouse3' THEN 750 ELSE NULL END $$;
CREATE OR REPLACE FUNCTION public.monument_new_price(_item text) RETURNS integer
 LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $$ SELECT CASE _item
    WHEN 'theater1' THEN 5000 WHEN 'theater2' THEN 7000 WHEN 'theater3' THEN 9000
    WHEN 'cathedral1' THEN 28000 WHEN 'cathedral2' THEN 35000 WHEN 'cathedral3' THEN 42000 WHEN 'cathedral4' THEN 49000 WHEN 'cathedral5' THEN 56000
    WHEN 'university1' THEN 24500 WHEN 'university2' THEN 31500 WHEN 'university3' THEN 38500 WHEN 'university4' THEN 45500
    WHEN 'exchange1' THEN 24500 WHEN 'exchange2' THEN 31500 WHEN 'exchange3' THEN 38500 WHEN 'exchange4' THEN 45500
    WHEN 'orangery1' THEN 17500 WHEN 'orangery2' THEN 24500 WHEN 'orangery3' THEN 31500
    WHEN 'harvest1' THEN 4500 WHEN 'harvest2' THEN 6000 WHEN 'harvest3' THEN 7500
    WHEN 'guildtower1' THEN 4500 WHEN 'guildtower2' THEN 6000 WHEN 'guildtower3' THEN 7500
    WHEN 'lighthouse2' THEN 6000 WHEN 'lighthouse3' THEN 7500
    -- unverändert: Glockenturm, Leuchtturm-Stufe 1 (Seeweg), Oper (Hansestadt-Phase)
    ELSE public.monument_base_price(_item) END $$;

-- 3) Stufenpreis dieses Dorfes: alt, wenn das Monument vor dem Stichtag begonnen wurde ---------------------------------
CREATE OR REPLACE FUNCTION public.monument_step_price(_seed uuid, _item text) RETURNS integer
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT CASE WHEN coalesce((SELECT p.created_at FROM public.purchases p WHERE p.seed_id = _seed AND p.item = substring(_item from '^([a-z]+)') || '1'), now())
                     < public.monument_price_since((SELECT s.realm FROM public.seeds s WHERE s.id = _seed))
              THEN public.monument_base_price(_item) ELSE public.monument_new_price(_item) END $$;
CREATE OR REPLACE FUNCTION public.monument_paid(_seed uuid, _item text) RETURNS integer
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT coalesce(sum(p.cost), 0)::integer FROM public.purchases p
       WHERE p.seed_id = _seed AND left(p.item, length(_item) + 2) = _item || ':r' AND p.item ~ ':r[1-9][0-9]*$' $$;

-- 4) Preis und Zulässigkeit einer Ratenzeile (von purchase_guard gerufen, unter dessen Dorfsperre) ----------------------
CREATE OR REPLACE FUNCTION public.monument_deposit_price(_seed uuid, _item text, _amount integer) RETURNS integer
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE step text := split_part(_item, ':', 1); mkey text := substring(_item from '^([a-z]+)'); mstep integer := substring(split_part(_item, ':', 1) from '([1-9])$')::integer;
  n integer := substring(_item from ':r([0-9]+)$')::integer; rlm text; cnt integer; paid integer; total integer; need_rank integer;
BEGIN
  IF public.monument_base_price(step) IS NULL THEN RAISE EXCEPTION 'unknown item'; END IF;
  SELECT s.realm INTO rlm FROM public.seeds s WHERE s.id = _seed;
  IF now() < public.monument_price_since(rlm) THEN RAISE EXCEPTION 'not now'; END IF;
  IF EXISTS (SELECT 1 FROM public.purchases WHERE seed_id = _seed AND item = step) THEN RAISE EXCEPTION 'step already paid'; END IF;
  IF mstep > 1 AND NOT EXISTS (SELECT 1 FROM public.purchases WHERE seed_id = _seed AND item = mkey || (mstep - 1)::text) THEN RAISE EXCEPTION 'previous step open'; END IF;
  IF mkey IN ('harvest', 'guildtower', 'lighthouse') AND EXISTS (SELECT 1 FROM public.purchases WHERE seed_id = _seed
      AND item ~ '^(harvest|guildtower|lighthouse)[0-9](:r[1-9][0-9]*)?$' AND item NOT LIKE mkey || '%') THEN RAISE EXCEPTION 'wrong way'; END IF;
  IF mstep = 1 THEN
    need_rank := CASE mkey WHEN 'cathedral' THEN 4 WHEN 'university' THEN 4 WHEN 'exchange' THEN 4 WHEN 'orangery' THEN 4 WHEN 'opera' THEN 5 ELSE 3 END;
    IF NOT EXISTS (SELECT 1 FROM public.rank_certificates rc WHERE rc.seed_id = _seed AND rc.rank >= need_rank AND rc.certified_at > now() - interval '15 minutes') THEN RAISE EXCEPTION 'rank too low'; END IF;
  END IF;
  SELECT count(*), coalesce(sum(p.cost), 0) INTO cnt, paid FROM public.purchases p
    WHERE p.seed_id = _seed AND left(p.item, length(step) + 2) = step || ':r' AND p.item ~ ':r[1-9][0-9]*$';
  IF n <> cnt + 1 THEN RAISE EXCEPTION 'previous step open'; END IF;
  total := public.monument_step_price(_seed, step);
  IF _amount IS NULL OR _amount < 1 OR _amount > total - paid THEN RAISE EXCEPTION 'bad amount'; END IF;
  RETURN _amount;
END $$;

-- 5) Bestandsfunktionen patchen (Live-Definition; oben schon geprüft) ---------------------------------------------------
DO $$
DECLARE r record;
BEGIN
  IF position('monument_deposit_price' in pg_get_functiondef('public.purchase_guard()'::regprocedure)) > 0 THEN RETURN; END IF;
  FOR r IN SELECT * FROM pg_temp.d15_plan() LOOP EXECUTE pg_temp.d15_patch(r.fn, r.pairs, r.times); END LOOP;
  IF position('monument_deposit_price' in pg_get_functiondef('public.purchase_guard()'::regprocedure)) = 0
     OR position('monument_step_price' in pg_get_functiondef('public.purchase_guard()'::regprocedure)) = 0
     OR position('monument_base_price' in pg_get_functiondef('public.purchase_material()'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'D15 0172: Patch nicht angewendet'; END IF;
END $$;

-- 6) Rechte: nur intern (purchase_guard und purchase_material laufen als Eigentümer) ------------------------------------
REVOKE ALL ON FUNCTION public.monument_price_since(text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.monument_price_since(text) TO service_role;
REVOKE ALL ON FUNCTION public.monument_base_price(text) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.monument_new_price(text) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.monument_step_price(uuid, text) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.monument_paid(uuid, text) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.monument_deposit_price(uuid, text, integer) FROM PUBLIC, anon, authenticated, service_role;
