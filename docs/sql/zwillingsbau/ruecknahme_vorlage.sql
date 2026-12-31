-- ENTWURF, nicht eingereiht: nimmt docs/sql/zwillingsbau/migration_vorlage.sql zurück. Nur solange kein Platz vergeben ist, sonst Abbruch ohne
-- Änderung: Danach stünde eine bezahlte Hälfte ohne Platz da. Vorher muss der Spielcode ohne Stichtag veröffentlicht sein. Braucht eine eigene Freigabe.
DO $samenland_zwilling_weg$
DECLARE t text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('samenland-migration'));
  PERFORM set_config('lock_timeout', '5s', true);
  IF to_regclass('public.twin_sites') IS NULL THEN RAISE NOTICE 'Zwillingsbau: nicht eingespielt – nichts getan'; RETURN; END IF;
  LOCK TABLE public.twin_works, public.twin_sites IN ACCESS EXCLUSIVE MODE;
  IF EXISTS (SELECT 1 FROM public.twin_sites) OR EXISTS (SELECT 1 FROM public.twin_works) THEN
    RAISE EXCEPTION 'Zwillingsbau: Es gibt vergebene Plätze oder Zahlungen. Nichts geändert';
  END IF;
  FOREACH t IN ARRAY ARRAY['building_moves', 'civic_sites', 'plantings', 'purchases', 'ritter_sitze'] LOOP
    EXECUTE format('DROP TRIGGER twin_site_guard ON public.%I', t);
  END LOOP;
  DROP TRIGGER twin_site_required ON public.twin_works;
  DROP TRIGGER twin_site_founding ON public.seeds;
  DROP FUNCTION public.twin_work_pay(uuid, uuid, uuid, text, integer, integer, integer[], text, timestamptz);
  DROP FUNCTION public.twin_site_required();
  DROP FUNCTION public.twin_site_guard();
  DROP FUNCTION public.twin_site_founding();
  DROP FUNCTION public.twin_site_since(text);
  DROP TABLE public.twin_sites;
END
$samenland_zwilling_weg$;
