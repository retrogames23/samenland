-- Rücknahme von 0229. KEINE Migration und nicht freigegeben: Als Vorlage für eine eigene Migration, nur auf ausdrückliche Freigabe von
-- Stephan. Entfernt genau die fünf Objekte aus 0229 und ändert keine Zeile. Der Schutz im Spielcode (mark-field.ts) bleibt davon unberührt.
DO $samenland_0229_ruecknahme$
BEGIN
  PERFORM set_config('lock_timeout', '5s', true);
  DROP TRIGGER mark_guard ON public.purchases;
  DROP TRIGGER mark_guard ON public.building_moves;
  DROP TRIGGER mark_guard ON public.plantings;
  DROP FUNCTION public.mark_guard();
  DROP FUNCTION public.mark_blocked(text, integer, integer);
END $samenland_0229_ruecknahme$;
