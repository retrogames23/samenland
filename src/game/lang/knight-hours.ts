import type { Lang } from "../i18n";

/**
 * What the steward says to a mayor who has fulfilled all decrees but is not knighted yet. The accolade is given by the
 * prince himself, and the "kneel" button only shows while he holds court (court.ts PRINCE_HOURS). The steward used to say
 * only "soon We shall knight you" at every visit; players who came in the afternoon or evening waited in vain
 * (Fuchsbau, 7.12.2026). Hours come in as numbers so the text can never drift from the rule.
 */
export const KNIGHT_HOURS_TEXT: Record<Lang, (from: number, to: number) => string> = {
  de: (a, b) =>
    `„Ihr habt dem Fürsten treu gedient. Den Ritterschlag erteilt er selbst: Kommt zwischen ${a} und ${b} Uhr an den Hof, wenn er Audienz hält, und kniet vor ihm nieder.“`,
  en: (a, b) =>
    `"You have served the Prince faithfully. He gives the accolade himself: come to court between ${a}:00 and ${b}:00, when he holds audience, and kneel before him."`,
  fr: (a, b) =>
    `« Vous avez fidèlement servi le Prince. Il adoube lui-même : venez à la cour entre ${a} h et ${b} h, quand il tient audience, et agenouillez-vous devant lui. »`,
  es: (a, b) =>
    `«Habéis servido al Príncipe con lealtad. Él mismo arma caballero: venid a la corte entre las ${a} y las ${b}, cuando concede audiencia, y arrodillaos ante él.»`,
  ar: (a, b) =>
    `«لقد خدمتَ الأمير بإخلاص. هو من يقلّد الفروسية بنفسه: تعالَ إلى البلاط بين الساعة ${a} و${b}، حين يستقبل الزوّار، واركع أمامه.»`,
  hi: (a, b) =>
    `"आपने राजकुमार की निष्ठा से सेवा की। नाइट की उपाधि वे स्वयं देते हैं: ${a} से ${b} बजे के बीच दरबार आइए, जब वे स्वयं भेंट देते हैं, और उनके सामने घुटने टेकिए।"`,
  zh: (a, b) =>
    `"你忠心侍奉亲王。册封骑士由亲王亲自主持：请在 ${a} 点到 ${b} 点之间、亲王临朝时来到宫廷，在他面前跪下。"`,
  ja: (a, b) =>
    `「領主によくお仕えになりました。叙任は領主ご自身がなさいます。領主が謁見なさる${a}時から${b}時のあいだに宮廷へお越しになり、御前にひざまずいてください。」`,
};
