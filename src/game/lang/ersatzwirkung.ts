/** Ersatzwirkungen (ersatzwirkung.ts, switched off): what the encounter window, its chronicle and the guide add. Eight languages. */
import type { Lang } from "../i18n";

export type ErsatzText = {
  /** "+5 Wohlstand für 3 Tage" */ freude: (points: number, days: number) => string;
  /** "7 Tage lang wird niemand krank" */ gesund: (days: number) => string;
  /** a gift of stone alone */ stein: (n: number) => string;
  /** pause between two paid gifts of visitors */ pause: (days: number) => string;
  /** running effects, hours left come formatted */ laeuftFreude: (points: number, left: string) => string; laeuftGesund: (left: string) => string;
  /** guide section instead of the two about growth boons: [heading, text] */ guide: readonly [string, string];
};

export const ERSATZ_T: Record<Lang, ErsatzText> = {
  de: {
    freude: (p, d) => `+${p} Wohlstand für ${d} Tage`, gesund: (d) => `${d} Tage lang wird niemand krank`, stein: (n) => `${n} Stein ins Lager`,
    pause: (d) => `Nächste bezahlte Gabe eines Besuchers in ${d} ${d === 1 ? "Tag" : "Tagen"} möglich.`, laeuftFreude: (p, l) => `+${p} Wohlstand: ${l}`, laeuftGesund: (l) => `Niemand wird krank: ${l}`,
    guide: ["Begegnungen und Fragen", "Wer eine Begegnung oder eine Frage aus dem Dorf beantwortet, bekommt oft Holz und Stein ins Lager, für einige Tage mehr Wohlstand oder Tage, an denen niemand krank wird. Beides bringt mehr Steuer. Preis und Wirkung stehen vor der Wahl bei jeder Antwort. Bezahlte Gaben von Besuchern gibt es höchstens alle 7 Tage, Material nur, soweit es ins Lager passt. Eine Antwort ohne Kosten gibt es immer."],
  },
  en: {
    freude: (p, d) => `+${p} prosperity for ${d} days`, gesund: (d) => `nobody falls ill for ${d} days`, stein: (n) => `${n} stone into the store`,
    pause: (d) => `Next paid gift from a visitor possible in ${d} ${d === 1 ? "day" : "days"}.`, laeuftFreude: (p, l) => `+${p} prosperity: ${l}`, laeuftGesund: (l) => `Nobody falls ill: ${l}`,
    guide: ["Encounters and questions", "Answering an encounter or a question from the village often brings wood and stone into the store, more prosperity for a few days, or days on which nobody falls ill. Both of these bring more tax. Price and effect stand beside each answer before you choose. Paid gifts from visitors come at most every 7 days, material only as far as it fits into the store. There is always an answer without cost."],
  },
  fr: {
    freude: (p, d) => `+${p} de prospérité pendant ${d} jours`, gesund: (d) => `personne ne tombe malade pendant ${d} jours`, stein: (n) => `${n} pierres dans la réserve`,
    pause: (d) => `Prochain don payant d'un visiteur possible dans ${d} ${d === 1 ? "jour" : "jours"}.`, laeuftFreude: (p, l) => `+${p} de prospérité : ${l}`, laeuftGesund: (l) => `Personne ne tombe malade : ${l}`,
    guide: ["Rencontres et questions", "Répondre à une rencontre ou à une question du village apporte souvent du bois et des pierres à la réserve, plus de prospérité pendant quelques jours, ou des jours où personne ne tombe malade. Ces deux derniers effets rapportent plus d'impôt. Le prix et l'effet figurent à côté de chaque réponse avant le choix. Les dons payants des visiteurs viennent au plus tous les 7 jours, les matériaux seulement dans la limite de la réserve. Il y a toujours une réponse sans frais."],
  },
  es: {
    freude: (p, d) => `+${p} de prosperidad durante ${d} días`, gesund: (d) => `nadie enferma durante ${d} días`, stein: (n) => `${n} de piedra al almacén`,
    pause: (d) => `Próximo regalo pagado de un visitante posible en ${d} ${d === 1 ? "día" : "días"}.`, laeuftFreude: (p, l) => `+${p} de prosperidad: ${l}`, laeuftGesund: (l) => `Nadie enferma: ${l}`,
    guide: ["Encuentros y preguntas", "Responder a un encuentro o a una pregunta de la aldea suele traer madera y piedra al almacén, más prosperidad durante unos días o días en los que nadie enferma. Estos dos últimos efectos traen más impuestos. El precio y el efecto figuran junto a cada respuesta antes de elegir. Los regalos pagados de los visitantes llegan como mucho cada 7 días, y los materiales solo hasta donde caben en el almacén. Siempre hay una respuesta sin coste."],
  },
  ar: {
    freude: (p, d) => `+${p} ازدهار لمدة ${d} أيام`, gesund: (d) => `لا يمرض أحد لمدة ${d} أيام`, stein: (n) => `${n} حجرًا إلى المخزن`,
    pause: (d) => `الهدية المدفوعة التالية من زائر ممكنة بعد ${d} يوم.`, laeuftFreude: (p, l) => `+${p} ازدهار: ${l}`, laeuftGesund: (l) => `لا يمرض أحد: ${l}`,
    guide: ["اللقاءات والأسئلة", "الإجابة عن لقاء أو عن سؤال من القرية تجلب غالبًا خشبًا وحجرًا إلى المخزن، أو ازدهارًا أكبر أيامًا قليلة، أو أيامًا لا يمرض فيها أحد. والأثران الأخيران يزيدان الضرائب. السعر والأثر مذكوران بجانب كل إجابة قبل الاختيار. هدايا الزوار المدفوعة تأتي مرة كل 7 أيام على الأكثر، والمواد بقدر ما يتسع المخزن فقط. توجد دائمًا إجابة بلا كلفة."],
  },
  hi: {
    freude: (p, d) => `${d} दिन तक +${p} समृद्धि`, gesund: (d) => `${d} दिन तक कोई बीमार नहीं पड़ता`, stein: (n) => `${n} पत्थर भंडार में`,
    pause: (d) => `किसी आगंतुक की अगली सशुल्क भेंट ${d} दिन बाद संभव है।`, laeuftFreude: (p, l) => `+${p} समृद्धि: ${l}`, laeuftGesund: (l) => `कोई बीमार नहीं पड़ता: ${l}`,
    guide: ["मुलाक़ातें और प्रश्न", "किसी मुलाक़ात या गाँव के प्रश्न का उत्तर देने से अक्सर भंडार में लकड़ी और पत्थर आते हैं, कुछ दिन अधिक समृद्धि मिलती है या कुछ दिन कोई बीमार नहीं पड़ता। ये दोनों असर कर बढ़ाते हैं। दाम और असर चुनने से पहले हर उत्तर के पास लिखे होते हैं। आगंतुकों की सशुल्क भेंट अधिक से अधिक हर 7 दिन में मिलती है, सामग्री केवल उतनी जितनी भंडार में समाए। बिना ख़र्च का उत्तर हमेशा होता है।"],
  },
  zh: {
    freude: (p, d) => `${d}天内繁荣+${p}`, gesund: (d) => `${d}天内无人生病`, stein: (n) => `${n}石料入库`,
    pause: (d) => `${d}天后才能再接受访客的有偿馈赠。`, laeuftFreude: (p, l) => `繁荣+${p}：${l}`, laeuftGesund: (l) => `无人生病：${l}`,
    guide: ["遭遇与问题", "回答一次遭遇或村里的问题，常常会给仓库带来木材和石料，或在几天内提高繁荣，或让几天内无人生病。后两种效果都会增加税收。选择之前，价格和效果写在每个回答旁边。访客的有偿馈赠最多每7天一次，材料只收仓库放得下的部分。总有一个不花钱的回答。"],
  },
  ja: {
    freude: (p, d) => `${d}日間、繁栄+${p}`, gesund: (d) => `${d}日間、誰も病気にならない`, stein: (n) => `石材${n}を倉庫へ`,
    pause: (d) => `訪問者からの次の有料の贈り物は${d}日後に可能です。`, laeuftFreude: (p, l) => `繁栄+${p}：${l}`, laeuftGesund: (l) => `誰も病気にならない：${l}`,
    guide: ["出会いと問い", "出会いや村の問いに答えると、木材と石材が倉庫に入ったり、数日のあいだ繁栄が高まったり、誰も病気にならない日が続いたりします。後の二つは税収を増やします。費用と効果は選ぶ前に各回答の横に示されます。訪問者からの有料の贈り物は7日に1度まで、資材は倉庫に入る分だけです。費用のかからない回答は必ずあります。"],
  },
};
