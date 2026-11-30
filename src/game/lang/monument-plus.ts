import type { Lang } from "../i18n";

/**
 * D15 (monument-price.ts): what Dom, Universität and Klostergarten do in addition from monumentSince(realm) on.
 * Shown under the monument's description only where the new effects count; the values are the real ones
 * (sickness.ts, households.ts, prosperity.ts). Instalment texts reuse lang/civic.ts (rate, pay, paid).
 */
type Text = { cathedral: string; university: string; orangery: string };
export const MONUMENT_PLUS: Record<Lang, Text> = {
  de: {
    cathedral: "Dazu: Das fertige Domspital (Abschnitt 4) senkt das Krankheitsrisiko das ganze Jahr um ein Drittel und versorgt zusätzliche Haushalte – wie eine halbe Gemeinwesen-Einrichtung.",
    university: "Dazu: Die Universität hebt den Wohlstand. Fertig gebaut: 1 – die Dozenten bilden Fachleute aus (+2 Punkte), 2 – Kanzlei und Boten (+2), 4 – Promotion (+2). Mehr Fachleute und Wohlhabende zahlen mehr Steuer.",
    orangery: "Dazu: Ab Bezahlung von Abschnitt 2 heilt der Garten auch neben einer Kräuterhütte – das Krankheitsrisiko sinkt um ein Viertel. Vollendet ernährt er zusätzliche Haushalte – wie ein Viertel Nahrungsgebäude.",
  },
  en: {
    cathedral: "In addition: the finished cathedral hospital (stage 4) cuts the risk of sickness by a third all year and supports more households – like half a community facility.",
    university: "In addition: the university raises prosperity. Once built: 1 – the lecturers train skilled people (+2 points), 2 – chancery and messengers (+2), 4 – graduation (+2). More skilled and wealthy residents pay more tax.",
    orangery: "In addition: once stage 2 is paid, the garden heals beside a herb hut too – the risk of sickness falls by a quarter. Complete, it feeds more households – like a quarter of a food building.",
  },
  fr: {
    cathedral: "En plus : l'hôpital de la cathédrale achevé (étape 4) réduit d'un tiers le risque de maladie toute l'année et fait vivre davantage de foyers – comme la moitié d'un équipement communal.",
    university: "En plus : l'université élève la prospérité. Une fois bâtie : 1 – les maîtres forment des gens de métier (+2 points), 2 – chancellerie et messagers (+2), 4 – doctorat (+2). Plus d'artisans qualifiés et de riches paient plus d'impôt.",
    orangery: "En plus : dès l'étape 2 payée, le jardin soigne aussi à côté d'une hutte aux herbes – le risque de maladie baisse d'un quart. Achevé, il nourrit davantage de foyers – comme un quart de bâtiment de vivres.",
  },
  es: {
    cathedral: "Además: el hospital de la catedral terminado (fase 4) reduce un tercio el riesgo de enfermedad todo el año y sostiene más hogares, como media instalación comunal.",
    university: "Además: la universidad eleva la prosperidad. Una vez construida: 1 – los maestros forman gente de oficio (+2 puntos), 2 – cancillería y mensajeros (+2), 4 – doctorado (+2). Más vecinos cualificados y acomodados pagan más impuestos.",
    orangery: "Además: desde que se paga la fase 2, el jardín cura también junto a una cabaña de hierbas: el riesgo de enfermedad baja una cuarta parte. Terminado, alimenta más hogares, como un cuarto de edificio de víveres.",
  },
  ar: {
    cathedral: "إضافةً: مستشفى الكاتدرائية بعد اكتماله (المرحلة 4) يخفض خطر المرض بمقدار الثلث طوال العام ويعيل أسرًا أكثر – مثل نصف مرفق أهلي.",
    university: "إضافةً: الجامعة ترفع الرخاء. بعد البناء: 1 – الأساتذة يخرّجون أهل الحِرف (+2 نقطة)، 2 – الديوان والسعاة (+2)، 4 – الإجازة (+2). كثرة أهل الحِرف والميسورين تعني ضرائب أكثر.",
    orangery: "إضافةً: منذ دفع المرحلة 2 يداوي البستان أيضًا بجوار كوخ الأعشاب – فينخفض خطر المرض بمقدار الربع. وعند اكتماله يطعم أسرًا أكثر – مثل ربع مبنى غذاء.",
  },
  hi: {
    cathedral: "साथ ही: पूरा बना गिरजाघर-अस्पताल (चरण 4) साल भर बीमारी का जोखिम एक-तिहाई घटाता है और अधिक परिवारों को सँभालता है – आधी सामुदायिक सुविधा की तरह।",
    university: "साथ ही: विश्वविद्यालय समृद्धि बढ़ाता है। बन जाने पर: 1 – अध्यापक कुशल लोग तैयार करते हैं (+2 अंक), 2 – दफ़्तर और संदेशवाहक (+2), 4 – उपाधि (+2)। अधिक कुशल और संपन्न निवासी अधिक कर देते हैं।",
    orangery: "साथ ही: चरण 2 का भुगतान होते ही बाग़ जड़ी-बूटी की झोपड़ी के साथ भी इलाज करता है – बीमारी का जोखिम एक-चौथाई घटता है। पूरा होने पर वह अधिक परिवारों का पेट भरता है – चौथाई खाद्य भवन की तरह।",
  },
  zh: {
    cathedral: "此外：建成的主教座堂医院（第4期）全年将患病风险降低三分之一，并供养更多住户——相当于半座公共设施。",
    university: "此外：大学提升繁荣度。建成后：1 – 讲师培养熟练工匠（+2点），2 – 文书处与信使（+2），4 – 授予学位（+2）。熟练与富裕的居民越多，税收越多。",
    orangery: "此外：第2期付款后，即使已有草药小屋，花园也能治病——患病风险降低四分之一。全部建成后可多养活一些住户——相当于四分之一座食物建筑。",
  },
  ja: {
    cathedral: "さらに：完成した大聖堂の施療院（第4段階）は一年を通じて病気の危険を3分の1減らし、より多くの世帯を支えます――共同施設の半分に相当します。",
    university: "さらに：大学は繁栄度を高めます。完成ごとに：1 – 講師が職人を育てる（+2ポイント）、2 – 書記局と使者（+2）、4 – 学位授与（+2）。熟練者や裕福な住民が増え、税収が増えます。",
    orangery: "さらに：第2段階を支払うと、薬草小屋があっても庭園が病を癒やします――病気の危険が4分の1減ります。完成すると、より多くの世帯を養います――食料の建物の4分の1に相当します。",
  },
};

/** Buildings that had no rule effect until the switch (monument-price.ts WAY_WORKS, FOUNTAIN_FOOD): shown under their description where it counts. */
type More = { millrow: string; hammerworks: string; fountain: string };
export const BUILDING_PLUS: Record<Lang, More> = {
  de: { millrow: "Dazu: +2 Bürgerwerke für den Wohlstand.", hammerworks: "Dazu: +2 Bürgerwerke für den Wohlstand.", fountain: "Dazu: Die fertige Brunnensäule (Abschnitt 3) bringt sauberes Wasser auf den Markt und versorgt zusätzliche Haushalte – wie ein Viertel Nahrungsgebäude." },
  en: { millrow: "In addition: +2 civic works toward prosperity.", hammerworks: "In addition: +2 civic works toward prosperity.", fountain: "In addition: the finished fountain column (stage 3) brings clean water to the market and supports more households – like a quarter of a food building." },
  fr: { millrow: "En plus : +2 ouvrages civiques pour la prospérité.", hammerworks: "En plus : +2 ouvrages civiques pour la prospérité.", fountain: "En plus : la colonne de la fontaine achevée (étape 3) amène de l'eau pure au marché et fait vivre davantage de foyers – comme un quart de bâtiment de vivres." },
  es: { millrow: "Además: +2 obras cívicas para la prosperidad.", hammerworks: "Además: +2 obras cívicas para la prosperidad.", fountain: "Además: la columna de la fuente terminada (fase 3) lleva agua limpia al mercado y sostiene más hogares, como un cuarto de edificio de víveres." },
  ar: { millrow: "إضافةً: +2 من الأعمال الأهلية للرخاء.", hammerworks: "إضافةً: +2 من الأعمال الأهلية للرخاء.", fountain: "إضافةً: عمود النافورة بعد اكتماله (المرحلة 3) يجلب ماءً نقيًا إلى السوق ويعيل أسرًا أكثر – مثل ربع مبنى غذاء." },
  hi: { millrow: "साथ ही: समृद्धि के लिए +2 नागरिक निर्माण।", hammerworks: "साथ ही: समृद्धि के लिए +2 नागरिक निर्माण।", fountain: "साथ ही: पूरा बना फव्वारा-स्तंभ (चरण 3) बाज़ार में साफ़ पानी लाता है और अधिक परिवारों को सँभालता है – चौथाई खाद्य भवन की तरह।" },
  zh: { millrow: "此外：繁荣计入2项公共建设。", hammerworks: "此外：繁荣计入2项公共建设。", fountain: "此外：建成的喷泉立柱（第3期）为集市带来净水，供养更多住户——相当于四分之一座食物建筑。" },
  ja: { millrow: "さらに：繁栄のための市民事業+2。", hammerworks: "さらに：繁栄のための市民事業+2。", fountain: "さらに：完成した噴水の柱（第3段階）が市場に清らかな水をもたらし、より多くの世帯を支えます――食料の建物の4分の1に相当します。" },
};
