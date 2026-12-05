-- Steingrube umsetzen, Migration 0188 – 01 VORHER-Prüfung. NUR LESEND.
-- Ausführen unmittelbar VOR dem Einspielen von 0188. Jede Zeile der Art "pruefung" muss ok = true zeigen.
-- Bei ok = false: nicht einspielen, nichts reparieren, Befund melden.
BEGIN TRANSACTION READ ONLY;

SELECT 'identitaet' AS art, current_database() AS datenbank,
       (SELECT d.oid FROM pg_database d WHERE d.datname = current_database()) AS datenbank_oid,
       current_setting('server_version') AS version, now() AS zeit,
       (SELECT max(id) FROM drizzle.__drizzle_migrations) AS hoechste_live_id;

SELECT 'pruefung' AS art, p.pruefung, p.ok, p.befund FROM (
  -- beide Fassungen der Datei: die atomare (eine Anweisung, 6930af46deca…), ihr erster Entwurf (a15e5cc49843…, nur im Branch) und die frühere (ba156e20d79a…),
  -- die nie eingespielt sein dürfen – stünde eine im Journal, wäre diese Datenbank mit einer anderen Datei migriert worden
  SELECT '0188 noch nicht im Journal (weder die atomare noch die frühere Fassung)' AS pruefung,
         NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations m WHERE m.hash IN ('6930af46deca6e1cf2e817e02b6ca88e2c6294cbe4a5a5c681fe212b3e066d30', 'a15e5cc498436481f04729b3bdaea44522a5635e58902826503d87b8efc0be1e', 'ba156e20d79a4c7bece0bc26b151dead413bd8cda94e430b770310d7e41b5614') OR m.created_at = 1796380701635) AS ok,
         coalesce((SELECT string_agg(left(m.hash, 12) || '…/' || m.created_at, ', ') FROM drizzle.__drizzle_migrations m WHERE m.hash IN ('6930af46deca6e1cf2e817e02b6ca88e2c6294cbe4a5a5c681fe212b3e066d30', 'a15e5cc498436481f04729b3bdaea44522a5635e58902826503d87b8efc0be1e', 'ba156e20d79a4c7bece0bc26b151dead413bd8cda94e430b770310d7e41b5614') OR m.created_at = 1796380701635), '-') AS befund
  UNION ALL
  SELECT 'die Steingrube hat noch keinen Umsetzpreis', public.move_price('steingrube') IS NULL, coalesce(public.move_price('steingrube')::text, 'kein Preis')
  UNION ALL
  SELECT 'die übrigen Umsetzpreise stehen auf dem Stand von 0118 (20 / 50 / 100 / 150, sonst kein Preis)',
         public.move_price('herbs') = 20 AND public.move_price('woodcamp') = 20 AND public.move_price('backhaus') = 50 AND public.move_price('smokehouse') = 50
           AND public.move_price('school') = 100 AND public.move_price('saltquay') = 100 AND public.move_price('belfry1') = 150 AND public.move_price('lighthouse1') = 150
           AND public.move_price('belfry2') IS NULL AND public.move_price('rank2') IS NULL AND public.move_price('spital1') IS NULL,
         '-'
  UNION ALL
  SELECT 'bisher ist keine Steingrube umgesetzt', NOT EXISTS (SELECT 1 FROM public.building_moves m WHERE m.item = 'steingrube'),
         (SELECT count(*)::text FROM public.building_moves m WHERE m.item = 'steingrube')
) p;

-- Befund, keine Prüfung: wie viele Steingruben es gibt, wie viele davon ohne gespeicherten Platz (vor 0144 gekauft)
SELECT 'befund' AS art, count(*) AS steingruben, count(*) FILTER (WHERE p.x IS NULL OR p.y IS NULL) AS ohne_platz
  FROM public.purchases p WHERE p.item = 'steingrube';

ROLLBACK;
