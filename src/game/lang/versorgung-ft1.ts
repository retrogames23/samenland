import type { Lang } from "../i18n";

/**
 * FT1 (versorgung-ft1.ts, P2-B08/B09): what Backhaus 2/3 and the finished Erntedankhalle 2 add to the household capacity.
 * Shown only where ft1Active(realm, now) holds – before the switch these steps act on the larder only. The fractions
 * are the real ones (BACKHAUS_STEP_FOOD, HARVEST2_FOOD; versorgung-ft1.test.ts checks every language against them).
 */
type Text = { backhaus2: string; backhaus3: string; harvest: string };
export const FT1_PLUS: Record<Lang, Text> = {
  de: {
    backhaus2: "Dazu: mehr Platz für Haushalte – wie ein Sechzehntel eines Versorgungsbaus.",
    backhaus3: "Dazu: mehr Platz für Haushalte – wie ein weiteres Achtel eines Versorgungsbaus.",
    harvest: "Dazu: Der fertige Abschnitt 2 der Erntedankhalle schafft mehr Platz für Haushalte – wie ein Viertel eines Versorgungsbaus.",
  },
  en: {
    backhaus2: "In addition: more room for households – like a sixteenth of a supply building.",
    backhaus3: "In addition: more room for households – like a further eighth of a supply building.",
    harvest: "In addition: the finished stage 2 of the harvest hall makes room for more households – like a quarter of a supply building.",
  },
  fr: {
    backhaus2: "En plus : plus de place pour les foyers – comme un seizième de bâtiment d'approvisionnement.",
    backhaus3: "En plus : plus de place pour les foyers – comme un huitième supplémentaire de bâtiment d'approvisionnement.",
    harvest: "En plus : l'étape 2 achevée de la halle des moissons fait de la place à davantage de foyers – comme un quart de bâtiment d'approvisionnement.",
  },
  es: {
    backhaus2: "Además: más sitio para hogares, como un dieciseisavo de edificio de abastecimiento.",
    backhaus3: "Además: más sitio para hogares, como otro octavo de edificio de abastecimiento.",
    harvest: "Además: la fase 2 terminada de la sala de la cosecha da sitio a más hogares, como un cuarto de edificio de abastecimiento.",
  },
  ar: {
    backhaus2: "إضافةً: متسع أكبر للأسر – مثل جزء من ستة عشر من مبنى تموين.",
    backhaus3: "إضافةً: متسع أكبر للأسر – مثل ثُمن آخر من مبنى تموين.",
    harvest: "إضافةً: المرحلة 2 المكتملة من قاعة الحصاد تفسح المجال لأسر أكثر – مثل ربع مبنى تموين.",
  },
  hi: {
    backhaus2: "साथ ही: परिवारों के लिए अधिक जगह – एक आपूर्ति भवन के सोलहवें हिस्से जितनी।",
    backhaus3: "साथ ही: परिवारों के लिए अधिक जगह – एक आपूर्ति भवन के एक और आठवें हिस्से जितनी।",
    harvest: "साथ ही: फ़सल-उत्सव भवन का पूरा बना चरण 2 अधिक परिवारों के लिए जगह बनाता है – एक आपूर्ति भवन के चौथाई जितनी।",
  },
  zh: {
    backhaus2: "此外：可容纳更多住户——相当于十六分之一座供给建筑。",
    backhaus3: "此外：可容纳更多住户——再相当于八分之一座供给建筑。",
    harvest: "此外：建成的丰收礼堂第2期可容纳更多住户——相当于四分之一座供给建筑。",
  },
  ja: {
    backhaus2: "さらに：より多くの世帯が住めます――供給の建物の16分の1に相当します。",
    backhaus3: "さらに：より多くの世帯が住めます――供給の建物のさらに8分の1に相当します。",
    harvest: "さらに：完成した収穫祭の館の第2段階で、より多くの世帯が住めます――供給の建物の4分の1に相当します。",
  },
};
