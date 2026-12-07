import type { Lang } from "../i18n";

/**
 * The parchment that opens when a mayor is knighted (Game.tsx kneel). Until 8.12.2026 the accolade was one line in the
 * audience window and the four-note call that also greets every visitor. `rank` is the title word of the language
 * (princely.ts sir: Ritter / Dame). Texts only — the accolade's rule and its reward (the riding horse) are unchanged.
 */
export const KNIGHT_FEST: Record<
  Lang,
  { title: string; body: (name: string, village: string, rank: string) => string; horse: string }
> = {
  de: {
    title: "Ritterschlag",
    body: (n, v, r) =>
      `In der Morgenhalle kniet ${n} vor dem Fürsten nieder. Das Schwert berührt die linke Schulter, dann die rechte, und der Fürst spricht: „Erhebt Euch, ${r} ${n}!“ Der Hofstaat verneigt sich, die Hörner rufen es über das Land, und der Kanzler siegelt den Ritterbrief für ${v}.`,
    horse:
      "Aus dem fürstlichen Marstall wird Euch ein Reitpferd vorgeführt. Fortan reist Ihr zu Pferd durchs Land, mehr als doppelt so schnell wie zu Fuß.",
  },
  en: {
    title: "The Accolade",
    body: (n, v, r) =>
      `In the morning hall ${n} kneels before the Prince. The sword touches the left shoulder, then the right, and the Prince speaks: "Rise, ${r} ${n}!" The court bows, the horns carry it across the land, and the chancellor seals the patent of knighthood for ${v}.`,
    horse:
      "A riding horse is led out for you from the Prince's stables. From now on you travel the land on horseback, more than twice as fast as on foot.",
  },
  fr: {
    title: "L'adoubement",
    body: (n, v, r) =>
      `Dans la salle du matin, ${n} s'agenouille devant le Prince. L'épée touche l'épaule gauche, puis la droite, et le Prince dit : « Relevez-vous, ${r} ${n} ! » La cour s'incline, les cors l'annoncent au pays, et le chancelier scelle la lettre de chevalerie pour ${v}.`,
    horse:
      "On vous amène un cheval de selle des écuries du Prince. Désormais vous parcourez le pays à cheval, plus de deux fois plus vite qu'à pied.",
  },
  es: {
    title: "La investidura",
    body: (n, v, r) =>
      `En la sala de la mañana, ${n} se arrodilla ante el Príncipe. La espada toca el hombro izquierdo, luego el derecho, y el Príncipe dice: «¡Alzaos, ${r} ${n}!» La corte se inclina, los cuernos lo anuncian por la tierra y el canciller sella la carta de caballería para ${v}.`,
    horse:
      "De las caballerizas del Príncipe os traen un caballo de silla. Desde ahora recorréis la tierra a caballo, más del doble de rápido que a pie.",
  },
  ar: {
    title: "تقليد الفروسية",
    body: (n, v, r) =>
      `في قاعة الصباح يركع ${n} أمام الأمير. يلمس السيف الكتف اليسرى ثم اليمنى، ويقول الأمير: «انهض، ${r} ${n}!» ينحني البلاط، وتعلنه الأبواق في البلاد، ويختم المستشار براءة الفروسية لـ${v}.`,
    horse:
      "يُقاد إليك جواد من إسطبلات الأمير. من الآن تجوب البلاد على صهوة الجواد، أسرع من المشي بأكثر من الضعف.",
  },
  hi: {
    title: "नाइट की उपाधि",
    body: (n, v, r) =>
      `प्रातः सभागार में ${n} राजकुमार के सामने घुटने टेकते हैं। तलवार पहले बाएँ कंधे को छूती है, फिर दाएँ को, और राजकुमार कहते हैं: "उठिए, ${r} ${n}!" दरबार झुकता है, नरसिंगे इसे पूरे देश में सुनाते हैं, और मंत्री ${v} के लिए उपाधि-पत्र पर मुहर लगाते हैं।`,
    horse:
      "राजकुमार के अस्तबल से आपके लिए सवारी का घोड़ा लाया जाता है। अब से आप घोड़े पर देश घूमते हैं, पैदल से दुगुने से भी तेज़।",
  },
  zh: {
    title: "骑士册封",
    body: (n, v, r) =>
      `在晨厅里，${n}跪在亲王面前。宝剑先触左肩，再触右肩，亲王说道："起来吧，${r}${n}！"满朝躬身，号角把消息传遍四方，宰相为${v}的骑士状盖上印玺。`,
    horse: "从亲王的马厩里为你牵出一匹坐骑。从今以后你骑马行走四方，比步行快一倍还多。",
  },
  ja: {
    title: "騎士叙任",
    body: (n, v, r) =>
      `朝の広間で、${n}は領主の前にひざまずきます。剣が左の肩に、次いで右の肩に触れ、領主が告げます。「立て、${r}${n}！」宮廷は頭を垂れ、角笛が国じゅうに知らせ、宰相が${v}のための叙任状に印を押します。`,
    horse:
      "領主の厩舎から乗馬が引き出されます。これからは馬で国を巡り、徒歩の二倍以上の速さで進めます。",
  },
};
