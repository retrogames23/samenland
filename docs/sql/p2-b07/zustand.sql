-- P2-B07: Zustand der beiden Funktionen. NUR LESEN. Ändert nichts, nennt kein Dorf.
-- Vor dem Einreihen und vor dem Lauf müssen beide Zeilen "davor" melden, nach dem Lauf beide "danach" – auch nach dem gemeinsamen Lauf mit
-- P2-B10 (PR #291). Alles andere: anhalten, Stephan.
-- purchase_guard ändern beide Migrationen. Verglichen wird deshalb die ganze Funktion mit den drei zulässigen Fassungen (Prüfsumme):
--   b881…  ohne P2-B07, ohne P2-B10 = davor      68f9…  mit P2-B07, ohne P2-B10 = danach      45b9…  mit beiden = danach
-- P2-B10 ohne P2-B07 (662a…, falsche Reihenfolge) ist "abweichend": Darauf läuft diese Vorlage nicht.
-- P2-B10 gilt nur ganz oder gar nicht: Der Preis in purchase_guard, das Material in purchase_material und der Schalter meister_since müssen
-- zusammenpassen, sonst "abweichend". Den Stichtag selbst zeigt docs/sql/p2-b10/zustand.sql (PR #291).
-- p2_b10: ob purchase_guard schon den neuen Meisterpreis hat.
WITH f AS (
  SELECT (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.monument_deposit_price(uuid, text, integer)')) AS rate,
         (SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.purchase_guard()')) AS kauf,
         coalesce((SELECT md5(p.prosrc) FROM pg_proc p WHERE p.oid = to_regprocedure('public.purchase_material()')) = '89d9b7213a9446ba978ea00f33655704', false) AS material_b10,
         to_regprocedure('public.meister_since(text)') IS NOT NULL AS schalter_b10
)
SELECT 'monument_deposit_price' AS name,
       CASE WHEN f.rate IS NULL THEN 'fehlt' WHEN f.rate = '9f0fa98467caa1353b2577ae0d8efb96' THEN 'davor'
            WHEN f.rate = '464d1321bd442043b366a6401de89521' THEN 'danach' ELSE 'abweichend' END AS zustand,
       f.rate AS pruefsumme, NULL::boolean AS p2_b10
FROM f
UNION ALL
SELECT 'purchase_guard',
       CASE WHEN f.kauf IS NULL THEN 'fehlt'
            WHEN f.kauf = 'b881509d785080a8fe7fac9a8e130171' AND NOT f.material_b10 AND NOT f.schalter_b10 THEN 'davor'
            WHEN f.kauf = '68f9a107b112ed33a20f5afa1571eb1e' AND NOT f.material_b10 AND NOT f.schalter_b10 THEN 'danach'
            WHEN f.kauf = '45b93753cc3710c3df04e59fe8dcab7b' AND f.material_b10 AND f.schalter_b10 THEN 'danach'
            ELSE 'abweichend' END,
       f.kauf, f.kauf IN ('662a11b1d9d631ef4ca39d3bb55b7c9f', '45b93753cc3710c3df04e59fe8dcab7b')
FROM f
ORDER BY name;
