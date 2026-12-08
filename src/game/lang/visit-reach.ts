import type { Lang } from "../i18n";

/** Texts that tell the player which villages a visit counts in (visit-reach.ts). `list` is "Name ↗ · Name ↓". */
type V = {
  inReach: (list: string) => string;
  none: string;
  far: (name: string, list: string) => string;
  farNone: (name: string) => string;
  mark: string;
};
export const VISIT_REACH_TEXT: Record<Lang, V> = {
  de: {
    inReach: (l) => `In Besuchsweite: ${l}`,
    none: "Kein Dorf liegt in Besuchsweite. Der Fürst tauscht den Erlass auf Wunsch.",
    far: (n, l) =>
      `${n} liegt zu weit entfernt – der Besuch zählt nicht für den Erlass. In Besuchsweite: ${l}`,
    farNone: (n) => `${n} liegt zu weit entfernt – der Besuch zählt nicht für den Erlass.`,
    mark: "Besuch zählt für den Erlass",
  },
  en: {
    inReach: (l) => `Within visiting range: ${l}`,
    none: "No village lies within visiting range. The Prince will swap the decree if you ask.",
    far: (n, l) =>
      `${n} is too far away – the visit does not count for the decree. Within visiting range: ${l}`,
    farNone: (n) => `${n} is too far away – the visit does not count for the decree.`,
    mark: "A visit counts for the decree",
  },
  fr: {
    inReach: (l) => `À portée de visite : ${l}`,
    none: "Aucun village n'est à portée de visite. Le prince échange le décret sur demande.",
    far: (n, l) =>
      `${n} est trop loin – la visite ne compte pas pour le décret. À portée de visite : ${l}`,
    farNone: (n) => `${n} est trop loin – la visite ne compte pas pour le décret.`,
    mark: "Une visite compte pour le décret",
  },
  es: {
    inReach: (l) => `Al alcance de una visita: ${l}`,
    none: "Ninguna aldea está al alcance de una visita. El Príncipe cambia el decreto si lo pedís.",
    far: (n, l) =>
      `${n} está demasiado lejos: la visita no cuenta para el decreto. Al alcance de una visita: ${l}`,
    farNone: (n) => `${n} está demasiado lejos: la visita no cuenta para el decreto.`,
    mark: "Una visita cuenta para el decreto",
  },
  ar: {
    inReach: (l) => `ضمن مدى الزيارة: ${l}`,
    none: "لا توجد قرية ضمن مدى الزيارة. يبدّل الأمير المرسوم إن طلبت.",
    far: (n, l) => `${n} بعيدة جدًا – الزيارة لا تُحتسب للمرسوم. ضمن مدى الزيارة: ${l}`,
    farNone: (n) => `${n} بعيدة جدًا – الزيارة لا تُحتسب للمرسوم.`,
    mark: "الزيارة تُحتسب للمرسوم",
  },
  hi: {
    inReach: (l) => `भेंट की दूरी में: ${l}`,
    none: "कोई गाँव भेंट की दूरी में नहीं है। कहने पर राजकुमार आदेश बदल देते हैं।",
    far: (n, l) => `${n} बहुत दूर है – यह भेंट आदेश के लिए नहीं गिनी जाएगी। भेंट की दूरी में: ${l}`,
    farNone: (n) => `${n} बहुत दूर है – यह भेंट आदेश के लिए नहीं गिनी जाएगी।`,
    mark: "भेंट आदेश के लिए गिनी जाती है",
  },
  zh: {
    inReach: (l) => `可拜访的村庄：${l}`,
    none: "没有村庄在可拜访的范围内。亲王可应您的请求更换敕令。",
    far: (n, l) => `${n}太远了——这次拜访不计入敕令。可拜访的村庄：${l}`,
    farNone: (n) => `${n}太远了——这次拜访不计入敕令。`,
    mark: "拜访可计入敕令",
  },
  ja: {
    inReach: (l) => `訪問できる村：${l}`,
    none: "訪問できる範囲に村がありません。領主に頼めば布告を替えてもらえます。",
    far: (n, l) => `${n}は遠すぎます。この訪問は布告に数えられません。訪問できる村：${l}`,
    farNone: (n) => `${n}は遠すぎます。この訪問は布告に数えられません。`,
    mark: "訪問が布告に数えられます",
  },
};
