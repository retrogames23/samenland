import type { Lang } from "../i18n";

/** Kein geeigneter Platz für den gemeinsamen Zwillingsbau (zwillingsplatz.ts): Er wird nicht gebaut, und niemand kann dafür zahlen. */
export const ZWILLINGSBAU_KEIN_PLATZ: Record<Lang, string> = {
  de: "An der gemeinsamen Straße ist kein Platz frei. Für den Bau weicht kein Haus.",
  en: "There is no free site along the shared road. No house gives way for the building.",
  fr: "Aucun emplacement n'est libre le long de la route commune. Aucune maison ne cède la place à l'ouvrage.",
  es: "No queda ningún solar libre junto al camino común. Ninguna casa cede su sitio a la obra.",
  ar: "لا يوجد موقع شاغر على الطريق المشترك. ولا يُزال أي بيت من أجل البناء.",
  hi: "साझा सड़क के किनारे कोई खाली जगह नहीं है। इस निर्माण के लिए कोई घर नहीं हटता।",
  zh: "共用道路旁没有空地。不会为此工程拆除任何房屋。",
  ja: "共同の道沿いに空いている土地がありません。この建物のために家が立ち退くことはありません。",
};
