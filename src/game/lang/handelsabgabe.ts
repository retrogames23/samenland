import type { Lang } from "../i18n";
import { handelsabgabeActive } from "../handelsabgabe-ab";

/**
 * Trade levy (handelsabgabe.ts, switched off): from its instant these texts replace those of i18n.ts items for Markthalle, Börse, Artushof and
 * Leuchtturm, which promise growth until then. `n`: a number of Mark in the player's format.
 */
export type HandelsText = {
  markethall: string; exchange1: string; opera1: string; lighthouse1: string;
  /** row of the village window below the tax */ row: string;
  /** guide section: [heading, text] */ guide: readonly [string, string];
};
export const HANDELS_T: Record<Lang, HandelsText> = {
  de: {
    markethall: "Zunftbau des Handels: 0,02 Mark Handelsabgabe je Bewohner und Tag. Zählt als Versorgungsbau für den nächsten Stadtrang, mehr Platz für Haushalte, +2 Bürgerwerke für den Wohlstand",
    exchange1: "Prestigebau in 4 Abschnitten, jeder wirkt erst fertig gebaut und bringt dann 0,02 Mark Handelsabgabe je Bewohner und Tag, zusammen 0,08. 1 – Gewölbekeller, 2 – Arkadenhalle: zwei Fernhändler, 3 – Staffelgiebel, 4 – Wetterfahne: dritter Händler. Fertig: +2 Bürgerwerke für den Wohlstand",
    opera1: "Prestigebau in 4 Abschnitten, jeder wirkt erst fertig gebaut. 1 – Gewölbekeller: nur Baufortschritt, 2 – Backsteinhalle: zwei Kaufleute, 3 – Sterngewölbe: 0,01 Mark Handelsabgabe je Bewohner und Tag, 4 – Erstes Bankett: weitere 0,02, zusammen 0,03. Fertig: +2 Bürgerwerke für den Wohlstand",
    lighthouse1: "Nur für das Tor zur Welt. 3 Abschnitte, jeder wirkt erst fertig gebaut. Abschnitt 1: der Turm zählt als Versorgungsbau für den nächsten Stadtrang. Abschnitt 2: nur Baufortschritt. Abschnitt 3: 0,01 Mark Handelsabgabe je Bewohner und Tag. Vollendet: +2 Bürgerwerke für den Wohlstand",
    row: "davon Handelsabgabe",
    guide: ["Die Handelsabgabe", "Markthalle, Schütting, Artushof und Leuchtturm bringen jeden Tag Mark, und zwar je Bewohner: die Markthalle 0,02, der Schütting 0,02 je fertigem Abschnitt, der Artushof 0,01 mit dem dritten und weitere 0,02 mit dem vierten Abschnitt, der Leuchtturm 0,01. Ein Dorf mit Handelssatzung nimmt dazu 0,15 je Bewohner ein. Alles wird zusammengezählt und einmal abgerundet. Wachstumsstunden, die diese Bauten früher gebracht haben, bleiben dem Dorf."],
  },
  en: {
    markethall: "Trade guild building: 0.02 Mark of trade levy per inhabitant and day. Counts as a supply building for the next town rank, more room for households, +2 civic works toward prosperity",
    exchange1: "Prestige build in 4 stages, each works only once built and then brings 0.02 Mark of trade levy per inhabitant and day, 0.08 in total. 1 – vaulted cellar, 2 – arcade hall: two long-distance merchants, 3 – stepped gable, 4 – weather vane: third merchant. Finished: +2 civic works toward prosperity",
    opera1: "Prestige build in 4 stages, each works only once built. 1 – vaulted cellar: building progress only, 2 – brick hall: two merchants, 3 – star vault: 0.01 Mark of trade levy per inhabitant and day, 4 – first banquet: another 0.02, 0.03 in total. Finished: +2 civic works toward prosperity",
    lighthouse1: "Gateway to the World only. 3 stages, each works only once built. Stage 1: the tower counts as a supply building for the next town rank. Stage 2: building progress only. Stage 3: 0.01 Mark of trade levy per inhabitant and day. Finished: +2 civic works toward prosperity",
    row: "of which trade levy",
    guide: ["The trade levy", "Market hall, Schütting, Artus Court and lighthouse bring Mark every day, per inhabitant: the market hall 0.02, the Schütting 0.02 for each finished stage, the Artus Court 0.01 with the third and another 0.02 with the fourth stage, the lighthouse 0.01. A village with the trade charter takes in a further 0.15 per inhabitant. Everything is added up and rounded down once. Growth hours these buildings brought earlier stay with the village."],
  },
  fr: {
    markethall: "Bâtiment de la corporation des marchands : 0,02 mark de taxe de négoce par habitant et par jour. Compte comme bâtiment de ravitaillement pour le rang suivant, plus de place pour les foyers, +2 œuvres civiques pour la prospérité",
    exchange1: "Bâtiment de prestige en 4 étapes, chacune n’agit qu’une fois bâtie et rapporte alors 0,02 mark de taxe de négoce par habitant et par jour, 0,08 au total. 1 – cave voûtée, 2 – halle à arcades : deux marchands au long cours, 3 – pignon à gradins, 4 – girouette : troisième marchand. Terminé : +2 œuvres civiques pour la prospérité",
    opera1: "Bâtiment de prestige en 4 étapes, chacune n’agit qu’une fois bâtie. 1 – cave voûtée : progrès du chantier seulement, 2 – halle de brique : deux marchands, 3 – voûte en étoile : 0,01 mark de taxe de négoce par habitant et par jour, 4 – premier banquet : 0,02 de plus, 0,03 au total. Terminé : +2 œuvres civiques pour la prospérité",
    lighthouse1: "Réservé à la porte sur le monde. 3 étapes, chacune agit une fois bâtie. Étape 1 : la tour compte comme bâtiment de ravitaillement pour le rang suivant. Étape 2 : progrès du chantier seulement. Étape 3 : 0,01 mark de taxe de négoce par habitant et par jour. Terminé : +2 œuvres civiques pour la prospérité",
    row: "dont taxe de négoce",
    guide: ["La taxe de négoce", "La halle marchande, la maison des marchands, la cour d'Artus et le phare rapportent des marks chaque jour, par habitant : la halle 0,02, la maison des marchands 0,02 par étape achevée, la cour d'Artus 0,01 avec la troisième étape et 0,02 de plus avec la quatrième, le phare 0,01. Un village doté de la charte du négoce perçoit en outre 0,15 par habitant. Le tout est additionné puis arrondi une seule fois vers le bas. Les heures de croissance apportées auparavant par ces bâtiments restent acquises."],
  },
  es: {
    markethall: "Edificio gremial de mercaderes: 0,02 marcos de tasa comercial por habitante y día. Cuenta como edificio de abastecimiento para el siguiente rango, más espacio para hogares, +2 obras cívicas para la prosperidad",
    exchange1: "Obra de prestigio en 4 fases; cada una actúa solo cuando está construida y trae entonces 0,02 marcos de tasa comercial por habitante y día, 0,08 en total. 1 – bodega abovedada, 2 – sala de arcadas: dos mercaderes de larga distancia, 3 – hastial escalonado, 4 – veleta: tercer mercader. Terminada: +2 obras cívicas para la prosperidad",
    opera1: "Obra de prestigio en 4 fases; cada una actúa solo cuando está construida. 1 – bodega abovedada: solo avance de obra, 2 – sala de ladrillo: dos mercaderes, 3 – bóveda estrellada: 0,01 marcos de tasa comercial por habitante y día, 4 – primer banquete: otros 0,02, 0,03 en total. Terminada: +2 obras cívicas para la prosperidad",
    lighthouse1: "Solo para la puerta al mundo. 3 fases, cada una actúa al terminarse. Fase 1: la torre cuenta como edificio de abasto para el siguiente rango. Fase 2: solo avance de obra. Fase 3: 0,01 marcos de tasa comercial por habitante y día. Terminado: +2 obras cívicas para la prosperidad",
    row: "de ello, tasa comercial",
    guide: ["La tasa comercial", "La lonja del mercado, la lonja de mercaderes, la corte de Artús y el faro traen marcos cada día, por habitante: la lonja del mercado 0,02, la lonja de mercaderes 0,02 por cada fase terminada, la corte de Artús 0,01 con la tercera fase y otros 0,02 con la cuarta, el faro 0,01. Una aldea con la carta comercial ingresa además 0,15 por habitante. Todo se suma y se redondea una sola vez hacia abajo. Las horas de crecimiento que estos edificios trajeron antes se conservan."],
  },
  ar: {
    markethall: "صرح نقابة التجار: 0.02 مارك رسم تجارة عن كل ساكن في اليوم. يُحتسب مبنى تموين للرتبة التالية، مكان أكثر للأسر، +2 من الأعمال المدنية للرخاء",
    exchange1: "بناء مرموق على 4 مراحل، ولا تعمل كل مرحلة إلا بعد اكتمال بنائها، وتجلب عندئذ 0.02 مارك رسم تجارة عن كل ساكن في اليوم، أي 0.08 إجمالًا. 1 – القبو المعقود، 2 – قاعة الأروقة: تاجران للمسافات البعيدة، 3 – الواجهة المدرّجة، 4 – دوّارة الريح: تاجر ثالث. عند الاكتمال: +2 من الأعمال المدنية للرخاء",
    opera1: "بناء مرموق على 4 مراحل، ولا تعمل كل مرحلة إلا بعد اكتمال بنائها. 1 – القبو المعقود: تقدّم في البناء فقط، 2 – القاعة الآجرية: تاجران، 3 – القبو النجمي: 0.01 مارك رسم تجارة عن كل ساكن في اليوم، 4 – المأدبة الأولى: 0.02 إضافية، أي 0.03 إجمالًا. عند الاكتمال: +2 من الأعمال المدنية للرخاء",
    lighthouse1: "لبوابة العالم فقط. 3 مراحل، تعمل كل مرحلة بعد اكتمال بنائها. المرحلة 1: يُحسب البرج مبنى تموين للرتبة التالية. المرحلة 2: تقدّم في البناء فقط. المرحلة 3: 0.01 مارك رسم تجارة عن كل ساكن في اليوم. عند الاكتمال: +2 من الأعمال المدنية للرخاء",
    row: "منها رسم التجارة",
    guide: ["رسم التجارة", "السوق المسقوف ودار التجار وقاعة أرتوس والمنارة تجلب ماركات كل يوم عن كل ساكن: السوق المسقوف 0.02، ودار التجار 0.02 عن كل مرحلة مكتملة، وقاعة أرتوس 0.01 مع المرحلة الثالثة و0.02 إضافية مع الرابعة، والمنارة 0.01. والقرية ذات ميثاق التجارة تجني فوق ذلك 0.15 عن كل ساكن. يُجمع كل ذلك ويُقرَّب مرة واحدة إلى الأدنى. ساعات النمو التي جلبتها هذه المباني من قبل تبقى للقرية."],
  },
  hi: {
    markethall: "व्यापारिक संघ भवन: प्रति निवासी प्रति दिन 0.02 मार्क व्यापार-शुल्क। अगले नगर-दर्जे के लिए आपूर्ति भवन गिना जाता है, घरों के लिए और जगह, समृद्धि के लिए +2 नागरिक कार्य",
    exchange1: "4 चरणों में प्रतिष्ठा भवन, हर चरण बनकर तैयार होने पर ही असर करता है और तब प्रति निवासी प्रति दिन 0.02 मार्क व्यापार-शुल्क लाता है, कुल 0.08। 1 – मेहराबी तहख़ाना, 2 – मेहराबों वाला सभागार: दो दूर-देश के व्यापारी, 3 – सीढ़ीदार गेबल, 4 – पवन-सूचक: तीसरा व्यापारी। पूरा होने पर: समृद्धि के लिए +2 नागरिक कार्य",
    opera1: "4 चरणों में प्रतिष्ठा भवन, हर चरण बनकर तैयार होने पर ही असर करता है। 1 – मेहराबी तहख़ाना: केवल निर्माण प्रगति, 2 – ईंटों का सभागार: दो व्यापारी, 3 – तारा-मेहराब: प्रति निवासी प्रति दिन 0.01 मार्क व्यापार-शुल्क, 4 – पहला भोज: 0.02 और, कुल 0.03। पूरा होने पर: समृद्धि के लिए +2 नागरिक कार्य",
    lighthouse1: "केवल विश्व-द्वार के लिए। 3 चरण, हर चरण बनकर तैयार होने पर ही असर करता है। चरण 1: मीनार अगले नगर-दर्जे के लिए आपूर्ति भवन गिनी जाती है। चरण 2: केवल निर्माण प्रगति। चरण 3: प्रति निवासी प्रति दिन 0.01 मार्क व्यापार-शुल्क। पूर्ण होने पर: समृद्धि के लिए +2 नागरिक कार्य",
    row: "इसमें व्यापार-शुल्क",
    guide: ["व्यापार-शुल्क", "मंडी, व्यापारी बाज़ार-भवन, आर्टस सभागार और प्रकाश-स्तंभ हर दिन प्रति निवासी मार्क लाते हैं: मंडी 0.02, व्यापारी बाज़ार-भवन हर पूरे चरण पर 0.02, आर्टस सभागार तीसरे चरण पर 0.01 और चौथे पर 0.02 और, प्रकाश-स्तंभ 0.01। व्यापार-अधिकारपत्र वाले गाँव को इसके ऊपर प्रति निवासी 0.15 मिलते हैं। सब जोड़कर एक बार नीचे की ओर पूर्णांक किया जाता है। इन भवनों से पहले मिले वृद्धि के घंटे गाँव के पास बने रहते हैं।"],
  },
  zh: {
    markethall: "商人行会建筑：每位居民每天带来0.02马克贸易税。计为晋升下一城镇等级所需的供给建筑，可容纳更多住户，繁荣计入2项公共建设",
    exchange1: "分4期建造的荣耀建筑，每期建成后才生效，每期为每位居民每天带来0.02马克贸易税，共0.08。1 – 拱顶地窖，2 – 拱廊大厅：两名远途商人，3 – 阶梯山墙，4 – 风向标：第三名商人。建成后：繁荣计入2项公共建设",
    opera1: "分4期建造的荣耀建筑，每期建成后才生效。1 – 拱顶地窖：仅为工程进度，2 – 砖砌大厅：两名商人，3 – 星形拱顶：每位居民每天0.01马克贸易税，4 – 首次宴会：再加0.02，共0.03。建成后：繁荣计入2项公共建设",
    lighthouse1: "仅限世界之门。分3期，每期建成后才生效。第1期：灯塔算作下一城镇等级的供给建筑。第2期：仅为工程进度。第3期：每位居民每天0.01马克贸易税。建成后：繁荣计入2项公共建设",
    row: "其中贸易税",
    guide: ["贸易税", "集市大厅、商人会馆、亚瑟会堂和灯塔每天按居民人数带来马克：集市大厅0.02，商人会馆每建成一期0.02，亚瑟会堂第三期0.01、第四期再加0.02，灯塔0.01。拥有贸易宪章的村庄另有每位居民0.15。全部相加后只向下取整一次。这些建筑以前带来的成长小时仍归村庄所有。"],
  },
  ja: {
    markethall: "商人ギルドの建物：住民1人あたり1日0.02マルクの交易税。次の町の格に必要な供給施設として数える、世帯の余地が増える、繁栄に公共事業2件分",
    exchange1: "4段階で建てる誉れの建物、各段階は完成後に効果があり、住民1人あたり1日0.02マルクの交易税をもたらす（合計0.08）。1 – 丸天井の地下蔵、2 – アーケード広間：遠隔地商人2人、3 – 階段破風、4 – 風見：3人目の商人。完成で繁栄に公共事業2件分",
    opera1: "4段階で建てる誉れの建物、各段階は完成後に効果。1 – 丸天井の地下蔵：工事の進捗のみ、2 – 煉瓦の広間：商人2人、3 – 星形ヴォールト：住民1人あたり1日0.01マルクの交易税、4 – 最初の宴：さらに0.02、合計0.03。完成で繁栄に公共事業2件分",
    lighthouse1: "世界への門専用。3段階、各段階は完成後に効果。第1段階：灯台は次の町格の供給施設として数えられる。第2段階：工事の進捗のみ。第3段階：住民1人あたり1日0.01マルクの交易税。完成で繁栄に公共事業2件分",
    row: "うち交易税",
    guide: ["交易税", "市場会館、商人会館、アルトゥス館、灯台は、住民の数に応じて毎日マルクをもたらします。市場会館は1人0.02、商人会館は完成した段階ごとに0.02、アルトゥス館は第3段階で0.01、第4段階でさらに0.02、灯台は0.01です。交易の憲章を持つ村には、さらに1人0.15が入ります。すべてを合計し、端数は一度だけ切り捨てます。これらの建物が以前もたらした成長時間は村に残ります。"],
  },
};
const KEYS = ["markethall", "exchange1", "opera1", "lighthouse1"] as const;
/** The description of a trade building while the levy is active; null otherwise (then the text of i18n.ts is the true one). */
export const handelsText = (item: string, lang: Lang, realm: string | null | undefined, at: number): string | null => {
  const k = KEYS.find((x) => x === item); return k && handelsabgabeActive(realm, at) ? HANDELS_T[lang][k] : null;
};
