import type { Lang } from "../i18n";

/**
 * FT1 (versorgung-ft1.ts, P2-B08/B09): what Backhaus 2/3 and the finished Erntedankhalle 2 add to the household capacity.
 * Shown only where ft1Active(realm, now) holds – before the switch these steps act on the larder only. The fractions
 * are the real ones (BACKHAUS_STEP_FOOD, HARVEST2_FOOD; versorgung-ft1.test.ts checks every language against them).
 */
type Text = { backhaus2: string; backhaus3: string; harvest: string; /** Abschnitt im Wirtschaftskapitel der Anleitung (economy-notice.ts economyChapter), nur wo FT1 gilt. */ guide: [string, string] };
export const FT1_PLUS: Record<Lang, Text> = {
  de: {
    backhaus2: "Dazu: mehr Platz für Haushalte – wie ein Sechzehntel eines Versorgungsbaus.",
    backhaus3: "Dazu: mehr Platz für Haushalte – wie ein weiteres Achtel eines Versorgungsbaus.",
    harvest: "Dazu: Der fertige Abschnitt 2 der Erntedankhalle schafft mehr Platz für Haushalte – wie ein Viertel eines Versorgungsbaus.",
    guide: ["Backhaus und Erntedankhalle: mehr Haushalte", "Der Ausbau des Backhauses und die Erntedankhalle versorgen jetzt wirklich mehr Haushalte. Backhaus Stufe 2 zählt wie ein Sechzehntel eines Versorgungsbaus, Stufe 3 wie ein weiteres Achtel. Der fertig gebaute Abschnitt 2 der Erntedankhalle zählt wie ein Viertel. Das gilt auch für Stufen, die schon bezahlt sind. Nichts wird dadurch weniger."],
  },
  en: {
    backhaus2: "In addition: more room for households – like a sixteenth of a supply building.",
    backhaus3: "In addition: more room for households – like a further eighth of a supply building.",
    harvest: "In addition: the finished stage 2 of the harvest hall makes room for more households – like a quarter of a supply building.",
    guide: ["Bakehouse and harvest hall: more households", "The bakehouse upgrades and the harvest hall now really support more households. Bakehouse stage 2 counts like a sixteenth of a supply building, stage 3 like a further eighth. The finished stage 2 of the harvest hall counts like a quarter. This also holds for stages already paid for. Nothing becomes less because of it."],
  },
  fr: {
    backhaus2: "En plus : plus de place pour les foyers – comme un seizième de bâtiment d'approvisionnement.",
    backhaus3: "En plus : plus de place pour les foyers – comme un huitième supplémentaire de bâtiment d'approvisionnement.",
    harvest: "En plus : l'étape 2 achevée de la halle des moissons fait de la place à davantage de foyers – comme un quart de bâtiment d'approvisionnement.",
    guide: ["Four banal et halle des moissons : plus de foyers", "Les agrandissements du four banal et la halle des moissons font désormais réellement vivre plus de foyers. Le palier 2 du four compte comme un seizième de bâtiment d'approvisionnement, le palier 3 comme un huitième de plus. L'étape 2 achevée de la halle des moissons compte comme un quart. Cela vaut aussi pour les paliers déjà payés. Rien ne diminue pour autant."],
  },
  es: {
    backhaus2: "Además: más sitio para hogares, como un dieciseisavo de edificio de abastecimiento.",
    backhaus3: "Además: más sitio para hogares, como otro octavo de edificio de abastecimiento.",
    harvest: "Además: la fase 2 terminada de la sala de la cosecha da sitio a más hogares, como un cuarto de edificio de abastecimiento.",
    guide: ["Horno comunal y sala de la cosecha: más hogares", "Las ampliaciones del horno comunal y la sala de la cosecha sostienen ahora de verdad más hogares. El nivel 2 del horno cuenta como un dieciseisavo de edificio de abastecimiento, el nivel 3 como otro octavo. La fase 2 terminada de la sala de la cosecha cuenta como un cuarto. Vale también para los niveles ya pagados. Nada disminuye por ello."],
  },
  ar: {
    backhaus2: "إضافةً: متسع أكبر للأسر – مثل جزء من ستة عشر من مبنى تموين.",
    backhaus3: "إضافةً: متسع أكبر للأسر – مثل ثُمن آخر من مبنى تموين.",
    harvest: "إضافةً: المرحلة 2 المكتملة من قاعة الحصاد تفسح المجال لأسر أكثر – مثل ربع مبنى تموين.",
    guide: ["المخبز الجماعي وقاعة الحصاد: أسر أكثر", "توسعات المخبز الجماعي وقاعة الحصاد تعيل الآن فعلًا أسرًا أكثر. الدرجة 2 من المخبز تُحسب مثل جزء من ستة عشر من مبنى تموين، والدرجة 3 مثل ثُمن آخر. والمرحلة 2 المكتملة من قاعة الحصاد تُحسب مثل ربع. ويسري ذلك أيضًا على الدرجات المدفوعة من قبل. ولا ينقص شيء بسبب ذلك."],
  },
  hi: {
    backhaus2: "साथ ही: परिवारों के लिए अधिक जगह – एक आपूर्ति भवन के सोलहवें हिस्से जितनी।",
    backhaus3: "साथ ही: परिवारों के लिए अधिक जगह – एक आपूर्ति भवन के एक और आठवें हिस्से जितनी।",
    harvest: "साथ ही: फ़सल-उत्सव भवन का पूरा बना चरण 2 अधिक परिवारों के लिए जगह बनाता है – एक आपूर्ति भवन के चौथाई जितनी।",
    guide: ["सामुदायिक भट्ठी और फ़सल-उत्सव भवन: अधिक परिवार", "सामुदायिक भट्ठी के विस्तार और फ़सल-उत्सव भवन अब सचमुच अधिक परिवारों का भरण-पोषण करते हैं। भट्ठी का स्तर 2 एक आपूर्ति भवन के सोलहवें हिस्से जितना गिना जाता है, स्तर 3 एक और आठवें हिस्से जितना। फ़सल-उत्सव भवन का पूरा बना चरण 2 चौथाई जितना गिना जाता है। यह पहले से चुकाए गए स्तरों पर भी लागू है। इससे कुछ भी घटता नहीं।"],
  },
  zh: {
    backhaus2: "此外：可容纳更多住户——相当于十六分之一座供给建筑。",
    backhaus3: "此外：可容纳更多住户——再相当于八分之一座供给建筑。",
    harvest: "此外：建成的丰收礼堂第2期可容纳更多住户——相当于四分之一座供给建筑。",
    guide: ["公共烤房与丰收礼堂：更多住户", "公共烤房的扩建和丰收礼堂现在确实能供养更多住户。烤房第2级相当于十六分之一座供给建筑，第3级再相当于八分之一座。建成的丰收礼堂第2期相当于四分之一座。已经付款的等级同样适用。不会因此减少任何东西。"],
  },
  ja: {
    backhaus2: "さらに：より多くの世帯が住めます――供給の建物の16分の1に相当します。",
    backhaus3: "さらに：より多くの世帯が住めます――供給の建物のさらに8分の1に相当します。",
    harvest: "さらに：完成した収穫祭の館の第2段階で、より多くの世帯が住めます――供給の建物の4分の1に相当します。",
    guide: ["共同パン焼き場と収穫祭の館：より多くの世帯", "共同パン焼き場の拡張と収穫祭の館は、いま実際により多くの世帯を支えます。パン焼き場の第2段階は供給の建物の16分の1、第3段階はさらに8分の1に相当します。完成した収穫祭の館の第2段階は4分の1に相当します。すでに支払い済みの段階にも当てはまります。これによって減るものはありません。"],
  },
};
