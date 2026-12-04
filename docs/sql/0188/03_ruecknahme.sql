-- Variante C, Migration 0188 (Schattenbetrieb) – 03 RÜCKNAHME. SCHREIBT. Nur auf ausdrückliche Anweisung von Stephan.
--
-- Stellt den Zustand vor 0188 wieder her: entfernt Buchungs-Trigger, Tabellen und Funktionen der Variante C, setzt
-- tax_spend_lock auf die Fassung aus 0052 zurück (Trigger nur BEFORE INSERT auf den fünf Ausgabetabellen) und stellt die
-- Dorfsperre der sieben Funktionen wieder auf FOR UPDATE. Die Fachtabellen (purchases, gifts, …) werden nicht berührt;
-- verloren gehen nur die Schattendaten (village_accounts, village_money_events, village_reservations), die sich jederzeit
-- neu aufbauen lassen. Der Journal-Eintrag von 0188 bleibt stehen (wie bei den anderen Rücknahmen des Projekts).
-- Geprüft durch src/lib/variante-c.pg.test.ts ("Rücknahme"): danach gleicht jede Funktion, jeder Trigger und jede Tabelle
-- dem Schema ohne 0188.
BEGIN;

DO $do$
DECLARE t text;
BEGIN
  IF to_regclass('public.village_money_events') IS NULL THEN RAISE EXCEPTION 'Variante C (0188) ist in dieser Datenbank nicht eingespielt'; END IF;
  FOREACH t IN ARRAY ARRAY['purchases','encounters','twin_works','building_moves','gifts','quest_claims','market_sales','referrals',
                           'village_visits','wonder_finds','princely_tasks','tax_receipts'] LOOP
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

-- Dorfsperre der sieben Funktionen zurück auf FOR UPDATE (dieselben Anweisungen wie in 0188, umgekehrt)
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
    IF oid_ IS NULL THEN RAISE EXCEPTION 'Rücknahme 0188: Funktion % fehlt', f.sig; END IF;
    nku := replace(f.stmt, 'FOR UPDATE;', 'FOR NO KEY UPDATE;');
    d := pg_get_functiondef(oid_);
    IF (length(d) - length(replace(d, nku, ''))) / length(nku) <> 1 THEN RAISE EXCEPTION 'Rücknahme 0188: Sperranweisung in % nicht genau einmal gefunden', f.sig; END IF;
    EXECUTE replace(d, nku, f.stmt);
  END LOOP;
END $do$;

DROP TABLE public.village_reservations, public.village_money_events, public.village_accounts;
DO $do$
DECLARE f record;
BEGIN
  FOR f IN SELECT p.oid::regprocedure AS sig FROM pg_proc p JOIN pg_namespace ns ON ns.oid = p.pronamespace
            WHERE ns.nspname = 'public' AND (p.proname LIKE 'money\_%' OR p.proname IN ('civic_cash_from_v2', 'village_money_events_keep')) LOOP
    EXECUTE format('DROP FUNCTION %s', f.sig);
  END LOOP;
END $do$;

COMMIT;
