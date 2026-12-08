/** Begegnungspaket (encounters.ts PACK_ANSWERS, migration 0184): the lines the encounter window adds — what a resource
 *  answer delivers, why an answer is closed, and the list of running growth boons. Eight languages; kept apart so the
 *  large dictionaries stay untouched. */
import type { Lang } from "../i18n";

export type EncounterPackText = {
  /** "12 Holz und 6 Stein ins Lager" */ res: (wood: number, stone: number) => string;
  /** shown when only a part fits: "Ins Lager passen nur 4 Holz und 6 Stein – der Rest verfällt." */ fits: (wood: number, stone: number) => string;
  /** nothing fits */ storeFull: string;
  /** resource pause: days until the next deal */ pause: (days: number) => string;
  /** six boons run */ full: string;
  /** heading of the running boons: n of limit */ running: (n: number, limit: number) => string;
  none: string;
  /** remaining time of a boon */ left: (hours: number) => string;
  /** guide section: [heading, text] */ guide: readonly [string, string];
};
const left = (d: string, h: string) => (hours: number) => (hours >= 48 ? `${Math.round(hours / 24)} ${d}` : `${Math.max(1, Math.round(hours))} ${h}`);

export const ENCOUNTER_PACK: Record<Lang, EncounterPackText> = {
  de: {
    res: (w, s) => `${w} Holz und ${s} Stein ins Lager`, fits: (w, s) => `Ins Lager passen nur ${w} Holz und ${s} Stein – der Rest verfällt.`,
    storeFull: "Das Lager ist voll – es passt nichts hinein.", pause: (d) => `Nächster Materialhandel in ${d} ${d === 1 ? "Tag" : "Tagen"} möglich.`,
    full: "Sechs Wachstumsboni laufen bereits – ein weiterer ist erst möglich, wenn einer endet.",
    running: (n, l) => `Laufende Wachstumsboni: ${n} von ${l}`, none: "Zurzeit läuft kein Wachstumsbonus.", left: (h) => `noch ${left("Tage", "Std.")(h)}`,
    guide: ["Begegnungen", "Manche Antworten beschleunigen das Wachstum deines Dorfes für einige Tage; Preis, Stärke und Dauer stehen bei der Antwort. Höchstens sechs solche Boni laufen gleichzeitig – auch kostenlose zählen mit. Beim Händler und auf dem Jahrmarkt wählst du zwischen Baumaterial und Wachstum; Material gibt es höchstens alle 14 Tage und nur, soweit es ins Lager passt."],
  },
  en: {
    res: (w, s) => `${w} wood and ${s} stone into the store`, fits: (w, s) => `Only ${w} wood and ${s} stone fit into the store – the rest is lost.`,
    storeFull: "The store is full – nothing fits.", pause: (d) => `Next material deal possible in ${d} ${d === 1 ? "day" : "days"}.`,
    full: "Six growth boons are already running – another is possible once one ends.",
    running: (n, l) => `Running growth boons: ${n} of ${l}`, none: "No growth boon is running at the moment.", left: (h) => `${left("days", "h")(h)} left`,
    guide: ["Encounters", "Some answers speed up your village's growth for a few days; price, strength and duration stand beside the answer. At most six such boons run at once – free ones count too. With the merchant and at the fair you choose between building material and growth; material comes at most every 14 days and only as far as it fits into the store."],
  },
  fr: {
    res: (w, s) => `${w} bois et ${s} pierres dans la réserve`, fits: (w, s) => `Seuls ${w} bois et ${s} pierres tiennent dans la réserve – le reste est perdu.`,
    storeFull: "La réserve est pleine – rien n'y tient.", pause: (d) => `Prochain marché de matériaux possible dans ${d} ${d === 1 ? "jour" : "jours"}.`,
    full: "Six bonus de croissance sont déjà en cours – un autre sera possible quand l'un d'eux prendra fin.",
    running: (n, l) => `Bonus de croissance en cours : ${n} sur ${l}`, none: "Aucun bonus de croissance n'est en cours.", left: (h) => `encore ${left("jours", "h")(h)}`,
    guide: ["Rencontres", "Certaines réponses accélèrent la croissance de ton village pendant quelques jours ; le prix, la force et la durée figurent à côté de la réponse. Six bonus de ce genre au plus sont en cours en même temps – les gratuits comptent aussi. Chez le marchand et à la foire, tu choisis entre matériaux et croissance ; les matériaux ne viennent qu'une fois tous les 14 jours au plus, et seulement dans la limite de la réserve."],
  },
  es: {
    res: (w, s) => `${w} de madera y ${s} de piedra al almacén`, fits: (w, s) => `En el almacén solo caben ${w} de madera y ${s} de piedra; el resto se pierde.`,
    storeFull: "El almacén está lleno: no cabe nada.", pause: (d) => `Próximo trato de materiales posible en ${d} ${d === 1 ? "día" : "días"}.`,
    full: "Ya hay seis bonos de crecimiento en curso; otro será posible cuando termine alguno.",
    running: (n, l) => `Bonos de crecimiento en curso: ${n} de ${l}`, none: "Ahora no hay ningún bono de crecimiento en curso.", left: (h) => `quedan ${left("días", "h")(h)}`,
    guide: ["Encuentros", "Algunas respuestas aceleran el crecimiento de tu aldea durante unos días; el precio, la fuerza y la duración figuran junto a la respuesta. Como máximo hay seis bonos así a la vez; los gratuitos también cuentan. Con el mercader y en la feria eliges entre materiales y crecimiento; los materiales llegan como mucho cada 14 días y solo en la medida en que quepan en el almacén."],
  },
  ar: {
    res: (w, s) => `${w} خشبًا و${s} حجرًا إلى المخزن`, fits: (w, s) => `لا يتسع المخزن إلا لـ ${w} خشبًا و${s} حجرًا، والباقي يضيع.`,
    storeFull: "المخزن ممتلئ ولا يتسع لشيء.", pause: (d) => `صفقة المواد التالية ممكنة بعد ${d} يوم.`,
    full: "ستة مكافآت نمو جارية بالفعل؛ لا يمكن أخذ أخرى حتى تنتهي إحداها.",
    running: (n, l) => `مكافآت النمو الجارية: ${n} من ${l}`, none: "لا توجد مكافأة نمو جارية الآن.", left: (h) => `بقي ${left("يوم", "ساعة")(h)}`,
    guide: ["اللقاءات", "بعض الإجابات تسرّع نمو قريتك أيامًا قليلة؛ السعر والقوة والمدة مذكورة بجانب الإجابة. لا يجري أكثر من ست مكافآت كهذه في وقت واحد، والمجانية تُحسب أيضًا. عند التاجر وفي السوق السنوية تختار بين مواد البناء والنمو؛ المواد تأتي مرة كل 14 يومًا على الأكثر وبقدر ما يتسع له المخزن فقط."],
  },
  hi: {
    res: (w, s) => `${w} लकड़ी और ${s} पत्थर भंडार में`, fits: (w, s) => `भंडार में केवल ${w} लकड़ी और ${s} पत्थर समाते हैं – बाक़ी व्यर्थ जाता है।`,
    storeFull: "भंडार भरा है – कुछ नहीं समाएगा।", pause: (d) => `अगला सामग्री-सौदा ${d} दिन बाद संभव है।`,
    full: "छह वृद्धि-बोनस पहले से चल रहे हैं – अगला तभी संभव है जब कोई समाप्त हो।",
    running: (n, l) => `चल रहे वृद्धि-बोनस: ${l} में से ${n}`, none: "अभी कोई वृद्धि-बोनस नहीं चल रहा।", left: (h) => `${left("दिन", "घंटे")(h)} शेष`,
    guide: ["भेंटें", "कुछ उत्तर कुछ दिनों के लिए तुम्हारे गाँव की वृद्धि तेज़ करते हैं; दाम, शक्ति और अवधि उत्तर के साथ लिखी रहती है। ऐसे अधिकतम छह बोनस एक साथ चलते हैं – मुफ़्त वाले भी गिने जाते हैं। व्यापारी और मेले में तुम निर्माण-सामग्री और वृद्धि में से चुनते हो; सामग्री अधिक से अधिक हर 14 दिन में और उतनी ही मिलती है जितनी भंडार में समाए।"],
  },
  zh: {
    res: (w, s) => `${w}木材和${s}石料入库`, fits: (w, s) => `仓库只放得下${w}木材和${s}石料，其余作废。`,
    storeFull: "仓库已满，放不下任何东西。", pause: (d) => `${d}天后才能再做材料交易。`,
    full: "已有六个增长加成在生效，须等其中一个结束才能再取。",
    running: (n, l) => `生效中的增长加成：${n}/${l}`, none: "目前没有生效的增长加成。", left: (h) => `还剩${left("天", "小时")(h)}`,
    guide: ["来访事件", "有些回答会在几天内加快村庄的增长；价格、强度和时长都写在回答旁边。这类加成最多同时生效六个，免费的也算在内。面对商人和集市时，你要在建材和增长之间选择；建材最多每14天得到一次，而且只能装到仓库放得下为止。"],
  },
  ja: {
    res: (w, s) => `木材${w}と石材${s}を倉庫へ`, fits: (w, s) => `倉庫に入るのは木材${w}と石材${s}だけで、残りは失われます。`,
    storeFull: "倉庫がいっぱいで、何も入りません。", pause: (d) => `次の資材取引は${d}日後に可能です。`,
    full: "成長ボーナスがすでに六つ続いています。どれかが終わるまで次は受けられません。",
    running: (n, l) => `継続中の成長ボーナス：${l}のうち${n}`, none: "いま継続中の成長ボーナスはありません。", left: (h) => `残り${left("日", "時間")(h)}`,
    guide: ["出会い", "一部の答えは数日のあいだ村の成長を速めます。値段・強さ・期間は答えの横に示されます。この種のボーナスが同時に続くのは六つまでで、無料のものも数に入ります。商人と市では建材か成長かを選びます。建材は多くても14日に一度、倉庫に入る分だけ受け取れます。"],
  },
};
