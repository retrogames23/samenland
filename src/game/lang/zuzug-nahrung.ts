import type { Lang } from "../i18n";

/**
 * FT4 E1 (Auftrag Stephan 27.12.2026; docs/ft4-e1-texte.md): Zuzug nur, wenn die Versorgung reicht. Gezeigt nur, wo die Kopplung wirklich
 * läuft (zuzug-hinweis.ts). In allen acht Sprachen inhaltlich gleich.
 *   guide   eigener Absatz im Dorfbuch, direkt nach „Wohnraum, Zuzug & Wegzug“ (book-at.ts)
 *   notice  einmaliger Hinweis für Dörfer, die es vor dem Stichtag schon gab
 * Belege: Zuzug braucht Versorgung bis über die nächste Ernte – versorgung/zuzug.ts Regel 2; niemand wird verdrängt, kein Nachholen, Tempo der
 * Kurve B – docs/ft4-e1-zuzug.md; Fischer, Jäger, Käser liefern Nahrung – versorgung/dorftag.ts; 30 Tage – SCHONFRIST_TAGE. Der Balken zeigt
 * Bauten, keinen Vorrat (lang/economy-guide.ts hud). Keine Werte, keine Regel in dieser Datei.
 */
type Text = { guide: readonly [string, string]; notice: { title: string; text: readonly [string, string]; /** where it can be read again */ more: string } };
export const ZUZUG_NAHRUNG: Record<Lang, Text> = {
  de: {
    guide: ["Zuzug und Nahrung", "Neue Familien ziehen nur ein, wenn die Nahrung deines Dorfes auch für sie reicht, über den Winter bis nach der nächsten Ernte. Reicht sie nicht, kommen vorerst keine weiteren dazu. Wer schon im Dorf wohnt, bleibt, auch wenn die Nahrung einmal knapp ist. Reicht sie wieder, geht der Zuzug im gewohnten Tempo weiter. Neben den Feldern liefern Fischerhütte, Jägerhütte und Käserei Nahrung. Neue Dörfer sind mindestens die ersten 30 Tage davon ausgenommen. Der Balken „Nahrung“ zeigt Bauten, nicht diesen Vorrat."],
    notice: { title: "Neue Familien brauchen Nahrung", text: ["Seit dem 9. Januar ziehen neue Familien nur ein, wenn die Nahrung deines Dorfes auch für sie reicht. Ist sie knapp, wächst dein Dorf eine Zeit lang nicht weiter. Reicht sie wieder, kommen neue Familien im gewohnten Tempo.", "Alle Familien, die schon bei dir wohnen, bleiben, auch wenn die Nahrung einmal knapp ist. An deinen Bauten und deiner Kasse ändert die Umstellung nichts."], more: "Mehr dazu steht in der Anleitung (Buch-Symbol) unter „Zuzug und Nahrung“." },
  },
  en: {
    guide: ["Newcomers and food", "New families move in only if your village has enough food for them too, through the winter and past the next harvest. If it does not, no more arrive for the time being. Those who already live in the village stay, even when food runs short for a while. Once there is enough again, newcomers arrive at the usual pace. Besides the fields, the fisher's hut, the hunter's lodge and the dairy provide food. New villages are exempt for at least their first 30 days. The “Food” bar shows buildings, not this store."],
    notice: { title: "New families need food", text: ["Since 9 January, new families move in only if your village has enough food for them too. When food is short, your village stops growing for a while. Once there is enough again, new families arrive at the usual pace.", "All families who already live with you stay, even when food runs short for a while. The change does not affect your buildings or your chest."], more: "More on this in the guide (book icon) under “Newcomers and food”." },
  },
  fr: {
    guide: ["Arrivées et nourriture", "De nouvelles familles ne s'installent que si la nourriture de ton village suffit aussi pour elles, tout l'hiver et au-delà de la prochaine récolte. Sinon, il n'en arrive pas d'autres pour le moment. Celles qui habitent déjà le village restent, même si la nourriture vient à manquer un temps. Dès qu'il y en a de nouveau assez, les arrivées reprennent au rythme habituel. Outre les champs, la cabane de pêcheur, le pavillon de chasse et la laiterie fournissent de la nourriture. Les nouveaux villages en sont dispensés au moins pendant leurs 30 premiers jours. La barre « Vivres » montre les bâtiments, pas cette réserve."],
    notice: { title: "Les nouvelles familles ont besoin de nourriture", text: ["Depuis le 9 janvier, de nouvelles familles ne s'installent que si la nourriture de ton village suffit aussi pour elles. Quand elle est juste, ton village cesse de grandir pendant un temps. Dès qu'il y en a de nouveau assez, de nouvelles familles arrivent au rythme habituel.", "Toutes les familles qui habitent déjà chez toi restent, même si la nourriture vient à manquer un temps. Ce changement ne touche ni tes bâtiments ni ta caisse."], more: "Plus de détails dans le guide (icône du livre), sous « Arrivées et nourriture »." },
  },
  es: {
    guide: ["Llegadas y comida", "Solo llegan familias nuevas si la comida de tu aldea alcanza también para ellas, durante el invierno y hasta pasada la próxima cosecha. Si no alcanza, por ahora no llegan más. Quienes ya viven en la aldea se quedan, aunque la comida escasee durante un tiempo. Cuando vuelve a alcanzar, las llegadas siguen al ritmo de siempre. Además de los campos, la cabaña de pescador, el pabellón de caza y la quesería aportan comida. Las aldeas nuevas quedan exentas al menos durante sus primeros 30 días. La barra «Alimento» muestra edificios, no esta reserva."],
    notice: { title: "Las familias nuevas necesitan comida", text: ["Desde el 9 de enero solo llegan familias nuevas si la comida de tu aldea alcanza también para ellas. Cuando escasea, tu aldea deja de crecer durante un tiempo. Cuando vuelve a alcanzar, llegan familias nuevas al ritmo de siempre.", "Todas las familias que ya viven contigo se quedan, aunque la comida escasee durante un tiempo. El cambio no afecta a tus edificios ni a tu caja."], more: "Más información en la guía (icono del libro), en «Llegadas y comida»." },
  },
  ar: {
    guide: ["الوافدون والطعام", "لا تنتقل عائلات جديدة إلى قريتك إلا إذا كان طعامها يكفيها هي أيضاً، طوال الشتاء وإلى ما بعد الحصاد القادم. وإن لم يكفِ فلن تأتي عائلات أخرى مؤقتاً. ومن يسكن القرية يبقى فيها، حتى إن قلّ الطعام فترةً. ومتى عاد الطعام كافياً استمر قدوم العائلات بالوتيرة المعتادة. وإلى جانب الحقول يوفّر كوخ الصياد ونُزل القنّاص ومحل الألبان الطعام. وتُستثنى القرى الجديدة من ذلك في أول 30 يوماً على الأقل. وشريط «طعام» يُظهر المباني لا هذا المخزون."],
    notice: { title: "العائلات الجديدة تحتاج إلى الطعام", text: ["منذ 9 يناير لا تنتقل عائلات جديدة إلى قريتك إلا إذا كان طعامها يكفيها هي أيضاً. وإن قلّ الطعام توقّف نمو قريتك فترةً. ومتى عاد كافياً جاءت عائلات جديدة بالوتيرة المعتادة.", "كل العائلات التي تسكن عندك تبقى، حتى إن قلّ الطعام فترةً. ولا يمسّ هذا التغيير مبانيك ولا خزينتك."], more: "التفاصيل في الدليل (أيقونة الكتاب) تحت «الوافدون والطعام»." },
  },
  hi: {
    guide: ["नए परिवार और भोजन", "नए परिवार तभी बसते हैं जब तुम्हारे गाँव का भोजन उनके लिए भी पूरा पड़े, सर्दियों भर और अगली फ़सल के बाद तक। पूरा न पड़े तो फ़िलहाल और परिवार नहीं आते। जो पहले से गाँव में रहते हैं, वे रहते हैं, भले ही भोजन कुछ समय के लिए कम पड़ जाए। भोजन फिर पूरा पड़ते ही नए परिवार पहले जैसी गति से आने लगते हैं। खेतों के अलावा मछुहारे की झोपड़ी, शिकारी की कुटी और दुग्धशाला भोजन देती हैं। नए गाँवों पर यह कम से कम पहले 30 दिन लागू नहीं होता। “खाद्य” की पट्टी इमारतें दिखाती है, यह भंडार नहीं।"],
    notice: { title: "नए परिवारों को भोजन चाहिए", text: ["9 जनवरी से नए परिवार तभी बसते हैं जब तुम्हारे गाँव का भोजन उनके लिए भी पूरा पड़े। भोजन कम हो तो तुम्हारा गाँव कुछ समय तक आगे नहीं बढ़ता। फिर पूरा पड़ते ही नए परिवार पहले जैसी गति से आते हैं।", "जो परिवार पहले से तुम्हारे यहाँ रहते हैं, वे सब रहते हैं, भले ही भोजन कुछ समय के लिए कम पड़ जाए। इस बदलाव से तुम्हारी इमारतों और तुम्हारे ख़ज़ाने में कुछ नहीं बदलता।"], more: "इस बारे में और मार्गदर्शिका (पुस्तक का चिह्न) में “नए परिवार और भोजन” के अंतर्गत है।" },
  },
  zh: {
    guide: ["迁入与食物", "只有当村里的食物也够新家庭吃，能撑过冬天并维持到下一次收获之后，新家庭才会搬来。如果不够，暂时就不会再有人迁入。已经住在村里的人会留下，即使食物一时紧缺也是如此。食物重新充足后，新家庭会按往常的速度继续迁入。除了田地，渔人小屋、猎人小屋和乳品坊也提供食物。新建的村庄至少在最初30天内不受此限制。“食物”条显示的是建筑，而不是这份存粮。"],
    notice: { title: "新家庭需要食物", text: ["自1月9日起，只有当村里的食物也够新家庭吃时，他们才会搬来。食物紧缺时，你的村庄会有一段时间不再增长。食物重新充足后，新家庭会按往常的速度迁入。", "已经住在你这里的家庭都会留下，即使食物一时紧缺也是如此。这次调整不影响你的建筑和金库。"], more: "详情见指南（书本图标）中的“迁入与食物”。" },
  },
  ja: {
    guide: ["移住と食べ物", "新しい家族は、村の食べ物がその家族の分まで足りるときにだけ移り住みます。冬を越し、次の収穫のあとまで足りることが必要です。足りないあいだは、新しい家族はやって来ません。すでに村に住んでいる家族は、食べ物が一時的に乏しくなっても住み続けます。また足りるようになると、いつものペースで移住が続きます。畑のほかに、漁師の小屋、狩人の小屋、酪農所が食べ物をもたらします。新しい村には、少なくとも最初の30日間はこの決まりが当てはまりません。「食料」のバーが示すのは建物で、この蓄えではありません。"],
    notice: { title: "新しい家族には食べ物が必要です", text: ["1月9日から、新しい家族は、村の食べ物がその家族の分まで足りるときにだけ移り住みます。食べ物が乏しいと、村の成長はしばらく止まります。また足りるようになると、新しい家族がいつものペースでやって来ます。", "すでに住んでいる家族は、食べ物が一時的に乏しくなっても、みな住み続けます。この変更で建物や金庫が変わることはありません。"], more: "くわしくは手引き（本のアイコン）の「移住と食べ物」をご覧ください。" },
  },
};
