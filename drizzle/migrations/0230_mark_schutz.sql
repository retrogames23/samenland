-- Migration 0230: Schutz der Mark – die elf Felder bleiben auch gegen veränderte Clients frei (Auftrag Stephan 28.12.2026; docs/mark-schutz-0230.md).
-- EINE Anweisung (ein DO-Block). Vorbereitet, NICHT eingespielt, bis Stephan es ausdrücklich freigibt. Achtung: Was auf main im Journal
-- steht, läuft beim nächsten Lauf des Workers mit (docs/lovable-datenbankmigrationen.md). Deshalb erst NACH dem Lauf von 0227 mergen.
-- 0227 läuft gemeinsam mit 0228 (PR #274); 0229 ist für ihre Begleitmigration frei. Vor dem Merge bekommt der Journaleintrag ein `when`, das
-- später liegt als der jüngste Eintrag auf main; ist 0230 dann belegt, gilt die nächste freie Nummer. Inhalt sonst unverändert.
--
-- Die elf Ecken sind dieselben wie MARK_NW in src/game/mark-field.ts (Freigabe Stephan 28.12.2026, verbindlich); Gleichheitstest:
-- src/lib/mark-schutz.pg.test.ts. Feld 72 × 52 Kacheln, `lab` hat keines.
--
-- Wirkung: purchases, building_moves und plantings nehmen keine Zeile mit einem Platz im Feld an, Fehlertext `mark reserved`. Bei den
-- vier 2×2-Bauten zählen auch die drei Rückkacheln. Keine Zeile wird geändert, keine vorhandene Funktion, kein vorhandener Trigger.
--   INSERT (auch der eines UPSERT und COPY): Trigger auf allen drei Tabellen, für jede Rolle einschließlich service_role.
--   UPDATE: nur auf plantings. purchases und building_moves lehnen jedes UPDATE schon ab (economy_input_immutable, 0195).
--
-- Abbruch ohne jede Änderung: eine der Tabellen oder der Wächter aus 0195 fehlt; eines der neuen Objekte gibt es schon in anderer Form;
-- im Feld liegt schon ein Dorfkern, Kauf, umgesetzter Bau, Gemeindebau oder eine Pflanzung (docs/sql/0230/abgleich.sql nennt sie);
-- eine Sperre ist nicht binnen 5 Sekunden zu bekommen. Zweiter Lauf: Hinweis, nichts getan.
-- Rücknahme: docs/sql/0230/ruecknahme.sql. Eine DO-Anweisung ist unteilbar. Kein EXCEPTION-Teil. NICHT teilen, keine Trennmarke einfügen.
DO $samenland_0230_mark$
DECLARE
  tabellen CONSTANT text[] := ARRAY['building_moves', 'plantings', 'purchases'];
  feld CONSTANT text := $a$
  SELECT EXISTS (SELECT 1 FROM (VALUES
    ('europe', 637, 461), ('europe-2', 513, 768), ('europe-3', 543, 591), ('europe-4', 360, 541), ('europe-5', 528, 545),
    ('us-west', 540, 538), ('us-west-2', 528, 545), ('us-east', 552, 454), ('us-east-2', 551, 604),
    ('asia', 690, 317), ('asia-2', 552, 454)) AS m(realm, x, y)
    WHERE m.realm = _realm AND _x >= m.x AND _x < m.x + 72 AND _y >= m.y AND _y < m.y + 52)
$a$;
  waechter CONSTANT text := $b$
DECLARE karte text; gross boolean;
BEGIN
  IF NEW.x IS NULL OR NEW.y IS NULL THEN RETURN NEW; END IF;
  SELECT s.realm INTO karte FROM public.seeds s WHERE s.id = NEW.seed_id;
  -- 2×2-Bauten stehen mit der Vorderkachel auf (x, y) und reichen eine Kachel nach hinten (FOOT2 in src/game/world.ts)
  gross := coalesce(to_jsonb(NEW) ->> 'item', '') IN ('beginen', 'cathedral1', 'orangery1', 'university1');
  IF public.mark_blocked(karte, NEW.x, NEW.y) OR (gross AND (public.mark_blocked(karte, NEW.x - 1, NEW.y)
      OR public.mark_blocked(karte, NEW.x, NEW.y - 1) OR public.mark_blocked(karte, NEW.x - 1, NEW.y - 1))) THEN
    RAISE EXCEPTION 'mark reserved';
  END IF;
  RETURN NEW;
END $b$;
  t text; n integer; vorhanden integer; befund text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);

  -- 1) Voraussetzungen
  FOREACH t IN ARRAY tabellen || ARRAY['civic_sites', 'seeds'] LOOP
    IF to_regclass('public.' || t) IS NULL THEN RAISE EXCEPTION '0230: Tabelle % fehlt. Nichts geändert', t; END IF;
  END LOOP;
  SELECT count(*) INTO n FROM pg_trigger g WHERE NOT g.tgisinternal AND g.tgname = 'economy_input_immutable' AND g.tgenabled = 'O'
    AND g.tgrelid IN ('public.purchases'::regclass, 'public.building_moves'::regclass) AND g.tgfoid = to_regprocedure('public.economy_input_immutable()')
    AND g.tgtype = 17 AND g.tgqual IS NULL AND g.tgattr = ''::int2vector AND encode(g.tgargs, 'escape') = 'row\000'; -- AFTER UPDATE, je Zeile, Art „row“
  IF n <> 2 THEN RAISE EXCEPTION '0230: Der Wächter gegen UPDATE auf purchases oder building_moves (0195) fehlt oder weicht ab. Nichts geändert'; END IF;

  -- 2) Schon eingespielt? Dieselben beiden Funktionen und genau drei Trigger: nichts tun. Irgendetwas davon in anderer Form: Abbruch.
  SELECT (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('mark_blocked', 'mark_guard'))
       + (SELECT count(*) FROM pg_trigger g WHERE NOT g.tgisinternal AND g.tgname = 'mark_guard') INTO vorhanden;
  IF vorhanden > 0 THEN
    SELECT (SELECT count(*) FROM pg_proc p WHERE (p.oid = to_regprocedure('public.mark_blocked(text, integer, integer)') AND p.prosrc = feld AND p.provolatile = 'i' AND NOT p.prosecdef)
                OR (p.oid = to_regprocedure('public.mark_guard()') AND p.prosrc = waechter AND p.prosecdef))
         + (SELECT count(*) FROM pg_trigger g WHERE NOT g.tgisinternal AND g.tgname = 'mark_guard' AND g.tgenabled = 'O' AND g.tgfoid = to_regprocedure('public.mark_guard()')
              AND ((g.tgrelid IN ('public.purchases'::regclass, 'public.building_moves'::regclass) AND g.tgtype = 7)
                OR (g.tgrelid = 'public.plantings'::regclass AND g.tgtype = 23))) INTO n;
    IF n = 5 AND vorhanden = 5 THEN RAISE NOTICE '0230: bereits eingespielt – nichts getan'; RETURN; END IF;
    RAISE EXCEPTION '0230: mark_blocked, mark_guard oder ein Trigger mark_guard besteht schon in anderer Form. Nichts geändert';
  END IF;

  -- 3) Schreiber anhalten (Lesen bleibt möglich): Zwischen Prüfung und Trigger darf keine Zeile dazukommen.
  LOCK TABLE public.building_moves, public.plantings, public.purchases IN SHARE ROW EXCLUSIVE MODE;

  EXECUTE format('CREATE FUNCTION public.mark_blocked(_realm text, _x integer, _y integer) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = '''' AS %L', feld);
  EXECUTE format('CREATE FUNCTION public.mark_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '''' AS %L', waechter);
  REVOKE ALL ON FUNCTION public.mark_blocked(text, integer, integer) FROM PUBLIC, anon, authenticated, service_role;
  REVOKE ALL ON FUNCTION public.mark_guard() FROM PUBLIC, anon, authenticated, service_role;

  -- 4) Liegt schon etwas im Feld? Dann entscheidet Stephan; hier wird nichts gelöscht oder verschoben.
  SELECT count(*), string_agg(z.karte || ' ' || z.art || ' ' || z.was || ' ' || z.x || ',' || z.y, '; ' ORDER BY z.karte, z.art, z.x, z.y) INTO n, befund FROM (
    SELECT s.realm AS karte, o.art, o.was, o.x, o.y FROM (
        SELECT 'Kauf' AS art, p.seed_id, p.item AS was, p.x, p.y FROM public.purchases p WHERE p.x IS NOT NULL AND p.y IS NOT NULL
        UNION ALL SELECT 'Umsetzung', b.seed_id, b.item, b.x, b.y FROM public.building_moves b
        UNION ALL SELECT 'Pflanzung', l.seed_id, l.kind, l.x, l.y FROM public.plantings l
        UNION ALL SELECT 'Gemeindebau', c.seed_id, c.chain, c.x, c.y FROM public.civic_sites c
        UNION ALL SELECT 'Dorfkern', k.id, 'Dorf', k.x, k.y FROM public.seeds k) o
      JOIN public.seeds s ON s.id = o.seed_id
      WHERE public.mark_blocked(s.realm, o.x, o.y) OR (o.was IN ('beginen', 'cathedral1', 'orangery1', 'university1')
        AND (public.mark_blocked(s.realm, o.x - 1, o.y) OR public.mark_blocked(s.realm, o.x, o.y - 1) OR public.mark_blocked(s.realm, o.x - 1, o.y - 1)))
      ORDER BY 1, 2, 4, 5) z;
  IF n > 0 THEN RAISE EXCEPTION '0230: % Eintrag/Einträge liegen schon im Feld der Mark: %. Nichts geändert', n, left(befund, 1500); END IF;

  -- 5) Die drei Trigger
  CREATE TRIGGER mark_guard BEFORE INSERT ON public.purchases FOR EACH ROW EXECUTE FUNCTION public.mark_guard();
  CREATE TRIGGER mark_guard BEFORE INSERT ON public.building_moves FOR EACH ROW EXECUTE FUNCTION public.mark_guard();
  CREATE TRIGGER mark_guard BEFORE INSERT OR UPDATE ON public.plantings FOR EACH ROW EXECUTE FUNCTION public.mark_guard();
END $samenland_0230_mark$;
