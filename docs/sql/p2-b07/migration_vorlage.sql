-- P2-B07 (beschlossen 10.12.2026, bestätigt 14.12. und 27.12.2026; docs/p2-b07-rangpruefung.md): Der Rang für die erste Stufe eines Monuments
-- wird nur bei der ersten Rate geprüft. VORLAGE, nicht im Journal und NICHT eingespielt. Sie wird erst nach dem Nahrungslauf (0237, 0238, früher 0227, 0228) und
-- nur mit Stephans Freigabe zur Migration NNNN_p2_b07_rangpruefung.sql (nächste freie Nummer, späteres `when`).
-- EINE Anweisung (ein DO-Block). Zwei Stellen: die Ratenprüfung und der Kauf der Stufenzeile nach begonnener Ratenzahlung. Ohne Raten gekaufte
-- erste Stufen prüfen den Rang wie bisher. Kein Preis, kein Datensatz, kein Recht ändert sich.
-- Zustände: davor -> ersetzt; danach -> nichts getan, Hinweis; alles andere -> Abbruch ohne Änderung. Rücknahme: ruecknahme_vorlage.sql.
-- Test: src/lib/p2-b07.pg.test.ts. Diese Datei NICHT teilen, keine Trennmarke einfügen.
DO $samenland_p2_b07$
DECLARE
  rate_alt CONSTANT text := '  IF mstep = 1 THEN' || chr(10) || '    need_rank := CASE mkey';
  rate_neu CONSTANT text := '  IF mstep = 1 AND n = 1 THEN' || chr(10) || '    need_rank := CASE mkey';
  kauf_alt CONSTANT text := '  IF mkey IS NOT NULL AND mstep = 1 THEN' || chr(10) || '    need_rank := CASE mkey';
  kauf_neu CONSTANT text := '  IF mkey IS NOT NULL AND mstep = 1 AND public.monument_paid(NEW.seed_id, NEW.item) = 0 THEN' || chr(10) || '    need_rank := CASE mkey';
  rate CONSTANT oid := to_regprocedure('public.monument_deposit_price(uuid, text, integer)');
  kauf CONSTANT oid := to_regprocedure('public.purchase_guard()');
  r text; k text; rechte text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  SELECT prosrc INTO r FROM pg_proc WHERE oid = rate; SELECT prosrc INTO k FROM pg_proc WHERE oid = kauf;
  IF position(rate_neu in coalesce(r, '')) > 0 AND position(kauf_neu in coalesce(k, '')) > 0 THEN RAISE NOTICE 'P2-B07: bereits eingespielt – nichts getan'; RETURN; END IF;
  IF md5(r) IS DISTINCT FROM '9f0fa98467caa1353b2577ae0d8efb96' THEN RAISE EXCEPTION 'P2-B07: monument_deposit_price fehlt oder weicht ab. Nichts geändert'; END IF;
  IF md5(k) IS DISTINCT FROM 'b881509d785080a8fe7fac9a8e130171' THEN RAISE EXCEPTION 'P2-B07: purchase_guard fehlt oder weicht ab. Nichts geändert'; END IF;
  SELECT string_agg(concat_ws('|', proname, proowner, prosecdef, proconfig::text, proacl::text), chr(10) ORDER BY proname) INTO rechte FROM pg_proc WHERE oid IN (rate, kauf);
  EXECUTE replace(pg_get_functiondef(rate), rate_alt, rate_neu);
  EXECUTE replace(pg_get_functiondef(kauf), kauf_alt, kauf_neu);
  IF (SELECT prosrc FROM pg_proc WHERE oid = rate) IS DISTINCT FROM replace(r, rate_alt, rate_neu) OR replace(r, rate_alt, rate_neu) = r
     OR (SELECT prosrc FROM pg_proc WHERE oid = kauf) IS DISTINCT FROM replace(k, kauf_alt, kauf_neu) OR replace(k, kauf_alt, kauf_neu) = k
     OR (SELECT string_agg(concat_ws('|', proname, proowner, prosecdef, proconfig::text, proacl::text), chr(10) ORDER BY proname) FROM pg_proc WHERE oid IN (rate, kauf)) IS DISTINCT FROM rechte
  THEN RAISE EXCEPTION 'P2-B07: Nachprüfung fehlgeschlagen. Nichts geändert'; END IF;
END $samenland_p2_b07$;
