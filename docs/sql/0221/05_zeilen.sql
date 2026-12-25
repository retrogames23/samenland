-- Migration 0221 (FT4 E1) – 05 ZEILEN. NUR LESEND. Zählt, nennt kein Dorf.
-- Eigene Datei, weil sie als einzige Tabellenzeilen liest: erlaubt für supabase_read_only_user, nicht für sandbox_exec (0215).
-- Vor und nach dem Lauf erwartet: zeilen = 0, zulassungen = 0. Vor einer Rücknahme: zulassungen = 0.
BEGIN TRANSACTION READ ONLY;
SELECT count(*) AS zeilen, count(*) FILTER (WHERE t.beleg ? 'zuzug') AS zulassungen FROM public.versorgung_tage t;
ROLLBACK;
