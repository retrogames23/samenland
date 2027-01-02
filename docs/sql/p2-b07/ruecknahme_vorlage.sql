-- P2-B07 – Rücknahme auf den Stand davor (Rangprüfung bei jeder Rate). VORLAGE für eine eigene Migration mit eigener Freigabe. Bezahlte Raten bleiben.
DO $ruecknahme_p2_b07$
DECLARE
  rate_neu CONSTANT text := '  IF mstep = 1 THEN' || chr(10) || '    need_rank := CASE mkey';
  rate_alt CONSTANT text := '  IF mstep = 1 AND n = 1 THEN' || chr(10) || '    need_rank := CASE mkey';
  kauf_neu CONSTANT text := '  IF mkey IS NOT NULL AND mstep = 1 THEN' || chr(10) || '    need_rank := CASE mkey';
  kauf_alt CONSTANT text := '  IF mkey IS NOT NULL AND mstep = 1 AND public.monument_paid(NEW.seed_id, NEW.item) = 0 THEN' || chr(10) || '    need_rank := CASE mkey';
  rate CONSTANT oid := to_regprocedure('public.monument_deposit_price(uuid, text, integer)');
  kauf CONSTANT oid := to_regprocedure('public.purchase_guard()');
  r text; k text; rechte text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  SELECT prosrc INTO r FROM pg_proc WHERE oid = rate; SELECT prosrc INTO k FROM pg_proc WHERE oid = kauf;
  IF position(rate_neu in coalesce(r, '')) > 0 AND position(kauf_neu in coalesce(k, '')) > 0 THEN RAISE NOTICE 'P2-B07 Rücknahme: steht schon auf dem Stand davor – nichts getan'; RETURN; END IF;
  IF md5(replace(r, rate_alt, rate_neu)) IS DISTINCT FROM '9f0fa98467caa1353b2577ae0d8efb96' THEN RAISE EXCEPTION 'P2-B07 Rücknahme: monument_deposit_price fehlt oder weicht ab. Nichts geändert'; END IF;
  IF md5(replace(k, kauf_alt, kauf_neu)) IS DISTINCT FROM 'b881509d785080a8fe7fac9a8e130171' THEN RAISE EXCEPTION 'P2-B07 Rücknahme: purchase_guard fehlt oder weicht ab. Nichts geändert'; END IF;
  SELECT string_agg(concat_ws('|', proname, proowner, prosecdef, proconfig::text, proacl::text), chr(10) ORDER BY proname) INTO rechte FROM pg_proc WHERE oid IN (rate, kauf);
  EXECUTE replace(pg_get_functiondef(rate), rate_alt, rate_neu);
  EXECUTE replace(pg_get_functiondef(kauf), kauf_alt, kauf_neu);
  IF (SELECT prosrc FROM pg_proc WHERE oid = rate) IS DISTINCT FROM replace(r, rate_alt, rate_neu) OR replace(r, rate_alt, rate_neu) = r
     OR (SELECT prosrc FROM pg_proc WHERE oid = kauf) IS DISTINCT FROM replace(k, kauf_alt, kauf_neu) OR replace(k, kauf_alt, kauf_neu) = k
     OR (SELECT string_agg(concat_ws('|', proname, proowner, prosecdef, proconfig::text, proacl::text), chr(10) ORDER BY proname) FROM pg_proc WHERE oid IN (rate, kauf)) IS DISTINCT FROM rechte
  THEN RAISE EXCEPTION 'P2-B07 Rücknahme: Nachprüfung fehlgeschlagen. Nichts geändert'; END IF;
END $ruecknahme_p2_b07$;
