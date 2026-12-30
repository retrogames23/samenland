import type { Lang } from "../i18n";

/**
 * Geldpaket (geldpaket.ts, Entscheidungen Stephan 30.12.2026): gezeigt erst ab dem gemeinsamen Zeitpunkt. In allen acht Sprachen inhaltlich gleich.
 *   kauf    Wirkungszeile bei Windmühlenreihe, Hammerwerk und den betroffenen Zunfträngen
 *   works / buys  Absätze in der Anleitung und im Hinweis
 *   truhe   Absatz im Hinweis; die Anleitung nennt die Größen selbst (book-at.ts)
 *   notice  einmaliger Hinweis für Dörfer, die es vorher schon gab
 */
type Pair = readonly [string, string];
export const GELDPAKET_T: Record<Lang, { kauf: string; works: Pair; buys: Pair; truhe: Pair; notice: { title: string; intro: string } }> = {
  de: {
    kauf: "Dazu: hebt den Wohlstand um 1 Punkt, auch wenn deine Bauten ihn sonst nicht weiter heben. Mehr Fachleute und Wohlhabende zahlen mehr Steuer.",
    works: ["Spital und Waage", "Jede fertig gebaute Stufe hebt den Wohlstand um 2 Punkte, auch bei Bauten, die schon stehen. Mehr Fachleute und Wohlhabende zahlen mehr Steuer. Alle bisherigen Wirkungen bleiben."],
    buys: ["Zunftrang, Windmühlenreihe und Hammerwerk", "Je 1 Punkt Wohlstand bringen: der Geselle in der Freien Bauern- & Waldmark und in der Gelehrten- & Kulturstadt, der Meister in der Gelehrten- & Kulturstadt, die Windmühlenreihe und das Hammerwerk der Zünfte. Das gilt auch für frühere Käufe."],
    truhe: ["Gemeindetruhe", "Die Truhe fasst in jeder Ausbaustufe zweieinhalbmal so viel wie vorher: 3.000, 10.000, 25.000 und 62.500 Mark. Das gilt auch für Truhen, die du schon ausgebaut hast."],
    notice: { title: "Mehr Nutzen für dein Geld", intro: "Seit dem 9. Januar bringen Stiftungen und einige Käufe mehr. Eine neu geöffnete Stiftungsstufe kostet dafür auch mehr. An schon geöffneten Stufen und ihrem Preis ändert sich nichts." },
  },
  en: {
    kauf: "In addition: raises prosperity by 1 point, even when your buildings no longer raise it otherwise. More skilled and wealthy residents pay more tax.",
    works: ["Hospital and town scales", "Every finished stage raises prosperity by 2 points, including those already standing. More skilled and wealthy residents pay more tax. All earlier effects remain."],
    buys: ["Guild rank, row of windmills and hammer works", "1 point of prosperity each comes from: the rank of Journeyman in Free farmland and in a Town of learning, the rank of Master in a Town of learning, the Row of windmills and the Guild hammer works. Earlier purchases count too."],
    truhe: ["Village chest", "At every level the chest holds two and a half times as much as before: 3,000, 10,000, 25,000 and 62,500 Mark. This includes chests you have already expanded."],
    notice: { title: "More benefit for your money", intro: "Since 9 January endowments and some purchases bring more. A newly opened endowment stage also costs more. Stages already open keep their price." },
  },
  fr: {
    kauf: "En plus : élève la prospérité de 1 point, même quand tes bâtiments ne l'élèvent plus autrement. Plus d'artisans qualifiés et de riches paient plus d'impôt.",
    works: ["Hôpital et balance publique", "Chaque étape achevée élève la prospérité de 2 points, y compris celles déjà bâties. Plus d'artisans qualifiés et de riches paient plus d'impôt. Tous les effets précédents demeurent."],
    buys: ["Rang de guilde, rangée de moulins et martinet", "Apportent chacun 1 point de prospérité : le rang de Compagnon en Plaine nourricière et en Cité du savoir, le rang de Maître en Cité du savoir, la Rangée de moulins et le Martinet des corporations. Les achats antérieurs comptent aussi."],
    truhe: ["Coffre communal", "À chaque niveau, le coffre contient deux fois et demie la quantité d'avant : 3 000, 10 000, 25 000 et 62 500 marks. Cela vaut aussi pour les coffres déjà agrandis."],
    notice: { title: "Ton argent rapporte davantage", intro: "Depuis le 9 janvier, les dotations et certains achats rapportent davantage. Un palier de dotation nouvellement ouvert coûte aussi plus cher. Les paliers déjà ouverts gardent leur prix." },
  },
  es: {
    kauf: "Además: eleva la prosperidad en 1 punto, incluso cuando tus edificios ya no la elevan de otro modo. Más vecinos cualificados y acomodados pagan más impuestos.",
    works: ["Hospital y báscula pública", "Cada etapa terminada eleva la prosperidad en 2 puntos, también las que ya están en pie. Más vecinos cualificados y acomodados pagan más impuestos. Se mantienen todos los efectos anteriores."],
    buys: ["Rango gremial, hilera de molinos y martinete", "Aportan 1 punto de prosperidad cada uno: el rango de Oficial en Comarca labradora y en Villa del saber, el de Maestro en Villa del saber, la Hilera de molinos y el Martinete gremial. Las compras anteriores también cuentan."],
    truhe: ["Cofre comunal", "En cada nivel el cofre guarda dos veces y media lo de antes: 3.000, 10.000, 25.000 y 62.500 marcos. Vale también para los cofres que ya has ampliado."],
    notice: { title: "Tu dinero rinde más", intro: "Desde el 9 de enero las dotaciones y algunas compras aportan más. Un tramo de dotación recién abierto también cuesta más. Los tramos ya abiertos conservan su precio." },
  },
  ar: {
    kauf: "إضافةً: يرفع الازدهار نقطة واحدة، حتى حين لا ترفعه مبانيك بغير ذلك. كثرة أهل الحِرف والأثرياء تزيد الضرائب.",
    works: ["المارستان وميزان المدينة", "كل مرحلة مكتملة ترفع الازدهار نقطتين، ومنها المراحل القائمة من قبل. كثرة أهل الحِرف والأثرياء تزيد الضرائب. وتبقى كل الآثار السابقة."],
    buys: ["رتبة النقابة وصف الطواحين ومطرقة الطوائف", "نقطة ازدهار واحدة من كلٍّ مما يأتي: رتبة صانع في «أرض فلاحية حرة» وفي «بلدة العلم والمعرفة»، ورتبة معلّم في «بلدة العلم والمعرفة»، وصف الطواحين، ومطرقة الطوائف. وتُحتسب المشتريات السابقة أيضًا."],
    truhe: ["خزنة البلدة", "تتسع الخزنة في كل مستوى لمرتين ونصف ما كانت تتسع له: 3000 و10000 و25000 و62500 مارك. ويشمل ذلك الخزائن التي وسّعتها من قبل."],
    notice: { title: "نفع أكبر لمالك", intro: "منذ 9 يناير تعطي الأوقاف وبعض المشتريات نفعًا أكبر. وتكلّف مرحلة الوقف التي تُفتح حديثًا أكثر أيضًا. أما المراحل المفتوحة من قبل فيبقى سعرها كما هو." },
  },
  hi: {
    kauf: "साथ ही: समृद्धि को 1 अंक बढ़ाता है, तब भी जब तुम्हारे भवन उसे और नहीं बढ़ाते। अधिक कुशल और धनी निवासी अधिक कर देते हैं।",
    works: ["अस्पताल और नगर-तराज़ू", "हर पूरा बना चरण समृद्धि को 2 अंक बढ़ाता है, पहले से खड़े चरण भी। अधिक कुशल और धनी निवासी अधिक कर देते हैं। पहले के सभी प्रभाव बने रहते हैं।"],
    buys: ["संघ-पद, पवनचक्कियों की कतार और हथौड़ा-कारखाना", "इनमें से हर एक समृद्धि का 1 अंक देता है: कृषि-भूमि और विद्या नगरी में कारीगर का पद, विद्या नगरी में उस्ताद का पद, पवनचक्कियों की कतार और श्रेणी का हथौड़ा-कारखाना। पहले की ख़रीद भी गिनी जाती है।"],
    truhe: ["नगर तिजोरी", "हर स्तर पर तिजोरी में पहले से ढाई गुना समाता है: 3000, 10000, 25000 और 62500 मार्क। यह उन तिजोरियों पर भी लागू है जिन्हें तुम पहले बढ़ा चुके हो।"],
    notice: { title: "तुम्हारे धन का अधिक लाभ", intro: "9 जनवरी से दान-निधियाँ और कुछ ख़रीद अधिक लाभ देती हैं। नया खोला गया दान-निधि चरण महँगा भी है। पहले से खुले चरणों का दाम वही रहता है।" },
  },
  zh: {
    kauf: "此外：使繁荣提高1点，即使你的建筑已无法再以其他方式提高它。熟练与富裕的居民越多，税收越多。",
    works: ["济贫院与公秤", "每个建成的阶段使繁荣提高2点，已经建成的也算在内。熟练与富裕的居民越多，税收越多。原有的效果全部保留。"],
    buys: ["行会等级、风车长列与锻锤坊", "以下各项各带来1点繁荣：自由农庄和学识之镇的帮工等级、学识之镇的师傅等级、风车长列和行会锻锤坊。以前的购买也算在内。"],
    truhe: ["村镇金库", "金库每一级的容量都是以前的两倍半：3000、10000、25000和62500马克。已经扩建的金库也一样。"],
    notice: { title: "你的钱更有用了", intro: "自1月9日起，捐助和部分购买带来更多好处。新开启的捐助阶段价格也更高。已经开启的阶段价格不变。" },
  },
  ja: {
    kauf: "さらに：建物による上昇が上限に達していても、繁栄を1ポイント高めます。熟練者や裕福な住民が増え、税収が増えます。",
    works: ["施療院と公設秤", "完成した段階ごとに繁栄が2ポイント上がります。すでに建っている段階も数えます。熟練者や裕福な住民が増え、税収が増えます。これまでの効果はすべて残ります。"],
    buys: ["ギルドの位・風車の並び・鍛造場", "次のそれぞれが繁栄を1ポイント高めます：「自由な農村」と「学びの町」の職人の位、「学びの町」の親方の位、風車の並び、ギルドの鍛造場。以前の購入も数えます。"],
    truhe: ["村の金庫", "金庫はどの段階でも以前の2.5倍入ります：3000・10000・25000・62500マルク。すでに拡張した金庫も同じです。"],
    notice: { title: "お金の使いがいが増えました", intro: "1月9日から、寄進と一部の購入の効果が大きくなりました。新しく開く寄進の段階は値段も上がります。すでに開いた段階の値段は変わりません。" },
  },
};
