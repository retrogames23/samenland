import type { Lang } from "../i18n";
import type { BookKind } from "../chest-book";

/** Chest book (Truhenbuch): income and spending of the village chest, opened from the chest in Dorf › Lage. */
export type ChestBookText = {
  title: string; week: string; income: string; spent: string; lost: string;
  all: string; older: string; empty: string; wait: string; start: string;
  lostPart: (n: string) => string;
  /** always shown: where the book begins and that it is a recomputation */
  note: (date: string) => string;
  /** shown only when the recomputed balance and the chest differ */
  differs: (book: string, chest: string) => string;
  /** with a named thing the view shows `label: name` */
  kinds: Record<BookKind, string>;
  /** one line above the list: what the small figure under each amount is */
  after: string;
  /** accessible wording of that figure */
  balance: (n: string) => string;
};

const de: ChestBookText = {
  title: "Truhenbuch", week: "Letzte 7 Tage", income: "Einnahmen", spent: "Ausgaben", lost: "Verfallen, weil die Truhe voll war",
  all: "Alles", older: "Ältere Tage anzeigen", empty: "Noch keine Buchungen.", wait: "Die Truhe wird gerade gezählt – gleich noch einmal öffnen.", start: "Stand zu Beginn des Buchs",
  lostPart: (n) => `${n} verfallen`,
  note: (d) => `Das Buch beginnt am ${d}. Es rechnet die Truhe nach; maßgeblich bleibt der Stand in der Truhe.`,
  differs: (b, c) => `Nachgerechnet: ${b} · in der Truhe: ${c}. Das Buch weicht derzeit vom Stand der Truhe ab.`,
  kinds: { tax: "Tagessteuer", dowry: "Mitgift", raid: "Überfall", build: "Kauf", instalment: "Rate", kontor: "Material vom Kontor", stift: "Stiftung", stiftKontor: "Stiftung, Material vom Kontor", sale: "Verkauf von Überschuss", carpenters: "Zimmerleute-Nothilfe", refund: "Gutschrift",
    encounter: "Wegbegegnung", work: "Gemeinsames Bauwerk", move: "Bau versetzt", giftIn: "Geschenk erhalten", giftOut: "Geschenk verschickt", aidIn: "Nothilfe erhalten", aidOut: "Nothilfe geleistet",
    referral: "Geworbenes Dorf", visit: "Besuch", prince: "Fürstenauftrag", wonder: "Wunder entdeckt", market: "Markttag", quest: "Anliegen erfüllt" },
  after: "Unter jedem Betrag steht der errechnete Stand der Truhe nach dieser Buchung.", balance: (n) => `Stand danach ${n}`,
};
const en: ChestBookText = {
  title: "Chest book", week: "Last 7 days", income: "Income", spent: "Spending", lost: "Lost because the chest was full",
  all: "All", older: "Show older days", empty: "No entries yet.", wait: "The chest is being counted – open again in a moment.", start: "Balance when the book begins",
  lostPart: (n) => `${n} lost`,
  note: (d) => `The book begins on ${d}. It recounts the chest; the balance in the chest remains decisive.`,
  differs: (b, c) => `Recounted: ${b} · in the chest: ${c}. The book currently differs from the chest.`,
  kinds: { tax: "Daily tax", dowry: "Dowry", raid: "Raid", build: "Purchase", instalment: "Instalment", kontor: "Material from the Kontor", stift: "Endowment", stiftKontor: "Endowment, material from the Kontor", sale: "Surplus sold", carpenters: "Carpenters' emergency aid", refund: "Credit",
    encounter: "Wayside encounter", work: "Joint building", move: "Building moved", giftIn: "Gift received", giftOut: "Gift sent", aidIn: "Relief received", aidOut: "Relief sent",
    referral: "Village recruited", visit: "Visit", prince: "Prince's errand", wonder: "Wonder discovered", market: "Market day", quest: "Petition fulfilled" },
  after: "Below each amount: the recounted chest balance after that entry.", balance: (n) => `Balance after ${n}`,
};
const fr: ChestBookText = {
  title: "Livre du coffre", week: "7 derniers jours", income: "Recettes", spent: "Dépenses", lost: "Perdu, car le coffre était plein",
  all: "Tout", older: "Afficher les jours plus anciens", empty: "Aucune écriture pour l'instant.", wait: "On compte le coffre – rouvrez dans un instant.", start: "Solde au début du livre",
  lostPart: (n) => `${n} perdus`,
  note: (d) => `Le livre commence le ${d}. Il recompte le coffre ; le solde du coffre fait foi.`,
  differs: (b, c) => `Recompté : ${b} · dans le coffre : ${c}. Le livre s'écarte actuellement du coffre.`,
  kinds: { tax: "Impôt du jour", dowry: "Dot", raid: "Pillage", build: "Achat", instalment: "Acompte", kontor: "Matériaux du comptoir", stift: "Fondation", stiftKontor: "Fondation, matériaux du comptoir", sale: "Vente de surplus", carpenters: "Secours des charpentiers", refund: "Avoir",
    encounter: "Rencontre en chemin", work: "Ouvrage commun", move: "Bâtiment déplacé", giftIn: "Don reçu", giftOut: "Don envoyé", aidIn: "Secours reçu", aidOut: "Secours envoyé",
    referral: "Village recruté", visit: "Visite", prince: "Mission du prince", wonder: "Merveille découverte", market: "Jour de marché", quest: "Requête accomplie" },
  after: "Sous chaque montant : le solde recompté du coffre après cette écriture.", balance: (n) => `Solde après ${n}`,
};
const es: ChestBookText = {
  title: "Libro del arca", week: "Últimos 7 días", income: "Ingresos", spent: "Gastos", lost: "Perdido porque el arca estaba llena",
  all: "Todo", older: "Mostrar días anteriores", empty: "Aún no hay asientos.", wait: "Se está contando el arca; vuelve a abrir en un momento.", start: "Saldo al comenzar el libro",
  lostPart: (n) => `${n} perdidos`,
  note: (d) => `El libro comienza el ${d}. Recuenta el arca; el saldo del arca es el que vale.`,
  differs: (b, c) => `Recontado: ${b} · en el arca: ${c}. El libro difiere ahora del arca.`,
  kinds: { tax: "Impuesto diario", dowry: "Dote", raid: "Asalto", build: "Compra", instalment: "Plazo", kontor: "Material de la factoría", stift: "Fundación", stiftKontor: "Fundación, material de la factoría", sale: "Venta de excedente", carpenters: "Socorro de carpinteros", refund: "Abono",
    encounter: "Encuentro en el camino", work: "Obra común", move: "Edificio trasladado", giftIn: "Regalo recibido", giftOut: "Regalo enviado", aidIn: "Socorro recibido", aidOut: "Socorro enviado",
    referral: "Aldea reclutada", visit: "Visita", prince: "Encargo del príncipe", wonder: "Maravilla descubierta", market: "Día de mercado", quest: "Petición cumplida" },
  after: "Bajo cada importe: el saldo recontado del arca tras ese asiento.", balance: (n) => `Saldo después ${n}`,
};
const ar: ChestBookText = {
  title: "دفتر الخزانة", week: "آخر 7 أيام", income: "الإيرادات", spent: "المصروفات", lost: "ضاع لأن الخزانة كانت ممتلئة",
  all: "الكل", older: "عرض الأيام الأقدم", empty: "لا قيود بعد.", wait: "يجري عدّ الخزانة – افتح مجددًا بعد لحظة.", start: "الرصيد عند بداية الدفتر",
  lostPart: (n) => `ضاع ${n}`,
  note: (d) => `يبدأ الدفتر في ${d}. هو إعادة حساب للخزانة، والمعتمد هو رصيد الخزانة.`,
  differs: (b, c) => `المحسوب: ${b} · في الخزانة: ${c}. الدفتر يختلف حاليًا عن الخزانة.`,
  kinds: { tax: "ضريبة اليوم", dowry: "مهر", raid: "غارة", build: "شراء", instalment: "قسط", kontor: "مواد من الوكالة", stift: "وقف", stiftKontor: "وقف، مواد من الوكالة", sale: "بيع الفائض", carpenters: "نجدة النجارين", refund: "رصيد مُضاف",
    encounter: "لقاء على الطريق", work: "بناء مشترك", move: "نقل مبنى", giftIn: "هدية مستلمة", giftOut: "هدية مرسلة", aidIn: "نجدة مستلمة", aidOut: "نجدة مرسلة",
    referral: "قرية مدعوّة", visit: "زيارة", prince: "مهمة الأمير", wonder: "اكتشاف أعجوبة", market: "يوم السوق", quest: "تلبية طلب" },
  after: "تحت كل مبلغ: رصيد الخزانة المحسوب بعد هذا القيد.", balance: (n) => `الرصيد بعده ${n}`,
};
const hi: ChestBookText = {
  title: "संदूक बही", week: "पिछले 7 दिन", income: "आय", spent: "खर्च", lost: "संदूक भरा होने से गया",
  all: "सब", older: "पुराने दिन दिखाएँ", empty: "अभी कोई प्रविष्टि नहीं।", wait: "संदूक गिना जा रहा है – थोड़ी देर में फिर खोलें।", start: "बही के आरंभ में शेष",
  lostPart: (n) => `${n} गया`,
  note: (d) => `बही ${d} से शुरू होती है। यह संदूक का पुनर्गणन है; मान्य शेष संदूक का ही है।`,
  differs: (b, c) => `पुनर्गणित: ${b} · संदूक में: ${c}। बही अभी संदूक से भिन्न है।`,
  kinds: { tax: "दैनिक कर", dowry: "दहेज", raid: "धावा", build: "खरीद", instalment: "किस्त", kontor: "कोठी से सामग्री", stift: "दान-निधि", stiftKontor: "दान-निधि, कोठी से सामग्री", sale: "अधिशेष की बिक्री", carpenters: "बढ़इयों की आपात सहायता", refund: "जमा",
    encounter: "राह की भेंट", work: "साझा निर्माण", move: "भवन स्थानांतरित", giftIn: "उपहार मिला", giftOut: "उपहार भेजा", aidIn: "आपात सहायता मिली", aidOut: "आपात सहायता भेजी",
    referral: "आमंत्रित गाँव", visit: "भेंट", prince: "राजकुमार का काम", wonder: "आश्चर्य की खोज", market: "हाट का दिन", quest: "अर्जी पूरी" },
  after: "हर राशि के नीचे: उस प्रविष्टि के बाद संदूक का पुनर्गणित शेष।", balance: (n) => `इसके बाद शेष ${n}`,
};
const zh: ChestBookText = {
  title: "钱箱账簿", week: "最近 7 天", income: "收入", spent: "支出", lost: "因钱箱已满而流失",
  all: "全部", older: "显示更早的日子", empty: "尚无记录。", wait: "正在清点钱箱，请稍后再打开。", start: "账簿起始余额",
  lostPart: (n) => `流失 ${n}`,
  note: (d) => `账簿自 ${d} 起记。它是对钱箱的重新核算，以钱箱余额为准。`,
  differs: (b, c) => `核算：${b} · 钱箱：${c}。账簿目前与钱箱不一致。`,
  kinds: { tax: "每日税收", dowry: "嫁妆", raid: "劫掠", build: "购置", instalment: "分期付款", kontor: "商馆供料", stift: "捐建", stiftKontor: "捐建，商馆供料", sale: "出售余料", carpenters: "木匠急援", refund: "入账",
    encounter: "路遇", work: "合建工程", move: "迁移建筑", giftIn: "收到馈赠", giftOut: "送出馈赠", aidIn: "收到援助", aidOut: "送出援助",
    referral: "引荐的村庄", visit: "拜访", prince: "亲王差事", wonder: "发现奇观", market: "集市日", quest: "完成请愿" },
  after: "每笔金额下方：该笔记录之后核算出的钱箱余额。", balance: (n) => `此后余额 ${n}`,
};
const ja: ChestBookText = {
  title: "金庫の帳簿", week: "直近7日間", income: "収入", spent: "支出", lost: "金庫が満杯で失われた分",
  all: "すべて", older: "以前の日を表示", empty: "まだ記帳がありません。", wait: "金庫を数えています。少ししてからもう一度開いてください。", start: "帳簿開始時の残高",
  lostPart: (n) => `${n} 失効`,
  note: (d) => `帳簿は${d}から始まります。金庫の再計算であり、正しいのは金庫の残高です。`,
  differs: (b, c) => `再計算：${b} · 金庫：${c}。現在、帳簿は金庫と一致していません。`,
  kinds: { tax: "日々の税", dowry: "持参金", raid: "襲撃", build: "購入", instalment: "分割払い", kontor: "商館の資材", stift: "寄進", stiftKontor: "寄進、商館の資材", sale: "余剰の売却", carpenters: "大工の緊急援助", refund: "入金",
    encounter: "道中の出会い", work: "共同事業", move: "建物の移設", giftIn: "贈り物を受領", giftOut: "贈り物を送付", aidIn: "救援を受領", aidOut: "救援を送付",
    referral: "招いた村", visit: "訪問", prince: "領主の用命", wonder: "驚異の発見", market: "市の日", quest: "願いを叶えた" },
  after: "各金額の下：その記帳後の金庫の再計算残高。", balance: (n) => `記帳後の残高 ${n}`,
};

export const CHEST_BOOK: Record<Lang, ChestBookText> = { de, en, fr, es, ar, hi, zh, ja };
