-- Technisch notwendige Auslösung des regulären Lovable-Migrationsworkers gemäß Stephans Produktionsfreigabe vom 2026-12-05.
-- Einzige fachliche Änderungen: ausstehende atomare Migrationen 0188 und 0189 mit freigegebenen Hashes.
-- Diese Begleitmigration ändert selbst weder Schema noch Daten.
SELECT 1;