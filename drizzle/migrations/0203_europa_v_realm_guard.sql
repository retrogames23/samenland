-- 0203 Europa V (Wagrien): Europa IV bekommt eine Nachfolgekarte, also wird dort – wie auf den anderen Karten mit
-- Nachfolger – das 61. Dorf abgelehnt. Spiegel im Code: REALM_FULL/REALM_NEXT (src/game/time.ts).
-- Test: src/game/new-islands.test.ts und src/lib/realm-full-guard.pg.test.ts. Prüfpaket (nur lesend): docs/sql/0202.
--
-- Wirkung: In public.realm_full_guard() wird die Liste der geschützten Karten um 'europe-4' ergänzt – genau diese eine
-- Stelle im bestehenden Funktionstext (Fassung 0136). Alles andere bleibt, wie es ist: die beiden geprüften Ausnahmen
-- für Europa I, die Admin-Ausnahme, die Grenze 60, SECURITY DEFINER, search_path, Eigentümer, Rechte und der Trigger.
-- Europa V ist die letzte Karte der Kette und wird nicht begrenzt.
-- Abbruch ohne jede Änderung (eine unteilbare Anweisung): Funktion fehlt oder ist mehrfach vorhanden · ihr Text enthält
--   weder die Liste aus 0136 noch die neue Liste genau einmal · nach dem Lauf steht die neue Liste nicht genau einmal im
--   Text · SECURITY DEFINER oder der Trigger seeds_realm_full sind danach nicht mehr wie vorher.
-- Erneutes Ausführen ändert nichts. Rücknahme: die Liste wieder ohne 'europe-4' setzen, mit eigener Freigabe.
DO $do$
DECLARE
  alt constant text := $l$NEW.realm IN ('europe','europe-2','europe-3','us-west','us-east','asia')$l$;
  neu constant text := $l$NEW.realm IN ('europe','europe-2','europe-3','europe-4','us-west','us-east','asia')$l$;
  f regprocedure; def text; n integer; sec_vorher boolean; trg_vorher "char";
  hat constant text := $l$'europe-4'$l$;
BEGIN
  -- 1) Ausgangszustand prüfen, bevor etwas geändert wird
  SELECT count(*) INTO n FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'realm_full_guard';
  IF n <> 1 THEN RAISE EXCEPTION '0203: realm_full_guard ist % mal vorhanden (erwartet: genau einmal) – nichts geändert', n; END IF;
  f := to_regprocedure('public.realm_full_guard()');
  IF f IS NULL THEN RAISE EXCEPTION '0203: public.realm_full_guard() fehlt – nichts geändert'; END IF;
  def := pg_get_functiondef(f);
  SELECT p.prosecdef INTO sec_vorher FROM pg_proc p WHERE p.oid = f;
  SELECT t.tgenabled INTO trg_vorher FROM pg_trigger t
   WHERE t.tgrelid = 'public.seeds'::regclass AND t.tgname = 'seeds_realm_full' AND t.tgfoid = f AND NOT t.tgisinternal;
  IF trg_vorher IS NULL THEN RAISE EXCEPTION '0203: Trigger seeds_realm_full fehlt – nichts geändert'; END IF;

  IF (length(def) - length(replace(def, neu, ''))) / length(neu) = 1 AND position(alt in def) = 0 THEN
    NULL; -- schon eingespielt: nichts zu tun
  ELSIF (length(def) - length(replace(def, alt, ''))) / length(alt) = 1 AND position(hat in def) = 0 THEN
    -- 2) genau die eine Stelle ersetzen
    EXECUTE replace(def, alt, neu);
    COMMENT ON FUNCTION public.realm_full_guard() IS 'Mirrors REALM_FULL/REALM_NEXT (time.ts): no new villages on a map with a successor from 60 on (europe-4 now leads on to europe-5, 0203); admins and the two verified FORCE_EUROPE accounts (europe only) exempt. Rollback: the list without europe-4.';
  ELSE
    RAISE EXCEPTION '0203: realm_full_guard hat nicht den Text aus 0136 (Liste der geschützten Karten nicht wie erwartet) – nichts geändert';
  END IF;

  -- 3) Nachprüfung in derselben Transaktion
  def := pg_get_functiondef(f);
  IF (length(def) - length(replace(def, neu, ''))) / length(neu) <> 1 OR position(alt in def) <> 0 THEN
    RAISE EXCEPTION '0203: die neue Liste steht danach nicht genau einmal im Funktionstext – alles zurückgenommen'; END IF;
  IF (SELECT p.prosecdef FROM pg_proc p WHERE p.oid = f) IS DISTINCT FROM sec_vorher THEN
    RAISE EXCEPTION '0203: SECURITY DEFINER hätte sich geändert – alles zurückgenommen'; END IF;
  IF (SELECT t.tgenabled FROM pg_trigger t WHERE t.tgrelid = 'public.seeds'::regclass AND t.tgname = 'seeds_realm_full' AND t.tgfoid = f AND NOT t.tgisinternal)
     IS DISTINCT FROM trg_vorher THEN
    RAISE EXCEPTION '0203: der Trigger seeds_realm_full hätte sich geändert – alles zurückgenommen'; END IF;
END $do$;
