import type { Lang } from "../i18n";

/**
 * FT2-1 (ft2-1.ts, migration 0207): texts shown only where ft21Active(realm, now) holds. Before the stichtag every card,
 * the Dorfbuch and the economy chapter show their former texts unchanged.
 *   officeIntro  intro of the title card (replaces office.intro, which speaks of costs)
 *   free         price label of a free appointment
 *   retired      Herberge 2/3 card line for a step not bought: no longer sold
 *   retiredMsg   answer to a refused purchase ('item retired')
 *   material     economy chapter, section on materials (replaces ECONOMY.material: offices of honour need none)
 *   guide        economy chapter, own section
 *   book         Dorfbuch, section "Zunftlade & Ämter" (book-at.ts bookChapters, same position in every language)
 */
type Pair = [string, string];
type Text = { officeIntro: string; free: string; retired: string; retiredMsg: string; material: Pair; guide: Pair; book: Pair };
export const FT2_1_TEXT: Record<Lang, Text> = {
  de: {
    officeIntro: "Die Bürgerschaft ernennt ihren Vorsteher zu Ehrenämtern. Ein Ehrenamt kostet keine Mark und kein Material und bringt dauerhafte Vorteile.",
    free: "kostenlos",
    retired: "Nicht mehr erhältlich: Stufe 2 und 3 der Gesellenherberge werden nicht mehr verkauft. Bereits gekaufte Stufen bleiben und wirken weiter.",
    retiredMsg: "Diese Ausbaustufe wird nicht mehr verkauft.",
    material: ["Was Bauten an Material brauchen", "Vor jedem Kauf siehst du, wie viel Holz und Stein der Bau braucht. Gewöhnliche Bauten und Ausbauten brauchen 1 Holz je 20 Mark Preis und, ab einem Preis von 500 Mark, zusätzlich 1 Stein je 30 Mark. Abschnitte von Prestigebauten und Zunftränge brauchen die Hälfte: 1 Holz je 40 Mark und, ab 500 Mark, 1 Stein je 60 Mark. Die Abschnitte des Marktbrunnens brauchen 1 Holz je 200 Mark und 1 Stein je 300 Mark. Ehrenämter, Truhen, Dienste und Märkte brauchen kein Material."],
    guide: ["Ehrenämter kostenlos, Herberge ohne Stufe 2 und 3", "Ehrenämter kosten jetzt keine Mark und kein Material mehr. Die Voraussetzungen bleiben: Charta, Zunftrang und Stadtrang. Ein kostenlos verliehenes Ehrenamt zählt nicht als Kauf für Aufgaben und Erlasse; bereits bezahlte Ehrenämter zählen weiter. Stufe 2 und 3 der Gesellenherberge werden nicht mehr verkauft. Wer sie schon gekauft hat, behält sie mit ihrer Wirkung. Die Gesellenherberge selbst bleibt kaufbar. Nichts wird erstattet, nichts wird zurückgerechnet."],
    book: ["Zunftlade & Ämter", "Mit dem Zunftbau deines Weges kannst du Geselle und später Meister werden; danach verleiht die Bürgerschaft dem Schulzen Ehrenämter mit weiteren Vorteilen. Ehrenämter kosten keine Mark und kein Material."],
  },
  en: {
    officeIntro: "The citizens raise their headman to honorary offices. An office costs no mark and no materials and brings lasting benefits.",
    free: "free",
    retired: "No longer available: stages 2 and 3 of the journeymen's hostel are no longer sold. Stages already bought remain and keep working.",
    retiredMsg: "This upgrade is no longer sold.",
    material: ["What buildings need in materials", "Before every purchase you see how much wood and stone the building needs. Ordinary buildings and upgrades need 1 wood per 20 mark of price and, from a price of 500 mark, also 1 stone per 30 mark. Stages of prestige buildings and guild ranks need half: 1 wood per 40 mark and, from 500 mark, 1 stone per 60 mark. The stages of the market fountain need 1 wood per 200 mark and 1 stone per 300 mark. Offices of honour, chests, services and markets need no materials."],
    guide: ["Free offices of honour, hostel without stages 2 and 3", "Offices of honour now cost no mark and no materials. The requirements stay: charter, guild rank and town rank. An office granted for free does not count as a purchase for tasks and decrees; offices already paid for still count. Stages 2 and 3 of the journeymen's hostel are no longer sold. Whoever already bought them keeps them and their effect. The hostel itself can still be bought. Nothing is refunded, nothing is recalculated."],
    book: ["Guild chest & offices", "With your path's guild building you can become journeyman and later master; then the townsfolk grant the headman honorary offices with further benefits. Offices of honour cost no mark and no materials."],
  },
  fr: {
    officeIntro: "Les habitants élèvent leur bourgmestre à des charges honorifiques. Une charge ne coûte ni marc ni matériau et apporte des avantages durables.",
    free: "gratuit",
    retired: "Plus disponible : les paliers 2 et 3 de l'auberge des compagnons ne sont plus vendus. Les paliers déjà achetés restent et continuent d'agir.",
    retiredMsg: "Cette amélioration n'est plus vendue.",
    material: ["Ce que les bâtiments exigent en matériaux", "Avant chaque achat, tu vois combien de bois et de pierre le bâtiment exige. Les bâtiments ordinaires et les améliorations exigent 1 bois par 20 marcs de prix et, à partir d'un prix de 500 marcs, en plus 1 pierre par 30 marcs. Les étapes des monuments et les rangs de corporation en exigent la moitié : 1 bois par 40 marcs et, à partir de 500 marcs, 1 pierre par 60 marcs. Les étapes de la fontaine du marché exigent 1 bois par 200 marcs et 1 pierre par 300 marcs. Les charges d'honneur, les coffres, les services et les marchés n'exigent aucun matériau."],
    guide: ["Charges d'honneur gratuites, auberge sans paliers 2 et 3", "Les charges d'honneur ne coûtent désormais ni marc ni matériau. Les conditions restent : charte, rang de corporation et rang de la ville. Une charge accordée gratuitement ne compte pas comme achat pour les tâches et les décrets ; les charges déjà payées comptent toujours. Les paliers 2 et 3 de l'auberge des compagnons ne sont plus vendus. Qui les a déjà achetés les garde avec leur effet. L'auberge elle-même reste en vente. Rien n'est remboursé, rien n'est recalculé."],
    book: ["Coffre de guilde & charges", "Avec le bâtiment de guilde de ta voie, tu deviens compagnon puis maître ; ensuite les habitants confient au bourgmestre des charges honorifiques aux avantages supplémentaires. Les charges d'honneur ne coûtent ni marc ni matériau."],
  },
  es: {
    officeIntro: "El pueblo eleva a su regidor a cargos honoríficos. Un cargo no cuesta marcos ni material y trae ventajas duraderas.",
    free: "gratis",
    retired: "Ya no disponible: los niveles 2 y 3 de la posada de oficiales ya no se venden. Los niveles ya comprados se quedan y siguen surtiendo efecto.",
    retiredMsg: "Esta mejora ya no se vende.",
    material: ["Qué materiales necesitan los edificios", "Antes de cada compra ves cuánta madera y piedra necesita el edificio. Los edificios corrientes y las mejoras necesitan 1 de madera por cada 20 marcos de precio y, a partir de un precio de 500 marcos, además 1 de piedra por cada 30 marcos. Las fases de los monumentos y los rangos gremiales necesitan la mitad: 1 de madera por cada 40 marcos y, a partir de 500 marcos, 1 de piedra por cada 60 marcos. Las fases de la fuente del mercado necesitan 1 de madera por cada 200 marcos y 1 de piedra por cada 300 marcos. Los cargos de honor, las arcas, los servicios y los mercados no necesitan material."],
    guide: ["Cargos de honor gratis, posada sin niveles 2 y 3", "Los cargos de honor ya no cuestan marcos ni material. Los requisitos siguen: carta, rango gremial y rango de la ciudad. Un cargo concedido gratis no cuenta como compra para tareas y edictos; los cargos ya pagados siguen contando. Los niveles 2 y 3 de la posada de oficiales ya no se venden. Quien ya los compró los conserva con su efecto. La posada misma se puede seguir comprando. No se reembolsa nada, no se recalcula nada."],
    book: ["Arca del gremio y cargos", "Con el edificio gremial de tu senda llegas a oficial y luego a maestro; después el pueblo concede al regidor cargos honoríficos con más ventajas. Los cargos de honor no cuestan marcos ni material."],
  },
  ar: {
    officeIntro: "يرفع الأهالي شيخ بلدتهم إلى مناصب شرفية. المنصب لا يكلّف ماركًا ولا مواد، ويجلب مزايا دائمة.",
    free: "مجانًا",
    retired: "لم يعد متاحًا: لم تعد الدرجتان 2 و3 من نُزُل الصنّاع تُباعان. الدرجات المشتراة من قبل تبقى ويستمر أثرها.",
    retiredMsg: "لم يعد هذا التحسين يُباع.",
    material: ["ما تحتاجه المباني من مواد", "قبل كل شراء ترى كم يحتاج المبنى من خشب وحجر. المباني العادية والتحسينات تحتاج 1 خشب لكل 20 ماركًا من الثمن، وابتداءً من ثمن 500 مارك تحتاج أيضًا 1 حجر لكل 30 ماركًا. مراحل المعالم ومراتب النقابة تحتاج النصف: 1 خشب لكل 40 ماركًا، وابتداءً من 500 مارك 1 حجر لكل 60 ماركًا. مراحل نافورة السوق تحتاج 1 خشب لكل 200 مارك و1 حجر لكل 300 مارك. مناصب الشرف والخزائن والخدمات والأسواق لا تحتاج مواد."],
    guide: ["مناصب الشرف مجانًا، والنُّزُل بلا الدرجتين 2 و3", "لم تعد مناصب الشرف تكلّف ماركًا ولا مواد. وتبقى الشروط: الميثاق ومرتبة النقابة ومرتبة البلدة. المنصب الممنوح مجانًا لا يُحسب شراءً للمهام والمراسيم، أما المناصب المدفوعة من قبل فتبقى محسوبة. لم تعد الدرجتان 2 و3 من نُزُل الصنّاع تُباعان، ومن اشتراهما يحتفظ بهما وبأثرهما. ويبقى النُّزُل نفسه متاحًا للشراء. لا يُستردّ شيء ولا يُعاد حساب شيء."],
    book: ["صندوق النقابة والمناصب", "ببناء نقابة مسلكك تصبح صانعاً ثم معلّماً، وبعدها يمنح الأهالي شيخ البلدة مناصب شرفية بمزايا إضافية. مناصب الشرف لا تكلّف ماركًا ولا مواد."],
  },
  hi: {
    officeIntro: "नगरवासी अपने मुखिया को मानद पद देते हैं। किसी पद पर न कोई Mark लगता है, न कोई सामग्री, और वह स्थायी लाभ देता है।",
    free: "निःशुल्क",
    retired: "अब उपलब्ध नहीं: कारीगर-सराय के स्तर 2 और 3 अब नहीं बिकते। पहले से ख़रीदे गए स्तर बने रहते हैं और असर करते रहते हैं।",
    retiredMsg: "यह विस्तार अब नहीं बिकता।",
    material: ["इमारतों को कितनी सामग्री चाहिए", "हर ख़रीद से पहले तुम देखते हो कि इमारत को कितनी लकड़ी और पत्थर चाहिए। साधारण इमारतों और विस्तारों को दाम के हर 20 Mark पर 1 लकड़ी चाहिए और 500 Mark या उससे अधिक के दाम पर हर 30 Mark पर 1 पत्थर भी। प्रतिष्ठा भवनों के चरणों और श्रेणी-पदों को आधा चाहिए: हर 40 Mark पर 1 लकड़ी और 500 Mark या उससे अधिक पर हर 60 Mark पर 1 पत्थर। बाज़ार के फव्वारे के चरणों को हर 200 Mark पर 1 लकड़ी और हर 300 Mark पर 1 पत्थर चाहिए। मानद पदों, संदूक़ों, सेवाओं और बाज़ारों को कोई सामग्री नहीं चाहिए।"],
    guide: ["मानद पद निःशुल्क, सराय में स्तर 2 और 3 नहीं", "मानद पदों पर अब न कोई Mark लगता है, न कोई सामग्री। शर्तें वही रहती हैं: चार्टर, श्रेणी-पद और नगर-दर्जा। निःशुल्क मिला पद कार्यों और फ़रमानों के लिए ख़रीद नहीं गिना जाता; पहले से भुगतान किए पद गिने जाते रहते हैं। कारीगर-सराय के स्तर 2 और 3 अब नहीं बिकते। जिसने उन्हें पहले ख़रीद लिया, उसके पास वे अपने असर के साथ रहते हैं। सराय ख़ुद ख़रीदी जा सकती है। कुछ भी लौटाया नहीं जाता, कुछ भी दोबारा नहीं गिना जाता।"],
    book: ["श्रेणी-पेटी और पद", "अपने मार्ग के श्रेणी भवन से आप कारीगर और फिर उस्ताद बनते हैं; उसके बाद नगरवासी मुखिया को अतिरिक्त लाभ वाले मानद पद देते हैं। मानद पदों पर न कोई Mark लगता है, न कोई सामग्री।"],
  },
  zh: {
    officeIntro: "市民们为村长授予荣誉官职。官职不花一马克，也不需要材料，并带来长久的好处。",
    free: "免费",
    retired: "已停售：帮工客栈的第2级和第3级不再出售。已购买的等级保留并继续生效。",
    retiredMsg: "此扩建已停售。",
    material: ["建筑需要多少材料", "每次购买前，你都能看到该建筑需要多少木材和石料。普通建筑和扩建每 20 马克价格需要 1 木材，价格达到 500 马克起，每 30 马克还需要 1 石料。荣耀建筑的各期和行会等级只需一半：每 40 马克 1 木材，500 马克起每 60 马克 1 石料。市集喷泉的各期每 200 马克需要 1 木材，每 300 马克需要 1 石料。荣誉职位、钱箱、服务和集市不需要材料。"],
    guide: ["荣誉职位免费，客栈不再有第2、3级", "荣誉职位现在不花马克，也不需要材料。条件不变：宪章、行会等级和城镇等级。免费授予的职位在任务和诏令中不算作购买；已经付款的职位照常计算。帮工客栈的第2级和第3级不再出售。已经买下的人保留它们及其效果。客栈本身仍可购买。不退还任何款项，也不重新计算任何内容。"],
    book: ["行会箱与官职", "建成本道路的行会建筑后，可成为帮工，再成为师傅；之后乡民会授予村长带来更多好处的荣誉官职。荣誉职位不花马克，也不需要材料。"],
  },
  ja: {
    officeIntro: "町の人々が村長を名誉ある官職に任じます。官職にはマルクも資材も要らず、長く続く恩恵をもたらします。",
    free: "無料",
    retired: "販売終了：職人宿の第2段階と第3段階はもう販売されません。購入済みの段階はそのまま残り、効果も続きます。",
    retiredMsg: "この増築はもう販売されていません。",
    material: ["建物に必要な資材", "購入の前には必ず、その建物に木材と石材がどれだけ必要かが表示されます。通常の建物と増築は、価格 20 マルクごとに木材 1、価格が 500 マルク以上なら加えて 30 マルクごとに石材 1 が必要です。威信建築の各段階とギルドの位階はその半分で、40 マルクごとに木材 1、500 マルク以上なら 60 マルクごとに石材 1 です。市場の噴水の各段階は 200 マルクごとに木材 1、300 マルクごとに石材 1 が必要です。名誉職、金箱、サービス、市には資材は要りません。"],
    guide: ["名誉職は無料、職人宿の第2・第3段階は終了", "名誉職にはもうマルクも資材も要りません。条件は変わりません：憲章、ギルドの位階、町の格。無料で授かった名誉職は、課題や布告では購入として数えられません。支払い済みの名誉職は引き続き数えられます。職人宿の第2段階と第3段階はもう販売されません。すでに購入した人は、その段階と効果をそのまま持ち続けます。職人宿そのものは引き続き購入できます。返金も、さかのぼった計算もありません。"],
    book: ["ギルドの箱と役職", "道に応じたギルドの建物を建てると職人、のちに親方になれます。その後、住民が村長に追加の恩恵がある名誉職を授けます。名誉職にはマルクも資材も要りません。"],
  },
};
