-- Europa V (Wagrien): allow the new realm and register its natural wonders (mirror of wonders() in src/game/wonders.ts).
-- The realm_full_guard change is in 0203. Keys already present (same kind at the same tile on another map) are skipped:
-- finds are counted per realm in wonder_finds, so a shared site row is fine (as in 0114 and 0135).
-- Rollback: re-apply the seeds_realm_check of 0135 (only while no europe-5 village exists); the wonder rows may stay.
ALTER TABLE public.seeds DROP CONSTRAINT seeds_realm_check;
ALTER TABLE public.seeds ADD CONSTRAINT seeds_realm_check CHECK (realm IN ('us-west','us-west-2','us-east','us-east-2','europe','europe-2','europe-3','europe-4','europe-5','asia','asia-2','lab'));
-- wonder sites of Wagrien (81)
INSERT INTO public.wonder_sites(key, kind, x, y)
SELECT k, split_part(k, ':', 1), split_part(k, ':', 2)::int, split_part(k, ':', 3)::int FROM (VALUES
('oak:589:86'),('wreck:253:172'),('spring:333:175'),('caravan:460:153'),('ruin:557:165'),('oak:606:142'),('wreck:759:152'),('wreck:798:174'),('wreck:76:281'),('oak:167:275'),('spring:252:250'),('wreck:366:264'),('wreck:404:258'),('caravan:563:261'),('oak:607:271'),('spring:728:237'),('wreck:836:203'),('wreck:873:211'),('oak:47:362'),('oak:127:317'),('oak:217:346'),('oak:332:377'),('oak:440:314'),('wreck:550:372'),('caravan:597:323'),('caravan:703:311'),('wreck:776:343'),('ruin:951:374'),('caravan:65:410'),('oak:155:406'),('caravan:229:393'),('oak:317:429'),('oak:428:402'),('caravan:514:410'),('ruin:601:468'),('oak:690:408'),('spring:842:437'),('oak:901:396'),('oak:117:512'),('caravan:267:494'),('oak:301:536'),('oak:395:525'),('oak:507:544'),('oak:629:527'),('ruin:683:487'),('ruin:802:530'),('oak:882:503'),('oak:87:619'),('wreck:123:664'),('oak:214:601'),('oak:335:651'),('oak:431:658'),('caravan:568:661'),('caravan:619:663'),('caravan:741:629'),('caravan:788:595'),('oak:918:641'),('wreck:167:682'),('oak:240:742'),('oak:343:753'),('caravan:390:752'),('caravan:541:714'),('oak:585:761'),('oak:742:706'),('caravan:776:683'),('oak:953:756'),('wreck:179:797'),('oak:220:826'),('oak:294:848'),('cave:395:855'),('oak:555:854'),('oak:640:805'),('spring:686:775'),('oak:801:803'),('wreck:939:785'),('oak:180:920'),('ruin:259:885'),('caravan:306:893'),('wreck:456:950'),('ruin:554:934'),('wreck:653:926')
) v(k)
ON CONFLICT (key) DO NOTHING;
