-- Steingrube umsetzen, Migration 0188 – 02 NACHHER-Prüfung. NUR LESEND.
-- Ausführen unmittelbar NACH dem Einspielen von 0188. Jede Zeile der Art "pruefung" muss ok = true zeigen.
BEGIN TRANSACTION READ ONLY;

SELECT 'identitaet' AS art, current_database() AS datenbank,
       (SELECT d.oid FROM pg_database d WHERE d.datname = current_database()) AS datenbank_oid,
       current_setting('server_version') AS version, now() AS zeit,
       (SELECT max(id) FROM drizzle.__drizzle_migrations) AS hoechste_live_id;

SELECT 'pruefung' AS art, p.pruefung, p.ok, p.befund FROM (
  SELECT '0188 steht im Journal (Hash der Datei im Branch)' AS pruefung, EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash = 'ba156e20d79a4c7bece0bc26b151dead413bd8cda94e430b770310d7e41b5614') AS ok, '-' AS befund
  UNION ALL
  SELECT 'die Steingrube kostet beim Umsetzen 50 Mark', public.move_price('steingrube') = 50, coalesce(public.move_price('steingrube')::text, 'kein Preis')
  UNION ALL
  SELECT 'die übrigen Umsetzpreise sind unverändert (20 / 50 / 100 / 150, sonst kein Preis)',
         public.move_price('herbs') = 20 AND public.move_price('woodcamp') = 20 AND public.move_price('backhaus') = 50 AND public.move_price('smokehouse') = 50
           AND public.move_price('school') = 100 AND public.move_price('saltquay') = 100 AND public.move_price('belfry1') = 150 AND public.move_price('lighthouse1') = 150
           AND public.move_price('belfry2') IS NULL AND public.move_price('rank2') IS NULL AND public.move_price('spital1') IS NULL,
         '-'
  UNION ALL
  SELECT 'Eigenschaften der Funktion unverändert: sql, IMMUTABLE, search_path public',
         (SELECT l.lanname = 'sql' AND f.provolatile = 'i' AND f.proconfig = ARRAY['search_path=public'] AND NOT f.prosecdef
            FROM pg_proc f JOIN pg_language l ON l.oid = f.prolang WHERE f.oid = 'public.move_price(text)'::regprocedure), '-'
) p;

ROLLBACK;
