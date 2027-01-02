import type { Lang } from "../i18n";

/**
 * P2-B10 Meister (meister.ts, Beschluss Stephan 30.12.2026): gezeigt erst ab dem gemeinsamen Zeitpunkt. In allen acht Sprachen inhaltlich gleich.
 *   punkt   hinter der Wirkung des Meisters in der Zunftlade, auch wenn er schon gekauft ist
 *   kauf    Wirkungszeile über dem Kaufknopf
 *   guide   Absatz in der Anleitung
 *   buys    Absatz des Geldpakets (lang/geldpaket.ts) ohne den Meister – der steht dann im eigenen Absatz
 */
type Pair = readonly [string, string];
export const MEISTER_T: Record<Lang, { punkt: string; kauf: string; guide: Pair; buys: Pair }> = {
  de: {
    punkt: "+1 Wohlstand",
    kauf: "Hebt den Wohlstand um 1 Punkt, auch über 100 hinaus. Mehr Fachleute und Wohlhabende zahlen mehr Steuer.",
    guide: ["Meister der Zunft", "Der Meister hebt den Wohlstand in jeder Satzung um 1 Punkt, auch wenn du ihn schon früher gekauft hast. Dieser Punkt zählt als einziger über 100 hinaus, dein Wohlstand kann damit 101 erreichen. Mehr Fachleute und Wohlhabende zahlen mehr Steuer. Das Meisterrecht kostet 2.400 Mark, dazu 20 Holz und 13 Stein."],
    buys: ["Gesellen, Windmühlenreihe und Hammerwerk", "Je 1 Punkt Wohlstand bringen: der Geselle in der Freien Bauern- & Waldmark und in der Gelehrten- & Kulturstadt, die Windmühlenreihe und das Hammerwerk der Zünfte. Das gilt auch für frühere Käufe."],
  },
  en: {
    punkt: "+1 prosperity",
    kauf: "Raises prosperity by 1 point, even beyond 100. More skilled and wealthy residents pay more tax.",
    guide: ["Master of the guild", "The Master raises prosperity by 1 point under every charter, even if you bought the rank earlier. This is the only point that counts beyond 100, so your prosperity can reach 101. More skilled and wealthy residents pay more tax. The Master's right costs 2,400 mark, plus 20 wood and 13 stone."],
    buys: ["Journeymen, row of windmills and hammer works", "1 point of prosperity each comes from: the rank of Journeyman in Free farmland and in a Town of learning, the Row of windmills and the Guild hammer works. Earlier purchases count too."],
  },
  fr: {
    punkt: "+1 prospérité",
    kauf: "Élève la prospérité de 1 point, même au-delà de 100. Plus d'artisans qualifiés et de riches paient plus d'impôt.",
    guide: ["Maître de la guilde", "Le Maître élève la prospérité de 1 point avec chaque charte, même si tu as acheté ce rang plus tôt. C'est le seul point qui compte au-delà de 100 : ta prospérité peut ainsi atteindre 101. Plus d'artisans qualifiés et de riches paient plus d'impôt. Le Droit de maîtrise coûte 2 400 marcs, plus 20 bois et 13 pierre."],
    buys: ["Compagnons, rangée de moulins et martinet", "Apportent chacun 1 point de prospérité : le rang de Compagnon en Plaine nourricière et en Cité du savoir, la Rangée de moulins et le Martinet des corporations. Les achats antérieurs comptent aussi."],
  },
  es: {
    punkt: "+1 prosperidad",
    kauf: "Eleva la prosperidad en 1 punto, incluso por encima de 100. Más vecinos cualificados y acomodados pagan más impuestos.",
    guide: ["Maestro del gremio", "El Maestro eleva la prosperidad en 1 punto con cualquier fuero, aunque hayas comprado el rango antes. Es el único punto que cuenta por encima de 100, así que tu prosperidad puede llegar a 101. Más vecinos cualificados y acomodados pagan más impuestos. El Derecho de maestría cuesta 2.400 marcos, más 20 de madera y 13 de piedra."],
    buys: ["Oficiales, hilera de molinos y martinete", "Aportan 1 punto de prosperidad cada uno: el rango de Oficial en Comarca labradora y en Villa del saber, la Hilera de molinos y el Martinete gremial. Las compras anteriores también cuentan."],
  },
  ar: {
    punkt: "+1 ازدهار",
    kauf: "يرفع الازدهار نقطة واحدة، حتى فوق 100. كثرة أهل الحِرف والأثرياء تزيد الضرائب.",
    guide: ["معلّم النقابة", "يرفع المعلّم الازدهار نقطة واحدة في كل ميثاق، حتى إن كنت قد اشتريت الرتبة من قبل. وهي النقطة الوحيدة التي تُحتسب فوق 100، فقد يبلغ ازدهار بلدتك 101. كثرة أهل الحِرف والأثرياء تزيد الضرائب. يكلّف حق المعلّمية 2400 مارك، إضافةً إلى 20 خشبًا و13 حجرًا."],
    buys: ["الصنّاع وصف الطواحين ومطرقة الطوائف", "نقطة ازدهار واحدة من كلٍّ مما يأتي: رتبة صانع في «أرض فلاحية حرة» وفي «بلدة العلم والمعرفة»، وصف الطواحين، ومطرقة الطوائف. وتُحتسب المشتريات السابقة أيضًا."],
  },
  hi: {
    punkt: "+1 समृद्धि",
    kauf: "समृद्धि को 1 अंक बढ़ाता है, 100 से ऊपर भी। अधिक कुशल और धनी निवासी अधिक कर देते हैं।",
    guide: ["संघ का उस्ताद", "उस्ताद हर अधिकार-पत्र में समृद्धि को 1 अंक बढ़ाता है, भले ही तुमने यह पद पहले ख़रीदा हो। केवल यही अंक 100 से ऊपर गिना जाता है, इसलिए तुम्हारी समृद्धि 101 तक पहुँच सकती है। अधिक कुशल और धनी निवासी अधिक कर देते हैं। उस्ताद का अधिकार 2,400 Mark का है, साथ में 20 लकड़ी और 13 पत्थर।"],
    buys: ["कारीगर, पवनचक्कियों की कतार और हथौड़ा-कारखाना", "इनमें से हर एक समृद्धि का 1 अंक देता है: कृषि-भूमि और विद्या नगरी में कारीगर का पद, पवनचक्कियों की कतार और श्रेणी का हथौड़ा-कारखाना। पहले की ख़रीद भी गिनी जाती है।"],
  },
  zh: {
    punkt: "繁荣+1",
    kauf: "使繁荣提高1点，超过100也有效。熟练与富裕的居民越多，税收越多。",
    guide: ["行会师傅", "无论哪种宪章，师傅都使繁荣提高1点，以前购买的也算在内。只有这1点能超过100，因此你的繁荣最高可达101。熟练与富裕的居民越多，税收越多。师傅资格需要2,400马克，另加20木材和13石料。"],
    buys: ["帮工、风车长列与锻锤坊", "以下各项各带来1点繁荣：自由农庄和学识之镇的帮工等级、风车长列和行会锻锤坊。以前的购买也算在内。"],
  },
  ja: {
    punkt: "繁栄+1",
    kauf: "100を超えても、繁栄を1ポイント高めます。熟練者や裕福な住民が増え、税収が増えます。",
    guide: ["ギルドの親方", "親方はどの憲章でも繁栄を1ポイント高めます。以前に得た位も数えます。100を超えて数えられるのはこの1ポイントだけで、繁栄は最高101になります。熟練者や裕福な住民が増え、税収が増えます。親方の権利は2,400マルクで、ほかに木材20と石材13が必要です。"],
    buys: ["職人・風車の並び・鍛造場", "次のそれぞれが繁栄を1ポイント高めます：「自由な農村」と「学びの町」の職人の位、風車の並び、ギルドの鍛造場。以前の購入も数えます。"],
  },
};
/** Ab dem gemeinsamen Zeitpunkt (platztausch.ts) zählt auch der neue Zwillingsbau über 100 hinaus: „als einziger“ stimmt dann nicht mehr. */
const AUCH: Record<Lang, Pair> = {
  de: ["zählt als einziger über", "zählt auch über"],
  en: ["This is the only point that counts beyond 100,", "This point counts beyond 100 as well,"],
  fr: ["C'est le seul point qui compte au-delà", "Ce point compte aussi au-delà"],
  es: ["Es el único punto que cuenta por", "Este punto cuenta también por"],
  ar: ["وهي النقطة الوحيدة التي تُحتسب فوق 100،", "وتُحتسب هذه النقطة فوق 100 أيضًا،"],
  hi: ["केवल यही अंक 100 से ऊपर", "यह अंक 100 से ऊपर भी"],
  zh: ["只有这1点能超过100，", "这1点可以超过100，"],
  ja: ["100を超えて数えられるのはこの1ポイントだけで、", "この1ポイントは100を超えても数えられ、"],
};
/** Handbuchtext zum Meister; `zwilling`: der neue Zwillingsbau gilt schon. */
export const meisterGuide = (lang: Lang, zwilling: boolean): Pair => { const [titel, text] = MEISTER_T[lang].guide, [nur, auch] = AUCH[lang]; return [titel, zwilling ? text.replace(nur, auch) : text]; };
