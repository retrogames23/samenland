-- FT4 E1 – Bedarf an der Datenbank (docs/ft4-e1-hintergrundlauf.md, Abschnitt 6). KEINE MIGRATION: steht nicht im Journal, wird von
-- nichts eingespielt und dient nur den Tests (Wegwerfdatenbank) und der Entscheidung. Eine Migration mit Zustandsprüfung,
-- Fingerabdruck und Rücknahme wie 0219 entsteht erst nach Stephans gesonderter Freigabe.
--
-- Zwei neue Funktionen, nur für service_role. Keine Tabelle, keine Spalte, keine geänderte Funktion, kein Stichtag.
-- Die Namen beginnen absichtlich nicht mit „versorgung_“ (wie 0219): 0215 und zustand.sql erkennen ihren Stand an jenen.

-- 1) Lesen: je Dorf der Karte mit gebuchter Versorgung der letzte Tag und die Zulassungen. Kein Vorrat, kein Mangel.
CREATE FUNCTION public.zuzug_staende(_realm text)
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' SET lock_timeout TO '2s'
AS $fn$
  SELECT coalesce(jsonb_agg(jsonb_build_object('seed_id', d.seed_id, 'letzter', d.letzter, 'zulassungen', d.z) ORDER BY d.seed_id), '[]'::jsonb) FROM (
    SELECT t.seed_id, max(t.tag) AS letzter,
           coalesce(jsonb_agg(jsonb_build_array(t.tag, t.beleg #> '{zuzug,haushalte}', t.beleg #> '{zuzug,bau}') ORDER BY t.tag) FILTER (WHERE t.beleg ? 'zuzug'), '[]'::jsonb) AS z
      FROM public.versorgung_tage t JOIN public.seeds s ON s.id = t.seed_id WHERE s.realm = _realm GROUP BY t.seed_id) d
$fn$;

-- 2) Buchen: genau ein Dorftag, Zuzug, Versorgung und Steuer in EINER Transaktion. Ruft die beiden bestehenden Buchungen auf
--    (versorgung_book 0215, tax_receipts_book 0189) mit all ihren Prüfungen. Bucht die Versorgung nicht (besetzt, überholt …), kommt
--    ihre Antwort zurück und nichts ist gebucht; scheitert die Steuer, nimmt der Fehler auch die Versorgung zurück.
CREATE FUNCTION public.dorftag_book(_seed uuid, _rows jsonb, _steuer jsonb, _world_rev bigint, _nach_tag integer)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $fn$
DECLARE a jsonb; b jsonb; t jsonb := _rows -> -1;
BEGIN
  IF jsonb_typeof(_rows) IS DISTINCT FROM 'array' OR (SELECT count(*) FROM jsonb_array_elements(_rows) e WHERE e.value ->> 'art' = 'tag') <> 1 OR t ->> 'art' IS DISTINCT FROM 'tag' THEN
    RAISE EXCEPTION 'dorftag: genau ein Versorgungstag je Buchung';
  END IF;
  IF (_steuer ->> 'day')::integer IS DISTINCT FROM (t ->> 'tag')::integer OR (_steuer ->> 'assessed_at')::timestamptz IS DISTINCT FROM (t ->> 'bis')::timestamptz
     OR (_steuer ->> 'population')::numeric IS DISTINCT FROM (t #>> '{beleg,bewohner}')::numeric THEN
    RAISE EXCEPTION 'dorftag: Steuer und Versorgung meinen nicht denselben Tag und dieselben Einwohner';
  END IF;
  a := public.versorgung_book(_seed, _rows, _world_rev, _nach_tag);
  IF a ->> 'status' <> 'gebucht' THEN RETURN a; END IF;
  b := public.tax_receipts_book(_seed, jsonb_build_array(_steuer), _world_rev);
  IF (b ->> 'inserted')::integer <> 1 THEN RAISE EXCEPTION 'dorftag: Steuertag % ist schon gebucht oder noch nicht fällig', _steuer ->> 'day'; END IF;
  RETURN a;
END $fn$;

REVOKE ALL ON FUNCTION public.zuzug_staende(text), public.dorftag_book(uuid, jsonb, jsonb, bigint, integer) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.zuzug_staende(text), public.dorftag_book(uuid, jsonb, jsonb, bigint, integer) TO service_role;
