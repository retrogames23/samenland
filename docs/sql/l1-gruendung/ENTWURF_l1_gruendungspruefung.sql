-- ENTWURF – AP3-14/AP3-15 (R2, Lösung L1, Stephan 17.12.2026). NICHT im Journal, NICHT eingespielt, keine Migrationsnummer.
-- Einspielen nur über Lovable mit Stephans gesonderter Freigabe; Nummer und Journal-`when` legt der Lauf fest
-- (docs/lovable-datenbankmigrationen.md). Eine Anweisungsfolge ohne eigenes BEGIN/COMMIT (der Lauf ist eine Transaktion).
--
-- Wirkung: Eine Gründung durch einen Spieler (Insert in public.seeds mit der Rolle authenticated/anon) braucht ein
-- Gründungszertifikat des vertrauenswürdigen Servers (src/lib/founding.server.ts certifyFounding). Der Server prüft den
-- Platz mit der TypeScript-Regel der Spielwelt (src/game/founding-check.ts: canPlant – Gelände, Gerichtsplatz,
-- Mindestabstand 40 –, danach L1: jedes betroffene Dorf und das neue behalten bei 20.000 Wachstumsstunden mindestens
-- 700 mögliche Wohnungen und 2.500 erwartete Bürger) und legt das Zertifikat hier ab: Spieler, Karte, Dorf-Id, x/y,
-- Prüfzeitpunkt (issued_at) und die Unterschrift des L1-Weltzustands (founding_world_sig, unten).
--
-- AP3-15: Die Unterschrift umfasst nicht mehr nur die Dorf-Ids im Fenster (300 Felder je Achse), sondern jede Zeile der
-- Eingabetabellen, die zu einem Dorf im Fenster gehört (Käufe, Umsetzungen, Gemeindebau-Plätze, Straßen, Straßenarchiv,
-- Zwillingsbeschlüsse und -werke, Segen, Satzungen, Begegnungen, Nothilfe). Der Trigger löst das Zertifikat unter einer
-- Sperre je Karte ein und lehnt ab ('founding stale'), wenn sich seither im Fenster irgendetwas davon geändert hat.
-- Schreibende Transaktionen auf diesen Tabellen nehmen bis zu ihrem Ende eine GETEILTE Sperre derselben Karte
-- (founding_world_touch): Eine Gründung wartet so, bis jede laufende Änderung festgeschrieben ist, und sieht sie dann;
-- untereinander warten schreibende Transaktionen nicht. AP3-16: Eine Transaktion, die vor einer Gründung im Fenster ihres
-- Dorfs begann und erst danach schreibt, scheitert ('founding since transaction start', SQLSTATE 40001) – ihre Zeile trüge
-- sonst eine Zeit vor der Gründung, die deren Prüfung nicht gesehen hat. Die Gründungszeit des neuen Dorfs wird auf den Prüfzeitpunkt
-- gesetzt (issued_at), sodass die geprüfte und die gegründete Welt dieselbe sind. Keine Schutzregel hängt an der
-- Gültigkeitsdauer: die 120 Sekunden begrenzen nur, wie weit die Gründungszeit zurückliegen kann.
-- Server (service_role), Migrationen und Testdaten (keine Anfragerolle) sind nicht betroffen (siehe AP3-15, Abschnitt D).
--
-- Unberührt: alle bestehenden Dörfer, Häuser, Familien, Zuordnungen, die Mittellinie (O2), MIN_SEED_DISTANCE = 40,
-- seed_owner_guard, realm_full_guard, die Wächter aus 0195, RLS der Tabelle seeds. Keine Datenänderung.
-- Reihenfolge der Veröffentlichung: zuerst der Code (der Server stellt Zertifikate aus; solange die Tabelle fehlt,
-- gibt er nach bestandener Prüfung nur die Id zurück), dann diese Migration. Umgekehrt scheitern Gründungen alter Clients.
-- Rücknahme (eigene Freigabe): die Trigger founding_world_touch auf den zwölf Tabellen und seeds_founding_cert entfernen,
--   DROP FUNCTION public.founding_world_touch(), public.seed_founding_cert(), public.founding_world_sig(text, integer, integer);
--   DROP TABLE public.founding_certs.

CREATE TABLE IF NOT EXISTS public.founding_certs (
  user_id uuid NOT NULL,
  realm text NOT NULL,
  seed_id uuid NOT NULL,
  x integer NOT NULL CHECK (x >= 0 AND x < 1024),
  y integer NOT NULL CHECK (y >= 0 AND y < 1024),
  sig text NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, realm)
);
ALTER TABLE public.founding_certs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.founding_certs FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.founding_certs TO service_role;

-- Sperrschlüssel einer Karte (derselbe in beiden Triggern)
CREATE OR REPLACE FUNCTION public.founding_lock_key(_realm text) RETURNS bigint
 LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $function$ SELECT hashtextextended('samenland.founding:' || _realm, 0) $function$;
REVOKE ALL ON FUNCTION public.founding_lock_key(text) FROM PUBLIC, anon, authenticated;

-- Unterschrift des L1-Weltzustands um (x, y) – Gegenstück zu src/lib/founding-sig.ts foundingWorldLines.
CREATE OR REPLACE FUNCTION public.founding_world_sig(_realm text, _x integer, _y integer) RETURNS text
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  WITH box AS (SELECT s.id FROM public.seeds s WHERE s.realm = _realm AND abs(s.x - _x) <= 300 AND abs(s.y - _y) <= 300),
  lines AS (
    SELECT 's:' || b.id::text AS l FROM box b
    UNION ALL SELECT 'p:' || t.id::text FROM public.purchases t WHERE t.seed_id IN (SELECT id FROM box)
    UNION ALL SELECT 'm:' || t.id::text FROM public.building_moves t WHERE t.seed_id IN (SELECT id FROM box)
    UNION ALL SELECT 'c:' || t.id::text FROM public.charters t WHERE t.seed_id IN (SELECT id FROM box)
    UNION ALL SELECT 'e:' || t.id::text FROM public.encounters t WHERE t.seed_id IN (SELECT id FROM box)
    UNION ALL SELECT 'b:' || t.id::text FROM public.blessings t WHERE t.seed_id IN (SELECT id FROM box)
    UNION ALL SELECT 'r:' || t.id::text FROM public.first_roads t WHERE t.seed_id IN (SELECT id FROM box) OR t.target_id IN (SELECT id FROM box)
    UNION ALL SELECT 'v:' || t.id::text FROM public.twin_votes t WHERE t.seed_id IN (SELECT id FROM box) OR t.partner_id IN (SELECT id FROM box)
    UNION ALL SELECT 'w:' || t.id::text FROM public.twin_works t WHERE t.seed_id IN (SELECT id FROM box) OR t.partner_id IN (SELECT id FROM box)
    UNION ALL SELECT 'g:' || t.id::text FROM public.gifts t WHERE t.kind = 'aid' AND t.to_seed IN (SELECT id FROM box)
    UNION ALL SELECT 'k:' || t.seed_id::text || '|' || t.chain || '|' || t.x || '|' || t.y || '|'
        || floor(extract(epoch FROM t.created_at) * 1000)::bigint || '|' || coalesce(t.stage, '') || '|'
        || coalesce(floor(extract(epoch FROM t.build_from) * 1000)::bigint::text, '') || '|'
        || coalesce(floor(extract(epoch FROM t.build_until) * 1000)::bigint::text, '')
      FROM public.civic_sites t WHERE t.seed_id IN (SELECT id FROM box)
    UNION ALL SELECT 'a:' || t.seed_id::text || '|' || floor(extract(epoch FROM t.done_at) * 1000)::bigint || '|'
        || floor(extract(epoch FROM t.ended_at) * 1000)::bigint
      FROM public.road_archive t WHERE t.seed_id IN (SELECT id FROM box))
  SELECT encode(sha256(convert_to(coalesce(string_agg(l, E'\n' ORDER BY l COLLATE "C"), ''), 'UTF8')), 'hex') FROM lines
$function$;
REVOKE ALL ON FUNCTION public.founding_world_sig(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.founding_world_sig(text, integer, integer) TO service_role;

-- Geteilte Kartensperre jeder schreibenden Transaktion auf einer L1-Eingabe. Argumente: die Spalten mit Dorf-Ids.
CREATE OR REPLACE FUNCTION public.founding_world_touch()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE r jsonb; c text; v text; rl text; vx integer; vy integer;
BEGIN
  IF TG_TABLE_NAME = 'seeds' THEN
    PERFORM pg_advisory_xact_lock_shared(public.founding_lock_key(OLD.realm));
    RETURN OLD;
  END IF;
  FOR i IN 0 .. TG_NARGS - 1 LOOP
    c := TG_ARGV[i];
    FOREACH r IN ARRAY (CASE TG_OP WHEN 'INSERT' THEN ARRAY[to_jsonb(NEW)] WHEN 'DELETE' THEN ARRAY[to_jsonb(OLD)] ELSE ARRAY[to_jsonb(NEW), to_jsonb(OLD)] END) LOOP
      IF NOT r ? c THEN RAISE EXCEPTION 'founding_world_touch: %.% does not exist', TG_TABLE_NAME, c; END IF;
      v := r ->> c;
      IF v IS NOT NULL THEN
        SELECT s.realm, s.x, s.y INTO rl, vx, vy FROM public.seeds s WHERE s.id = v::uuid;
        IF rl IS NOT NULL THEN
          PERFORM pg_advisory_xact_lock_shared(public.founding_lock_key(rl));
          -- AP3-16: keine rückwirkende Änderung. Die Zeile trägt die Zeit des Transaktionsbeginns (now()). Ist seither im
          -- Fenster dieses Dorfs ein Dorf gegründet worden (Gründungszeit = dessen Prüfzeitpunkt ≥ now()), hat dessen Prüfung
          -- diese Zeile nicht gesehen, obwohl sie vor der Gründung läge: die Transaktion scheitert und wird neu begonnen.
          -- Nach der Sperre sichtbar: jede bis dahin festgeschriebene Gründung (READ COMMITTED, neue Momentaufnahme).
          IF TG_OP <> 'DELETE' AND EXISTS (SELECT 1 FROM public.seeds n WHERE n.realm = rl AND n.id <> v::uuid AND n.created_at >= now()
              AND abs(n.x - vx) <= 300 AND abs(n.y - vy) <= 300) THEN
            RAISE EXCEPTION 'founding since transaction start' USING ERRCODE = '40001';
          END IF;
        END IF;
      END IF;
    END LOOP;
  END LOOP;
  RETURN CASE TG_OP WHEN 'DELETE' THEN OLD ELSE NEW END;
END $function$;
REVOKE ALL ON FUNCTION public.founding_world_touch() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS founding_world_touch ON public.purchases;
CREATE TRIGGER founding_world_touch BEFORE INSERT OR UPDATE OR DELETE ON public.purchases FOR EACH ROW EXECUTE FUNCTION public.founding_world_touch('seed_id');
DROP TRIGGER IF EXISTS founding_world_touch ON public.building_moves;
CREATE TRIGGER founding_world_touch BEFORE INSERT OR UPDATE OR DELETE ON public.building_moves FOR EACH ROW EXECUTE FUNCTION public.founding_world_touch('seed_id');
DROP TRIGGER IF EXISTS founding_world_touch ON public.charters;
CREATE TRIGGER founding_world_touch BEFORE INSERT OR UPDATE OR DELETE ON public.charters FOR EACH ROW EXECUTE FUNCTION public.founding_world_touch('seed_id');
DROP TRIGGER IF EXISTS founding_world_touch ON public.encounters;
CREATE TRIGGER founding_world_touch BEFORE INSERT OR UPDATE OR DELETE ON public.encounters FOR EACH ROW EXECUTE FUNCTION public.founding_world_touch('seed_id');
DROP TRIGGER IF EXISTS founding_world_touch ON public.blessings;
CREATE TRIGGER founding_world_touch BEFORE INSERT OR UPDATE OR DELETE ON public.blessings FOR EACH ROW EXECUTE FUNCTION public.founding_world_touch('seed_id');
DROP TRIGGER IF EXISTS founding_world_touch ON public.first_roads;
CREATE TRIGGER founding_world_touch BEFORE INSERT OR UPDATE OR DELETE ON public.first_roads FOR EACH ROW EXECUTE FUNCTION public.founding_world_touch('seed_id', 'target_id');
DROP TRIGGER IF EXISTS founding_world_touch ON public.twin_votes;
CREATE TRIGGER founding_world_touch BEFORE INSERT OR UPDATE OR DELETE ON public.twin_votes FOR EACH ROW EXECUTE FUNCTION public.founding_world_touch('seed_id', 'partner_id');
DROP TRIGGER IF EXISTS founding_world_touch ON public.twin_works;
CREATE TRIGGER founding_world_touch BEFORE INSERT OR UPDATE OR DELETE ON public.twin_works FOR EACH ROW EXECUTE FUNCTION public.founding_world_touch('seed_id', 'partner_id');
DROP TRIGGER IF EXISTS founding_world_touch ON public.gifts;
CREATE TRIGGER founding_world_touch BEFORE INSERT OR UPDATE OR DELETE ON public.gifts FOR EACH ROW EXECUTE FUNCTION public.founding_world_touch('to_seed');
DROP TRIGGER IF EXISTS founding_world_touch ON public.civic_sites;
CREATE TRIGGER founding_world_touch BEFORE INSERT OR UPDATE OR DELETE ON public.civic_sites FOR EACH ROW EXECUTE FUNCTION public.founding_world_touch('seed_id');
DROP TRIGGER IF EXISTS founding_world_touch ON public.road_archive;
CREATE TRIGGER founding_world_touch BEFORE INSERT OR UPDATE OR DELETE ON public.road_archive FOR EACH ROW EXECUTE FUNCTION public.founding_world_touch('seed_id');
DROP TRIGGER IF EXISTS founding_world_touch ON public.seeds;
CREATE TRIGGER founding_world_touch BEFORE DELETE ON public.seeds FOR EACH ROW EXECUTE FUNCTION public.founding_world_touch();

CREATE OR REPLACE FUNCTION public.seed_founding_cert()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE c public.founding_certs;
BEGIN
  -- nur Gründungen durch Spieler; Server (service_role), Migrationen und Testdaten haben keine dieser Rollen
  IF coalesce(auth.role(), '') NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  -- Gründungen derselben Karte nacheinander; wartet außerdem auf jede laufende Änderung einer L1-Eingabe dieser Karte
  PERFORM pg_advisory_xact_lock(public.founding_lock_key(NEW.realm));
  DELETE FROM public.founding_certs f WHERE f.user_id = NEW.user_id AND f.realm = NEW.realm RETURNING * INTO c;
  IF c.user_id IS NULL THEN RAISE EXCEPTION 'founding certificate missing'; END IF;
  IF NEW.user_id IS DISTINCT FROM auth.uid() OR c.seed_id IS DISTINCT FROM NEW.id OR c.x IS DISTINCT FROM NEW.x OR c.y IS DISTINCT FROM NEW.y THEN
    RAISE EXCEPTION 'founding certificate mismatch'; END IF;
  IF c.issued_at <= clock_timestamp() - interval '120 seconds' THEN RAISE EXCEPTION 'founding certificate expired'; END IF;
  -- Prüfzeitpunkt der Server-Uhr noch nicht erreicht (Uhrenabweichung): nie eine Gründungszeit in der Zukunft
  IF c.issued_at > now() THEN RAISE EXCEPTION 'founding stale'; END IF;
  -- nach der Sperre: eigene Momentaufnahme, jede festgeschriebene Änderung ist sichtbar (READ COMMITTED)
  IF public.founding_world_sig(NEW.realm, NEW.x, NEW.y) IS DISTINCT FROM c.sig THEN RAISE EXCEPTION 'founding stale'; END IF;
  -- die gegründete Welt ist die geprüfte: Gründungszeit = Prüfzeitpunkt (nach seed_owner_guard, der sie auf now() setzt)
  NEW.created_at := c.issued_at;
  RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION public.seed_founding_cert() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS seeds_founding_cert ON public.seeds;
CREATE TRIGGER seeds_founding_cert BEFORE INSERT ON public.seeds FOR EACH ROW EXECUTE FUNCTION public.seed_founding_cert();
