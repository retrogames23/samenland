import type { Lang } from "../i18n";

/**
 * Stiftung with a lasting levy (stiftungszeit.ts stiftAbgabe, switched off): from its instant these texts replace those of the same name in
 * lang/stiftung.ts (the card) and lang/economy-guide.ts (the guide), which speak of growth and seven daily taxes until then.
 */
export type StiftAbgabeText = {
  intro: string; lockTax: string; priceHint: string;
  /** the lasting effect, and how many of the five count so far */ levy: (wirksam: number) => string;
  /** no further stage is sold: all five count */ lockMax: string;
  /** row of the village window below the tax */ row: string;
  guide: readonly [string, string];
};
export const STIFT_ABGABE_T: Record<Lang, StiftAbgabeText> = {
  de: {
    intro: "Jede abgeschlossene Stiftung bringt dauerhaft 0,02 Mark je Bewohner und Tag. Dazu gibt sie ihrem Bau 14 Tage Stiftungszeit (höchstens 28 Tage Vorrat).",
    lockTax: "Noch keine Tagessteuer gebucht – der Preis einer Stufe ist das Vierfache der Tagessteuer",
    priceHint: "Öffnen kostet nichts. Der Preis – 4 × letzte Tagessteuer – steht ab dem Öffnen fest.",
    levy: (n) => `${n} von 5 Stiftungen wirken. Mehr als fünf gibt es im ganzen Dorf nicht, Spital und Ratswaage zusammen.`,
    lockMax: "Alle fünf Stiftungen dieses Dorfes sind vergeben. Ihre Abgabe bleibt dauerhaft.",
    row: "davon Abgaben",
    guide: ["Stiftungen", "An einem Spital oder einer Ratswaage, deren erste Stufe bezahlt ist, kannst du stiften. Das Öffnen ist kostenlos und legt den Preis fest: das Vierfache der zuletzt gebuchten Tagessteuer, dazu 30 Holz und 20 Stein. Du zahlst in frei gewählten Beträgen ein, nie automatisch. Ist der Preis bezahlt, schließt du die Stufe selbst ab. Ab dann bringt sie dauerhaft 0,02 Mark je Bewohner und Tag. Im ganzen Dorf wirken höchstens fünf Stiftungen, zusammen 0,10 Mark; danach wird keine weitere verkauft. Jede Stiftung gibt ihrem Bau außerdem 14 Tage Stiftungszeit: am Spital 15 % weniger Krankheit, an der Waage 15 % günstigere Kontorpreise. Stiftungen aus der Zeit davor behalten ihr Wachstum und zählen nicht zu den fünf."],
  },
  en: {
    intro: "Every completed endowment brings 0.02 Mark per inhabitant and day for good. It also gives its building 14 days of endowed time (28 days in store at most).",
    lockTax: "No daily tax booked yet – a stage costs four times the daily tax",
    priceHint: "Opening is free. The price – 4 × the last daily tax – is fixed from the opening on.",
    levy: (n) => `${n} of 5 endowments count. A village never has more than five, hospital and town scales together.`,
    lockMax: "All five endowments of this village are made. Their levy stays for good.",
    row: "of which levies",
    guide: ["Endowments", "You can endow a hospital or town scales whose first stage is paid for. Opening is free and fixes the price: four times the last booked daily tax, plus 30 wood and 20 stone. You pay in amounts of your choice, never automatically. Once the price is paid, you close the stage yourself. From then on it brings 0.02 Mark per inhabitant and day for good. At most five endowments count in the whole village, 0.10 Mark together; after that no further one is sold. Each endowment also gives its building 14 days of endowed time: 15 % less sickness at the hospital, 15 % cheaper Kontor prices at the scales. Endowments from before keep their growth and do not count toward the five."],
  },
  fr: {
    intro: "Chaque dotation achevée rapporte pour toujours 0,02 mark par habitant et par jour. Elle donne aussi à son ouvrage 14 jours de temps de dotation (28 jours de réserve au plus).",
    lockTax: "Aucun impôt journalier enregistré – un palier coûte quatre fois l'impôt journalier",
    priceHint: "L'ouverture est gratuite. Le prix – 4 × le dernier impôt journalier – est fixé dès l'ouverture.",
    levy: (n) => `${n} dotation(s) sur 5 comptent. Un village n'en a jamais plus de cinq, hôpital et balance publique ensemble.`,
    lockMax: "Les cinq dotations de ce village sont faites. Leur taxe reste pour toujours.",
    row: "dont taxes",
    guide: ["Dotations", "Tu peux doter un hôpital ou une balance publique dont la première étape est payée. L'ouverture est gratuite et fixe le prix : quatre fois le dernier impôt journalier inscrit, plus 30 bois et 20 pierres. Tu verses des montants librement choisis, jamais automatiquement. Une fois le prix payé, tu clos toi-même le palier. Dès lors il rapporte pour toujours 0,02 mark par habitant et par jour. Cinq dotations au plus comptent dans tout le village, soit 0,10 mark ; ensuite, aucune autre n'est vendue. Chaque dotation donne en outre à son ouvrage 14 jours de temps de dotation : 15 % de maladie en moins à l'hôpital, 15 % de rabais au comptoir pour la balance. Les dotations d'avant gardent leur croissance et ne comptent pas parmi les cinq."],
  },
  es: {
    intro: "Cada dotación terminada trae para siempre 0,02 marcos por habitante y día. Además da a su obra 14 días de tiempo de dotación (como mucho 28 días de reserva).",
    lockTax: "Aún no hay impuesto diario registrado: un tramo cuesta cuatro veces el impuesto diario",
    priceHint: "Abrir no cuesta nada. El precio – 4 × el último impuesto diario – queda fijado al abrir.",
    levy: (n) => `Cuentan ${n} de 5 dotaciones. Una aldea nunca tiene más de cinco, hospital y báscula pública juntos.`,
    lockMax: "Las cinco dotaciones de esta aldea están hechas. Su tasa queda para siempre.",
    row: "de ello, tasas",
    guide: ["Dotaciones", "Puedes dotar un hospital o una báscula pública cuya primera etapa esté pagada. Abrir es gratis y fija el precio: cuatro veces el último impuesto diario anotado, más 30 de madera y 20 de piedra. Ingresas importes elegidos libremente, nunca automáticamente. Cuando el precio está pagado, cierras tú mismo el tramo. Desde entonces trae para siempre 0,02 marcos por habitante y día. En toda la aldea cuentan como mucho cinco dotaciones, 0,10 marcos en total; después no se vende ninguna más. Cada dotación da además a su obra 14 días de tiempo de dotación: un 15 % menos de enfermedad en el hospital, un 15 % de rebaja en el kontor con la báscula. Las dotaciones anteriores conservan su crecimiento y no cuentan entre las cinco."],
  },
  ar: {
    intro: "كل وقف مكتمل يجلب إلى الأبد 0.02 مارك عن كل ساكن في اليوم. ويمنح مبناه أيضًا 14 يومًا من مدة الوقف (28 يومًا مخزونًا على الأكثر).",
    lockTax: "لم تُسجَّل ضريبة يومية بعد – ثمن المرحلة أربعة أضعاف الضريبة اليومية",
    priceHint: "الفتح مجاني. الثمن – 4 × آخر ضريبة يومية – يثبت منذ الفتح.",
    levy: (n) => `يسري ${n} من 5 أوقاف. لا يكون للقرية أكثر من خمسة، المارستان وميزان المدينة معًا.`,
    lockMax: "اكتملت أوقاف هذه القرية الخمسة، ورسومها دائمة.",
    row: "منها الرسوم",
    guide: ["الأوقاف", "تستطيع أن توقف على مارستان أو ميزان مدينة دُفع ثمن مرحلته الأولى. الفتح مجاني ويحدّد الثمن: أربعة أضعاف آخر ضريبة يومية مقيَّدة، ومعها 30 خشبًا و20 حجرًا. تدفع مبالغ تختارها بحرية، ولا يكون ذلك تلقائيًا أبدًا. فإذا دُفع الثمن أتممتَ المرحلة بنفسك. ومنذ ذلك الحين تجلب إلى الأبد 0.02 مارك عن كل ساكن في اليوم. يسري في القرية كلها خمسة أوقاف على الأكثر، أي 0.10 مارك معًا؛ وبعدها لا يُباع وقف آخر. ويمنح كل وقف مبناه أيضًا 14 يومًا من مدة الوقف: مرض أقل بنسبة 15 % في المارستان، وأسعار أرخص بنسبة 15 % في الكونتور للميزان. والأوقاف السابقة تحتفظ بنموها ولا تُحسب من الخمسة."],
  },
  hi: {
    intro: "हर पूरी हुई दान-निधि प्रति निवासी प्रति दिन हमेशा के लिए 0.02 मार्क लाती है। साथ ही वह अपने निर्माण को 14 दिन की दान-अवधि देती है (अधिकतम 28 दिन का भंडार)।",
    lockTax: "अभी कोई दैनिक कर दर्ज नहीं – एक चरण का दाम दैनिक कर का चार गुना है",
    priceHint: "खोलना मुफ़्त है। दाम – 4 × पिछला दैनिक कर – खोलते ही तय हो जाता है।",
    levy: (n) => `5 में से ${n} दान-निधियाँ प्रभावी हैं। पूरे गाँव में पाँच से अधिक नहीं होतीं, अस्पताल और नगर-तराज़ू मिलाकर।`,
    lockMax: "इस गाँव की पाँचों दान-निधियाँ पूरी हैं। उनका शुल्क हमेशा मिलता रहेगा।",
    row: "इसमें शुल्क",
    guide: ["दान-निधियाँ", "जिस अस्पताल या नगर-तराज़ू के पहले चरण का भुगतान हो चुका है, उस पर तुम दान-निधि दे सकते हो। खोलना मुफ़्त है और दाम तय करता है: अंतिम दर्ज दैनिक कर का चार गुना, साथ में 30 लकड़ी और 20 पत्थर। तुम अपनी चुनी हुई रकमें जमा करते हो, कभी अपने-आप नहीं। दाम चुक जाने पर तुम चरण स्वयं पूरा करते हो। तब से वह प्रति निवासी प्रति दिन हमेशा के लिए 0.02 मार्क लाता है। पूरे गाँव में अधिकतम पाँच दान-निधियाँ प्रभावी होती हैं, कुल 0.10 मार्क; उसके बाद और नहीं बिकतीं। हर दान-निधि अपने निर्माण को 14 दिन की दान-अवधि भी देती है: अस्पताल में 15 % कम बीमारी, तराज़ू पर कोंटोर के दाम 15 % कम। पहले की दान-निधियाँ अपनी वृद्धि रखती हैं और पाँच में नहीं गिनी जातीं।"],
  },
  zh: {
    intro: "每项完成的捐助永久带来每位居民每天0.02马克，并给该工程 14 天捐助期（最多储存 28 天）。",
    lockTax: "尚无已入账的日税——一个阶段的价格是日税的四倍",
    priceHint: "开启不花钱。价格——上一次日税的 4 倍——自开启起固定。",
    levy: (n) => `5 项捐助中有 ${n} 项生效。全村最多五项，济贫院与公秤合计。`,
    lockMax: "本村的五项捐助均已完成，其税费永久保留。",
    row: "其中税费",
    guide: ["捐助", "对第一级已付清的济贫院或公秤，你可以进行捐助。开启免费，并就此确定价格：最近一次入账日税的四倍，另加 30 木材和 20 石料。你按自选金额缴纳，绝不自动扣款。付清后由你自己完成该阶段。此后它永久带来每位居民每天0.02马克。全村最多五项捐助生效，合计0.10马克；之后不再出售。每项捐助还给该工程 14 天捐助期：济贫院疾病减少 15 %，公秤的商栈价格便宜 15 %。此前的捐助保留其成长，不计入这五项。"],
  },
  ja: {
    intro: "完了した寄進はどれも、住民1人あたり1日0.02マルクを永久にもたらします。さらに建物に 14 日間の寄進期間を与えます（蓄えは最大 28 日）。",
    lockTax: "日税がまだ記帳されていません。段階の価格は日税の 4 倍です",
    priceHint: "開くのは無料です。価格（直近の日税の 4 倍）は開いた時点で固定されます。",
    levy: (n) => `5 件中 ${n} 件の寄進が有効です。施療院と公設秤を合わせ、村全体で五件が上限です。`,
    lockMax: "この村の五件の寄進はすべて済みました。賦課金は永久に続きます。",
    row: "うち賦課金",
    guide: ["寄進", "最初の段階の支払いが済んだ施療院か公設秤に寄進できます。開くのは無料で、価格が決まります。直近に記帳された日税の 4 倍と、木材 30、石材 20 です。金額は自由に選んで払い込み、自動で引かれることはありません。払い終えたら自分で段階を完了します。以後、住民1人あたり1日0.02マルクを永久にもたらします。村全体で有効なのは五件まで、合計0.10マルクで、その後は売られません。寄進は建物に 14 日間の寄進期間も与えます。施療院では病気が 15 % 減り、公設秤では商館の価格が 15 % 安くなります。以前の寄進は成長の効果を保ち、五件には数えません。"],
  },
};
