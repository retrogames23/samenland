import type { Lang } from "../i18n";

type Text = {
  title: string; intro: string; voluntary: string; done: string; needBase: string; needPrevious: string; bought: string; available: string; pay: string;
  stage: (n: number) => string; baseReq: (name: string) => string;
  paidMsg: (building: string, step: string, effect: string, price: string, balance: string) => string;
  names: Record<"backhaus" | "herberge" | "granary", string>; steps: Record<string, [string, string]>;
};
/** Ausbaustufen texts (ausbau.ts), all eight languages. */
export const AUSBAU: Record<Lang, Text> = {
  de: { title: "Ausbau der Gemeindebauten", intro: "Bestehende Einrichtungen dauerhaft verbessern – einmalig bezahlt, ohne Unterhalt.", voluntary: "Freiwillig – jede Stufe nur einmal.", done: "Voll ausgebaut", needBase: "Voraussetzung fehlt: Erst das Grundgebäude fertigstellen", needPrevious: "Voraussetzung fehlt: Erst Stufe 2 ausbauen", bought: "Bereits gekauft", available: "Kaufbar", pay: "Ausbauen", stage: (n) => `Stufe ${n}`, baseReq: (n) => `Voraussetzung: ${n} fertiggestellt`,
    paidMsg: (b, s, e, p, c) => `${b} – ${s} ausgebaut. ${p} ausgegeben. Jetzt: ${e} Kassenbestand: ${c}.`,
    names: { backhaus: "Backhaus", herberge: "Gesellenherberge", granary: "Kornspeicher" },
    steps: { backhaus2: ["Zweiter Ofen", "Erweitert das Gemeindebackhaus um einen zweiten Ofen."], backhaus3: ["Backstube mit Mehlkammer", "Baut das Gemeindebackhaus zur Backstube mit eigener Mehlkammer aus."],
      herberge2: ["Herbergsstube", "Gesellen auf der Walz kommen öfter: 60 % statt 50 % je Tag und Straße."], herberge3: ["Zunftherberge", "Gesellen kommen an 70 % der Tage."],
      granary2: ["Zweiter Schüttboden", "Mehr Lagerplatz für Holz und Stein: je +150."], granary3: ["Speicher mit Windluke", "Mehr Lagerplatz für Holz und Stein: je +150."] } },
  en: { title: "Upgrade community buildings", intro: "Improve existing buildings for good – paid once, no upkeep.", voluntary: "Voluntary – each step only once.", done: "Fully upgraded", needBase: "Prerequisite missing: Complete the base building first", needPrevious: "Prerequisite missing: Upgrade stage 2 first", bought: "Already purchased", available: "Available", pay: "Upgrade", stage: (n) => `Stage ${n}`, baseReq: (n) => `Requires: ${n} completed`,
    paidMsg: (b, s, e, p, c) => `${b} – ${s} upgraded. ${p} spent. Now: ${e} Treasury balance: ${c}.`,
    names: { backhaus: "Bakehouse", herberge: "Journeymen's inn", granary: "Granary" },
    steps: { backhaus2: ["Second oven", "Adds a second oven to the communal bakehouse."], backhaus3: ["Bakery with flour room", "Turns the communal bakehouse into a bakery with its own flour room."],
      herberge2: ["Inn parlour", "Journeymen come more often: 60% instead of 50% per day and road."], herberge3: ["Guild inn", "Journeymen come on 70% of days."],
      granary2: ["Second grain loft", "More storage for wood and stone: +150 each."], granary3: ["Loft with wind hatch", "More storage for wood and stone: +150 each."] } },
  fr: { title: "Agrandir les bâtiments communaux", intro: "Améliorer durablement les bâtiments existants – payé une fois, sans entretien.", voluntary: "Facultatif – chaque palier une seule fois.", done: "Entièrement agrandi", needBase: "Condition manquante : Terminez d'abord le bâtiment de base", needPrevious: "Condition manquante : Améliorez d'abord le niveau 2", bought: "Déjà acheté", available: "Disponible", pay: "Agrandir", stage: (n) => `Niveau ${n}`, baseReq: (n) => `Condition : ${n} terminé`,
    paidMsg: (b, s, e, p, c) => `${b} – ${s} agrandi. ${p} dépensés. Désormais : ${e} Solde du coffre : ${c}.`,
    names: { backhaus: "Four banal", herberge: "Auberge des compagnons", granary: "Grenier à grain" },
    steps: { backhaus2: ["Deuxième four", "Ajoute un deuxième four au four banal."], backhaus3: ["Fournil avec chambre à farine", "Transforme le four banal en fournil doté de sa propre chambre à farine."],
      herberge2: ["Salle d'auberge", "Les compagnons viennent plus souvent : 60 % au lieu de 50 % par jour et route."], herberge3: ["Auberge de guilde", "Les compagnons viennent 70 % des jours."],
      granary2: ["Second plancher à grain", "Plus de place pour le bois et la pierre : +150 chacun."], granary3: ["Grenier à lucarne", "Plus de place pour le bois et la pierre : +150 chacun."] } },
  es: { title: "Ampliar edificios comunales", intro: "Mejorar para siempre los edificios existentes – un solo pago, sin mantenimiento.", voluntary: "Voluntario – cada nivel solo una vez.", done: "Totalmente ampliado", needBase: "Falta el requisito: Termina primero el edificio básico", needPrevious: "Falta el requisito: Amplía primero el nivel 2", bought: "Ya comprado", available: "Disponible", pay: "Ampliar", stage: (n) => `Nivel ${n}`, baseReq: (n) => `Requisito: ${n} terminado`,
    paidMsg: (b, s, e, p, c) => `${b} – ${s} ampliado. ${p} gastados. Ahora: ${e} Saldo de la caja: ${c}.`,
    names: { backhaus: "Horno comunal", herberge: "Posada de oficiales", granary: "Granero" },
    steps: { backhaus2: ["Segundo horno", "Añade un segundo horno al horno comunal."], backhaus3: ["Tahona con cuarto de harina", "Convierte el horno comunal en una tahona con su propio cuarto de harina."],
      herberge2: ["Sala de posada", "Los oficiales vienen más a menudo: 60 % en vez de 50 % por día y camino."], herberge3: ["Posada gremial", "Los oficiales vienen el 70 % de los días."],
      granary2: ["Segundo piso de grano", "Más almacén para madera y piedra: +150 de cada una."], granary3: ["Granero con tragaluz", "Más almacén para madera y piedra: +150 de cada una."] } },
  ar: { title: "توسيع مباني الجماعة", intro: "تحسين دائم للمباني القائمة – دفعة واحدة بلا صيانة.", voluntary: "اختياري – كل درجة مرة واحدة.", done: "موسَّع بالكامل", needBase: "الشرط غير مكتمل: أكمل المبنى الأساسي أولًا", needPrevious: "الشرط غير مكتمل: وسِّع الدرجة الثانية أولًا", bought: "تم شراؤه بالفعل", available: "متاح", pay: "وسِّع", stage: (n) => `الدرجة ${n}`, baseReq: (n) => `الشرط: اكتمال ${n}`,
    paidMsg: (b, s, e, p, c) => `تم توسيع ${b} – ${s}. أُنفق ${p}. الآن: ${e} رصيد الصندوق: ${c}.`,
    names: { backhaus: "المخبز الجماعي", herberge: "نُزُل الحرفيين", granary: "مخزن الحبوب" },
    steps: { backhaus2: ["فرن ثانٍ", "يضيف فرنًا ثانيًا إلى فرن الجماعة."], backhaus3: ["مخبز بغرفة دقيق", "يحوّل فرن الجماعة إلى مخبز له غرفة دقيق خاصة به."],
      herberge2: ["قاعة النُّزُل", "يأتي الحرفيون أكثر: 60٪ بدل 50٪ يوميًا لكل طريق."], herberge3: ["نُزُل النقابة", "يأتي الحرفيون في 70٪ من الأيام."],
      granary2: ["طابق حبوب ثانٍ", "سعة تخزين أكبر للخشب والحجر: +150 لكلٍّ منهما."], granary3: ["مخزن بكوّة هواء", "سعة تخزين أكبر للخشب والحجر: +150 لكلٍّ منهما."] } },
  hi: { title: "सामुदायिक भवनों का विस्तार", intro: "मौजूदा भवनों को स्थायी रूप से बेहतर करें – एक बार भुगतान, कोई रखरखाव नहीं।", voluntary: "स्वैच्छिक – हर चरण केवल एक बार।", done: "पूरा विस्तार हो गया", needBase: "शर्त अधूरी: पहले मूल भवन पूरा करें", needPrevious: "शर्त अधूरी: पहले चरण 2 का विस्तार करें", bought: "पहले से खरीदा गया", available: "खरीद के लिए उपलब्ध", pay: "विस्तार करें", stage: (n) => `चरण ${n}`, baseReq: (n) => `शर्त: ${n} पूरा हो`,
    paidMsg: (b, s, e, p, c) => `${b} – ${s} का विस्तार हुआ। ${p} खर्च हुए। अब: ${e} कोष शेष: ${c}।`,
    names: { backhaus: "सामुदायिक तंदूर", herberge: "कारीगर सराय", granary: "अन्न भंडार" },
    steps: { backhaus2: ["दूसरा तंदूर", "सामुदायिक बेकरी-भट्ठी में दूसरा तंदूर जोड़ता है।"], backhaus3: ["आटा-कक्ष वाली बेकरी", "सामुदायिक बेकरी-भट्ठी को अपने आटा-कक्ष वाली बेकरी में बदल देता है।"],
      herberge2: ["सराय का कमरा", "कारीगर अधिक आते हैं: हर दिन और सड़क पर 50% के बजाय 60%।"], herberge3: ["संघ सराय", "कारीगर 70% दिनों में आते हैं।"],
      granary2: ["दूसरी अनाज मंज़िल", "लकड़ी और पत्थर के लिए अधिक भंडारण: दोनों में +150।"], granary3: ["हवा-झरोखे वाला भंडार", "लकड़ी और पत्थर के लिए अधिक भंडारण: दोनों में +150।"] } },
  zh: { title: "扩建公共建筑", intro: "永久改进现有建筑——一次付清，无需维护。", voluntary: "自愿——每一级只能一次。", done: "已全部扩建", needBase: "缺少前提：请先完成基础建筑", needPrevious: "缺少前提：请先扩建第 2 级", bought: "已购买", available: "可购买", pay: "扩建", stage: (n) => `第 ${n} 级`, baseReq: (n) => `前提：${n}已完工`,
    paidMsg: (b, s, e, p, c) => `${b}——${s}已扩建。已支出${p}。现在：${e} 金库余额：${c}。`,
    names: { backhaus: "公共烤房", herberge: "工匠客栈", granary: "粮仓" },
    steps: { backhaus2: ["第二座烤炉", "为公共烤炉增建第二座烤炉。"], backhaus3: ["带面粉间的烤坊", "把公共烤炉扩建成带独立面粉间的烤坊。"],
      herberge2: ["客栈厅堂", "游历工匠来得更勤：每条路每天 60%（原为 50%）。"], herberge3: ["行会客栈", "游历工匠在 70% 的日子到来。"],
      granary2: ["第二层粮楼", "木材和石料的储量增加：各 +150。"], granary3: ["带风窗的粮仓", "木材和石料的储量增加：各 +150。"] } },
  ja: { title: "共同施設の拡張", intro: "既存の施設を恒久的に改良——一度の支払いで維持費なし。", voluntary: "任意——各段階は一度だけ。", done: "拡張完了", needBase: "前提不足：まず基本建物を完成させてください", needPrevious: "前提不足：まず段階2を拡張してください", bought: "購入済み", available: "購入可能", pay: "拡張する", stage: (n) => `段階${n}`, baseReq: (n) => `前提：${n}の完成`,
    paidMsg: (b, s, e, p, c) => `${b}——${s}を拡張しました。${p}を支出。現在：${e} 金庫残高：${c}。`,
    names: { backhaus: "共同パン焼き小屋", herberge: "職人宿", granary: "穀物倉" },
    steps: { backhaus2: ["二つ目の窯", "共同のパン焼き窯に二つ目の窯を増やす。"], backhaus3: ["粉部屋付きパン工房", "共同のパン焼き窯を、専用の粉部屋を備えたパン工房に広げる。"],
      herberge2: ["宿の広間", "遍歴職人がより頻繁に：道ごと1日50%→60%。"], herberge3: ["ギルド宿", "遍歴職人が70%の日に来る。"],
      granary2: ["二層目の穀物床", "木材と石材の貯蔵が増える：それぞれ +150。"], granary3: ["風窓付きの倉", "木材と石材の貯蔵が増える：それぞれ +150。"] } },
};
