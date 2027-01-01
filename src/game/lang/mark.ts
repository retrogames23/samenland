import type { Lang } from "../i18n";
/** The march of the knight story on the map: its name over the land, and the button that cuts the ride short. */
export const MARK_TEXT: Record<Lang, { name: string; skip: string }> = {
  de: { name: "Brookmark", skip: "Ritt überspringen" },
  en: { name: "The Brookmark", skip: "Skip the ride" },
  fr: { name: "La Brookmark", skip: "Passer la chevauchée" },
  es: { name: "La Brookmark", skip: "Saltar la cabalgata" },
  ar: { name: "بروكمارك", skip: "تخطَّ الركوب" },
  hi: { name: "ब्रुकमार्क", skip: "सवारी छोड़ें" },
  zh: { name: "布鲁克边地", skip: "跳过骑行" },
  ja: { name: "ブローク辺境", skip: "道中をとばす" },
};
