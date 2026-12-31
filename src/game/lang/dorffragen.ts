/** Dorffragen (dorffragen.ts, migration 0237): what the encounter window, its chronicle and the guide add. Eight languages. */
import type { Lang } from "../i18n";

export type DorffragenText = {
  /** a gift of wood alone */ wood: (n: number) => string;
  /** only a part of the wood fits */ fits: (n: number) => string;
  /** chronicle: the price that was paid ("20 Mark" comes formatted) */ paid: (mark: string) => string;
  /** chronicle: a delivery; the store may have taken less */ upTo: (delivery: string) => string;
  /** guide section: [heading, text] */ guide: readonly [string, string];
};

export const DORFFRAGEN_T: Record<Lang, DorffragenText> = {
  de: {
    wood: (n) => `${n} Holz ins Lager`, fits: (n) => `Ins Lager passen nur ${n} Holz – der Rest verfällt.`, paid: (m) => `${m} bezahlt`, upTo: (d) => `bis zu ${d}`,
    guide: ["Fragen aus dem Dorf", "Etwa einmal in der Woche bringen Bewohner eine Frage vor den Schulzen. Fast jede Antwort hat Folgen: Manche kosten Mark und lassen das Dorf einige Tage schneller wachsen, andere bringen Mark in die Truhe oder Holz und Stein ins Lager. Preis und Wirkung stehen vor der Wahl bei jeder Antwort, danach in der Chronik. Eine Antwort ohne Kosten gibt es immer, und wer nicht antwortet, verliert nichts."],
  },
  en: {
    wood: (n) => `${n} wood into the store`, fits: (n) => `Only ${n} wood fits into the store – the rest is lost.`, paid: (m) => `${m} paid`, upTo: (d) => `up to ${d}`,
    guide: ["Questions from the village", "About once a week residents bring a question before the reeve. Almost every answer has consequences: some cost marks and make the village grow faster for a few days, others bring marks into the chest or wood and stone into the store. Price and effect stand beside each answer before you choose, and in the chronicle afterwards. There is always an answer without cost, and whoever does not answer loses nothing."],
  },
  fr: {
    wood: (n) => `${n} bois dans la réserve`, fits: (n) => `Seuls ${n} bois tiennent dans la réserve – le reste est perdu.`, paid: (m) => `${m} payés`, upTo: (d) => `jusqu'à ${d}`,
    guide: ["Questions du village", "Environ une fois par semaine, des habitants soumettent une question au maire. Presque chaque réponse a des conséquences : certaines coûtent des marcs et font grandir le village plus vite pendant quelques jours, d'autres rapportent des marcs au coffre ou du bois et des pierres à la réserve. Le prix et l'effet figurent à côté de chaque réponse avant le choix, puis dans la chronique. Il y a toujours une réponse sans frais, et qui ne répond pas ne perd rien."],
  },
  es: {
    wood: (n) => `${n} de madera al almacén`, fits: (n) => `En el almacén solo caben ${n} de madera; el resto se pierde.`, paid: (m) => `${m} pagados`, upTo: (d) => `hasta ${d}`,
    guide: ["Preguntas de la aldea", "Más o menos una vez por semana los vecinos plantean una pregunta al alcalde. Casi todas las respuestas tienen consecuencias: algunas cuestan marcos y hacen crecer la aldea más deprisa durante unos días, otras traen marcos al arca o madera y piedra al almacén. El precio y el efecto figuran junto a cada respuesta antes de elegir y después en la crónica. Siempre hay una respuesta sin coste, y quien no responde no pierde nada."],
  },
  ar: {
    wood: (n) => `${n} خشبًا إلى المخزن`, fits: (n) => `لا يتسع المخزن إلا لـ ${n} خشبًا، والباقي يضيع.`, paid: (m) => `دُفع ${m}`, upTo: (d) => `حتى ${d}`,
    guide: ["أسئلة من القرية", "نحو مرة في الأسبوع يعرض السكان سؤالًا على العمدة. لكل إجابة تقريبًا عواقب: بعضها يكلّف ماركات ويجعل القرية تنمو أسرع أيامًا قليلة، وبعضها يجلب ماركات إلى الصندوق أو خشبًا وحجرًا إلى المخزن. السعر والأثر مذكوران بجانب كل إجابة قبل الاختيار، ثم في السجل بعده. توجد دائمًا إجابة بلا كلفة، ومن لا يجيب لا يخسر شيئًا."],
  },
  hi: {
    wood: (n) => `${n} लकड़ी भंडार में`, fits: (n) => `भंडार में केवल ${n} लकड़ी समाती है – बाक़ी व्यर्थ जाती है।`, paid: (m) => `${m} चुकाए`, upTo: (d) => `अधिकतम ${d}`,
    guide: ["गाँव के प्रश्न", "लगभग सप्ताह में एक बार निवासी मुखिया के सामने कोई प्रश्न रखते हैं। लगभग हर उत्तर का परिणाम होता है: कुछ में मार्क लगते हैं और गाँव कुछ दिन तेज़ी से बढ़ता है, कुछ से संदूक में मार्क या भंडार में लकड़ी और पत्थर आते हैं। दाम और असर चुनने से पहले हर उत्तर के साथ और बाद में इतिवृत्त में लिखे रहते हैं। बिना ख़र्च का एक उत्तर हमेशा होता है, और जो उत्तर नहीं देता वह कुछ नहीं खोता।"],
  },
  zh: {
    wood: (n) => `${n}木材入库`, fits: (n) => `仓库只放得下${n}木材，其余作废。`, paid: (m) => `付出${m}`, upTo: (d) => `至多${d}`,
    guide: ["村里的问题", "大约每周一次，村民会把一个问题带到村长面前。几乎每个回答都有后果：有些要花马克，让村庄在几天内长得更快；有些会给钱箱带来马克，或给仓库带来木材和石料。选择之前，价格和效果写在每个回答旁边，之后记在编年史里。总有一个不花钱的回答，不回答也不会损失什么。"],
  },
  ja: {
    wood: (n) => `木材${n}を倉庫へ`, fits: (n) => `倉庫に入るのは木材${n}だけで、残りは失われます。`, paid: (m) => `${m}を支払い`, upTo: (d) => `最大で${d}`,
    guide: ["村からの問い", "およそ週に一度、住民が村長のもとへ問いを持ってきます。ほとんどの答えには結果が伴います。マルクがかかり数日のあいだ村の成長を速めるもの、金庫にマルクを、倉庫に木材や石材をもたらすものがあります。値段と効果は選ぶ前に答えの横に、選んだ後は年代記に記されます。費用のかからない答えが必ずあり、答えなくても失うものはありません。"],
  },
};
