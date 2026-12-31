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
/** Stichtag gesetzt, aber noch nicht erreicht: Die Datenbank nimmt bis dahin keine Hälfte an. */
export const ZWILLINGSBAU_FRUEH: Record<Lang, (tag: string) => string> = {
  de: (d) => `Gemeinsame Bauten sind ab dem ${d} wieder möglich.`,
  en: (d) => `Joint buildings are possible again from ${d}.`,
  fr: (d) => `Les ouvrages communs seront de nouveau possibles à partir du ${d}.`,
  es: (d) => `Las obras comunes volverán a ser posibles a partir del ${d}.`,
  ar: (d) => `ستعود المباني المشتركة ممكنة ابتداءً من ${d}.`,
  hi: (d) => `साझा निर्माण ${d} से फिर संभव होंगे।`,
  zh: (d) => `自${d}起可再次修建共同建筑。`,
  ja: (d) => `共同建築は${d}から再び可能になります。`,
};
/** Gründung abgelehnt: Dort ist ein Platz für einen gemeinsamen Bau vergeben, oder eine Straße des neuen Dorfs führte darüber. */
export const ZWILLINGSBAU_GRUENDUNG: Record<Lang, string> = {
  de: "Hier haben zwei Dörfer einen Platz für ihren gemeinsamen Bau. Bitte gründe ein paar Felder weiter.",
  en: "Two villages have reserved a site for their joint building here. Please settle a few tiles further on.",
  fr: "Deux villages ont réservé ici un emplacement pour leur ouvrage commun. Fonde ton village quelques cases plus loin.",
  es: "Dos aldeas han reservado aquí un solar para su obra común. Funda tu aldea unas casillas más allá.",
  ar: "حجزت قريتان هنا موقعًا لبنائهما المشترك. أسّس قريتك على بُعد بضعة حقول.",
  hi: "यहाँ दो गाँवों ने अपने साझा निर्माण के लिए जगह सुरक्षित की है। कृपया कुछ खाने आगे बसाएँ।",
  zh: "两个村庄已在此预留共同建筑用地。请在几格之外建村。",
  ja: "ここには二つの村が共同建築の土地を確保しています。数マス離れた場所に村を開いてください。",
};
