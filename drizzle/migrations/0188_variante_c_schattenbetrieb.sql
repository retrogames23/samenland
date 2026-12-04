-- Variante C, Migration A – SCHATTENBETRIEB (vorbereitet, NICHT eingespielt bis zur Freigabe durch Stephan).
-- Notizen, Prüfpaket und Rücknahme: docs/variante-c-schattenbetrieb.md, docs/sql/0188. Tests: src/lib/variante-c.pg.test.ts.
--
-- Was diese Migration tut: Sie führt neben dem bestehenden Kassengang eine Ereignisliste je Dorf (village_money_events)
-- und einen daraus projizierten Kontostand (village_accounts). Trigger auf den zwölf Geldtabellen buchen jede Änderung mit.
-- Was sie NICHT tut: Kein bestehender Wächter und keine bestehende Lesefunktion liest die neuen Tabellen. village_balance,
-- village_balance_walk, civic_cash_from, wedding_money_check und alle Guards rechnen unverändert wie zuvor. Es gibt keinen
-- neuen Client-Aufrufweg (keine Marktfunktion, kein Geschenk-RPC). Die Umschaltung der Lesewege ist eine eigene, spätere
-- Migration mit eigener Freigabe.
--
-- Zwei Änderungen am bestehenden Verhalten, beide ohne Wirkung auf Spielregeln:
--   1. Die Dorfsperre (seeds-Zeile) wird in tax_spend_lock und sieben weiteren Funktionen von FOR UPDATE auf
--      FOR NO KEY UPDATE umgestellt. Der gegenseitige Ausschluss der Buchungen eines Dorfes bleibt gleich; die Sperre
--      kollidiert aber nicht mehr mit Fremdschlüsselprüfungen (gegenseitige Gaben verklemmten sich bisher).
--   2. Der Sperr-Trigger a_tax_spend_lock liegt jetzt auch auf den Einnahmetabellen und sperrt bei gifts und referrals
--      beide Dörfer in fester Reihenfolge.
--
-- Grundsatz: Die Fachtabellen (purchases, encounters, gifts, …) bleiben die Quelle der Geschäftsvorfälle. Die Eingangsdaten
-- eines Ereignisses sind unveränderlich; net und balance_after sind eine reine, jederzeit neu berechenbare Projektion
-- derselben Rechenregel wie village_balance_walk (0118). Es gibt keine Ausgleichs- oder Stornozeilen mit eigenem Betrag:
-- ein Storno nimmt ein Ereignis aus der Rechnung, die Projektion wird ab dem frühesten betroffenen Zeitpunkt neu gerechnet.
-- Die Überfall-Untergrenze bleibt wie im Bestand: ein Verlust kann die Kasse auf null bringen, nie darunter.
--
-- Wiederholbar: bricht früh ab, wenn die Tabellen schon bestehen (siehe erste Anweisung).

DO $do$ BEGIN
  IF to_regclass('public.village_money_events') IS NOT NULL THEN RAISE EXCEPTION 'Variante C (0188) ist in dieser Datenbank bereits eingespielt'; END IF;
  IF to_regprocedure('public.village_balance_walk(uuid,timestamptz,timestamptz)') IS NULL OR to_regprocedure('public.village_raid_list(uuid,timestamptz,timestamptz)') IS NULL
     OR to_regprocedure('public.village_wedding_list(uuid,timestamptz,text[])') IS NULL OR to_regprocedure('public.village_balance_legacy(uuid,timestamptz)') IS NULL THEN
    RAISE EXCEPTION 'Variante C (0188): Voraussetzung fehlt (Kassengang 0118 / Hochzeitsliste / Überfallliste / Altbestand)'; END IF;
END $do$;

-- ---------------------------------------------------------------------------------------------------------------------
-- TEIL 1 – Tabellen
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE public.village_accounts (
  seed_id         uuid PRIMARY KEY REFERENCES public.seeds(id) ON DELETE CASCADE,
  balance         integer NOT NULL DEFAULT 0,          -- Kontostand = greatest(0, raw_balance), wie village_balance
  raw_balance     integer NOT NULL DEFAULT 0,          -- Stand des Kassengangs ohne Schluss-Untergrenze
  reserved        integer NOT NULL DEFAULT 0 CHECK (reserved >= 0),
  last_seq        bigint  NOT NULL DEFAULT 0,          -- Zähler je Dorf; die Zeile ist zugleich die Sequenzsperre
  imported_at     timestamptz,                         -- Altbestand übernommen (money_import)
  derived_through timestamptz,                         -- Überfälle und Mitgiften bis hierhin abgeglichen
  derived_next    timestamptz,                         -- frühester Zeitpunkt, zu dem ein weiterer Überfall oder eine weitere Mitgift fällig wird
  roads_seen      integer,                             -- Zahl der Straßenentscheidungen des Dorfes beim letzten Abgleich (gehen in die Mitgift ein)
  opening_dirty   boolean NOT NULL DEFAULT false,      -- Eröffnungswert muss neu gelesen werden
  checked_at      timestamptz,                         -- letzte vollständige Abgleichsprobe (money_in_step + Eröffnungswert)
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.village_money_events (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  seed_id       uuid NOT NULL REFERENCES public.seeds(id) ON DELETE CASCADE,
  seq           bigint NOT NULL,                       -- Buchungsreihenfolge je Dorf (= Commit-Reihenfolge), nur Protokoll
  occurred_at   timestamptz NOT NULL,                  -- Ereigniszeit; darf in der Vergangenheit liegen
  rank          smallint NOT NULL CHECK (rank BETWEEN -1 AND 4),  -- -1 Eröffnung, 0 Steuer, 1 Mitgift, 2 Einnahme, 3 Ausgabe, 4 Überfall
  event_key     text NOT NULL,                         -- wie der Schlüssel k des Kassengangs: Tabellenbuchstabe + Zeilen-ID
  kind          text NOT NULL,
  amount        integer NOT NULL,                      -- brutto: >0 Einnahme, <0 Ausgabe; Überfall: Verlust (>0); Eröffnung: Anfangsstand
  booked_at     timestamptz NOT NULL DEFAULT clock_timestamp(),
  voided_at     timestamptz,                           -- Storno: Ereignis zählt nicht mehr (Zeile bleibt als Beleg)
  voided_seq    bigint,
  void_reason   text,
  net           integer,                               -- PROJEKTION: tatsächlich gebuchter Betrag nach Deckel / Untergrenze
  balance_after integer,                               -- PROJEKTION: Stand des Kassengangs nach diesem Ereignis
  UNIQUE (seed_id, seq),
  CHECK ((voided_at IS NULL) = (voided_seq IS NULL))
);
-- höchstens EIN gültiges Ereignis je Schlüssel: das ist der Idempotenzschlüssel jeder Buchung
CREATE UNIQUE INDEX village_money_events_live_key ON public.village_money_events (seed_id, event_key) WHERE voided_at IS NULL;
-- Reihenfolge des Kassengangs (ORDER BY t, r, k in 0118)
CREATE INDEX village_money_events_order ON public.village_money_events (seed_id, occurred_at, rank, event_key) WHERE voided_at IS NULL;

CREATE TABLE public.village_reservations (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seed_id     uuid NOT NULL REFERENCES public.seeds(id) ON DELETE CASCADE,
  amount      integer NOT NULL CHECK (amount > 0),
  purpose     text NOT NULL,
  ref         text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  released_at timestamptz,
  UNIQUE (seed_id, purpose, ref)
);

ALTER TABLE public.village_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.village_money_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.village_reservations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.village_accounts, public.village_money_events, public.village_reservations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.village_accounts, public.village_money_events, public.village_reservations TO authenticated;
GRANT ALL ON public.village_accounts, public.village_money_events, public.village_reservations TO service_role;
REVOKE ALL ON SEQUENCE public.village_money_events_id_seq FROM PUBLIC, anon, authenticated;
CREATE POLICY "Owners read their account" ON public.village_accounts FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = village_accounts.seed_id AND s.user_id = auth.uid()));
CREATE POLICY "Owners read their money events" ON public.village_money_events FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = village_money_events.seed_id AND s.user_id = auth.uid()));
CREATE POLICY "Owners read their reservations" ON public.village_reservations FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = village_reservations.seed_id AND s.user_id = auth.uid()));

-- Eingangsdaten eines Ereignisses sind unveränderlich; nur Projektion und Storno dürfen geschrieben werden.
CREATE FUNCTION public.village_money_events_keep() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF (NEW.seed_id, NEW.seq, NEW.occurred_at, NEW.rank, NEW.event_key, NEW.kind, NEW.amount, NEW.booked_at)
     IS DISTINCT FROM (OLD.seed_id, OLD.seq, OLD.occurred_at, OLD.rank, OLD.event_key, OLD.kind, OLD.amount, OLD.booked_at) THEN
    RAISE EXCEPTION 'money event is immutable';
  END IF;
  IF OLD.voided_at IS NOT NULL AND (NEW.voided_at, NEW.voided_seq) IS DISTINCT FROM (OLD.voided_at, OLD.voided_seq) THEN
    RAISE EXCEPTION 'a void is final';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER village_money_events_keep BEFORE UPDATE ON public.village_money_events FOR EACH ROW EXECUTE FUNCTION public.village_money_events_keep();

-- ---------------------------------------------------------------------------------------------------------------------
-- TEIL 2 – Sperren
-- ---------------------------------------------------------------------------------------------------------------------
-- Die eine Dorfsperre. FOR NO KEY UPDATE statt FOR UPDATE: schließt andere Buchungen desselben Dorfes genauso aus,
-- kollidiert aber NICHT mit der FOR KEY SHARE-Sperre einer Fremdschlüsselprüfung (gifts, twin_works, first_roads, …).
CREATE FUNCTION public.money_since() RETURNS timestamptz LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $$ SELECT timestamptz '2026-11-12 00:00:00+00' $$;   -- derselbe feste Beginn wie village_balance / civic_cash_from

CREATE FUNCTION public.money_lock(_a uuid, _b uuid DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  -- zwei Dörfer immer in derselben Reihenfolge (kleinere ID zuerst)
  IF _b IS NOT NULL AND _a IS NOT NULL AND _b < _a THEN
    PERFORM 1 FROM public.seeds WHERE id = _b FOR NO KEY UPDATE;
    PERFORM 1 FROM public.seeds WHERE id = _a FOR NO KEY UPDATE;
  ELSE
    IF _a IS NOT NULL THEN PERFORM 1 FROM public.seeds WHERE id = _a FOR NO KEY UPDATE; END IF;
    IF _b IS NOT NULL AND _b IS DISTINCT FROM _a THEN PERFORM 1 FROM public.seeds WHERE id = _b FOR NO KEY UPDATE; END IF;
  END IF;
END $$;

-- ---------------------------------------------------------------------------------------------------------------------
-- TEIL 3 – Buchen, Stornieren, Projizieren
-- ---------------------------------------------------------------------------------------------------------------------
-- Ein Ereignis auf seinen Sollzustand bringen. Gibt die früheste betroffene Ereigniszeit zurück (NULL = nichts geändert).
-- Wiederholung mit denselben Werten ist wirkungslos (Schlüssel + Wertvergleich), nicht per ON CONFLICT.
CREATE FUNCTION public.money_put(_seed uuid, _key text, _kind text, _at timestamptz, _rank integer, _amount integer)
 RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE cur record; n bigint; hit timestamptz;
BEGIN
  SELECT e.id, e.occurred_at, e.rank, e.amount INTO cur FROM public.village_money_events e
   WHERE e.seed_id = _seed AND e.event_key = _key AND e.voided_at IS NULL;
  IF FOUND AND cur.occurred_at = _at AND cur.rank = _rank AND cur.amount = _amount THEN RETURN NULL; END IF;
  IF FOUND THEN
    UPDATE public.village_accounts SET last_seq = last_seq + 1 WHERE seed_id = _seed RETURNING last_seq INTO n;
    UPDATE public.village_money_events SET voided_at = clock_timestamp(), voided_seq = n, void_reason = 'replaced', net = NULL, balance_after = NULL WHERE id = cur.id;
    hit := cur.occurred_at;
  END IF;
  UPDATE public.village_accounts SET last_seq = last_seq + 1 WHERE seed_id = _seed RETURNING last_seq INTO n;
  IF n IS NULL THEN RAISE EXCEPTION 'no account for village %', _seed; END IF;
  INSERT INTO public.village_money_events (seed_id, seq, occurred_at, rank, event_key, kind, amount) VALUES (_seed, n, _at, _rank, _key, _kind, _amount);
  RETURN least(hit, _at);
END $$;

-- Storno: das Ereignis zählt nicht mehr. Wiederholung ist wirkungslos.
CREATE FUNCTION public.money_void(_seed uuid, _key text, _reason text) RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE cur record; n bigint;
BEGIN
  SELECT e.id, e.occurred_at INTO cur FROM public.village_money_events e WHERE e.seed_id = _seed AND e.event_key = _key AND e.voided_at IS NULL;
  IF NOT FOUND THEN RETURN NULL; END IF;
  UPDATE public.village_accounts SET last_seq = last_seq + 1 WHERE seed_id = _seed RETURNING last_seq INTO n;
  UPDATE public.village_money_events SET voided_at = clock_timestamp(), voided_seq = n, void_reason = _reason, net = NULL, balance_after = NULL WHERE id = cur.id;
  RETURN cur.occurred_at;
END $$;

-- Die Projektion: genau die Rechenregel von village_balance_walk (0118), ab _from vorwärts.
-- Startwert ist der Stand nach dem letzten Ereignis VOR _from (halboffene Grenze: < _from / >= _from).
-- Schreibt nur Zeilen, deren Werte sich ändern -> ein zweiter Lauf ändert nichts. Gibt die Zahl geänderter Zeilen zurück.
CREATE FUNCTION public.money_project(_seed uuid, _from timestamptz) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE bal integer := 0; e record; c2 timestamptz; c3 timestamptz; c4 timestamptz; cap integer; nt integer; changed integer := 0;
BEGIN
  IF _from IS NULL THEN RETURN 0; END IF;
  SELECT p.balance_after INTO bal FROM public.village_money_events p
   WHERE p.seed_id = _seed AND p.voided_at IS NULL AND p.occurred_at < _from
   ORDER BY p.occurred_at DESC, p.rank DESC, p.event_key DESC LIMIT 1;
  bal := coalesce(bal, 0);
  -- Truhenstufen wie im Kassengang: frühester Kauf je Stufe, Deckel nach Ereigniszeit
  SELECT min(created_at) FILTER (WHERE item = 'chest2'), min(created_at) FILTER (WHERE item = 'chest3'), min(created_at) FILTER (WHERE item = 'chest4')
    INTO c2, c3, c4 FROM public.purchases WHERE seed_id = _seed;
  FOR e IN SELECT v.id, v.occurred_at, v.rank, v.amount, v.net, v.balance_after FROM public.village_money_events v
            WHERE v.seed_id = _seed AND v.voided_at IS NULL AND v.occurred_at >= _from
            ORDER BY v.occurred_at, v.rank, v.event_key LOOP
    IF e.rank = -1 THEN nt := e.amount - bal;                                   -- Eröffnung setzt den Stand
    ELSIF e.rank = 4 THEN nt := greatest(0, bal - e.amount) - bal;              -- Überfall: nie unter null
    ELSIF e.amount > 0 THEN
      cap := CASE WHEN c4 <= e.occurred_at THEN 25000 WHEN c3 <= e.occurred_at THEN 10000 WHEN c2 <= e.occurred_at THEN 4000 ELSE 1200 END;
      nt := least(e.amount, greatest(0, cap - bal));                            -- Einnahme: nur bis zum Deckel
    ELSE nt := e.amount; END IF;                                                -- Ausgabe: ohne Untergrenze
    bal := bal + nt;
    IF e.net IS DISTINCT FROM nt OR e.balance_after IS DISTINCT FROM bal THEN
      UPDATE public.village_money_events SET net = nt, balance_after = bal WHERE id = e.id;
      changed := changed + 1;
    END IF;
  END LOOP;
  UPDATE public.village_accounts SET raw_balance = bal, balance = greatest(0, bal), updated_at = now()
   WHERE seed_id = _seed AND (raw_balance, balance) IS DISTINCT FROM (bal, greatest(0, bal));
  RETURN changed;
END $$;

-- ---------------------------------------------------------------------------------------------------------------------
-- TEIL 4 – Fachzeile -> Geldereignisse (eine Stelle für Trigger UND Altbestandsübernahme)
-- ---------------------------------------------------------------------------------------------------------------------
-- Entspricht Zeile für Zeile dem UNION in village_balance_walk: gleiche Tabellen, Vorzeichen, Schlüssel, Filter.
CREATE FUNCTION public.money_rows(_tbl text, _r jsonb)
 RETURNS TABLE (seed uuid, key text, kind text, at timestamptz, rank integer, amount integer)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v integer; t timestamptz; c timestamptz; d integer; s uuid; s2 uuid;
BEGIN
  IF _r IS NULL THEN RETURN; END IF;
  IF _tbl = 'tax_receipts' THEN
    s := (_r->>'seed_id')::uuid; d := (_r->>'day')::integer; v := (_r->>'income')::integer;
    SELECT x.created_at INTO c FROM public.seeds x WHERE x.id = s AND x.user_id IS NOT NULL;
    -- wie die Tagesreihe des Kassengangs: erst ab dem ersten Tag nach money_since(); Ereigniszeit mit festen 86400 s je Tag
    -- (unabhängig von der Sitzungszeitzone; der Bestand rechnet die Tageszugehörigkeit ebenfalls in Sekunden)
    IF c IS NULL OR v = 0 OR d < greatest(1, floor(extract(epoch FROM (public.money_since() - c)) / 86400)::integer + 1) THEN RETURN; END IF;
    seed := s; key := 'd' || lpad(d::text, 6, '0'); kind := 'tax'; at := c + make_interval(secs => d * 86400.0); rank := 0; amount := v; RETURN NEXT; RETURN;
  END IF;
  IF _tbl = 'gifts' THEN
    t := (_r->>'created_at')::timestamptz; v := coalesce((_r->>'amount')::integer, 0);
    IF v = 0 OR t < public.money_since() THEN RETURN; END IF;
    s := (_r->>'to_seed')::uuid; s2 := (_r->>'from_seed')::uuid;
    IF s IS NOT NULL AND EXISTS (SELECT 1 FROM public.seeds x WHERE x.id = s AND x.user_id IS NOT NULL) THEN
      seed := s; key := 'g' || (_r->>'id'); kind := 'gift'; at := t; amount := v; rank := CASE WHEN v > 0 THEN 2 ELSE 3 END; RETURN NEXT; END IF;
    IF s2 IS NOT NULL AND s2 IS DISTINCT FROM s AND EXISTS (SELECT 1 FROM public.seeds x WHERE x.id = s2 AND x.user_id IS NOT NULL) THEN
      seed := s2; key := 'g' || (_r->>'id'); kind := 'gift'; at := t; amount := -v; rank := CASE WHEN -v > 0 THEN 2 ELSE 3 END; RETURN NEXT; END IF;
    RETURN;
  END IF;
  IF _tbl = 'referrals' THEN
    t := (_r->>'created_at')::timestamptz; v := coalesce((_r->>'reward')::integer, 0);
    IF v = 0 OR t < public.money_since() THEN RETURN; END IF;
    FOR s IN SELECT x.id FROM public.seeds x WHERE x.id IN ((_r->>'referrer_seed')::uuid, (_r->>'referee_seed')::uuid) AND x.user_id IS NOT NULL LOOP
      seed := s; key := 'f' || (_r->>'id'); kind := 'referral'; at := t; amount := v; rank := CASE WHEN v > 0 THEN 2 ELSE 3 END; RETURN NEXT;
    END LOOP;
    RETURN;
  END IF;
  -- alle übrigen Tabellen: ein Dorf, ein Betrag
  SELECT CASE _tbl WHEN 'purchases' THEN 'p' WHEN 'encounters' THEN 'e' WHEN 'twin_works' THEN 't' WHEN 'building_moves' THEN 'b'
                   WHEN 'quest_claims' THEN 'q' WHEN 'market_sales' THEN 'm' WHEN 'village_visits' THEN 'v' WHEN 'wonder_finds' THEN 'o'
                   WHEN 'princely_tasks' THEN 'z' END INTO key;
  IF key IS NULL THEN RAISE EXCEPTION 'money_rows: unknown table %', _tbl; END IF;
  s := CASE WHEN _tbl = 'village_visits' THEN (_r->>'visitor_seed')::uuid ELSE (_r->>'seed_id')::uuid END;
  t := CASE WHEN _tbl = 'princely_tasks' THEN (_r->>'done_at')::timestamptz ELSE (_r->>'created_at')::timestamptz END;
  v := CASE WHEN _tbl IN ('purchases', 'encounters', 'twin_works', 'building_moves') THEN -coalesce((_r->>'cost')::integer, 0)
            ELSE coalesce((_r->>'reward')::integer, 0) END;
  IF s IS NULL OR t IS NULL OR v = 0 OR t < public.money_since() THEN RETURN; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.seeds x WHERE x.id = s AND x.user_id IS NOT NULL) THEN RETURN; END IF;
  seed := s; key := key || (_r->>'id'); kind := _tbl; at := t; amount := v; rank := CASE WHEN v > 0 THEN 2 ELSE 3 END; RETURN NEXT;
END $$;

-- Dörfer, für die eine Fachzeile Geld VOR dem festen Beginn bewegt: sie steckt im Eröffnungswert (village_balance_legacy),
-- der dann neu gelesen werden muss. Im Betrieb betrifft das nur spät gebuchte Steuerbelege sehr alter Tage.
CREATE FUNCTION public.money_early(_tbl text, _r jsonb) RETURNS SETOF uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE t timestamptz; c timestamptz; s uuid;
BEGIN
  IF _r IS NULL THEN RETURN; END IF;
  IF _tbl = 'tax_receipts' THEN
    s := (_r->>'seed_id')::uuid; SELECT x.created_at INTO c FROM public.seeds x WHERE x.id = s;
    IF c IS NOT NULL AND (_r->>'day')::integer < greatest(1, floor(extract(epoch FROM (public.money_since() - c)) / 86400)::integer + 1) THEN RETURN NEXT s; END IF;
    RETURN;
  END IF;
  t := CASE WHEN _tbl = 'princely_tasks' THEN (_r->>'done_at')::timestamptz ELSE (_r->>'created_at')::timestamptz END;
  IF t IS NULL OR t >= public.money_since() THEN RETURN; END IF;
  RETURN QUERY SELECT u FROM unnest(CASE _tbl
      WHEN 'gifts' THEN ARRAY[(_r->>'from_seed')::uuid, (_r->>'to_seed')::uuid]
      WHEN 'referrals' THEN ARRAY[(_r->>'referrer_seed')::uuid, (_r->>'referee_seed')::uuid]
      WHEN 'village_visits' THEN ARRAY[(_r->>'visitor_seed')::uuid]
      ELSE ARRAY[(_r->>'seed_id')::uuid] END) u WHERE u IS NOT NULL;
END $$;

-- Abgeleitete Ereignisse (keine Zeilen im Bestand): Eröffnung, Mitgiften, Überfälle. Vollständiger Abgleich gegen die
-- unveränderten Bestandsfunktionen village_balance_legacy / village_wedding_list / village_raid_list.
CREATE FUNCTION public.money_sync_derived(_seed uuid) RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE hit timestamptz; h timestamptz; r record; a record; n timestamptz := now(); keys text[];
BEGIN
  SELECT * INTO a FROM public.village_accounts WHERE seed_id = _seed;
  IF a.derived_through = n AND NOT a.opening_dirty THEN RETURN NULL; END IF;             -- in dieser Transaktion schon abgeglichen
  -- Noch nichts fällig: der nächste Überfall und die nächste Mitgift stehen fest, sobald ihr Vorgänger eingetreten ist
  -- (Überfälle sind ein reiner Kalender; der Abstand zur nächsten Hochzeit wird zum Zeitpunkt der vorigen berechnet).
  -- Ein Kauf von jetzt kann nur spätere Ereignisse ändern. So liest eine gewöhnliche Buchung die Listen des Bestands nicht.
  -- Zwei Dinge können Vergangenes doch ändern und erzwingen deshalb den Abgleich: eine weggefallene Straße (der Nachbar
  -- gibt sein Dorf auf; fertige Straßen zählen zur Mitgift) und ein rückdatierter oder gelöschter Gebäudekauf (money_book).
  IF NOT a.opening_dirty AND a.derived_next IS NOT NULL AND n < a.derived_next
     AND a.roads_seen IS NOT DISTINCT FROM (SELECT count(*)::integer FROM public.first_roads fr WHERE fr.seed_id = _seed OR fr.target_id = _seed) THEN RETURN NULL; END IF;
  IF a.opening_dirty OR NOT EXISTS (SELECT 1 FROM public.village_money_events e WHERE e.seed_id = _seed AND e.event_key = 'opening' AND e.voided_at IS NULL) THEN
    hit := public.money_put(_seed, 'opening', 'opening', public.money_since(), -1, public.village_balance_legacy(_seed, public.money_since()));
  END IF;
  keys := '{}';
  -- Schlüssel = laufende Nummer in der Liste des Bestands (seit der Gründung gezählt), nicht der Zeitstempel: eindeutig
  -- auch dann, wenn zwei Ereignisse im selben Augenblick lägen.
  FOR r IN SELECT l.t, l.dowry, l.n FROM public.village_wedding_list(_seed, n, ARRAY['fisher','hunter','granary','dairy']) WITH ORDINALITY AS l(t, dowry, n) WHERE l.t > public.money_since() LOOP
    keys := keys || ('w' || lpad(r.n::text, 6, '0'));
    h := public.money_put(_seed, keys[array_upper(keys, 1)], 'wedding', r.t, 1, r.dowry); hit := least(hit, h);
  END LOOP;
  FOR r IN SELECT x.t, x.loss, x.n FROM public.village_raid_list(_seed, timestamptz '-infinity', n) WITH ORDINALITY AS x(t, loss, n) WHERE x.t > public.money_since() LOOP
    keys := keys || ('r' || lpad(r.n::text, 6, '0'));
    h := public.money_put(_seed, keys[array_upper(keys, 1)], 'raid', r.t, 4, r.loss); hit := least(hit, h);
  END LOOP;
  -- was der Bestand nicht mehr kennt (z. B. Überfall nach Kauf der Wache), wird storniert
  FOR r IN SELECT e.event_key FROM public.village_money_events e WHERE e.seed_id = _seed AND e.voided_at IS NULL AND e.kind IN ('wedding', 'raid') AND NOT (e.event_key = ANY (keys)) LOOP
    h := public.money_void(_seed, r.event_key, 'no longer derived'); hit := least(hit, h);
  END LOOP;
  -- Nächste Fälligkeit: Hochzeiten liegen höchstens 20 Tage auseinander, Überfälle höchstens 25. Ab dem Umschaltzeitpunkt
  -- der Hochzeitsbelege (heute Platzhalter 2100) können Belege nachträglich erscheinen – dann wird immer abgeglichen.
  UPDATE public.village_accounts SET derived_through = n, opening_dirty = false,
         roads_seen = (SELECT count(*)::integer FROM public.first_roads fr WHERE fr.seed_id = _seed OR fr.target_id = _seed),
         derived_next = CASE WHEN n + interval '21 days' >= public.wedding_switch_since((SELECT s.realm FROM public.seeds s WHERE s.id = _seed)) THEN NULL
           ELSE least((SELECT min(l.t) FROM public.village_wedding_list(_seed, n + interval '21 days', ARRAY['fisher','hunter','granary','dairy']) l WHERE l.t > n),
                      (SELECT min(x.t) FROM public.village_raid_list(_seed, n, n + interval '40 days') x)) END
   WHERE seed_id = _seed;
  RETURN hit;
END $$;

-- Altbestand eines Dorfes übernehmen: dieselbe Zuordnung wie die Trigger, daher beliebig wiederholbar.
CREATE FUNCTION public.money_import(_seed uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE hit timestamptz; h timestamptz; r record; x record; n integer := 0; keys text[] := '{}';
BEGIN
  PERFORM public.money_lock(_seed);
  IF NOT EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = _seed AND s.user_id IS NOT NULL) THEN RETURN 0; END IF;
  INSERT INTO public.village_accounts (seed_id) VALUES (_seed) ON CONFLICT DO NOTHING;
  FOR r IN
      SELECT 'purchases' tbl, to_jsonb(p) j FROM public.purchases p WHERE p.seed_id = _seed
      UNION ALL SELECT 'encounters', to_jsonb(p) FROM public.encounters p WHERE p.seed_id = _seed
      UNION ALL SELECT 'twin_works', to_jsonb(p) FROM public.twin_works p WHERE p.seed_id = _seed
      UNION ALL SELECT 'building_moves', to_jsonb(p) FROM public.building_moves p WHERE p.seed_id = _seed
      UNION ALL SELECT 'gifts', to_jsonb(p) FROM public.gifts p WHERE p.to_seed = _seed OR p.from_seed = _seed
      UNION ALL SELECT 'quest_claims', to_jsonb(p) FROM public.quest_claims p WHERE p.seed_id = _seed
      UNION ALL SELECT 'market_sales', to_jsonb(p) FROM public.market_sales p WHERE p.seed_id = _seed
      UNION ALL SELECT 'referrals', to_jsonb(p) FROM public.referrals p WHERE p.referrer_seed = _seed OR p.referee_seed = _seed
      UNION ALL SELECT 'village_visits', to_jsonb(p) FROM public.village_visits p WHERE p.visitor_seed = _seed
      UNION ALL SELECT 'wonder_finds', to_jsonb(p) FROM public.wonder_finds p WHERE p.seed_id = _seed
      UNION ALL SELECT 'princely_tasks', to_jsonb(p) FROM public.princely_tasks p WHERE p.seed_id = _seed
      UNION ALL SELECT 'tax_receipts', to_jsonb(p) FROM public.tax_receipts p WHERE p.seed_id = _seed
  LOOP
    FOR x IN SELECT * FROM public.money_rows(r.tbl, r.j) m WHERE m.seed = _seed LOOP
      h := public.money_put(_seed, x.key, x.kind, x.at, x.rank, x.amount); hit := least(hit, h); n := n + 1; keys := keys || x.key;
    END LOOP;
  END LOOP;
  -- Ereignisse, deren Fachzeile es nicht mehr gibt (z. B. nach einer Wartung mit abgeschalteten Triggern)
  FOR r IN SELECT e.event_key FROM public.village_money_events e WHERE e.seed_id = _seed AND e.voided_at IS NULL
            AND e.kind NOT IN ('opening', 'wedding', 'raid') AND NOT (e.event_key = ANY (keys)) LOOP
    h := public.money_void(_seed, r.event_key, 'source row gone'); hit := least(hit, h);
  END LOOP;
  UPDATE public.village_accounts SET opening_dirty = true WHERE seed_id = _seed;
  h := public.money_sync_derived(_seed); hit := least(hit, h);
  PERFORM public.money_project(_seed, hit);
  UPDATE public.village_accounts SET imported_at = coalesce(imported_at, now()), checked_at = now() WHERE seed_id = _seed;
  RETURN n;
END $$;

-- Abgleichsprobe: stimmen die gebuchten Ereignisse Zeile für Zeile mit den Fachtabellen überein? Verglichen werden Anzahl,
-- Summe UND ein Fingerabdruck je Zeile (Schlüssel, Ereigniszeit, Betrag), aufsummiert – unabhängig von der Reihenfolge.
-- Anzahl und Summe allein übersehen z. B. eine gelöschte und eine gleich große neue Zeile, zwei sich aufhebende
-- Änderungen oder ein verschobenes Datum; der Fingerabdruck nicht. Stimmt die Probe nicht, wurde an den Triggern vorbei
-- geschrieben, und das Dorf wird neu übernommen (money_settle). Derselbe UNION wie der Kassengang (0118).
CREATE FUNCTION public.money_fingerprint(_seed uuid, _events boolean) RETURNS TABLE (n bigint, total bigint, mark numeric)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH c AS (SELECT s.created_at c FROM public.seeds s WHERE s.id = _seed), src AS (
      SELECT 'p' || id k, created_at t, -cost v FROM public.purchases WHERE NOT _events AND seed_id = _seed AND created_at >= public.money_since() AND coalesce(cost, 0) <> 0
      UNION ALL SELECT 'e' || id, created_at, -cost FROM public.encounters WHERE NOT _events AND seed_id = _seed AND created_at >= public.money_since() AND coalesce(cost, 0) <> 0
      UNION ALL SELECT 't' || id, created_at, -cost FROM public.twin_works WHERE NOT _events AND seed_id = _seed AND created_at >= public.money_since() AND coalesce(cost, 0) <> 0
      UNION ALL SELECT 'b' || id, created_at, -cost FROM public.building_moves WHERE NOT _events AND seed_id = _seed AND created_at >= public.money_since() AND coalesce(cost, 0) <> 0
      UNION ALL SELECT 'g' || id, created_at, amount FROM public.gifts WHERE NOT _events AND to_seed = _seed AND created_at >= public.money_since() AND coalesce(amount, 0) <> 0
      UNION ALL SELECT 'g' || id, created_at, -amount FROM public.gifts WHERE NOT _events AND from_seed = _seed AND to_seed IS DISTINCT FROM _seed AND created_at >= public.money_since() AND coalesce(amount, 0) <> 0
      UNION ALL SELECT 'q' || id, created_at, reward FROM public.quest_claims WHERE NOT _events AND seed_id = _seed AND created_at >= public.money_since() AND coalesce(reward, 0) <> 0
      UNION ALL SELECT 'm' || id, created_at, reward FROM public.market_sales WHERE NOT _events AND seed_id = _seed AND created_at >= public.money_since() AND coalesce(reward, 0) <> 0
      UNION ALL SELECT 'f' || id, created_at, reward FROM public.referrals WHERE NOT _events AND (referrer_seed = _seed OR referee_seed = _seed) AND created_at >= public.money_since() AND coalesce(reward, 0) <> 0
      UNION ALL SELECT 'v' || id, created_at, reward FROM public.village_visits WHERE NOT _events AND visitor_seed = _seed AND created_at >= public.money_since() AND coalesce(reward, 0) <> 0
      UNION ALL SELECT 'o' || id, created_at, reward FROM public.wonder_finds WHERE NOT _events AND seed_id = _seed AND created_at >= public.money_since() AND coalesce(reward, 0) <> 0
      UNION ALL SELECT 'z' || id, done_at, reward FROM public.princely_tasks WHERE NOT _events AND seed_id = _seed AND done_at >= public.money_since() AND coalesce(reward, 0) <> 0
      UNION ALL SELECT 'd' || lpad(x.day::text, 6, '0'), c.c + make_interval(secs => x.day * 86400.0), x.income FROM public.tax_receipts x, c
                 WHERE NOT _events AND x.seed_id = _seed AND x.income <> 0 AND x.day >= greatest(1, floor(extract(epoch FROM (public.money_since() - c.c)) / 86400)::integer + 1)
      UNION ALL SELECT e.event_key, e.occurred_at, e.amount FROM public.village_money_events e
                 WHERE _events AND e.seed_id = _seed AND e.voided_at IS NULL AND e.kind NOT IN ('opening', 'wedding', 'raid'))
  SELECT count(*), coalesce(sum(v), 0)::bigint,
         coalesce(sum(hashtextextended(k || '|' || (extract(epoch FROM t) * 1000000)::bigint::text || '|' || v::text, 0)::numeric), 0)
    FROM src $$;

CREATE FUNCTION public.money_in_step(_seed uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT (SELECT f FROM public.money_fingerprint(_seed, false) f) IS NOT DISTINCT FROM (SELECT f FROM public.money_fingerprint(_seed, true) f) $$;

-- Wie oft die vollständige Abgleichsprobe je Dorf läuft. Sie liest alle Geldzeilen des Dorfes und gehört deshalb nicht in
-- jede Buchung (Messung: docs/variante-c-schattenbetrieb.md). Zwischen zwei Proben bleibt ein Schreiben an den Triggern
-- vorbei unbemerkt – im Schattenbetrieb folgenlos; vor einer Umschaltung der Lesewege ist der Wert neu zu entscheiden.
CREATE FUNCTION public.money_check_interval() RETURNS interval LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$ SELECT interval '1 day' $$;

-- Dorf auf den aktuellen Stand bringen (unter gehaltener Dorfsperre): Konto anlegen bzw. Altbestand übernehmen,
-- abgeleitete Ereignisse bis jetzt abgleichen, Projektion ab der frühesten Änderung.
CREATE FUNCTION public.money_settle(_seed uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE imp timestamptz; b integer;
BEGIN
  PERFORM public.money_lock(_seed);
  IF NOT EXISTS (SELECT 1 FROM public.seeds s WHERE s.id = _seed AND s.user_id IS NOT NULL) THEN RETURN NULL; END IF;
  SELECT a.imported_at INTO imp FROM public.village_accounts a WHERE a.seed_id = _seed;
  IF imp IS NULL THEN PERFORM public.money_import(_seed);
  ELSE
    -- höchstens einmal je money_check_interval(): vollständige Abgleichsprobe und Eröffnungswert gegen den Altbestand
    UPDATE public.village_accounts SET checked_at = now() WHERE seed_id = _seed AND (checked_at IS NULL OR checked_at <= now() - public.money_check_interval());
    IF FOUND THEN
      IF NOT public.money_in_step(_seed) THEN PERFORM public.money_import(_seed);
      ELSE UPDATE public.village_accounts SET opening_dirty = true WHERE seed_id = _seed; END IF;
    END IF;
    PERFORM public.money_project(_seed, public.money_sync_derived(_seed));
  END IF;
  SELECT a.balance INTO b FROM public.village_accounts a WHERE a.seed_id = _seed;
  RETURN b;
END $$;

-- ---------------------------------------------------------------------------------------------------------------------
-- TEIL 5 – Trigger auf den Fachtabellen
-- ---------------------------------------------------------------------------------------------------------------------
-- VOR der Zeile (Name a_… = feuert vor jedem Wächter): Dorfsperre(n) in fester Reihenfolge, dann Dorf abgleichen, damit
-- der Wächter einen aktuellen Kontostand liest. Ersetzt tax_spend_lock und sperrt jetzt auch die Einnahmewege.
CREATE OR REPLACE FUNCTION public.tax_spend_lock() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE j jsonb; ids uuid[] := '{}'; s uuid;
BEGIN
  FOREACH j IN ARRAY ARRAY[CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END, CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END] LOOP
    IF j IS NULL THEN CONTINUE; END IF;
    ids := ids || CASE TG_TABLE_NAME
      WHEN 'gifts' THEN ARRAY[(j->>'from_seed')::uuid, (j->>'to_seed')::uuid]
      WHEN 'referrals' THEN ARRAY[(j->>'referrer_seed')::uuid, (j->>'referee_seed')::uuid]
      WHEN 'village_visits' THEN ARRAY[(j->>'visitor_seed')::uuid]
      ELSE ARRAY[(j->>'seed_id')::uuid] END;
  END LOOP;
  FOR s IN SELECT DISTINCT u FROM unnest(ids) u WHERE u IS NOT NULL ORDER BY u LOOP      -- feste Reihenfolge: kleinere ID zuerst
    PERFORM 1 FROM public.seeds WHERE id = s FOR NO KEY UPDATE;
  END LOOP;
  FOR s IN SELECT DISTINCT u FROM unnest(ids) u WHERE u IS NOT NULL ORDER BY u LOOP
    PERFORM public.money_settle(s);
  END LOOP;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;
REVOKE ALL ON FUNCTION public.tax_spend_lock() FROM PUBLIC, anon, authenticated;

-- NACH der Zeile: die Geldereignisse der Zeile auf Soll bringen und neu projizieren.
CREATE FUNCTION public.money_book() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE o jsonb := CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END; nw jsonb := CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END;
  x record; h timestamptz; hits jsonb := '{}'; k text;
BEGIN
  -- Ereignisse, die es nach der Änderung nicht mehr gibt
  FOR x IN SELECT m.seed, m.key FROM public.money_rows(TG_TABLE_NAME, o) m
            WHERE NOT EXISTS (SELECT 1 FROM public.money_rows(TG_TABLE_NAME, nw) w WHERE w.seed = m.seed AND w.key = m.key) LOOP
    IF EXISTS (SELECT 1 FROM public.village_accounts a WHERE a.seed_id = x.seed) THEN
      h := public.money_void(x.seed, x.key, lower(TG_OP));
      IF h IS NOT NULL THEN hits := hits || jsonb_build_object(x.seed::text, least(h, (hits->>x.seed::text)::timestamptz)); END IF;
    END IF;
  END LOOP;
  FOR x IN SELECT * FROM public.money_rows(TG_TABLE_NAME, nw) LOOP
    h := public.money_put(x.seed, x.key, x.kind, x.at, x.rank, x.amount);
    IF h IS NOT NULL THEN hits := hits || jsonb_build_object(x.seed::text, least(h, (hits->>x.seed::text)::timestamptz)); END IF;
  END LOOP;
  -- eine Zeile vor dem festen Beginn ändert den Eröffnungswert
  FOR x IN SELECT DISTINCT u AS seed FROM (SELECT public.money_early(TG_TABLE_NAME, o) u UNION SELECT public.money_early(TG_TABLE_NAME, nw)) q
            WHERE EXISTS (SELECT 1 FROM public.village_accounts a WHERE a.seed_id = q.u) LOOP
    UPDATE public.village_accounts SET opening_dirty = true WHERE seed_id = x.seed;
    h := public.money_sync_derived(x.seed);
    IF h IS NOT NULL THEN hits := hits || jsonb_build_object(x.seed::text, least(h, (hits->>x.seed::text)::timestamptz)); END IF;
  END LOOP;
  -- Ein Gebäudekauf, der nicht "jetzt" datiert ist oder geändert/gelöscht wird, kann Mitgiften und Überfälle der
  -- Vergangenheit ändern (Wache, Versorgungsbauten, Wohlstand). Reine Geldzeilen (ankauf:…, …:k…, …:r…, stift:…) nicht.
  IF TG_TABLE_NAME = 'purchases' AND position(':' in coalesce(nw, o)->>'item') = 0
     AND (TG_OP <> 'INSERT' OR (nw->>'created_at')::timestamptz < now()) THEN
    k := coalesce(nw, o)->>'seed_id';
    IF EXISTS (SELECT 1 FROM public.village_accounts a WHERE a.seed_id = k::uuid) THEN
      UPDATE public.village_accounts SET derived_next = NULL, derived_through = NULL WHERE seed_id = k::uuid;
      h := public.money_sync_derived(k::uuid);
      IF h IS NOT NULL THEN hits := hits || jsonb_build_object(k, least(h, (hits->>k)::timestamptz)); END IF;
    END IF;
  END IF;
  FOR k IN SELECT jsonb_object_keys(hits) ORDER BY 1 LOOP PERFORM public.money_project(k::uuid, (hits->>k)::timestamptz); END LOOP;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.money_book() FROM PUBLIC, anon, authenticated;

DO $do$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['purchases','encounters','twin_works','building_moves','gifts','quest_claims','market_sales','referrals',
                           'village_visits','wonder_finds','princely_tasks','tax_receipts'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS a_tax_spend_lock ON public.%I', t);
    EXECUTE format('CREATE TRIGGER a_tax_spend_lock BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.tax_spend_lock()', t);
    EXECUTE format('CREATE TRIGGER zz_money_book AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.money_book()', t);
  END LOOP;
END $do$;

-- Die sieben übrigen Funktionen, die die Dorfzeile mit FOR UPDATE sperren, auf FOR NO KEY UPDATE umstellen. Jede ist mit
-- Signatur, dem genauen Wortlaut ihrer Sperranweisung und dem Fingerabdruck ihres bisherigen Rumpfs (md5 von prosrc auf
-- main a7aecfd) benannt. Die Migration bricht ab, wenn
--   • eine der sieben fehlt oder ihr Rumpf vom erwarteten abweicht (Schema-Drift),
--   • die Sperranweisung nicht genau einmal vorkommt,
--   • die neue Definition nicht exakt der alten mit dieser einen Ersetzung entspricht,
--   • danach noch irgendeine Funktion in public die Dorfzeile mit FOR UPDATE sperrt.
-- Alles andere an den Funktionen (Eigentümer, Rechte, SECURITY DEFINER, search_path, übrige Sperren) bleibt unberührt.
DO $do$
DECLARE f record; oid_ oid; d text; d2 text; left_ text;
BEGIN
  FOR f IN SELECT * FROM (VALUES
      ('public.resource_ledger_guard()',                       'fd66c311bbd9f70674b122c090008e33', 'PERFORM 1 FROM public.seeds WHERE id = NEW.seed_id FOR UPDATE;'),
      ('public.ratsbuch_refresh_at(uuid,date)',                '7d453119522e934371a8253f9ee45fa3', 'SELECT s.created_at INTO c0 FROM public.seeds s WHERE s.id = _seed FOR UPDATE;'),
      ('public.civic_open(uuid,text,integer)',                 '578a8c3f58d1f914ab98002db19b13e3', 'SELECT s.created_at, s.realm, s.user_id INTO c0, rlm, owner FROM public.seeds s WHERE s.id = _seed FOR UPDATE;'),
      ('public.resource_refresh_try(uuid,date)',               'e6b3324e0b6746f2fa4efddeec531c21', 'SELECT s.created_at, s.realm, s.user_id INTO c0, rlm, owner FROM public.seeds s WHERE s.id = _seed FOR UPDATE;'),
      ('public.civic_raise_budget_v2(uuid,text,integer,integer)', '04191060f2bef7d7ba66a4661c2675a6', 'SELECT s.created_at, s.user_id INTO c0, owner FROM public.seeds s WHERE s.id = _seed FOR UPDATE;'),
      ('public.stift_enter(uuid,text,integer)',                '912c519e1094c2d610cbfd2ab449e93c', 'SELECT s.created_at, s.realm, s.user_id INTO c0, rlm, owner FROM public.seeds s WHERE s.id = _seed FOR UPDATE;'),
      ('public.civic_place(uuid,text)',                        'bdf47696f9ac35e9d6159d36668c0b4a', 'SELECT s.user_id INTO owner FROM public.seeds s WHERE s.id = _seed FOR UPDATE;')
    ) AS v(sig, body_md5, stmt) LOOP
    oid_ := to_regprocedure(f.sig);
    IF oid_ IS NULL THEN RAISE EXCEPTION 'Variante C (0188) Sperrumstellung: Funktion % fehlt', f.sig; END IF;
    IF (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = oid_) <> f.body_md5 THEN
      RAISE EXCEPTION 'Variante C (0188) Sperrumstellung: % hat nicht den erwarteten Rumpf (md5 %, erwartet %) – Definition weicht vom Repository ab',
        f.sig, (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = oid_), f.body_md5; END IF;
    d := pg_get_functiondef(oid_);
    IF (length(d) - length(replace(d, f.stmt, ''))) / length(f.stmt) <> 1 THEN
      RAISE EXCEPTION 'Variante C (0188) Sperrumstellung: Sperranweisung in % nicht genau einmal gefunden', f.sig; END IF;
    d2 := replace(d, f.stmt, replace(f.stmt, 'FOR UPDATE;', 'FOR NO KEY UPDATE;'));
    EXECUTE d2;
    IF pg_get_functiondef(oid_) <> d2 THEN RAISE EXCEPTION 'Variante C (0188) Sperrumstellung: % wurde nicht wie erwartet neu angelegt', f.sig; END IF;
  END LOOP;
  SELECT string_agg(p.oid::regprocedure::text, ', ') INTO left_ FROM pg_proc p JOIN pg_namespace ns ON ns.oid = p.pronamespace
   WHERE ns.nspname = 'public' AND p.prosrc ~* 'seeds[^;]*FOR UPDATE';
  IF left_ IS NOT NULL THEN RAISE EXCEPTION 'Variante C (0188) Sperrumstellung: diese Funktionen sperren die Dorfzeile weiter mit FOR UPDATE: %', left_; END IF;
END $do$;

-- ---------------------------------------------------------------------------------------------------------------------
-- TEIL 6 – Lesefunktionen
-- ---------------------------------------------------------------------------------------------------------------------
-- Stand des Kassengangs zu einem Zeitpunkt (wie village_balance_walk(seed, since, t)).
CREATE FUNCTION public.money_balance_at(_seed uuid, _t timestamptz) RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT CASE WHEN _t < public.money_since() THEN public.village_balance_legacy(_seed, _t)   -- vor dem festen Beginn rechnet weiter der Altbestand
    ELSE greatest(0, coalesce((SELECT e.balance_after FROM public.village_money_events e
      WHERE e.seed_id = _seed AND e.voided_at IS NULL AND e.occurred_at <= _t
      ORDER BY e.occurred_at DESC, e.rank DESC, e.event_key DESC LIMIT 1), 0)) END $$;

-- Frei verfügbares Guthaben: Kontostand abzüglich Reservierungen.
CREATE FUNCTION public.money_available(_seed uuid) RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT greatest(0, a.balance - a.reserved) FROM public.village_accounts a WHERE a.seed_id = _seed $$;

-- Nachfolger von civic_cash_from: das Geld, das bei _t in der Truhe lag, an keinem späteren Zeitpunkt unterschritten
-- wurde und heute noch frei ist. Das Minimum läuft über ALLE späteren Stände (Suffix-Minimum), nicht nur über
-- Anfang und Ende. Voraussetzung: money_settle(_seed) lief in dieser Transaktion (macht der Sperr-Trigger bzw. der Aufrufer).
CREATE FUNCTION public.civic_cash_from_v2(_seed uuid, _t timestamptz) RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT greatest(0, least(
      (SELECT a.balance FROM public.village_accounts a WHERE a.seed_id = _seed),
      public.money_balance_at(_seed, _t),
      (SELECT min(e.balance_after) FROM public.village_money_events e WHERE e.seed_id = _seed AND e.voided_at IS NULL AND e.occurred_at > _t)
    ) - coalesce((SELECT a.reserved FROM public.village_accounts a WHERE a.seed_id = _seed), 0)) $$;

-- Prüfwerkzeug: rechnet die Projektion unabhängig aus den Eingangsdaten nach und vergleicht mit dem Gespeicherten
-- und mit dem bisherigen Kassengang. Leeres Ergebnis = alles stimmt.
CREATE FUNCTION public.money_verify(_seed uuid) RETURNS TABLE (problem text, detail text) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE bal integer := 0; e record; c2 timestamptz; c3 timestamptz; c4 timestamptz; cap integer; nt integer; a record; old integer;
BEGIN
  SELECT min(created_at) FILTER (WHERE item = 'chest2'), min(created_at) FILTER (WHERE item = 'chest3'), min(created_at) FILTER (WHERE item = 'chest4')
    INTO c2, c3, c4 FROM public.purchases WHERE seed_id = _seed;
  FOR e IN SELECT * FROM public.village_money_events v WHERE v.seed_id = _seed AND v.voided_at IS NULL ORDER BY v.occurred_at, v.rank, v.event_key LOOP
    IF e.rank = -1 THEN nt := e.amount - bal; ELSIF e.rank = 4 THEN nt := greatest(0, bal - e.amount) - bal;
    ELSIF e.amount > 0 THEN cap := CASE WHEN c4 <= e.occurred_at THEN 25000 WHEN c3 <= e.occurred_at THEN 10000 WHEN c2 <= e.occurred_at THEN 4000 ELSE 1200 END;
      nt := least(e.amount, greatest(0, cap - bal)); ELSE nt := e.amount; END IF;
    bal := bal + nt;
    IF e.net IS DISTINCT FROM nt OR e.balance_after IS DISTINCT FROM bal THEN
      problem := 'projection'; detail := format('%s at %s: stored %s/%s, expected %s/%s', e.event_key, e.occurred_at, e.net, e.balance_after, nt, bal); RETURN NEXT; END IF;
  END LOOP;
  SELECT * INTO a FROM public.village_accounts WHERE seed_id = _seed;
  IF a.raw_balance IS DISTINCT FROM bal OR a.balance IS DISTINCT FROM greatest(0, bal) THEN problem := 'account'; detail := format('account %s/%s, events %s', a.balance, a.raw_balance, bal); RETURN NEXT; END IF;
  IF a.reserved IS DISTINCT FROM coalesce((SELECT sum(r.amount)::integer FROM public.village_reservations r WHERE r.seed_id = _seed AND r.released_at IS NULL), 0) THEN
    problem := 'reserved'; detail := format('account says %s', a.reserved); RETURN NEXT; END IF;
  IF NOT public.money_in_step(_seed) THEN problem := 'sources'; detail := 'Fachtabellen und Ereignisse stimmen nicht überein (money_in_step)'; RETURN NEXT; END IF;
  IF NOT a.opening_dirty AND (a.derived_through = now() OR now() < a.derived_next) THEN   -- Konto ist auf dem Stand von jetzt
    old := public.village_balance_walk(_seed, public.money_since(), now());   -- der bisherige Kassengang, unabhängig von einer späteren Umschaltung
    IF old IS DISTINCT FROM a.balance THEN problem := 'legacy'; detail := format('village_balance %s, account %s', old, a.balance); RETURN NEXT; END IF;
  END IF;
END $$;

-- ---------------------------------------------------------------------------------------------------------------------
-- TEIL 7 – Reservierungen (Mechanik; ob und wofür reserviert wird, ist eine offene Produktentscheidung)
-- ---------------------------------------------------------------------------------------------------------------------
CREATE FUNCTION public.money_reserve(_seed uuid, _amount integer, _purpose text, _ref text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  PERFORM public.money_settle(_seed);
  IF EXISTS (SELECT 1 FROM public.village_reservations r WHERE r.seed_id = _seed AND r.purpose = _purpose AND r.ref = _ref) THEN RETURN false; END IF;  -- Wiederholung
  IF _amount IS NULL OR _amount <= 0 THEN RAISE EXCEPTION 'bad amount'; END IF;
  IF public.money_available(_seed) < _amount THEN RAISE EXCEPTION 'not enough money'; END IF;
  INSERT INTO public.village_reservations (seed_id, amount, purpose, ref) VALUES (_seed, _amount, _purpose, _ref);
  UPDATE public.village_accounts SET reserved = reserved + _amount WHERE seed_id = _seed;
  RETURN true;
END $$;
CREATE FUNCTION public.money_release(_seed uuid, _purpose text, _ref text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE amt integer;
BEGIN
  PERFORM public.money_lock(_seed);
  UPDATE public.village_reservations SET released_at = now() WHERE seed_id = _seed AND purpose = _purpose AND ref = _ref AND released_at IS NULL RETURNING amount INTO amt;
  IF amt IS NULL THEN RETURN false; END IF;
  UPDATE public.village_accounts SET reserved = reserved - amt WHERE seed_id = _seed;
  RETURN true;
END $$;

-- ---------------------------------------------------------------------------------------------------------------------
-- TEIL 8 – Rechte: nichts davon ist für Clients aufrufbar. Fachfunktionen (Geschenk, Markt) kämen später als eigene,
-- einzeln freigegebene RPCs mit eigener Besitzprüfung (auth.uid() gegen seeds.user_id).
-- ---------------------------------------------------------------------------------------------------------------------
DO $do$
DECLARE f record;
BEGIN
  FOR f IN SELECT p.oid::regprocedure AS sig FROM pg_proc p JOIN pg_namespace ns ON ns.oid = p.pronamespace
            WHERE ns.nspname = 'public' AND (p.proname LIKE 'money\_%' OR p.proname IN ('civic_cash_from_v2', 'village_money_events_keep')) LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f.sig);
  END LOOP;
END $do$;
