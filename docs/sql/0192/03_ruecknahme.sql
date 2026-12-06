-- Variante C, Migration 0192 (Schattenbetrieb) – 03 RÜCKNAHME. SCHREIBT. Nur auf ausdrückliche Anweisung von Stephan.
--
-- EINE Anweisung (wie die Migrationen seit 0188): unteilbar, auch ohne umgebende Transaktion. Stellt den Zustand vor
-- 0192 wieder her: entfernt Sperr-, Buchungs- und Anweisungs-Trigger der Variante C, die zwei Schattentabellen und alle
-- Funktionen der Variante C, setzt tax_spend_lock auf die Fassung aus 0052 zurück (Trigger nur BEFORE INSERT auf den
-- fünf Ausgabetabellen) und stellt die Dorfsperre der sieben Funktionen wieder auf FOR UPDATE.
-- NICHT berührt: 0191 (Aufgabe-Sperre: abandon_village und purge_user_data behalten ihre gemeinsame Sperre), die
-- Fachtabellen (purchases, gifts, tax_receipts, …) und alles aus 0188 und 0189 – Straßenarchiv
-- (road_archive), Weltstand-Marke, economy_sync_state (strict_since bleibt, wie es ist), tax_receipts_sync_guard,
-- tax_receipts_book, die Hochzeitsbuchungswege, Quarantänen, integrity_events, Prüflauf-Tabellen.
-- Verloren gehen nur die Schattendaten (village_accounts, village_money_events); sie lassen sich jederzeit neu aufbauen.
--
-- WIEDERHOLBAR: ein zweiter Lauf – oder ein Lauf in einer Datenbank, in der 0192 nie eingespielt war – ändert nichts.
-- Deshalb taugt diese Datei UNVERÄNDERT als Folgemigration (eine Anweisung, keine Trennmarke).
--
-- JOURNAL: Dieses Skript fasst drizzle.__drizzle_migrations NICHT an. Der Eintrag von 0192 bleibt stehen und darf nicht
-- gelöscht werden: drizzle vergleicht nur den JÜNGSTEN Eintrag mit dem `when` der Dateien; ist 0192 der jüngste und wird
-- gelöscht, spielt der nächste Migrationslauf 0192 stillschweigend wieder ein. Der vollständige, umkehrbare Weg steht in
-- docs/variante-c-schattenbetrieb.md, Abschnitt 6.
-- Geprüft durch src/lib/variante-c.pg.test.ts (S4, S6): danach gleicht jede Funktion, jeder Trigger und jede Tabelle
-- dem Schema ohne 0192, die Zustandsprüfung von 0189 meldet weiter 32 von 32, Archiv und Schalter sind unverändert;
-- zweiter Lauf und Lauf ohne 0192 ändern nichts; 0192 lässt sich danach erneut einspielen.
DO $samenland_0192_ruecknahme$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  EXECUTE $samenland_0192_ruecktext$
DO $do$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['purchases','encounters','twin_works','building_moves','gifts','quest_claims','market_sales','referrals',
                           'village_visits','wonder_finds','princely_tasks','tax_receipts'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS zz_money_flush ON public.%I', t);
    EXECUTE format('DROP TRIGGER IF EXISTS zz_money_book ON public.%I', t);
    EXECUTE format('DROP TRIGGER IF EXISTS a_tax_spend_lock ON public.%I', t);
  END LOOP;
END $do$;

CREATE OR REPLACE FUNCTION public.tax_spend_lock() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE sid uuid; BEGIN
 sid:=CASE WHEN TG_TABLE_NAME='gifts' THEN (to_jsonb(NEW)->>'from_seed')::uuid ELSE (to_jsonb(NEW)->>'seed_id')::uuid END;
 PERFORM 1 FROM public.seeds WHERE id=sid FOR UPDATE;
 RETURN NEW;
END $$;
CREATE TRIGGER a_tax_spend_lock BEFORE INSERT ON public.purchases FOR EACH ROW EXECUTE FUNCTION public.tax_spend_lock();
CREATE TRIGGER a_tax_spend_lock BEFORE INSERT ON public.encounters FOR EACH ROW EXECUTE FUNCTION public.tax_spend_lock();
CREATE TRIGGER a_tax_spend_lock BEFORE INSERT ON public.gifts FOR EACH ROW EXECUTE FUNCTION public.tax_spend_lock();
CREATE TRIGGER a_tax_spend_lock BEFORE INSERT ON public.twin_works FOR EACH ROW EXECUTE FUNCTION public.tax_spend_lock();
CREATE TRIGGER a_tax_spend_lock BEFORE INSERT ON public.building_moves FOR EACH ROW EXECUTE FUNCTION public.tax_spend_lock();

-- Dorfsperre der sieben Funktionen zurück auf FOR UPDATE (dieselben Anweisungen wie in 0192, umgekehrt)
DO $do$
DECLARE f record; oid_ oid; d text; nku text;
BEGIN
  FOR f IN SELECT * FROM (VALUES
      ('public.resource_ledger_guard()',                          'PERFORM 1 FROM public.seeds WHERE id = NEW.seed_id FOR UPDATE;'),
      ('public.ratsbuch_refresh_at(uuid,date)',                   'SELECT s.created_at INTO c0 FROM public.seeds s WHERE s.id = _seed FOR UPDATE;'),
      ('public.civic_open(uuid,text,integer)',                    'SELECT s.created_at, s.realm, s.user_id INTO c0, rlm, owner FROM public.seeds s WHERE s.id = _seed FOR UPDATE;'),
      ('public.resource_refresh_try(uuid,date)',                  'SELECT s.created_at, s.realm, s.user_id INTO c0, rlm, owner FROM public.seeds s WHERE s.id = _seed FOR UPDATE;'),
      ('public.civic_raise_budget_v2(uuid,text,integer,integer)', 'SELECT s.created_at, s.user_id INTO c0, owner FROM public.seeds s WHERE s.id = _seed FOR UPDATE;'),
      ('public.stift_enter(uuid,text,integer)',                   'SELECT s.created_at, s.realm, s.user_id INTO c0, rlm, owner FROM public.seeds s WHERE s.id = _seed FOR UPDATE;'),
      ('public.civic_place(uuid,text)',                           'SELECT s.user_id INTO owner FROM public.seeds s WHERE s.id = _seed FOR UPDATE;')
    ) AS v(sig, stmt) LOOP
    oid_ := to_regprocedure(f.sig);
    IF oid_ IS NULL THEN RAISE EXCEPTION 'Rücknahme 0192: Funktion % fehlt', f.sig; END IF;
    nku := replace(f.stmt, 'FOR UPDATE;', 'FOR NO KEY UPDATE;');
    d := pg_get_functiondef(oid_);
    -- schon zurückgestellt (oder 0192 nie eingespielt): die alte Anweisung steht genau einmal da, die neue nicht
    IF position(nku in d) = 0 AND (length(d) - length(replace(d, f.stmt, ''))) / length(f.stmt) = 1 THEN CONTINUE; END IF;
    IF (length(d) - length(replace(d, nku, ''))) / length(nku) <> 1 THEN RAISE EXCEPTION 'Rücknahme 0192: Sperranweisung in % nicht genau einmal gefunden', f.sig; END IF;
    EXECUTE replace(d, nku, f.stmt);
  END LOOP;
END $do$;

DROP TABLE IF EXISTS public.village_money_events, public.village_accounts;
DO $do$
DECLARE f record;
BEGIN
  FOR f IN SELECT p.oid::regprocedure AS sig FROM pg_proc p JOIN pg_namespace ns ON ns.oid = p.pronamespace
            WHERE ns.nspname = 'public' AND (p.proname LIKE 'money\_%' OR p.proname IN ('civic_cash_from_v2', 'village_money_events_keep')) LOOP
    EXECUTE format('DROP FUNCTION %s', f.sig);
  END LOOP;
END $do$;
$samenland_0192_ruecktext$;
END $samenland_0192_ruecknahme$;
