import type { Lang } from "../i18n";
import { GEMEINDEBAU_WOHLSTAND as N } from "../gemeindebau-wohlstand";

/** Zweite Wirkungszeile jeder Baustufe von Spital und Waage; gezeigt erst ab dem Stichtag (gemeindebau-wohlstand.ts gemeindebauActive). */
export const GEMEINDEBAU_T: Record<Lang, string> = {
  de: `Dazu: Fertig gebaut hebt diese Stufe den Wohlstand um ${N} Punkte. Mehr Fachleute und Wohlhabende zahlen mehr Steuer.`,
  en: `In addition: once built, this stage raises prosperity by ${N} points. More skilled and wealthy residents pay more tax.`,
  fr: `En plus : une fois bâtie, cette étape élève la prospérité de ${N} points. Plus d'artisans qualifiés et de riches paient plus d'impôt.`,
  es: `Además: una vez construida, esta etapa eleva la prosperidad en ${N} puntos. Más vecinos cualificados y acomodados pagan más impuestos.`,
  ar: `إضافةً: بعد البناء ترفع هذه المرحلة الرخاء بمقدار ${N} نقطة. كثرة أهل الحِرف والأثرياء تزيد الضرائب.`,
  hi: `साथ ही: बन जाने पर यह चरण समृद्धि को ${N} अंक बढ़ाता है। अधिक कुशल और धनी निवासी अधिक कर देते हैं।`,
  zh: `此外：建成后，这一阶段使繁荣度提高${N}点。熟练与富裕的居民越多，税收越多。`,
  ja: `さらに：完成すると、この段階は繁栄度を${N}ポイント高めます。熟練者や裕福な住民が増え、税収が増えます。`,
};
