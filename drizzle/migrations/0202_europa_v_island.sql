-- 0202 Europa V (Wagrien): die neue Karte europe-5 erlauben und ihre Naturwunder eintragen.
-- Spiegel im Code: REALMS (src/game/time.ts) und wonders() (src/game/wonders.ts); Test src/game/new-islands.test.ts und
-- src/lib/realm-full-guard.pg.test.ts. Prüfpaket (nur lesend): docs/sql/0202. Notizen: docs/europa-v.md.
-- Der Schutz voller Karten (realm_full_guard) folgt in 0203.
--
-- Wirkung:
--   1) seeds_realm_check erlaubt zusätzlich 'europe-5' (Liste aus 0135 plus diese eine Karte).
--   2) 81 Naturwunder von Wagrien in wonder_sites. Schlüssel, die es schon gibt (gleiche Art am gleichen Feld einer
--      anderen Karte), bleiben unberührt: Funde zählen je Karte in wonder_finds (wie 0114 und 0135).
-- Sonst nichts: kein Dorf, keine Buchung, keine Funktion, kein Recht ändert sich.
-- Abbruch ohne jede Änderung (eine unteilbare Anweisung): seeds_realm_check fehlt oder erlaubt etwas anderes als die
--   Liste aus 0135 bzw. die neue Liste · wonder_sites fehlt · nach dem Lauf fehlt einer der 81 Schlüssel.
-- Erneutes Ausführen ändert nichts. Rücknahme (nur solange kein Dorf auf europe-5 steht): die Liste aus 0135 wieder
--   setzen, mit eigener Freigabe; die Naturwunder-Zeilen können bleiben.
DO $do$
DECLARE
  alt constant text[] := ARRAY['us-west','us-west-2','us-east','us-east-2','europe','europe-2','europe-3','europe-4','asia','asia-2','lab'];
  neu constant text[] := ARRAY['us-west','us-west-2','us-east','us-east-2','europe','europe-2','europe-3','europe-4','europe-5','asia','asia-2','lab'];
  wunder text[];
  def text; ist text[]; n integer;
BEGIN
  -- die Naturwunder von Wagrien (Spiegel von wonders(), geprüft von wonders-sites.test.ts und new-islands.test.ts)
  SELECT array_agg(k) INTO wunder FROM (VALUES
('oak:589:86'),('wreck:253:172'),('spring:333:175'),('caravan:460:153'),('ruin:557:165'),('oak:606:142'),('wreck:759:152'),('wreck:798:174'),('wreck:76:281'),('oak:167:275'),('spring:252:250'),('wreck:366:264'),('wreck:404:258'),('caravan:563:261'),('oak:607:271'),('spring:728:237'),('wreck:836:203'),('wreck:873:211'),('oak:47:362'),('oak:127:317'),('oak:217:346'),('oak:332:377'),('oak:440:314'),('wreck:550:372'),('caravan:597:323'),('caravan:703:311'),('wreck:776:343'),('ruin:951:374'),('caravan:65:410'),('oak:155:406'),('caravan:229:393'),('oak:317:429'),('oak:428:402'),('caravan:514:410'),('ruin:601:468'),('oak:690:408'),('spring:842:437'),('oak:901:396'),('oak:117:512'),('caravan:267:494'),('oak:301:536'),('oak:395:525'),('oak:507:544'),('oak:629:527'),('ruin:683:487'),('ruin:802:530'),('oak:882:503'),('oak:87:619'),('wreck:123:664'),('oak:214:601'),('oak:335:651'),('oak:431:658'),('caravan:568:661'),('caravan:619:663'),('caravan:741:629'),('caravan:788:595'),('oak:918:641'),('wreck:167:682'),('oak:240:742'),('oak:343:753'),('caravan:390:752'),('caravan:541:714'),('oak:585:761'),('oak:742:706'),('caravan:776:683'),('oak:953:756'),('wreck:179:797'),('oak:220:826'),('oak:294:848'),('cave:395:855'),('oak:555:854'),('oak:640:805'),('spring:686:775'),('oak:801:803'),('wreck:939:785'),('oak:180:920'),('ruin:259:885'),('caravan:306:893'),('wreck:456:950'),('ruin:554:934'),('wreck:653:926')
  ) v(k);

  -- 1) Ausgangszustand prüfen, bevor etwas geändert wird
  IF to_regclass('public.wonder_sites') IS NULL THEN RAISE EXCEPTION '0202: Tabelle wonder_sites fehlt – nichts geändert'; END IF;
  SELECT pg_get_constraintdef(c.oid) INTO def FROM pg_constraint c
   WHERE c.conrelid = 'public.seeds'::regclass AND c.conname = 'seeds_realm_check' AND c.contype = 'c';
  IF def IS NULL THEN RAISE EXCEPTION '0202: seeds_realm_check fehlt – nichts geändert'; END IF;
  SELECT array_agg(m[1] ORDER BY m[1]) INTO ist FROM regexp_matches(def, '''([^'']*)''', 'g') m;
  IF ist IS DISTINCT FROM (SELECT array_agg(v ORDER BY v) FROM unnest(alt) v)
     AND ist IS DISTINCT FROM (SELECT array_agg(v ORDER BY v) FROM unnest(neu) v) THEN
    RAISE EXCEPTION '0202: seeds_realm_check erlaubt % – erwartet die Liste aus 0135 oder die neue Liste; nichts geändert', ist; END IF;

  -- 2) Karte erlauben (nur wenn noch die Liste aus 0135 gilt)
  IF ist IS NOT DISTINCT FROM (SELECT array_agg(v ORDER BY v) FROM unnest(alt) v) THEN
    ALTER TABLE public.seeds DROP CONSTRAINT seeds_realm_check;
    ALTER TABLE public.seeds ADD CONSTRAINT seeds_realm_check CHECK (realm IN ('us-west','us-west-2','us-east','us-east-2','europe','europe-2','europe-3','europe-4','europe-5','asia','asia-2','lab'));
  END IF;

  -- 3) Naturwunder von Wagrien
  INSERT INTO public.wonder_sites(key, kind, x, y)
  SELECT k, split_part(k, ':', 1), split_part(k, ':', 2)::int, split_part(k, ':', 3)::int FROM unnest(wunder) k
  ON CONFLICT (key) DO NOTHING;

  -- 4) Nachprüfung in derselben Transaktion
  SELECT pg_get_constraintdef(c.oid) INTO def FROM pg_constraint c
   WHERE c.conrelid = 'public.seeds'::regclass AND c.conname = 'seeds_realm_check' AND c.contype = 'c';
  SELECT array_agg(m[1] ORDER BY m[1]) INTO ist FROM regexp_matches(def, '''([^'']*)''', 'g') m;
  IF ist IS DISTINCT FROM (SELECT array_agg(v ORDER BY v) FROM unnest(neu) v) THEN
    RAISE EXCEPTION '0202: seeds_realm_check erlaubt danach % – alles zurückgenommen', ist; END IF;
  SELECT count(*) INTO n FROM unnest(wunder) k WHERE NOT EXISTS (SELECT 1 FROM public.wonder_sites s WHERE s.key = k);
  IF n <> 0 THEN RAISE EXCEPTION '0202: % Naturwunder fehlen danach – alles zurückgenommen', n; END IF;
END $do$;
