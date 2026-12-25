import type { Lang } from "@/game/i18n";

/** Texts of the new interface (UI 2) in all eight languages. */
type T = {
  dorf: string; welt: string; lage: string; stage: string; next: (s: string) => string; top: string; figures: string; economy: string; chest: string; room: string; chestRoom: (n: string) => string;
  tax: string; perDay: (n: string) => string; residents: string; more: string; today: string; people: string; chronicle: string; adminSwitch: string; stalled: string; openDorf: string;
  bt: { baubar: string; bestand: string; spaeter: string; projekte: string; aufstieg: string }; missing: (s: string) => string; bought: string; grown: string; show: string;
  noneBuildable: string; noneLater: string; noneBought: string; building: (n: number) => string; bauten: string; lageTab: string; /** under the bars for food and health (FT5-3) */ attrNote: string;
  wt: { uebersicht: string; orte: string; handel: string; gipfel: string; hof: string }; open: string; places: (n: number) => string; roads: (n: number) => string;
  gCount: (a: number, b: number) => string; gRest: (n: number) => string; gNone: string; gYours: string; gFirst: string; gWhen: (d: string) => string; gLoading: string;
  hNow: string; hNone: string; hPast: string; hCount: (a: number, b: number) => string; hDone: string; reward: (s: string) => string; tavPick: string; set: { spiel: string; dorf: string; konto: string; hilfe: string; gefahr: string }; chapters: string; all: string; works: string;
};
const de: T = {
  dorf: "Dorf", welt: "Welt", lage: "Lage auf einen Blick", stage: "Stufe", next: (s) => `Nächste Stufe: ${s}`, top: "Höchste Stufe erreicht", figures: "Dorfkennzahlen", economy: "Wirtschaft",
  chest: "Gemeindetruhe", room: "Platz", chestRoom: (n) => `noch ${n}`, tax: "Tagessteuer", perDay: (n) => `+${n} je Tag`, residents: "Bewohner", more: "Mehr im Dorf", today: "Heute", people: "Leute", chronicle: "Chronik",
  adminSwitch: "Neue Oberfläche (Test)", stalled: "Wachstum stockt", openDorf: "Dorfübersicht öffnen",
  bt: { baubar: "Jetzt baubar", bestand: "Bestand", spaeter: "Später", projekte: "Groß\u00adprojekte", aufstieg: "Aufstieg" }, missing: (s) => `fehlen ${s}`, bought: "Gekauft", grown: "Von selbst entstanden", show: "Zeigen",
  noneBuildable: "Hier ist gerade nichts baubar.", noneLater: "Nichts ist mehr gesperrt.", noneBought: "Noch nichts gekauft.", building: (n) => `Im Bau: ${n}`, bauten: "Bauten", lageTab: "Lage", attrNote: "Nahrung und Gesundheit zeigen, was Bauten, Rang und Handelswege beitragen. Sie sind kein Vorrat.",
  wt: { uebersicht: "Übersicht", orte: "Orte", handel: "Handel & Wege", gipfel: "Gipfel\u00adbuch", hof: "Fürsten\u00adhof" }, open: "Öffnen", places: (n) => `${n} Orte auf dieser Insel`, roads: (n) => (n === 0 ? "Noch keine Handelsstraße" : n === 1 ? "1 Handelsweg" : `${n} Handelswege`),
  gCount: (a, b) => `${a} von ${b} Naturwundern entdeckt`, gRest: (n) => (n > 0 ? `Die übrigen ${n} bleiben verborgen. Das Buch verrät weder Ort noch Art.` : "Alle Wunder dieser Insel sind entdeckt."), gNone: "Noch kein Wunder entdeckt. Schickt den Schulzen in die Wildnis.", gYours: "Eure Funde", gFirst: "Erstfund", gWhen: (d) => `entdeckt am ${d}`, gLoading: "Das Gipfelbuch wird aufgeschlagen …",
  hNow: "Aktueller Erlass", hNone: "Zurzeit liegt kein Erlass vor.", hPast: "Erfüllte Erlasse", hCount: (a, b) => `${a} von ${b}`, hDone: "erfüllt", reward: (s) => `Belohnung ${s}`, tavPick: "Wählt ein Gespräch. Ungelesenes bleibt ungelesen, bis Ihr es öffnet.", set: { spiel: "Spiel", dorf: "Dorf", konto: "Konto", hilfe: "Hilfe und Unterstützen", gefahr: "Gefahrenzone" }, chapters: "Kapitel", all: "Alle", works: "Ausbau und Großprojekte",
};
const en: T = {
  dorf: "Village", welt: "World", lage: "At a glance", stage: "Stage", next: (s) => `Next stage: ${s}`, top: "Highest stage reached", figures: "Village figures", economy: "Economy",
  chest: "Village chest", room: "Room", chestRoom: (n) => `room for ${n} more`, tax: "Daily tax", perDay: (n) => `+${n} a day`, residents: "Residents", more: "More in the village", today: "Today", people: "People", chronicle: "Chronicle",
  adminSwitch: "New interface (test)", stalled: "Growth is stalled", openDorf: "Open the village overview",
  bt: { baubar: "Build now", bestand: "Owned", spaeter: "Later", projekte: "Great works", aufstieg: "Rise" }, missing: (s) => `${s} short`, bought: "Bought", grown: "Grown by itself", show: "Show",
  noneBuildable: "Nothing can be built here right now.", noneLater: "Nothing is locked any more.", noneBought: "Nothing bought yet.", building: (n) => `Under construction: ${n}`, bauten: "Buildings", lageTab: "Overview", attrNote: "Food and health show what buildings, rank and trade routes contribute. They are not a stock.",
  wt: { uebersicht: "Overview", orte: "Places", handel: "Trade & roads", gipfel: "Summit book", hof: "Prince's court" }, open: "Open", places: (n) => `${n} places on this island`, roads: (n) => (n === 0 ? "No trade road yet" : n === 1 ? "1 trade route" : `${n} trade routes`),
  gCount: (a, b) => `${a} of ${b} wonders discovered`, gRest: (n) => (n > 0 ? `The other ${n} stay hidden. The book reveals neither place nor kind.` : "Every wonder of this island has been found."), gNone: "No wonder discovered yet. Send the mayor into the wild.", gYours: "Your finds", gFirst: "First find", gWhen: (d) => `discovered on ${d}`, gLoading: "Opening the summit book …",
  hNow: "Current decree", hNone: "There is no decree at the moment.", hPast: "Fulfilled decrees", hCount: (a, b) => `${a} of ${b}`, hDone: "fulfilled", reward: (s) => `Reward ${s}`, tavPick: "Pick a conversation. Unread stays unread until you open it.", set: { spiel: "Game", dorf: "Village", konto: "Account", hilfe: "Help and support", gefahr: "Danger zone" }, chapters: "Chapters", all: "All", works: "Upgrades and great works",
};
// fr, es, ar, hi, zh, ja: first translations, not yet proof-read by native speakers.
const fr: T = {
  dorf: "Village", welt: "Monde", lage: "En un coup d'œil", stage: "Rang", next: (s) => `Prochain rang : ${s}`, top: "Rang le plus élevé atteint", figures: "Chiffres du village", economy: "Économie",
  chest: "Coffre du village", room: "Place", chestRoom: (n) => `encore ${n} de place`, tax: "Impôt du jour", perDay: (n) => `+${n} par jour`, residents: "Habitants", more: "Plus dans le village", today: "Aujourd'hui", people: "Gens", chronicle: "Chronique",
  adminSwitch: "Nouvelle interface (test)", stalled: "La croissance stagne", openDorf: "Ouvrir la vue du village",
  bt: { baubar: "À bâtir", bestand: "Acquis", spaeter: "Plus tard", projekte: "Grands ouvrages", aufstieg: "Ascension" }, missing: (s) => `il manque ${s}`, bought: "Achetés", grown: "Nés d'eux-mêmes", show: "Montrer",
  noneBuildable: "Rien à bâtir ici pour le moment.", noneLater: "Plus rien n'est verrouillé.", noneBought: "Rien d'acheté pour l'instant.", building: (n) => `En chantier : ${n}`, bauten: "Bâtiments", lageTab: "Aperçu", attrNote: "Vivres et santé montrent ce qu'apportent les bâtiments, le rang et les routes commerciales. Ce ne sont pas des réserves.",
  wt: { uebersicht: "Aperçu", orte: "Lieux", handel: "Commerce et routes", gipfel: "Livre des cimes", hof: "Cour du prince" }, open: "Ouvrir", places: (n) => `${n} lieux sur cette île`, roads: (n) => (n === 0 ? "Pas encore de route marchande" : n === 1 ? "1 voie marchande" : `${n} voies marchandes`),
  gCount: (a, b) => `${a} merveilles découvertes sur ${b}`, gRest: (n) => (n > 0 ? `Les ${n} autres restent cachées. Le livre ne révèle ni lieu ni nature.` : "Toutes les merveilles de l'île sont découvertes."), gNone: "Aucune merveille découverte. Envoyez le maire dans la nature.", gYours: "Vos découvertes", gFirst: "Première découverte", gWhen: (d) => `découverte le ${d}`, gLoading: "Le livre des sommets s’ouvre …",
  hNow: "Édit en cours", hNone: "Aucun édit pour le moment.", hPast: "Édits accomplis", hCount: (a, b) => `${a} sur ${b}`, hDone: "accompli", reward: (s) => `Récompense ${s}`, tavPick: "Choisissez une conversation. Le non-lu reste non lu tant que vous ne l'ouvrez pas.", set: { spiel: "Jeu", dorf: "Village", konto: "Compte", hilfe: "Aide et soutien", gefahr: "Zone de danger" }, chapters: "Chapitres", all: "Tout", works: "Agrandissements et grands ouvrages",
};
const es: T = {
  dorf: "Aldea", welt: "Mundo", lage: "De un vistazo", stage: "Rango", next: (s) => `Siguiente rango: ${s}`, top: "Rango más alto alcanzado", figures: "Cifras de la aldea", economy: "Economía",
  chest: "Arca de la aldea", room: "Espacio", chestRoom: (n) => `caben ${n} más`, tax: "Impuesto diario", perDay: (n) => `+${n} al día`, residents: "Habitantes", more: "Más en la aldea", today: "Hoy", people: "Gente", chronicle: "Crónica",
  adminSwitch: "Nueva interfaz (prueba)", stalled: "El crecimiento se estanca", openDorf: "Abrir la vista de la aldea",
  bt: { baubar: "Construir ya", bestand: "En pie", spaeter: "Más tarde", projekte: "Grandes obras", aufstieg: "Ascenso" }, missing: (s) => `faltan ${s}`, bought: "Comprados", grown: "Surgidos solos", show: "Mostrar",
  noneBuildable: "Ahora no hay nada que construir aquí.", noneLater: "Ya no queda nada bloqueado.", noneBought: "Aún no se ha comprado nada.", building: (n) => `En obras: ${n}`, bauten: "Edificios", lageTab: "Resumen", attrNote: "Alimento y salud muestran lo que aportan los edificios, el rango y las rutas comerciales. No son reservas.",
  wt: { uebersicht: "Resumen", orte: "Lugares", handel: "Comercio y caminos", gipfel: "Libro de cumbres", hof: "Corte del príncipe" }, open: "Abrir", places: (n) => `${n} lugares en esta isla`, roads: (n) => (n === 0 ? "Aún no hay ruta comercial" : n === 1 ? "1 ruta comercial" : `${n} rutas comerciales`),
  gCount: (a, b) => `${a} de ${b} maravillas descubiertas`, gRest: (n) => (n > 0 ? `Las otras ${n} siguen ocultas. El libro no revela ni lugar ni clase.` : "Todas las maravillas de la isla están descubiertas."), gNone: "Aún no hay maravillas descubiertas. Envía al alcalde a lo salvaje.", gYours: "Tus hallazgos", gFirst: "Primer hallazgo", gWhen: (d) => `descubierta el ${d}`, gLoading: "Abriendo el libro de cumbres …",
  hNow: "Edicto actual", hNone: "Ahora no hay ningún edicto.", hPast: "Edictos cumplidos", hCount: (a, b) => `${a} de ${b}`, hDone: "cumplido", reward: (s) => `Recompensa ${s}`, tavPick: "Elige una conversación. Lo no leído sigue sin leer hasta que lo abras.", set: { spiel: "Juego", dorf: "Aldea", konto: "Cuenta", hilfe: "Ayuda y apoyo", gefahr: "Zona de peligro" }, chapters: "Capítulos", all: "Todo", works: "Mejoras y grandes obras",
};
const ar: T = {
  dorf: "القرية", welt: "العالم", lage: "نظرة سريعة", stage: "المرتبة", next: (s) => `المرتبة التالية: ${s}`, top: "بلغتم أعلى مرتبة", figures: "أرقام القرية", economy: "الاقتصاد",
  chest: "صندوق القرية", room: "المتسع", chestRoom: (n) => `يتسع لـ ${n} بعد`, tax: "ضريبة اليوم", perDay: (n) => `+${n} في اليوم`, residents: "السكان", more: "المزيد في القرية", today: "اليوم", people: "الناس", chronicle: "السجل",
  adminSwitch: "واجهة جديدة (تجربة)", stalled: "النمو متوقف", openDorf: "فتح نظرة القرية",
  bt: { baubar: "للبناء الآن", bestand: "القائم", spaeter: "لاحقًا", projekte: "مشاريع كبرى", aufstieg: "الارتقاء" }, missing: (s) => `ينقص ${s}`, bought: "المشتراة", grown: "نشأت وحدها", show: "إظهار",
  noneBuildable: "لا شيء يمكن بناؤه هنا الآن.", noneLater: "لم يعد شيء مقفلًا.", noneBought: "لم يُشترَ شيء بعد.", building: (n) => `قيد البناء: ${n}`, bauten: "المباني", lageTab: "نظرة عامة", attrNote: "يبيّن الطعام والصحة ما تسهم به المباني والرتبة وطرق التجارة. وليسا مخزونًا.",
  wt: { uebersicht: "نظرة عامة", orte: "الأماكن", handel: "التجارة والطرق", gipfel: "كتاب القمم", hof: "بلاط الأمير" }, open: "فتح", places: (n) => `${n} أماكن في هذه الجزيرة`, roads: (n) => (n === 0 ? "لا طريق تجارية بعد" : n === 1 ? "طريق تجارية واحدة" : `${n} طرق تجارية`),
  gCount: (a, b) => `اكتُشف ${a} من ${b} من العجائب`, gRest: (n) => (n > 0 ? `البقية (${n}) ما زالت خفية. الكتاب لا يكشف مكانًا ولا نوعًا.` : "اكتُشفت كل عجائب هذه الجزيرة."), gNone: "لم تُكتشف أي عجيبة بعد. أرسل العمدة إلى البرية.", gYours: "اكتشافاتكم", gFirst: "أول اكتشاف", gWhen: (d) => `اكتُشفت في ${d}`, gLoading: "يُفتح كتاب القمم …",
  hNow: "المرسوم الحالي", hNone: "لا مرسوم في الوقت الحالي.", hPast: "مراسيم مُنجزة", hCount: (a, b) => `${a} من ${b}`, hDone: "مُنجز", reward: (s) => `المكافأة ${s}`, tavPick: "اختر محادثة. غير المقروء يبقى غير مقروء حتى تفتحه.", set: { spiel: "اللعبة", dorf: "القرية", konto: "الحساب", hilfe: "المساعدة والدعم", gefahr: "منطقة الخطر" }, chapters: "الفصول", all: "الكل", works: "التوسعات والمشاريع الكبرى",
};
const hi: T = {
  dorf: "गाँव", welt: "दुनिया", lage: "एक नज़र में", stage: "दर्जा", next: (s) => `अगला दर्जा: ${s}`, top: "सबसे ऊँचा दर्जा मिल गया", figures: "गाँव के आँकड़े", economy: "अर्थव्यवस्था",
  chest: "गाँव का संदूक", room: "जगह", chestRoom: (n) => `अभी ${n} की जगह`, tax: "रोज़ का कर", perDay: (n) => `+${n} प्रतिदिन`, residents: "निवासी", more: "गाँव में और", today: "आज", people: "लोग", chronicle: "इतिवृत्त",
  adminSwitch: "नया इंटरफ़ेस (परीक्षण)", stalled: "बढ़त रुकी है", openDorf: "गाँव का अवलोकन खोलें",
  bt: { baubar: "अभी बनाएँ", bestand: "मौजूद", spaeter: "बाद में", projekte: "बड़े निर्माण", aufstieg: "उन्नति" }, missing: (s) => `${s} कम`, bought: "ख़रीदे गए", grown: "अपने आप बने", show: "दिखाएँ",
  noneBuildable: "अभी यहाँ कुछ बनाया नहीं जा सकता।", noneLater: "अब कुछ भी बंद नहीं है।", noneBought: "अभी कुछ ख़रीदा नहीं गया।", building: (n) => `निर्माणाधीन: ${n}`, bauten: "इमारतें", lageTab: "अवलोकन", attrNote: "खाद्य और स्वास्थ्य दिखाते हैं कि भवन, दर्जा और व्यापार-मार्ग कितना योगदान देते हैं। ये कोई भंडार नहीं हैं।",
  wt: { uebersicht: "अवलोकन", orte: "जगहें", handel: "व्यापार और रास्ते", gipfel: "शिखर पुस्तक", hof: "राजकुमार का दरबार" }, open: "खोलें", places: (n) => `इस द्वीप पर ${n} जगहें`, roads: (n) => (n === 0 ? "अभी कोई व्यापार मार्ग नहीं" : n === 1 ? "1 व्यापार मार्ग" : `${n} व्यापार मार्ग`),
  gCount: (a, b) => `${b} में से ${a} अजूबे खोजे गए`, gRest: (n) => (n > 0 ? `बाक़ी ${n} छिपे हैं। पुस्तक न जगह बताती है, न प्रकार।` : "इस द्वीप के सभी अजूबे खोज लिए गए।"), gNone: "अभी कोई अजूबा नहीं मिला। मुखिया को जंगल में भेजें।", gYours: "आपकी खोजें", gFirst: "पहली खोज", gWhen: (d) => `${d} को खोजा गया`, gLoading: "शिखर-पुस्तिका खुल रही है …",
  hNow: "वर्तमान फ़रमान", hNone: "अभी कोई फ़रमान नहीं है।", hPast: "पूरे किए गए फ़रमान", hCount: (a, b) => `${b} में से ${a}`, hDone: "पूरा", reward: (s) => `इनाम ${s}`, tavPick: "कोई बातचीत चुनें। बिना पढ़ा तब तक बिना पढ़ा रहता है, जब तक आप उसे न खोलें।", set: { spiel: "खेल", dorf: "गाँव", konto: "खाता", hilfe: "मदद और सहयोग", gefahr: "ख़तरे का क्षेत्र" }, chapters: "अध्याय", all: "सभी", works: "विस्तार और बड़े निर्माण",
};
const zh: T = {
  dorf: "村庄", welt: "世界", lage: "一览", stage: "等级", next: (s) => `下一等级：${s}`, top: "已达最高等级", figures: "村庄数据", economy: "经济",
  chest: "村库", room: "余量", chestRoom: (n) => `还可容纳 ${n}`, tax: "每日税收", perDay: (n) => `每日 +${n}`, residents: "居民", more: "村中更多", today: "今日", people: "村民", chronicle: "编年史",
  adminSwitch: "新界面（测试）", stalled: "发展停滞", openDorf: "打开村庄概览",
  bt: { baubar: "现可建造", bestand: "已有", spaeter: "以后", projekte: "大工程", aufstieg: "晋升" }, missing: (s) => `还差 ${s}`, bought: "已购", grown: "自然生成", show: "查看",
  noneBuildable: "这里暂时没有可建造的。", noneLater: "已没有未解锁的建筑。", noneBought: "尚未购买任何建筑。", building: (n) => `在建：${n}`, bauten: "建筑", lageTab: "概览", attrNote: "食物和健康显示建筑、等级和商路的贡献，并不是库存。",
  wt: { uebersicht: "概览", orte: "地点", handel: "贸易与道路", gipfel: "登顶册", hof: "亲王宫廷" }, open: "打开", places: (n) => `本岛共 ${n} 处地点`, roads: (n) => (n === 0 ? "尚无商路" : `${n} 条商路`),
  gCount: (a, b) => `已发现 ${a} / ${b} 处奇观`, gRest: (n) => (n > 0 ? `其余 ${n} 处仍未现身。此册不透露地点与种类。` : "本岛奇观已全部发现。"), gNone: "尚未发现奇观。派村长到野外去吧。", gYours: "你的发现", gFirst: "首次发现", gWhen: (d) => `发现于 ${d}`, gLoading: "正在翻开登顶簿 …",
  hNow: "当前诏令", hNone: "目前没有诏令。", hPast: "已完成的诏令", hCount: (a, b) => `${a} / ${b}`, hDone: "已完成", reward: (s) => `奖励 ${s}`, tavPick: "请选择一个对话。未读内容在打开之前保持未读。", set: { spiel: "游戏", dorf: "村庄", konto: "账户", hilfe: "帮助与支持", gefahr: "危险区" }, chapters: "章节", all: "全部", works: "扩建与大工程",
};
const ja: T = {
  dorf: "村", welt: "世界", lage: "ひと目で", stage: "段階", next: (s) => `次の段階：${s}`, top: "最高段階に到達", figures: "村の数値", economy: "経済",
  chest: "村の金庫", room: "空き", chestRoom: (n) => `あと ${n} 入ります`, tax: "日々の税", perDay: (n) => `1日 +${n}`, residents: "住民", more: "村のほかの項目", today: "今日", people: "人々", chronicle: "年代記",
  adminSwitch: "新しい画面（テスト）", stalled: "成長が止まっています", openDorf: "村の概要を開く",
  bt: { baubar: "今建てられる", bestand: "所有", spaeter: "あとで", projekte: "大事業", aufstieg: "昇格" }, missing: (s) => `${s} 不足`, bought: "購入済み", grown: "自然にできたもの", show: "見る",
  noneBuildable: "今ここで建てられるものはありません。", noneLater: "未解放のものはもうありません。", noneBought: "まだ何も購入していません。", building: (n) => `建設中：${n}`, bauten: "建物", lageTab: "概要", attrNote: "食料と健康は、建物、格、交易路がもたらす分を示します。蓄えではありません。",
  wt: { uebersicht: "概要", orte: "場所", handel: "交易と道", gipfel: "登頂の書", hof: "公の宮廷" }, open: "開く", places: (n) => `この島の場所：${n}`, roads: (n) => (n === 0 ? "交易路はまだありません" : `交易路 ${n} 本`),
  gCount: (a, b) => `驚異 ${b} か所のうち ${a} か所を発見`, gRest: (n) => (n > 0 ? `残り ${n} か所は隠れたままです。この書は場所も種類も明かしません。` : "この島の驚異はすべて発見されました。"), gNone: "驚異はまだ見つかっていません。村長を野へ送りましょう。", gYours: "あなたの発見", gFirst: "初発見", gWhen: (d) => `${d} に発見`, gLoading: "山頂の帳面を開いています …",
  hNow: "現在の布告", hNone: "今は布告がありません。", hPast: "果たした布告", hCount: (a, b) => `${a} / ${b}`, hDone: "達成", reward: (s) => `報酬 ${s}`, tavPick: "会話を選んでください。未読は開くまで未読のままです。", set: { spiel: "ゲーム", dorf: "村", konto: "アカウント", hilfe: "ヘルプと支援", gefahr: "危険な操作" }, chapters: "章", all: "すべて", works: "増築と大事業",
};
export const UI2: Record<Lang, T> = { de, en, fr, es, ar, hi, zh, ja };
