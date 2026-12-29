-- Schutz der Mark: Liegt etwas in einem der elf Felder? NUR LESEND, vor der Migration auszuführen (braucht keines ihrer Objekte).
-- Sollwert: keine Zeile. Jede Zeile nennt Karte, Objekt und Koordinate und wird Stephan vorgelegt; nichts löschen, nichts verschieben.
-- Personenbezogene Daten werden nicht gelesen. Straßen haben keine gespeicherte Trasse und werden mit dem Spielcode geprüft.
BEGIN TRANSACTION READ ONLY;
WITH m(karte, mx, my) AS (VALUES
    ('europe', 637, 461), ('europe-2', 513, 768), ('europe-3', 543, 591), ('europe-4', 360, 541), ('europe-5', 528, 545),
    ('us-west', 540, 538), ('us-west-2', 528, 545), ('us-east', 552, 454), ('us-east-2', 551, 604),
    ('asia', 690, 317), ('asia-2', 552, 454)),
  o AS (
    SELECT 'Kauf' AS art, p.seed_id, p.item AS was, p.x, p.y, p.created_at FROM public.purchases p WHERE p.x IS NOT NULL AND p.y IS NOT NULL
    UNION ALL SELECT 'Umsetzung', b.seed_id, b.item, b.x, b.y, b.created_at FROM public.building_moves b
    UNION ALL SELECT 'Pflanzung', l.seed_id, l.kind, l.x, l.y, l.created_at FROM public.plantings l
    UNION ALL SELECT 'Gemeindebau', c.seed_id, c.chain, c.x, c.y, c.created_at FROM public.civic_sites c
    UNION ALL SELECT 'Dorfkern', k.id, 'Dorf', k.x, k.y, k.created_at FROM public.seeds k)
SELECT m.karte, o.art, o.was, o.x, o.y, o.seed_id, o.created_at
  FROM o JOIN public.seeds s ON s.id = o.seed_id JOIN m ON m.karte = s.realm
 WHERE o.x >= m.mx AND o.y >= m.my
   -- 2×2-Bauten reichen eine Kachel nach hinten: Vorderkachel bis eine Kachel rechts oder unterhalb des Felds
   AND o.x < m.mx + 72 + CASE WHEN o.was IN ('beginen', 'cathedral1', 'orangery1', 'university1') THEN 1 ELSE 0 END
   AND o.y < m.my + 52 + CASE WHEN o.was IN ('beginen', 'cathedral1', 'orangery1', 'university1') THEN 1 ELSE 0 END
 ORDER BY 1, 2, 4, 5;
ROLLBACK;
