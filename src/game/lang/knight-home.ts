import type { Lang } from "../i18n";

/**
 * The new knight comes home (homecoming.ts) and the entry in the village chronicle (chronicle.ts withKnight).
 * `rank` is the title word of the language (princely.ts sir: Ritter / Dame). Texts only.
 */
export const KNIGHT_HOME: Record<Lang, { home: (village: string, rank: string, name: string) => string; chron: (rank: string, name: string) => string }> = {
  de: {
    home: (v, r, n) => `Die Glocken läuten: ${v} empfängt ${r} ${n}. Das Dorf säumt den Weg zum Schulzensitz.`,
    chron: (r, n) => `Der Landesfürst hat ${n} am Hof zum Ritter geschlagen – fortan ${r} ${n}`,
  },
  en: {
    home: (v, r, n) => `The bells are ringing: ${v} welcomes ${r} ${n}. The village lines the way to the mayor's seat.`,
    chron: (r, n) => `The Prince knighted ${n} at court – henceforth ${r} ${n}`,
  },
  fr: {
    home: (v, r, n) => `Les cloches sonnent : ${v} accueille ${r} ${n}. Le village borde le chemin jusqu'au siège du maire.`,
    chron: (r, n) => `Le Prince a adoubé ${n} à la cour – désormais ${r} ${n}`,
  },
  es: {
    home: (v, r, n) => `Repican las campanas: ${v} recibe a ${r} ${n}. El pueblo bordea el camino hasta la sede del alcalde.`,
    chron: (r, n) => `El Príncipe armó caballero a ${n} en la corte – desde ahora ${r} ${n}`,
  },
  ar: {
    home: (v, r, n) => `الأجراس تقرع: ${v} تستقبل ${r} ${n}. أهل القرية يصطفّون على الطريق إلى مقرّ العمدة.`,
    chron: (r, n) => `قلّد الأمير ${n} الفروسية في البلاط – ومن الآن ${r} ${n}`,
  },
  hi: {
    home: (v, r, n) => `घंटियाँ बज रही हैं: ${v} ${r} ${n} का स्वागत करता है। गाँव मुखिया के आसन तक के रास्ते पर खड़ा है।`,
    chron: (r, n) => `राजकुमार ने दरबार में ${n} को नाइट की उपाधि दी – अब से ${r} ${n}`,
  },
  zh: {
    home: (v, r, n) => `钟声响起：${v}迎接${r}${n}。村民夹道站到村长官邸前。`,
    chron: (r, n) => `亲王在宫廷册封${n}为骑士——从此称${r}${n}`,
  },
  ja: {
    home: (v, r, n) => `鐘が鳴り響きます。${v}は${r}${n}を迎えます。村人たちが村長の館までの道に並びます。`,
    chron: (r, n) => `領主が宮廷で${n}を騎士に叙任しました――これより${r}${n}`,
  },
};
