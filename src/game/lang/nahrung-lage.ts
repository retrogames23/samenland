import type { Lang } from "../i18n";
import { PARAMETER } from "../versorgung/parameter";

/**
 * FT5 (docs/ft5-nahrung-sichtbar.md): real food of the own village and what bought buildings do for it. Shown only where the coupling
 * runs (zuzug-hinweis.ts zuzugLaeuft). Every line names an effect the daily calculation really has (versorgung/dorftag.ts); amounts come
 * from its parameters, never typed here. Honest wording: a store only holds more, it makes no food.
 *   verdict  one line by the reason the move-in rule gives for the running day (versorgung/zuzug.ts Grenze)
 *   works    purchase notes; keys are items, `rank2` only for the farm charter
 */
export type NahrungBau = "fisher" | "hunter" | "dairy" | "backhaus" | "granary" | "granary2" | "granary3" | "rank2" | "millrow" | "harvest3" | "lighthouse1";
type Text = {
  title: string; store: string; sheaves: (n: string, cap: string) => string; flour: string; cheese: string; lasts: string; year: string; days: (n: number) => string;
  verdict: { frei: string; nahrung: string; wohnung: string; mangel: string }; schonfrist: (n: number) => string; note: (day: number) => string;
  works: { fisher: string; hunter: string; dairy: string; backhaus: string; store: (n: string) => string; millrow: string; harvest3: string; lighthouse1: string };
};
export const NAHRUNG_LAGE: Record<Lang, Text> = {
  de: {
    title: "Nahrung und Zuzug", store: "Getreidelager", sheaves: (n, c) => `${n} / ${c} Garben`, flour: "Mehl", cheese: "Käse", lasts: "Vorrat und Ernten reichen", year: "über ein Jahr", days: (n) => (n === 1 ? "rund 1 Tag" : `rund ${n} Tage`),
    verdict: { frei: "Die Nahrung reicht auch für neue Familien. Der Zuzug läuft im gewohnten Tempo.", nahrung: "Mit einer Reserve reicht die Nahrung gerade nicht für weitere Familien. Wer hier wohnt, bleibt. Reicht sie wieder, geht der Zuzug weiter.", wohnung: "Nahrung ist genug da, aber für weitere Häuser fehlt gerade der Platz.", mangel: "Heute fehlt Nahrung, deshalb zieht niemand zu. Wer hier wohnt, bleibt." },
    schonfrist: (n) => `Dein Dorf ist neu und noch ausgenommen: ${n === 1 ? "noch 1 Tag" : `noch ${n} Tage`} ziehen Familien unabhängig von der Nahrung zu. Danach beginnt es mit einem Startvorrat.`, note: (d) => `Vorrat am Ende von Dorftag ${d}. Vorausschau für das Dorf, wie es heute ist.`,
    works: { fisher: "Nahrung: Fischer bringen täglich frischen Fisch.", hunter: "Nahrung: Der Jäger bringt täglich Wild.", dairy: "Nahrung: macht aus der Milch der Weiden Käse, der sich hält.", backhaus: "Nahrung: ein Bäcker mehr. Als Brot sättigt eine Garbe doppelt so viele wie als Brei.", store: (n) => `Nahrung: Platz für ${n} Garben Getreide mehr. Was über den Platz hinausgeht, verdirbt.`, millrow: "Nahrung: zwei Müller mehr, die Korn für die Bäcker mahlen.", harvest3: "Nahrung (Stufe 3): Ein Hochwasser kostet nur noch halb so viel Ernte.", lighthouse1: "Nahrung: Deine Fischer fangen im Winter so viel wie im Frühling." },
  },
  en: {
    title: "Food and newcomers", store: "Grain store", sheaves: (n, c) => `${n} / ${c} sheaves`, flour: "Flour", cheese: "Cheese", lasts: "Store and harvests last", year: "more than a year", days: (n) => (n === 1 ? "about 1 day" : `about ${n} days`),
    verdict: { frei: "There is enough food for new families too. Newcomers arrive at the usual pace.", nahrung: "With a reserve set aside, there is not enough food for more families right now. Those who live here stay. Once there is enough again, newcomers arrive again.", wohnung: "There is enough food, but no room for more houses right now.", mangel: "Food is short today, so nobody moves in. Those who live here stay." },
    schonfrist: (n) => `Your village is new and still exempt: for ${n === 1 ? "1 more day" : `${n} more days`} families move in regardless of food. After that it begins with a starting store.`, note: (d) => `Store at the end of village day ${d}. Outlook for the village as it is today.`,
    works: { fisher: "Food: fishers bring fresh fish every day.", hunter: "Food: the hunter brings game every day.", dairy: "Food: turns the milk of the pastures into cheese that keeps.", backhaus: "Food: one more baker. As bread, a sheaf feeds twice as many as it does as porridge.", store: (n) => `Food: room for ${n} more sheaves of grain. Whatever exceeds the room spoils.`, millrow: "Food: two more millers who grind grain for the bakers.", harvest3: "Food (stage 3): a flood costs only half as much harvest.", lighthouse1: "Food: your fishers catch as much in winter as in spring." },
  },
  fr: {
    title: "Nourriture et arrivées", store: "Réserve de grain", sheaves: (n, c) => `${n} / ${c} gerbes`, flour: "Farine", cheese: "Fromage", lasts: "Réserve et récoltes suffisent", year: "plus d'un an", days: (n) => (n === 1 ? "environ 1 jour" : `environ ${n} jours`),
    verdict: { frei: "La nourriture suffit aussi pour de nouvelles familles. Les arrivées suivent leur rythme habituel.", nahrung: "Une fois la réserve mise de côté, la nourriture ne suffit pas pour d'autres familles en ce moment. Celles qui habitent ici restent. Dès qu'elle suffit de nouveau, les arrivées reprennent.", wohnung: "Il y a assez de nourriture, mais la place manque pour d'autres maisons en ce moment.", mangel: "La nourriture manque aujourd'hui, personne ne s'installe donc. Celles et ceux qui habitent ici restent." },
    schonfrist: (n) => `Ton village est nouveau et encore dispensé : pendant ${n === 1 ? "encore 1 jour" : `encore ${n} jours`}, des familles arrivent quelle que soit la nourriture. Ensuite, il commence avec une réserve de départ.`, note: (d) => `Réserve à la fin du jour ${d} du village. Prévision pour le village tel qu'il est aujourd'hui.`,
    works: { fisher: "Nourriture : les pêcheurs apportent chaque jour du poisson frais.", hunter: "Nourriture : le chasseur apporte chaque jour du gibier.", dairy: "Nourriture : fait du lait des pâturages un fromage qui se garde.", backhaus: "Nourriture : un boulanger de plus. En pain, une gerbe nourrit deux fois plus de monde qu'en bouillie.", store: (n) => `Nourriture : de la place pour ${n} gerbes de grain de plus. Ce qui dépasse la place se gâte.`, millrow: "Nourriture : deux meuniers de plus qui moulent le grain pour les boulangers.", harvest3: "Nourriture (étape 3) : une crue ne coûte plus que la moitié de la récolte perdue.", lighthouse1: "Nourriture : tes pêcheurs prennent autant en hiver qu'au printemps." },
  },
  es: {
    title: "Comida y llegadas", store: "Almacén de grano", sheaves: (n, c) => `${n} / ${c} gavillas`, flour: "Harina", cheese: "Queso", lasts: "Reserva y cosechas alcanzan", year: "más de un año", days: (n) => (n === 1 ? "alrededor de 1 día" : `alrededor de ${n} días`),
    verdict: { frei: "La comida alcanza también para familias nuevas. Las llegadas siguen al ritmo de siempre.", nahrung: "Apartando una reserva, la comida no alcanza ahora para más familias. Quienes viven aquí se quedan. Cuando vuelva a alcanzar, siguen las llegadas.", wohnung: "Hay comida suficiente, pero ahora falta sitio para más casas.", mangel: "Hoy falta comida, por eso no llega nadie. Quienes viven aquí se quedan." },
    schonfrist: (n) => `Tu aldea es nueva y aún está exenta: durante ${n === 1 ? "1 día más" : `${n} días más`} llegan familias sin depender de la comida. Después empieza con una reserva inicial.`, note: (d) => `Reserva al final del día ${d} de la aldea. Previsión para la aldea tal como es hoy.`,
    works: { fisher: "Comida: los pescadores traen pescado fresco cada día.", hunter: "Comida: el cazador trae caza cada día.", dairy: "Comida: convierte la leche de los pastos en queso que se conserva.", backhaus: "Comida: un panadero más. Hecha pan, una gavilla alimenta al doble de gente que en gachas.", store: (n) => `Comida: sitio para ${n} gavillas más de grano. Lo que excede el sitio se echa a perder.`, millrow: "Comida: dos molineros más que muelen grano para los panaderos.", harvest3: "Comida (fase 3): una inundación cuesta solo la mitad de cosecha.", lighthouse1: "Comida: tus pescadores pescan en invierno tanto como en primavera." },
  },
  ar: {
    title: "الطعام والوافدون", store: "مخزن الحبوب", sheaves: (n, c) => `${n} / ${c} حزمة`, flour: "الطحين", cheese: "الجبن", lasts: "المخزون والحصاد يكفيان", year: "أكثر من سنة", days: (n) => `نحو ${n} يوم`,
    verdict: { frei: "الطعام يكفي لعائلات جديدة أيضاً. ويستمر قدوم العائلات بالوتيرة المعتادة.", nahrung: "بعد ترك احتياطي، لا يكفي الطعام الآن لمزيد من العائلات. ومن يسكن هنا يبقى. ومتى عاد كافياً استمر قدوم العائلات.", wohnung: "الطعام كافٍ، لكن لا مكان الآن لمزيد من البيوت.", mangel: "ينقص الطعام اليوم، لذلك لا ينتقل أحد إلى هنا. ومن يسكن هنا يبقى." },
    schonfrist: (n) => `قريتك جديدة وما زالت مستثناة: تأتي العائلات بصرف النظر عن الطعام، والأيام المتبقية ${n}. وبعدها تبدأ بمخزون أوّلي.`, note: (d) => `المخزون في نهاية اليوم ${d} من عمر القرية. توقّع للقرية كما هي اليوم.`,
    works: { fisher: "الطعام: يأتي الصيادون بسمك طازج كل يوم.", hunter: "الطعام: يأتي القنّاص بالطرائد كل يوم.", dairy: "الطعام: يصنع من حليب المراعي جبناً يُحفظ.", backhaus: "الطعام: خبّاز إضافي. الحزمة خبزاً تُشبع ضعف ما تُشبعه عصيدةً.", store: (n) => `الطعام: مكان لـ${n} حزمة حبوب إضافية. وما زاد عن المكان يفسد.`, millrow: "الطعام: طحّانان إضافيان يطحنان الحبوب للخبّازين.", harvest3: "الطعام (المرحلة 3): لا يُتلف الفيضان إلا نصف ما كان يُتلفه من الحصاد.", lighthouse1: "الطعام: يصيد صيادوك في الشتاء بقدر ما يصيدون في الربيع." },
  },
  hi: {
    title: "भोजन और नए परिवार", store: "अनाज भंडार", sheaves: (n, c) => `${n} / ${c} पूले`, flour: "आटा", cheese: "पनीर", lasts: "भंडार और फ़सल चलेंगे", year: "एक साल से ज़्यादा", days: (n) => `लगभग ${n} दिन`,
    verdict: { frei: "भोजन नए परिवारों के लिए भी काफ़ी है। नए परिवार सामान्य गति से आते हैं।", nahrung: "कुछ भोजन बचाकर रखने पर अभी और परिवारों के लिए काफ़ी नहीं है। जो यहाँ रहते हैं, वे रहेंगे। भोजन फिर काफ़ी होते ही नए परिवार आएँगे।", wohnung: "भोजन काफ़ी है, पर अभी और घरों के लिए जगह नहीं है।", mangel: "आज भोजन कम है, इसलिए कोई नहीं आता। जो यहाँ रहते हैं, वे रहेंगे।" },
    schonfrist: (n) => `तुम्हारा गाँव नया है और अभी छूट में है: ${n} दिन और, परिवार भोजन की परवाह किए बिना आते हैं। उसके बाद वह एक शुरुआती भंडार के साथ शुरू करता है।`, note: (d) => `गाँव के दिन ${d} के अंत का भंडार। अनुमान आज जैसे गाँव के लिए है।`,
    works: { fisher: "भोजन: मछुआरे रोज़ ताज़ी मछली लाते हैं।", hunter: "भोजन: शिकारी रोज़ शिकार लाता है।", dairy: "भोजन: चरागाहों के दूध से टिकने वाला पनीर बनाता है।", backhaus: "भोजन: एक और नानबाई। रोटी बनकर एक पूला दलिये से दुगने लोगों का पेट भरता है।", store: (n) => `भोजन: ${n} और पूले अनाज की जगह। जगह से ज़्यादा अनाज ख़राब हो जाता है।`, millrow: "भोजन: दो और चक्कीवाले, जो नानबाइयों के लिए अनाज पीसते हैं।", harvest3: "भोजन (चरण 3): बाढ़ से फ़सल का नुक़सान आधा ही होता है।", lighthouse1: "भोजन: तुम्हारे मछुआरे सर्दियों में वसंत जितनी मछली पकड़ते हैं।" },
  },
  zh: {
    title: "食物与迁入", store: "粮仓", sheaves: (n, c) => `${n} / ${c} 捆`, flour: "面粉", cheese: "奶酪", lasts: "存粮与收成可维持", year: "一年以上", days: (n) => `约 ${n} 天`,
    verdict: { frei: "食物也够新来的家庭吃。迁入按平常的速度进行。", nahrung: "留出储备后，目前食物不够更多家庭吃。已住在这里的人会留下。食物再次充足时，迁入就会继续。", wohnung: "食物充足，但眼下没有地方再盖房子。", mangel: "今天食物不足，所以没有人迁入。已住在这里的人会留下。" },
    schonfrist: (n) => `你的村庄刚建立，仍在豁免期：还有 ${n} 天，家庭迁入不受食物影响。之后村庄会带着一份起始存粮开始。`, note: (d) => `村庄第 ${d} 天结束时的存粮。预估按村庄今天的样子计算。`,
    works: { fisher: "食物：渔夫每天带来鲜鱼。", hunter: "食物：猎人每天带来野味。", dairy: "食物：把牧场的牛奶做成耐存的奶酪。", backhaus: "食物：多一名面包师。一捆谷物做成面包，能喂饱的人是煮粥的两倍。", store: (n) => `食物：可多存 ${n} 捆谷物。超出的部分会变质。`, millrow: "食物：多两名磨坊工，为面包师磨粮。", harvest3: "食物（第 3 期）：洪水造成的收成损失只剩一半。", lighthouse1: "食物：渔夫冬天的收获和春天一样多。" },
  },
  ja: {
    title: "食べ物と移住", store: "穀物の蓄え", sheaves: (n, c) => `${n} / ${c} 束`, flour: "小麦粉", cheese: "チーズ", lasts: "蓄えと収穫でもつ期間", year: "一年以上", days: (n) => `約${n}日`,
    verdict: { frei: "食べ物は新しい家族の分も足りています。移住はいつもの速さで進みます。", nahrung: "備えを残すと、今はこれ以上の家族の分の食べ物が足りません。今住んでいる人はそのまま残ります。また足りるようになれば、移住が再開します。", wohnung: "食べ物は足りていますが、今は家を増やす場所がありません。", mangel: "今日は食べ物が足りないため、誰も移り住みません。今住んでいる人はそのまま残ります。" },
    schonfrist: (n) => `あなたの村は新しく、まだ対象外です。あと${n}日は、食べ物に関係なく家族が移り住みます。その後は最初の蓄えを持って始まります。`, note: (d) => `村の${d}日目の終わりの蓄え。見通しは今日の村の姿で計算しています。`,
    works: { fisher: "食べ物：漁師が毎日新鮮な魚を運びます。", hunter: "食べ物：猟師が毎日獲物を運びます。", dairy: "食べ物：牧場の乳を、日もちするチーズにします。", backhaus: "食べ物：パン職人が1人増えます。パンにすると、1束で粥の2倍の人が満腹になります。", store: (n) => `食べ物：穀物をあと${n}束しまえます。入りきらない分は傷みます。`, millrow: "食べ物：パン職人のために粉をひく粉屋が2人増えます。", harvest3: "食べ物（第3段階）：洪水で失う収穫が半分で済みます。", lighthouse1: "食べ物：漁師は冬も春と同じだけ獲れます。" },
  },
};
const LAGER = { granary: "bonusKornspeicher", granary2: "bonusSpeicher2", granary3: "bonusSpeicher3", rank2: "bonusBauernmarkGeselle" } as const;
/** The food line of a purchase, or null: items without an effect on food have none. `fmt` formats the number for the language. */
export function nahrungsnotiz(item: string, lang: Lang, fmt: (n: number) => string): string | null {
  const w = NAHRUNG_LAGE[lang].works;
  if (item in LAGER) return w.store(fmt(PARAMETER[LAGER[item as keyof typeof LAGER]].wert!));
  return item === "fisher" || item === "hunter" || item === "dairy" || item === "backhaus" || item === "millrow" || item === "harvest3" || item === "lighthouse1" ? w[item] : null;
}
