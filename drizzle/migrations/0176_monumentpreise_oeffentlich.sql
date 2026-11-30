-- D15 – öffentliche Aktivierung der Monumentpreise, Raten und Wirkungen (Folge von 0172; src/game/monument-price.ts).
--
-- Was diese Migration tut: monument_price_since(realm) gibt für JEDE Karte denselben Stichtag zurück wie für lab:
-- 01.12.2026 00:00 UTC (europe, us-west, us-east, asia und sämtliche Überlaufkarten; lab unverändert).
-- Sonst nichts: keine Preisliste, keine Regel, keine Zeile, kein Kontostand, kein Steuerbeleg wird angefasst.
--
-- Warum der Stichtag sicher ist: Vor dem Stichtag eingespielt, gibt es keinen Kauf zwischen Stichtag und Einspielen
-- und nichts Rückwirkendes; wird später eingespielt, bricht die Migration ab, sobald auf einer öffentlichen Karte seit
-- dem Stichtag eine Monumentstufe zum alten Preis gekauft wurde. Er fällt auf einen UTC-Tageswechsel, also rechnet
-- jeder Steuertag ganz nach der alten oder ganz nach der neuen Regel. Bestandsschutz bleibt die Regel aus 0172:
-- ein Monument, dessen Stufe 1 vor dem Stichtag gekauft wurde, wird zu den alten Preisen fertig (monument_step_price).
--
-- Voraussetzungen werden VOR der Änderung geprüft; bei jeder Abweichung bricht die Migration ohne Änderung ab.

DO $$
DECLARE cut constant timestamptz := timestamptz '2026-12-01 00:00:00+00'; ph constant timestamptz := timestamptz '2100-01-04 00:00:00+00'; r text; bad text;
BEGIN
  IF to_regprocedure('public.monument_price_since(text)') IS NULL OR to_regprocedure('public.monument_step_price(uuid,text)') IS NULL
     OR to_regprocedure('public.monument_deposit_price(uuid,text,integer)') IS NULL
     OR position('monument_deposit_price' in pg_get_functiondef('public.purchase_guard()'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'D15 0176: 0172 ist nicht eingespielt'; END IF;
  -- schon eingespielt (jede Karte steht auf dem Stichtag): nichts erneut prüfen, unten wird dieselbe Definition gesetzt
  IF public.monument_price_since('europe') = cut AND public.monument_price_since('lab') = cut THEN RETURN; END IF;
  IF public.monument_price_since('lab') <> cut THEN
    RAISE EXCEPTION 'D15 0176: lab steht nicht auf dem Stichtag 2026-12-01, sondern auf %', public.monument_price_since('lab'); END IF;
  -- jede vorhandene öffentliche Karte (auch Überlaufkarten) steht noch auf dem Platzhalter
  SELECT string_agg(w.realm || '=' || public.monument_price_since(w.realm)::text, ', ') INTO bad
    FROM (SELECT DISTINCT realm FROM public.seeds WHERE realm <> 'lab' UNION SELECT unnest(ARRAY['europe', 'us-west', 'us-east', 'asia'])) w
   WHERE public.monument_price_since(w.realm) <> ph;
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'D15 0176: öffentliche Karte nicht auf dem Platzhalter: %', bad; END IF;
  -- nichts wird rückwirkend: auf keiner öffentlichen Karte ist ab dem Stichtag schon eine Monumentstufe gekauft worden
  -- (das wäre ein Kauf zum alten Preis nach dem Stichtag). Vor dem Stichtag eingespielt, ist das immer erfüllt.
  SELECT string_agg(s.realm || ':' || p.item || '@' || p.created_at::text, ', ') INTO bad
    FROM public.purchases p JOIN public.seeds s ON s.id = p.seed_id
   WHERE s.realm <> 'lab' AND p.created_at >= cut
     AND p.item ~ '^(belfry|theater|cathedral|university|exchange|orangery|opera|harvest|guildtower|lighthouse)[1-9]$';
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'D15 0176: nach dem Stichtag wurden auf öffentlichen Karten schon Monumentstufen zum alten Preis gekauft: %', bad; END IF;
  -- auf keiner öffentlichen Karte ist schon eine Ratenzeile gebucht
  IF EXISTS (SELECT 1 FROM public.purchases p JOIN public.seeds s ON s.id = p.seed_id WHERE s.realm <> 'lab'
              AND p.item ~ '^(belfry|theater|cathedral|university|exchange|orangery|opera|harvest|guildtower|lighthouse)[1-9]:r[1-9][0-9]*$') THEN
    RAISE EXCEPTION 'D15 0176: auf einer öffentlichen Karte existiert bereits eine Monumentrate'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.monument_price_since(_realm text) RETURNS timestamptz
 LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $$ SELECT CASE WHEN _realm IS NULL OR _realm = '' THEN timestamptz '2100-01-04 00:00:00+00' ELSE timestamptz '2026-12-01 00:00:00+00' END $$;

REVOKE ALL ON FUNCTION public.monument_price_since(text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.monument_price_since(text) TO service_role;
