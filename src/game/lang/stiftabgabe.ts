import type { Lang } from "../i18n";

/**
 * Stiftung with a lasting levy (stiftungszeit.ts stiftAbgabe, switched off): from its instant these texts replace those of the same name in
 * lang/stiftung.ts (the card) and lang/economy-guide.ts (the guide), which speak of growth and seven daily taxes until then.
 */
export type StiftAbgabeText = {
  intro: string; lockTax: string; priceHint: string;
  /** the lasting effect: how many bring it so far, without a limit */ levy: (wirksam: number) => string;
  /** advice on the card and at the end of the guide: a long-term investment, hold money back for larger buildings */ saving: string;
  /** row of the village window below the tax */ row: string;
  guide: readonly [string, string];
};
export const STIFT_ABGABE_T: Record<Lang, StiftAbgabeText> = {
  de: {
    intro: "Jede abgeschlossene Stiftung bringt dauerhaft 0,02 Mark je Bewohner und Tag. Dazu gibt sie ihrem Bau 14 Tage Stiftungszeit; weitere Stiftungen verlängern sie ohne Grenze.",
    lockTax: "Noch keine Tagessteuer gebucht – der Preis einer Stufe ist das Vierfache der Tagessteuer",
    priceHint: "Öffnen kostet nichts. Der Preis – 4 × letzte Tagessteuer – steht ab dem Öffnen fest.",
    levy: (n) => `Stiftungen mit dauerhafter Abgabe: ${n}. Ihre Zahl ist nicht begrenzt; an jedem Bau ist immer nur eine zugleich offen.`,
    saving: "Eine Stiftung ist eine langfristige Investition: Was sie kostet, kommt erst nach und nach zurück. Halte Geld zurück, wenn du auf ein größeres Bauvorhaben sparst.",
    row: "davon Abgaben",
    guide: ["Stiftungen", "An einem Spital oder einer Ratswaage, deren erste Stufe bezahlt ist, kannst du stiften. Das Öffnen ist kostenlos und legt den Preis fest: das Vierfache der zuletzt gebuchten Tagessteuer, dazu 30 Holz und 20 Stein. Du zahlst in frei gewählten Beträgen ein, nie automatisch. Ist der Preis bezahlt, schließt du die Stufe selbst ab. Ab dann bringt sie dauerhaft 0,02 Mark je Bewohner und Tag. Die Zahl der Stiftungen ist nicht begrenzt, und du musst zwischen zweien nicht warten; an jedem Bau ist immer nur eine zugleich offen. Jede Stiftung gibt ihrem Bau außerdem 14 Tage Stiftungszeit: am Spital 15 % weniger Krankheit, an der Waage 15 % günstigere Kontorpreise. Stiftungen aus der Zeit davor behalten ihr Wachstum und bringen keine Abgabe."],
  },
  en: {
    intro: "Every completed endowment brings 0.02 Mark per inhabitant and day for good. It also gives its building 14 days of endowed time; further endowments extend it without limit.",
    lockTax: "No daily tax booked yet – a stage costs four times the daily tax",
    priceHint: "Opening is free. The price – 4 × the last daily tax – is fixed from the opening on.",
    levy: (n) => `Endowments with a lasting levy: ${n}. Their number is not limited; at each building only one can be open at a time.`,
    saving: "An endowment is a long-term investment: what it costs comes back only little by little. Hold money back if you are saving for a larger building project.",
    row: "of which levies",
    guide: ["Endowments", "You can endow a hospital or town scales whose first stage is paid for. Opening is free and fixes the price: four times the last booked daily tax, plus 30 wood and 20 stone. You pay in amounts of your choice, never automatically. Once the price is paid, you close the stage yourself. From then on it brings 0.02 Mark per inhabitant and day for good. The number of endowments is not limited and you need not wait between two of them; at each building only one can be open at a time. Each endowment also gives its building 14 days of endowed time: 15 % less sickness at the hospital, 15 % cheaper Kontor prices at the scales. Endowments from before keep their growth and bring no levy."],
  },
  fr: {
    intro: "Chaque dotation achevée rapporte pour toujours 0,02 mark par habitant et par jour. Elle donne aussi à son ouvrage 14 jours de temps de dotation ; les dotations suivantes le prolongent sans limite.",
    lockTax: "Aucun impôt journalier enregistré – un palier coûte quatre fois l'impôt journalier",
    priceHint: "L'ouverture est gratuite. Le prix – 4 × le dernier impôt journalier – est fixé dès l'ouverture.",
    levy: (n) => `Dotations à taxe durable : ${n}. Leur nombre n'est pas limité ; chaque ouvrage n'en a jamais qu'une ouverte à la fois.`,
    saving: "Une dotation est un investissement à long terme : ce qu'elle coûte ne revient que peu à peu. Garde de l'argent de côté si tu économises pour un plus grand projet de construction.",
    row: "dont taxes",
    guide: ["Dotations", "Tu peux doter un hôpital ou une balance publique dont la première étape est payée. L'ouverture est gratuite et fixe le prix : quatre fois le dernier impôt journalier inscrit, plus 30 bois et 20 pierres. Tu verses des montants librement choisis, jamais automatiquement. Une fois le prix payé, tu clos toi-même le palier. Dès lors il rapporte pour toujours 0,02 mark par habitant et par jour. Le nombre de dotations n'est pas limité et tu n'as pas à attendre entre deux ; chaque ouvrage n'en a jamais qu'une ouverte à la fois. Chaque dotation donne en outre à son ouvrage 14 jours de temps de dotation : 15 % de maladie en moins à l'hôpital, 15 % de rabais au comptoir pour la balance. Les dotations d'avant gardent leur croissance et ne rapportent pas de taxe."],
  },
  es: {
    intro: "Cada dotación terminada trae para siempre 0,02 marcos por habitante y día. Además da a su obra 14 días de tiempo de dotación; las siguientes lo alargan sin límite.",
    lockTax: "Aún no hay impuesto diario registrado: un tramo cuesta cuatro veces el impuesto diario",
    priceHint: "Abrir no cuesta nada. El precio – 4 × el último impuesto diario – queda fijado al abrir.",
    levy: (n) => `Dotaciones con tasa duradera: ${n}. Su número no tiene límite; en cada obra solo puede haber una abierta a la vez.`,
    saving: "Una dotación es una inversión a largo plazo: lo que cuesta vuelve solo poco a poco. Guarda dinero si ahorras para una obra mayor.",
    row: "de ello, tasas",
    guide: ["Dotaciones", "Puedes dotar un hospital o una báscula pública cuya primera etapa esté pagada. Abrir es gratis y fija el precio: cuatro veces el último impuesto diario anotado, más 30 de madera y 20 de piedra. Ingresas importes elegidos libremente, nunca automáticamente. Cuando el precio está pagado, cierras tú mismo el tramo. Desde entonces trae para siempre 0,02 marcos por habitante y día. El número de dotaciones no tiene límite y no hay que esperar entre una y otra; en cada obra solo puede haber una abierta a la vez. Cada dotación da además a su obra 14 días de tiempo de dotación: un 15 % menos de enfermedad en el hospital, un 15 % de rebaja en el kontor con la báscula. Las dotaciones anteriores conservan su crecimiento y no traen tasa."],
  },
  ar: {
    intro: "كل وقف مكتمل يجلب إلى الأبد 0.02 مارك عن كل ساكن في اليوم. ويمنح مبناه أيضًا 14 يومًا من مدة الوقف، وتطيلها الأوقاف التالية بلا حد.",
    lockTax: "لم تُسجَّل ضريبة يومية بعد – ثمن المرحلة أربعة أضعاف الضريبة اليومية",
    priceHint: "الفتح مجاني. الثمن – 4 × آخر ضريبة يومية – يثبت منذ الفتح.",
    levy: (n) => `الأوقاف ذات الرسم الدائم: ${n}. عددها غير محدود، ولا يكون مفتوحًا لكل مبنى إلا وقف واحد في الوقت نفسه.`,
    saving: "الوقف استثمار طويل الأمد: ما يكلّفه لا يعود إلا شيئًا فشيئًا. فاحتفظ بالمال إن كنت تدّخر لمشروع بناء أكبر.",
    row: "منها الرسوم",
    guide: ["الأوقاف", "تستطيع أن توقف على مارستان أو ميزان مدينة دُفع ثمن مرحلته الأولى. الفتح مجاني ويحدّد الثمن: أربعة أضعاف آخر ضريبة يومية مقيَّدة، ومعها 30 خشبًا و20 حجرًا. تدفع مبالغ تختارها بحرية، ولا يكون ذلك تلقائيًا أبدًا. فإذا دُفع الثمن أتممتَ المرحلة بنفسك. ومنذ ذلك الحين تجلب إلى الأبد 0.02 مارك عن كل ساكن في اليوم. عدد الأوقاف غير محدود ولا يلزمك الانتظار بين وقف وآخر؛ ولا يكون مفتوحًا لكل مبنى إلا وقف واحد في الوقت نفسه. ويمنح كل وقف مبناه أيضًا 14 يومًا من مدة الوقف: مرض أقل بنسبة 15 % في المارستان، وأسعار أرخص بنسبة 15 % في الكونتور للميزان. والأوقاف السابقة تحتفظ بنموها ولا تجلب رسمًا."],
  },
  hi: {
    intro: "हर पूरी हुई दान-निधि प्रति निवासी प्रति दिन हमेशा के लिए 0.02 मार्क लाती है। साथ ही वह अपने निर्माण को 14 दिन की दान-अवधि देती है; आगे की दान-निधियाँ उसे बिना सीमा के बढ़ाती हैं।",
    lockTax: "अभी कोई दैनिक कर दर्ज नहीं – एक चरण का दाम दैनिक कर का चार गुना है",
    priceHint: "खोलना मुफ़्त है। दाम – 4 × पिछला दैनिक कर – खोलते ही तय हो जाता है।",
    levy: (n) => `स्थायी शुल्क वाली दान-निधियाँ: ${n}। उनकी संख्या की कोई सीमा नहीं; हर निर्माण पर एक समय में केवल एक ही खुली रह सकती है।`,
    saving: "दान-निधि एक लंबी अवधि का निवेश है: उसकी लागत धीरे-धीरे ही लौटती है। यदि तुम किसी बड़े निर्माण के लिए बचत कर रहे हो, तो पैसा बचाकर रखो।",
    row: "इसमें शुल्क",
    guide: ["दान-निधियाँ", "जिस अस्पताल या नगर-तराज़ू के पहले चरण का भुगतान हो चुका है, उस पर तुम दान-निधि दे सकते हो। खोलना मुफ़्त है और दाम तय करता है: अंतिम दर्ज दैनिक कर का चार गुना, साथ में 30 लकड़ी और 20 पत्थर। तुम अपनी चुनी हुई रकमें जमा करते हो, कभी अपने-आप नहीं। दाम चुक जाने पर तुम चरण स्वयं पूरा करते हो। तब से वह प्रति निवासी प्रति दिन हमेशा के लिए 0.02 मार्क लाता है। दान-निधियों की संख्या की कोई सीमा नहीं और दो के बीच रुकना नहीं पड़ता; हर निर्माण पर एक समय में केवल एक ही खुली रह सकती है। हर दान-निधि अपने निर्माण को 14 दिन की दान-अवधि भी देती है: अस्पताल में 15 % कम बीमारी, तराज़ू पर कोंटोर के दाम 15 % कम। पहले की दान-निधियाँ अपनी वृद्धि रखती हैं और कोई शुल्क नहीं लातीं।"],
  },
  zh: {
    intro: "每项完成的捐助永久带来每位居民每天0.02马克，并给该工程 14 天捐助期；后续捐助会不断延长，没有上限。",
    lockTax: "尚无已入账的日税——一个阶段的价格是日税的四倍",
    priceHint: "开启不花钱。价格——上一次日税的 4 倍——自开启起固定。",
    levy: (n) => `带来永久税费的捐助：${n} 项。数量不限；每个工程同一时间只能开启一项。`,
    saving: "捐助是一项长期投资：花出去的钱只会慢慢收回。如果你在为更大的建筑项目攒钱，请留出资金。",
    row: "其中税费",
    guide: ["捐助", "对第一级已付清的济贫院或公秤，你可以进行捐助。开启免费，并就此确定价格：最近一次入账日税的四倍，另加 30 木材和 20 石料。你按自选金额缴纳，绝不自动扣款。付清后由你自己完成该阶段。此后它永久带来每位居民每天0.02马克。捐助数量不限，两项之间也无需等待；每个工程同一时间只能开启一项。每项捐助还给该工程 14 天捐助期：济贫院疾病减少 15 %，公秤的商栈价格便宜 15 %。此前的捐助保留其成长，但不带来税费。"],
  },
  ja: {
    intro: "完了した寄進はどれも、住民1人あたり1日0.02マルクを永久にもたらします。さらに建物に 14 日間の寄進期間を与えます。次の寄進は期間を上限なく延ばします。",
    lockTax: "日税がまだ記帳されていません。段階の価格は日税の 4 倍です",
    priceHint: "開くのは無料です。価格（直近の日税の 4 倍）は開いた時点で固定されます。",
    levy: (n) => `永久の賦課金をもたらす寄進：${n} 件。数に上限はありません。建物ごとに同時に開けるのは一件だけです。`,
    saving: "寄進は長期の投資です。かかった費用は少しずつしか戻りません。より大きな建築のために貯めているなら、お金を手元に残しておきましょう。",
    row: "うち賦課金",
    guide: ["寄進", "最初の段階の支払いが済んだ施療院か公設秤に寄進できます。開くのは無料で、価格が決まります。直近に記帳された日税の 4 倍と、木材 30、石材 20 です。金額は自由に選んで払い込み、自動で引かれることはありません。払い終えたら自分で段階を完了します。以後、住民1人あたり1日0.02マルクを永久にもたらします。寄進の数に上限はなく、次の寄進まで待つ必要もありません。建物ごとに同時に開けるのは一件だけです。寄進は建物に 14 日間の寄進期間も与えます。施療院では病気が 15 % 減り、公設秤では商館の価格が 15 % 安くなります。以前の寄進は成長の効果を保ち、賦課金はもたらしません。"],
  },
};
