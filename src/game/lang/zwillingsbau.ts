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
/** Wirkung eines neuen gemeinsamen Baus (zwillingsplatz.ts zwillingsPunkte), gezeigt erst ab dem Stichtag; davor gilt t.twin.workIntro.
 *  `intro` über den Kaufknöpfen, `punkt` hinter dem fertigen Bau. In allen acht Sprachen inhaltlich gleich. */
export const ZWILLINGSBAU_WIRKUNG: Record<Lang, { intro: string; punkt: string }> = {
  de: { punkt: "+1 Wohlstand", intro: "Jede Stadt zahlt die Hälfte. Gebaut wird, sobald beide Anteile bezahlt sind. Der fertige Bau hebt den Wohlstand beider Städte um 1 Punkt, auch über 100 hinaus. Mehr Fachleute und Wohlhabende zahlen mehr Steuer." },
  en: { punkt: "+1 prosperity", intro: "Each town pays half. Building starts once both shares are paid. The finished building raises the prosperity of both towns by 1 point, even beyond 100. More skilled and wealthy residents pay more tax." },
  fr: { punkt: "+1 prospérité", intro: "Chaque cité verse la moitié des frais. L'édification commence dès que les deux parts sont acquittées. L'ouvrage achevé élève la prospérité des deux cités de 1 point, même au-delà de 100. Plus d'artisans qualifiés et de riches paient plus d'impôt." },
  es: { punkt: "+1 prosperidad", intro: "Cada villa sufragará la mitad. La obra comenzará en cuanto ambas partes abonen su cuota. La obra terminada eleva la prosperidad de ambas villas en 1 punto, incluso por encima de 100. Más vecinos cualificados y acomodados pagan más impuestos." },
  ar: { punkt: "+1 ازدهار", intro: "تسهم كل بلدة بنصف النفقة. وينطلق البناء فور وفاء البلدتين بحصتيهما. ويرفع البناء المكتمل ازدهار البلدتين نقطة واحدة، حتى فوق 100. كثرة أهل الحِرف والأثرياء تزيد الضرائب." },
  hi: { punkt: "+1 समृद्धि", intro: "दोनों नगर आधी-आधी लागत देते हैं। दोनों हिस्से मिलते ही निर्माण शुरू होता है। पूरा बना भवन दोनों नगरों की समृद्धि को 1 अंक बढ़ाता है, 100 से ऊपर भी। अधिक कुशल और धनी निवासी अधिक कर देते हैं।" },
  zh: { punkt: "繁荣+1", intro: "两镇各出一半费用，双方缴清后即可动工。建成后两镇的繁荣各提高1点，超过100也有效。熟练与富裕的居民越多，税收越多。" },
  ja: { punkt: "繁栄+1", intro: "それぞれの町が半額ずつ負担し、両方の支払いが済むと着工します。完成すると、100を超えても両方の町の繁栄が1ポイント高まります。熟練者や裕福な住民が増え、税収が増えます。" },
};
