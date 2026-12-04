import type { Lang } from "../i18n";
import type { CivicStage } from "../civic";

type Text = {
  title: string;
  intro: string;
  /** name and the real effect of each stage */
  stages: Record<CivicStage, [string, string]>;
  voluntary: string;
  oneSite: string;
  /**
   * Opening a stage: "buy material at the Kontor?" — three answers, none preselected (hud/KontorChoice.tsx). The stored
   * value stays one limit (DB civic_open _budget): never paid in advance, only what is delivered is charged, raised
   * later but never lowered. Each answer: [title, what it means].
   */
  kontorAsk: string;
  kontorIntro: string;
  optNone: [string, string];
  optFull: (max: string) => [string, string];
  optOwn: (min: string, max: string) => [string, string];
  ownLabel: string;
  kontorFacts: string;
  kontorOneWay: string;
  /** shown while no answer is chosen (the start button is disabled) */
  choose: string;
  /** why the Kontor delivers nothing more to the open stage right now (civic.ts civicKontorStop) */
  stop: { none: string; unpaid: string; limit: (wood: number, stone: number) => string; cash: string; quota: string };
  rate: string;
  price: (p: string) => string;
  kontor: (spent: string, limit: string) => string;
  open: (name: string) => string;
  pay: (amount: string) => string;
  paid: (paid: string, total: string) => string;
  material: (w: number, nw: number, s: number, ns: number) => string;
  quota: (w: number, s: number) => string;
  building: (days: number) => string;
  ready: string;
  busy: string;
  /** G0: choose the tile of a chain on the map (first stage, or later for a chain opened before G0) */
  site: string;
  siteHint: string;
  locked: string;
  /** lock of a later stage while its previous stage does not stand yet */
  after: (name: string) => string;
  /** raising the Kontor limit later (DB civic_raise_budget): only upwards, from the next booked day on */
  raise: (amount: string) => string;
  raiseHint: string;
  errors: {
    rank: string;
    after: string;
    busy: string;
    money: string;
    fail: string;
    /** G0: the certified tile is gone or the choice is older than 15 minutes */
    place: string;
    budget: string;
    done: string;
  };
};

/** Gemeindebauten (civic.ts, P2 + P3a) — build-menu texts, all eight languages. Effects as the code applies them. */
export const CIVIC_T: Record<Lang, Text> = {
  de: {
    title: "Gemeindebauten",
    intro:
      "Große Bauten der Gemeinde, freiwillig und in Raten bezahlt. Immer nur eine Baustelle zur Zeit.",
    stages: {
      spital2: [
        "Spital: Kapelle",
        "Senkt das Krankheitsrisiko zusätzlich auf 90 % – zusammen mit dem Krankensaal auf 76,5 %.",
      ],
      spital3: [
        "Spital: Wirtschaftshof",
        "Liefert täglich 1 Holz mehr und jeden zweiten Tag 1 Stein mehr (+0,5 Stein je Tag).",
      ],
      waage2: ["Ratswaage: Tretradkran", "Das Lager fasst 100 Holz und 100 Stein mehr."],
      spital1: ["Spital: Krankensaal", "Senkt das Krankheitsrisiko im Dorf auf 85 %."],
      waage1: [
        "Ratswaage: Waagehaus",
        "Alle Kontorpreise für Holz und Stein werden 15 % günstiger.",
      ],
    },
    voluntary: "Freiwillig – eingezahltes Geld bleibt im Bau. Die Raten zahlen nur den Baupreis.",
    oneSite: "Nur eine Gemeindebaustelle zur Zeit.",
    kontorAsk: "Material vom Kontor zukaufen?",
    kontorIntro:
      "Die Baustelle nimmt zuerst Holz und Stein aus deinem Lager – alles über 40 Holz und 30 Stein. Was dann noch fehlt, kann das Kontor ergänzen.",
    optNone: ["Kein Kontor-Zukauf", "Die Baustelle wartet, bis dein Lager genug eigenes Material hergibt. Dadurch kann der Bau erheblich länger dauern."],
    optFull: (max) => ["Fehlendes Material vollständig zukaufen", `Das Kontor ergänzt alles, was fehlt. Obergrenze: ${max} – mehr kann diese Stufe am Kontor nicht kosten.`],
    optOwn: (min, max) => ["Eigenes Ausgabenlimit festlegen", `Betrag von ${min} bis ${max}. Ist er ausgegeben, liefert das Kontor nichts mehr.`],
    ownLabel: "Limit in Mark",
    kontorFacts:
      "Du zahlst nichts im Voraus. Abgebucht wird nur, was das Kontor tatsächlich liefert – nie mehr als deine Obergrenze. Geliefert wird erst, wenn der Baupreis vollständig eingezahlt ist, und nur aus einem begrenzten Kontingent: Es wächst täglich um 4 Holz und 3 Stein.",
    kontorOneWay: "Die Obergrenze kannst du später erhöhen, aber nicht senken.",
    choose: "Wähle zuerst eine der drei Möglichkeiten.",
    stop: {
      none: "Kein Kontor-Zukauf gewählt: Die Baustelle nimmt nur Material aus deinem Lager über 40 Holz und 30 Stein. Du kannst die Obergrenze erhöhen.",
      unpaid: "Das Kontor liefert erst, wenn der Baupreis vollständig eingezahlt ist.",
      limit: (w, s) => `Die Obergrenze ist ausgeschöpft, das Kontor liefert nichts mehr. Es fehlen noch ${w} Holz und ${s} Stein: Erhöhe die Obergrenze oder warte auf Material aus deinem Lager.`,
      cash: "In der Truhe ist zu wenig Geld für die nächste Lieferung. Das Kontor liefert wieder, sobald genug Geld da ist.",
      quota: "Das Kontingent ist für heute verbraucht. Es wächst täglich um 4 Holz und 3 Stein.",
    },
    rate: "Rate in Mark",
    price: (p) => `Baupreis: ${p}`,
    kontor: (s, l) => `Kontor-Zukauf: ${s} von höchstens ${l} ausgegeben`,
    open: (n) => `${n} beginnen`,
    pay: (a) => `${a} einzahlen`,
    paid: (p, t) => `Eingezahlt: ${p} von ${t}`,
    material: (w, nw, s, ns) =>
      `Material: Holz ${w}/${nw}, Stein ${s}/${ns} – täglich aus dem Lager über 40 Holz / 30 Stein, dann aus dem Kontingent`,
    quota: (w, s) => `Kontingent: ${w} Holz, ${s} Stein (4 und 3 je Tag, bis 30 Tage)`,
    building: (d) => `Im Bau – noch ${d} Tage`,
    ready: "Steht und wirkt",
    busy: "Erst wenn die laufende Baustelle fertig ist",
    site: "Platz auf der Karte wählen",
    siteHint: "Dieser Bau hat noch keinen Platz auf der Karte. Wähle eine freie Kachel in deinem Dorf.",
    locked: "Ab Dorf",
    after: (n) => `Erst wenn ${n} steht`,
    raise: (a) => `Limit auf ${a} erhöhen`,
    raiseHint:
      "Erhöhen geht nur nach oben, höchstens bis zum vollen Kontorpreis. Bis heute gebuchte Tage bleiben, das neue Limit gilt ab dem nächsten Tag; bezahlt wird weiterhin nur, was das Kontor tatsächlich liefert.",
    errors: {
      rank: "Erst ab Dorf.",
      after: "Erst muss die vorige Stufe stehen.",
      busy: "Es läuft schon eine Gemeindebaustelle.",
      money: "Nicht genug Geld in der Truhe.",
      fail: "Das hat nicht geklappt.",
      place: "Der Platz ist nicht mehr frei oder die Wahl ist zu alt. Bitte wähle den Platz neu.",
      budget: "Das Limit kann nur steigen, höchstens bis zum vollen Kontorpreis.",
      done: "Das Material ist schon vollständig.",
    },
  },
  en: {
    title: "Municipal works",
    intro:
      "Large works of the community, voluntary and paid in instalments. Only one site at a time.",
    stages: {
      spital2: [
        "Hospital: chapel",
        "Lowers the sickness risk further to 90 % – together with the sick hall to 76.5 %.",
      ],
      spital3: [
        "Hospital: farmyard",
        "Yields 1 more wood every day and 1 more stone every second day (+0.5 stone a day).",
      ],
      waage2: [
        "Town scales: treadwheel crane",
        "The store holds 100 more wood and 100 more stone.",
      ],
      spital1: ["Hospital: sick hall", "Lowers the village's sickness risk to 85 %."],
      waage1: [
        "Town scales: weigh house",
        "Every Kontor price for wood and stone becomes 15 % cheaper.",
      ],
    },
    voluntary:
      "Voluntary – money paid in stays in the works. Instalments pay the building price only.",
    oneSite: "Only one municipal site at a time.",
    kontorAsk: "Buy materials at the Kontor?",
    kontorIntro:
      "The site first takes wood and stone from your store – everything above 40 wood and 30 stone. What is then still missing, the Kontor can supply.",
    optNone: ["No Kontor purchases", "The site waits until your store yields enough material of your own. The building can take considerably longer that way."],
    optFull: (max) => ["Buy all missing material", `The Kontor supplies everything that is missing. Upper limit: ${max} – this stage cannot cost more at the Kontor.`],
    optOwn: (min, max) => ["Set your own spending limit", `An amount from ${min} to ${max}. Once it is spent, the Kontor delivers nothing more.`],
    ownLabel: "Limit in mark",
    kontorFacts:
      "You pay nothing in advance. Only what the Kontor actually delivers is charged – never more than your limit. Deliveries start once the building price is fully paid, and only from a limited quota: it grows by 4 wood and 3 stone a day.",
    kontorOneWay: "You can raise the limit later, but not lower it.",
    choose: "Choose one of the three options first.",
    stop: {
      none: "No Kontor purchases chosen: the site takes only material from your store above 40 wood and 30 stone. You can raise the limit.",
      unpaid: "The Kontor delivers only once the building price is fully paid.",
      limit: (w, s) => `The limit is used up, the Kontor delivers nothing more. ${w} wood and ${s} stone are still missing: raise the limit or wait for material from your store.`,
      cash: "There is too little money in the chest for the next delivery. The Kontor delivers again as soon as there is enough.",
      quota: "The quota is used up for today. It grows by 4 wood and 3 stone a day.",
    },
    rate: "Instalment in Mark",
    price: (p) => `Building price: ${p}`,
    kontor: (s, l) => `Kontor purchases: ${s} spent of at most ${l}`,
    open: (n) => `Start ${n}`,
    pay: (a) => `Pay in ${a}`,
    paid: (p, t) => `Paid in: ${p} of ${t}`,
    material: (w, nw, s, ns) =>
      `Material: wood ${w}/${nw}, stone ${s}/${ns} – daily from the store above 40 wood / 30 stone, then from the quota`,
    quota: (w, s) => `Quota: ${w} wood, ${s} stone (4 and 3 a day, up to 30 days)`,
    building: (d) => `Under construction – ${d} days left`,
    ready: "Standing and in effect",
    busy: "Only once the current site is finished",
    site: "Choose a spot on the map",
    siteHint: "This building has no spot on the map yet. Choose a free tile in your village.",
    locked: "From village",
    after: (n) => `Only once ${n} stands`,
    raise: (a) => `Raise limit to ${a}`,
    raiseHint:
      "Only upwards, at most to the full Kontor price. Days booked up to today stay as they are; the new limit applies from the next day, and only what the Kontor actually delivers is paid.",
    errors: {
      rank: "Only from village.",
      after: "The previous stage must stand first.",
      busy: "A municipal site is already running.",
      money: "Not enough money in the chest.",
      fail: "That did not work.",
      place: "The spot is no longer free or the choice is too old. Please choose the spot again.",
      budget: "The limit can only go up, at most to the full Kontor price.",
      done: "The material is already complete.",
    },
  },
  fr: {
    title: "Ouvrages communaux",
    intro:
      "Grands ouvrages de la commune, volontaires et payés par versements. Un seul chantier à la fois.",
    stages: {
      spital2: [
        "Hôpital : chapelle",
        "Réduit encore le risque de maladie à 90 % – avec la salle des malades, à 76,5 %.",
      ],
      spital3: [
        "Hôpital : ferme",
        "Fournit chaque jour 1 bois de plus et un jour sur deux 1 pierre de plus (+0,5 pierre par jour).",
      ],
      waage2: [
        "Balance de la ville : grue à roue",
        "L’entrepôt contient 100 bois et 100 pierres de plus.",
      ],
      spital1: ["Hôpital : salle des malades", "Ramène le risque de maladie du village à 85 %."],
      waage1: [
        "Balance publique : maison du poids",
        "Tous les prix du comptoir pour le bois et la pierre baissent de 15 %.",
      ],
    },
    voluntary:
      "Volontaire – l’argent versé reste dans l’ouvrage. Les versements ne paient que le prix de construction.",
    oneSite: "Un seul chantier communal à la fois.",
    kontorAsk: "Acheter des matériaux au comptoir ?",
    kontorIntro:
      "Le chantier prend d’abord le bois et la pierre de ta réserve – tout ce qui dépasse 40 bois et 30 pierres. Ce qui manque encore, le comptoir peut le fournir.",
    optNone: ["Aucun achat au comptoir", "Le chantier attend que ta réserve fournisse assez de matériaux à toi. La construction peut ainsi durer nettement plus longtemps."],
    optFull: (max) => ["Acheter tout le matériau manquant", `Le comptoir fournit tout ce qui manque. Plafond : ${max} – cette étape ne peut pas coûter plus au comptoir.`],
    optOwn: (min, max) => ["Fixer ta propre limite de dépense", `Un montant de ${min} à ${max}. Une fois dépensé, le comptoir ne livre plus rien.`],
    ownLabel: "Limite en marcs",
    kontorFacts:
      "Tu ne paies rien d’avance. Seul ce que le comptoir livre vraiment est débité – jamais plus que ton plafond. Les livraisons commencent quand le prix de construction est entièrement versé, et seulement sur un contingent limité : il augmente de 4 bois et 3 pierres par jour.",
    kontorOneWay: "Tu pourras relever le plafond plus tard, mais pas le baisser.",
    choose: "Choisis d’abord l’une des trois possibilités.",
    stop: {
      none: "Aucun achat au comptoir choisi : le chantier ne prend que les matériaux de ta réserve au-dessus de 40 bois et 30 pierres. Tu peux relever le plafond.",
      unpaid: "Le comptoir ne livre qu’une fois le prix de construction entièrement versé.",
      limit: (w, s) => `Le plafond est épuisé, le comptoir ne livre plus rien. Il manque encore ${w} bois et ${s} pierres : relève le plafond ou attends les matériaux de ta réserve.`,
      cash: "Il y a trop peu d’argent dans le coffre pour la prochaine livraison. Le comptoir livre de nouveau dès qu’il y en a assez.",
      quota: "Le contingent est épuisé pour aujourd’hui. Il augmente de 4 bois et 3 pierres par jour.",
    },
    rate: "Versement en marks",
    price: (p) => `Prix de construction : ${p}`,
    kontor: (s, l) => `Achats au comptoir : ${s} dépensés sur ${l} au plus`,
    open: (n) => `Commencer ${n}`,
    pay: (a) => `Verser ${a}`,
    paid: (p, t) => `Versé : ${p} sur ${t}`,
    material: (w, nw, s, ns) =>
      `Matériaux : bois ${w}/${nw}, pierre ${s}/${ns} – chaque jour de la réserve au-delà de 40 bois / 30 pierres, puis du contingent`,
    quota: (w, s) => `Contingent : ${w} bois, ${s} pierres (4 et 3 par jour, jusqu'à 30 jours)`,
    building: (d) => `En chantier – encore ${d} jours`,
    ready: "Achevé et actif",
    busy: "Seulement quand le chantier en cours est fini",
    site: "Choisir un emplacement sur la carte",
    siteHint: "Ce bâtiment n'a pas encore d'emplacement sur la carte. Choisis une case libre dans ton village.",
    locked: "Dès le village",
    after: (n) => `Seulement après : ${n}`,
    raise: (a) => `Relever la limite à ${a}`,
    raiseHint:
      "Seulement à la hausse, au plus jusqu’au prix complet du comptoir. Les jours déjà comptés restent tels quels ; la nouvelle limite vaut dès le jour suivant, et seul ce que le comptoir livre vraiment est payé.",
    errors: {
      rank: "Seulement dès le village.",
      after: "L’étape précédente doit d’abord être achevée.",
      busy: "Un chantier communal est déjà en cours.",
      money: "Pas assez d'argent dans le coffre.",
      fail: "Cela n'a pas marché.",
      place: "L'emplacement n'est plus libre ou le choix est trop ancien. Choisis de nouveau l'emplacement.",
      budget: "La limite ne peut que monter, au plus jusqu’au prix complet du comptoir.",
      done: "Les matériaux sont déjà complets.",
    },
  },
  es: {
    title: "Obras municipales",
    intro: "Grandes obras del municipio, voluntarias y pagadas a plazos. Solo una obra a la vez.",
    stages: {
      spital2: [
        "Hospital: capilla",
        "Reduce aún más el riesgo de enfermedad al 90 % – junto con la sala de enfermos, al 76,5 %.",
      ],
      spital3: [
        "Hospital: granja",
        "Da cada día 1 de madera más y cada dos días 1 de piedra más (+0,5 de piedra al día).",
      ],
      waage2: [
        "Báscula municipal: grúa de rueda",
        "El almacén guarda 100 de madera y 100 de piedra más.",
      ],
      spital1: ["Hospital: sala de enfermos", "Reduce el riesgo de enfermedad del pueblo al 85 %."],
      waage1: [
        "Báscula pública: casa del peso",
        "Todos los precios del depósito para madera y piedra bajan un 15 %.",
      ],
    },
    voluntary:
      "Voluntario – el dinero aportado queda en la obra. Los plazos pagan solo el precio de construcción.",
    oneSite: "Solo una obra municipal a la vez.",
    kontorAsk: "¿Comprar material en el depósito?",
    kontorIntro:
      "La obra toma primero madera y piedra de tu almacén: todo lo que pasa de 40 de madera y 30 de piedra. Lo que aún falte puede suministrarlo el depósito.",
    optNone: ["Sin compras en el depósito", "La obra espera a que tu almacén dé suficiente material propio. Así la construcción puede durar bastante más."],
    optFull: (max) => ["Comprar todo el material que falte", `El depósito suministra todo lo que falta. Tope: ${max}; esta etapa no puede costar más en el depósito.`],
    optOwn: (min, max) => ["Fijar tu propio límite de gasto", `Un importe de ${min} a ${max}. Cuando se haya gastado, el depósito no entrega nada más.`],
    ownLabel: "Límite en marcos",
    kontorFacts:
      "No pagas nada por adelantado. Solo se cobra lo que el depósito entrega de verdad, nunca más que tu tope. Las entregas empiezan cuando el precio de construcción está pagado del todo, y solo de un cupo limitado: crece 4 de madera y 3 de piedra al día.",
    kontorOneWay: "Más tarde podrás subir el tope, pero no bajarlo.",
    choose: "Elige primero una de las tres opciones.",
    stop: {
      none: "Sin compras en el depósito: la obra solo toma material de tu almacén por encima de 40 de madera y 30 de piedra. Puedes subir el tope.",
      unpaid: "El depósito solo entrega cuando el precio de construcción está pagado del todo.",
      limit: (w, s) => `El tope está agotado, el depósito no entrega nada más. Faltan aún ${w} de madera y ${s} de piedra: sube el tope o espera material de tu almacén.`,
      cash: "Hay muy poco dinero en el arca para la próxima entrega. El depósito vuelve a entregar en cuanto haya suficiente.",
      quota: "El cupo está agotado por hoy. Crece 4 de madera y 3 de piedra al día.",
    },
    rate: "Plazo en marcos",
    price: (p) => `Precio de construcción: ${p}`,
    kontor: (s, l) => `Compras en el depósito: ${s} gastados de ${l} como máximo`,
    open: (n) => `Empezar ${n}`,
    pay: (a) => `Aportar ${a}`,
    paid: (p, t) => `Aportado: ${p} de ${t}`,
    material: (w, nw, s, ns) =>
      `Material: madera ${w}/${nw}, piedra ${s}/${ns} – cada día del almacén por encima de 40 madera / 30 piedra, luego del cupo`,
    quota: (w, s) => `Cupo: ${w} madera, ${s} piedra (4 y 3 al día, hasta 30 días)`,
    building: (d) => `En obras – faltan ${d} días`,
    ready: "En pie y activa",
    busy: "Solo cuando termine la obra en curso",
    site: "Elegir un lugar en el mapa",
    siteHint: "Este edificio aún no tiene lugar en el mapa. Elige una casilla libre de tu aldea.",
    locked: "Desde pueblo",
    after: (n) => `Solo después de: ${n}`,
    raise: (a) => `Subir el límite a ${a}`,
    raiseHint:
      "Solo hacia arriba, como mucho hasta el precio completo del depósito. Los días ya contados quedan como están; el nuevo límite rige desde el día siguiente y solo se paga lo que el depósito entrega de verdad.",
    errors: {
      rank: "Solo desde pueblo.",
      after: "Primero debe estar terminada la etapa anterior.",
      busy: "Ya hay una obra municipal en curso.",
      money: "No hay bastante dinero en el arca.",
      fail: "No ha funcionado.",
      place: "El lugar ya no está libre o la elección es demasiado antigua. Elige el lugar de nuevo.",
      budget: "El límite solo puede subir, como mucho hasta el precio completo del depósito.",
      done: "El material ya está completo.",
    },
  },
  ar: {
    title: "مباني البلدية",
    intro: "مبانٍ كبيرة للجماعة، طوعية وتُدفع على أقساط. ورشة واحدة فقط في كل مرة.",
    stages: {
      spital2: [
        "المارستان: الكنيسة الصغيرة",
        "يخفّض خطر المرض أكثر إلى 90 % – ومع قاعة المرضى إلى 76.5 %.",
      ],
      spital3: [
        "المارستان: المزرعة",
        "يعطي كل يوم 1 خشب إضافي وكل يومين 1 حجر إضافي (+0.5 حجر يوميًا).",
      ],
      waage2: ["ميزان المدينة: الرافعة ذات الدولاب", "يتّسع المخزن لـ100 خشب و100 حجر إضافية."],
      spital1: ["المارستان: قاعة المرضى", "يخفّض خطر المرض في القرية إلى 85 %."],
      waage1: ["ميزان المدينة: دار الوزن", "تنخفض كل أسعار المخزن للخشب والحجر بنسبة 15 %."],
    },
    voluntary: "طوعي – المال المدفوع يبقى في البناء. الأقساط تدفع ثمن البناء فقط.",
    oneSite: "ورشة بلدية واحدة فقط في كل مرة.",
    kontorAsk: "هل تشتري مواد من المخزن؟",
    kontorIntro:
      "تأخذ الورشة أولًا الخشب والحجر من مخزونك: كل ما يزيد على 40 خشبًا و30 حجرًا. وما ينقص بعد ذلك يستطيع المخزن أن يكمله.",
    optNone: ["بلا شراء من المخزن", "تنتظر الورشة حتى يوفّر مخزونك ما يكفي من موادك الخاصة. وبذلك قد يطول البناء كثيرًا."],
    optFull: (max) => ["شراء كل المواد الناقصة", `يكمل المخزن كل ما ينقص. الحد الأعلى: ${max}، ولا يمكن أن تكلّف هذه المرحلة في المخزن أكثر من ذلك.`],
    optOwn: (min, max) => ["تحديد حد إنفاق خاص بك", `مبلغ من ${min} إلى ${max}. إذا أُنفق لم يسلّم المخزن شيئًا بعده.`],
    ownLabel: "الحد بالمارك",
    kontorFacts:
      "لا تدفع شيئًا مقدّمًا. لا يُخصم إلا ما يسلّمه المخزن فعلًا، ولا يتجاوز حدّك الأعلى أبدًا. يبدأ التسليم بعد دفع ثمن البناء كاملًا، ومن حصة محدودة فقط: تزيد 4 خشب و3 حجر كل يوم.",
    kontorOneWay: "تستطيع رفع الحد الأعلى لاحقًا، لا خفضه.",
    choose: "اختر أولًا أحد الخيارات الثلاثة.",
    stop: {
      none: "اخترت عدم الشراء من المخزن: تأخذ الورشة المواد من مخزونك فقط مما يزيد على 40 خشبًا و30 حجرًا. تستطيع رفع الحد الأعلى.",
      unpaid: "لا يسلّم المخزن إلا بعد دفع ثمن البناء كاملًا.",
      limit: (w, s) => `استُنفد الحد الأعلى، ولن يسلّم المخزن شيئًا بعد. ما زال ينقص ${w} خشب و${s} حجر: ارفع الحد الأعلى أو انتظر المواد من مخزونك.`,
      cash: "المال في الخزينة لا يكفي للتسليم القادم. يعود المخزن إلى التسليم حالما يتوفر ما يكفي.",
      quota: "استُنفدت حصة اليوم. تزيد 4 خشب و3 حجر كل يوم.",
    },
    rate: "القسط بالمارك",
    price: (p) => `ثمن البناء: ${p}`,
    kontor: (s, l) => `الشراء من المخزن: أُنفق ${s} من ${l} على الأكثر`,
    open: (n) => `ابدأ ${n}`,
    pay: (a) => `ادفع ${a}`,
    paid: (p, t) => `المدفوع: ${p} من ${t}`,
    material: (w, nw, s, ns) =>
      `المواد: خشب ${w}/${nw}، حجر ${s}/${ns} – يوميًا من المخزون فوق 40 خشبًا / 30 حجرًا، ثم من الحصة`,
    quota: (w, s) => `الحصة: ${w} خشب، ${s} حجر (4 و3 يوميًا، حتى 30 يومًا)`,
    building: (d) => `قيد البناء – بقي ${d} يومًا`,
    ready: "قائم وفعّال",
    busy: "فقط بعد انتهاء الورشة الحالية",
    site: "اختر موقعًا على الخريطة",
    siteHint: "لا يملك هذا المبنى موقعًا على الخريطة بعد. اختر خانة فارغة في قريتك.",
    locked: "من القرية",
    after: (n) => `فقط بعد: ${n}`,
    raise: (a) => `رفع الحد إلى ${a}`,
    raiseHint:
      "الرفع فقط، وبحد أقصى سعر المخزن الكامل. الأيام المحسوبة حتى اليوم تبقى كما هي، والحد الجديد يسري من اليوم التالي، ولا يُدفع إلا ما يسلّمه المخزن فعلًا.",
    errors: {
      rank: "فقط من مرتبة القرية.",
      after: "يجب أن تكتمل المرحلة السابقة أولًا.",
      busy: "هناك ورشة بلدية جارية بالفعل.",
      money: "لا يكفي المال في الخزينة.",
      fail: "لم ينجح ذلك.",
      place: "الموقع لم يعد فارغًا أو أن الاختيار قديم جدًا. اختر الموقع من جديد.",
      budget: "يمكن رفع الحد فقط، وبحد أقصى سعر المخزن الكامل.",
      done: "المواد مكتملة بالفعل.",
    },
  },
  hi: {
    title: "नगर-निर्माण",
    intro:
      "समुदाय के बड़े निर्माण, स्वैच्छिक और किस्तों में भुगतान। एक समय में केवल एक निर्माण-स्थल।",
    stages: {
      spital2: [
        "अस्पताल: प्रार्थनालय",
        "बीमारी का जोखिम और घटाकर 90 % करता है – रोगी-कक्ष के साथ मिलकर 76.5 %।",
      ],
      spital3: [
        "अस्पताल: खेत-आँगन",
        "हर दिन 1 लकड़ी और हर दूसरे दिन 1 पत्थर अधिक देता है (+0.5 पत्थर प्रतिदिन)।",
      ],
      waage2: ["नगर-तराज़ू: पहिया-क्रेन", "भंडार में 100 लकड़ी और 100 पत्थर अधिक समाते हैं।"],
      spital1: ["अस्पताल: रोगी-कक्ष", "गाँव में बीमारी का जोखिम घटाकर 85 % करता है।"],
      waage1: ["नगर-तराज़ू: तौल-घर", "लकड़ी और पत्थर के सभी कोठी-दाम 15 % सस्ते हो जाते हैं।"],
    },
    voluntary:
      "स्वैच्छिक – जमा पैसा निर्माण में ही रहता है। किस्तें केवल निर्माण-मूल्य चुकाती हैं।",
    oneSite: "एक समय में केवल एक नगर-निर्माण स्थल।",
    kontorAsk: "कोठी से सामग्री ख़रीदें?",
    kontorIntro:
      "निर्माण-स्थल पहले तुम्हारे भंडार से लकड़ी और पत्थर लेता है – 40 लकड़ी और 30 पत्थर से ऊपर का सब कुछ। जो फिर भी कम पड़े, वह कोठी पूरा कर सकती है।",
    optNone: ["कोठी से कोई ख़रीद नहीं", "निर्माण-स्थल तब तक प्रतीक्षा करता है जब तक तुम्हारा भंडार अपनी पर्याप्त सामग्री न दे। इससे निर्माण में काफ़ी अधिक समय लग सकता है।"],
    optFull: (max) => ["कम पड़ने वाली सारी सामग्री ख़रीदें", `जो भी कम है, कोठी पूरा करती है। ऊपरी सीमा: ${max} – इस चरण का कोठी पर इससे अधिक ख़र्च नहीं हो सकता।`],
    optOwn: (min, max) => ["अपनी ख़र्च-सीमा तय करें", `${min} से ${max} तक की रकम। यह ख़र्च हो जाने पर कोठी और कुछ नहीं पहुँचाती।`],
    ownLabel: "सीमा (Mark में)",
    kontorFacts:
      "तुम पहले से कुछ नहीं चुकाते। केवल वही काटा जाता है जो कोठी सच में पहुँचाती है – तुम्हारी ऊपरी सीमा से अधिक कभी नहीं। आपूर्ति तभी शुरू होती है जब निर्माण का दाम पूरा जमा हो जाए, और केवल सीमित कोटे से: यह रोज़ 4 लकड़ी और 3 पत्थर बढ़ता है।",
    kontorOneWay: "ऊपरी सीमा तुम बाद में बढ़ा सकते हो, घटा नहीं सकते।",
    choose: "पहले तीन विकल्पों में से एक चुनो।",
    stop: {
      none: "कोठी से कोई ख़रीद नहीं चुनी गई: निर्माण-स्थल केवल तुम्हारे भंडार से 40 लकड़ी और 30 पत्थर के ऊपर की सामग्री लेता है। तुम ऊपरी सीमा बढ़ा सकते हो।",
      unpaid: "कोठी तभी पहुँचाती है जब निर्माण का दाम पूरा जमा हो जाए।",
      limit: (w, s) => `ऊपरी सीमा ख़त्म हो गई है, कोठी अब कुछ नहीं पहुँचाती। अभी ${w} लकड़ी और ${s} पत्थर कम हैं: ऊपरी सीमा बढ़ाओ या अपने भंडार की सामग्री की प्रतीक्षा करो।`,
      cash: "अगली आपूर्ति के लिए संदूक में पैसा कम है। पर्याप्त पैसा होते ही कोठी फिर पहुँचाती है।",
      quota: "आज का कोटा ख़त्म हो गया है। यह रोज़ 4 लकड़ी और 3 पत्थर बढ़ता है।",
    },
    rate: "किस्त (मार्क में)",
    price: (p) => `निर्माण-मूल्य: ${p}`,
    kontor: (s, l) => `कोठी से ख़रीद: अधिकतम ${l} में से ${s} ख़र्च`,
    open: (n) => `${n} शुरू करें`,
    pay: (a) => `${a} जमा करें`,
    paid: (p, t) => `जमा: ${t} में से ${p}`,
    material: (w, nw, s, ns) =>
      `सामग्री: लकड़ी ${w}/${nw}, पत्थर ${s}/${ns} – रोज़ 40 लकड़ी / 30 पत्थर से ऊपर के भंडार से, फिर कोटा से`,
    quota: (w, s) => `कोटा: ${w} लकड़ी, ${s} पत्थर (रोज़ 4 और 3, अधिकतम 30 दिन)`,
    building: (d) => `निर्माणाधीन – ${d} दिन बाकी`,
    ready: "खड़ा है और प्रभावी है",
    busy: "चालू निर्माण पूरा होने के बाद ही",
    site: "नक्शे पर जगह चुनें",
    siteHint: "इस भवन की अभी नक्शे पर कोई जगह नहीं है। अपने गाँव में एक खाली खाना चुनें।",
    locked: "गाँव से",
    after: (n) => `केवल इसके बाद: ${n}`,
    raise: (a) => `सीमा ${a} तक बढ़ाएँ`,
    raiseHint:
      "केवल ऊपर की ओर, अधिकतम कोठी के पूरे दाम तक। आज तक गिने गए दिन वैसे ही रहते हैं; नई सीमा अगले दिन से लागू होती है, और केवल वही चुकाया जाता है जो कोठी सच में देती है।",
    errors: {
      rank: "केवल गाँव स्तर से।",
      after: "पहले पिछला चरण पूरा होना चाहिए।",
      busy: "एक नगर-निर्माण पहले से चल रहा है।",
      money: "खज़ाने में पर्याप्त पैसा नहीं।",
      fail: "यह नहीं हुआ।",
      place: "जगह अब खाली नहीं है या चुनाव बहुत पुराना है। कृपया जगह फिर से चुनें।",
      budget: "सीमा केवल बढ़ सकती है, अधिकतम कोठी के पूरे दाम तक।",
      done: "सामग्री पहले ही पूरी है।",
    },
  },
  zh: {
    title: "公共工程",
    intro: "村社的大型工程，自愿建造、分期付款。同一时间只能有一处工地。",
    stages: {
      spital2: ["济贫院：礼拜堂", "将患病风险再降至 90 %——与病房合计降至 76.5 %。"],
      spital3: ["济贫院：农庄", "每天多产 1 木材，每两天多产 1 石料（每天 +0.5 石料）。"],
      waage2: ["公秤：踏轮起重机", "仓库可多存 100 木材和 100 石料。"],
      spital1: ["济贫院：病房", "将村中的患病风险降至 85 %。"],
      waage1: ["公秤：过磅房", "商栈的木材和石料价格全部便宜 15 %。"],
    },
    voluntary: "自愿——已付的钱留在工程中。分期款只支付建造价。",
    oneSite: "同一时间只能有一处公共工地。",
    kontorAsk: "要向商栈购买材料吗？",
    kontorIntro:
      "工地先从你的库存取木材和石料——超过 40 木材和 30 石料的部分全部取用。仍然缺少的，可以由商栈补足。",
    optNone: ["不向商栈购买", "工地会一直等到你的库存有足够的自有材料。这样建造可能明显更久。"],
    optFull: (max) => ["缺少的材料全部购买", `缺多少，商栈补多少。上限：${max}——这一级在商栈的花费不可能超过这个数。`],
    optOwn: (min, max) => ["自己设定支出上限", `金额从 ${min} 到 ${max}。花完之后，商栈不再供货。`],
    ownLabel: "上限（马克）",
    kontorFacts:
      "你不需要预付任何款项。只扣商栈实际供应的部分，绝不超过你的上限。价款付清后才开始供货，而且只从有限的配额中供应：配额每天增加 4 木材和 3 石料。",
    kontorOneWay: "上限以后可以提高，但不能降低。",
    choose: "请先在三个选项中选择一个。",
    stop: {
      none: "已选择不向商栈购买：工地只取用你库存中超过 40 木材和 30 石料的部分。你可以提高上限。",
      unpaid: "价款付清后，商栈才开始供货。",
      limit: (w, s) => `上限已用完，商栈不再供货。还缺 ${w} 木材和 ${s} 石料：请提高上限，或等待库存中的材料。`,
      cash: "金库里的钱不够下一次供货。钱够了，商栈就会继续供货。",
      quota: "今天的配额已用完。配额每天增加 4 木材和 3 石料。",
    },
    rate: "每期金额（马克）",
    price: (p) => `建造价：${p}`,
    kontor: (s, l) => `商栈购买：已花 ${s}，上限 ${l}`,
    open: (n) => `开始建造${n}`,
    pay: (a) => `存入 ${a}`,
    paid: (p, t) => `已付：${p} / ${t}`,
    material: (w, nw, s, ns) =>
      `材料：木材 ${w}/${nw}，石料 ${s}/${ns}——每天先取库存中超出 40 木材 / 30 石料的部分，再取配额`,
    quota: (w, s) => `配额：木材 ${w}，石料 ${s}（每天 4 和 3，最多累积 30 天）`,
    building: (d) => `建造中——还需 ${d} 天`,
    ready: "已建成并生效",
    busy: "需等当前工地完工",
    site: "在地图上选择位置",
    siteHint: "这座建筑在地图上还没有位置。请在你的村庄里选一块空地。",
    locked: "村庄起",
    after: (n) => `须先建成：${n}`,
    raise: (a) => `把上限提高到 ${a}`,
    raiseHint:
      "只能提高，最多到商栈全价。截至今天已结算的日子保持不变；新上限从次日起生效，只为商栈实际供应的材料付款。",
    errors: {
      rank: "村庄等级起才可建。",
      after: "须先建成上一阶段。",
      busy: "已有一处公共工地在建。",
      money: "金库里的钱不够。",
      fail: "没有成功。",
      place: "该位置已被占用，或选择已过期。请重新选择位置。",
      budget: "上限只能提高，最多到商栈全价。",
      done: "材料已经齐全。",
    },
  },
  ja: {
    title: "公共建築",
    intro: "共同体の大きな建物。任意で、分割で支払います。工事現場は一度に一つだけ。",
    stages: {
      spital2: [
        "施療院：礼拝堂",
        "病気のリスクをさらに 90 % に下げます。病室と合わせて 76.5 % です。",
      ],
      spital3: [
        "施療院：農場",
        "毎日木材が 1 つ、2 日ごとに石材が 1 つ多く取れます（1 日あたり石材 +0.5）。",
      ],
      waage2: ["公設秤：踏み車クレーン", "倉庫に木材 100 と石材 100 を余分に保管できます。"],
      spital1: ["施療院：病室", "村の病気のリスクを 85 % に下げます。"],
      waage1: ["公設秤：計量所", "商館での木材と石材の価格がすべて 15 % 安くなります。"],
    },
    voluntary: "任意です。払い込んだお金は建物に残ります。分割払いは建設費だけに充てられます。",
    oneSite: "公共建築の現場は一度に一つだけです。",
    kontorAsk: "商館から資材を買い足しますか？",
    kontorIntro:
      "現場はまずあなたの蓄えから木材と石材を取ります。木材 40 と石材 30 を超える分すべてです。それでも足りない分は、商館が補えます。",
    optNone: ["商館からは買わない", "現場は、あなたの蓄えから十分な資材が出るまで待ちます。そのため建設がかなり長引くことがあります。"],
    optFull: (max) => ["足りない資材をすべて買い足す", `足りない分はすべて商館が補います。上限：${max}。この段階で商館にこれ以上かかることはありません。`],
    optOwn: (min, max) => ["自分で支出の上限を決める", `${min} から ${max} までの金額。使い切ると、商館はそれ以上届けません。`],
    ownLabel: "上限（マルク）",
    kontorFacts:
      "前払いはありません。引き落とされるのは商館が実際に届けた分だけで、上限を超えることはありません。納入は建設費を全額払い込んでから始まり、限られた割当からだけ行われます。割当は毎日 木材 4 と石材 3 ずつ増えます。",
    kontorOneWay: "上限は後から引き上げられますが、下げることはできません。",
    choose: "まず三つの選択肢から一つを選んでください。",
    stop: {
      none: "商館からは買わない設定です。現場は、あなたの蓄えのうち木材 40 と石材 30 を超える分だけを使います。上限は引き上げられます。",
      unpaid: "商館が届けるのは、建設費を全額払い込んでからです。",
      limit: (w, s) => `上限を使い切ったため、商館はこれ以上届けません。まだ木材 ${w} と石材 ${s} が足りません。上限を引き上げるか、蓄えの資材を待ってください。`,
      cash: "次の納入には金庫のお金が足りません。十分なお金ができれば、商館はまた届けます。",
      quota: "今日の割当は使い切りました。割当は毎日 木材 4 と石材 3 ずつ増えます。",
    },
    rate: "分割額（マルク）",
    price: (p) => `建設費：${p}`,
    kontor: (s, l) => `商館での買い足し：上限 ${l} のうち ${s} 使用`,
    open: (n) => `${n}を始める`,
    pay: (a) => `${a}を払い込む`,
    paid: (p, t) => `払込済み：${p} / ${t}`,
    material: (w, nw, s, ns) =>
      `資材：木材 ${w}/${nw}、石材 ${s}/${ns}——毎日、木材 40・石材 30 を超える蓄えから、次に割当から`,
    quota: (w, s) => `割当：木材 ${w}、石材 ${s}（1日 4 と 3、最大 30 日分）`,
    building: (d) => `建設中——残り ${d} 日`,
    ready: "完成し効果あり",
    busy: "今の現場が終わってから",
    site: "地図で場所を選ぶ",
    siteHint: "この建物にはまだ地図上の場所がありません。村の空いているマスを選んでください。",
    locked: "村から",
    after: (n) => `先に完成が必要：${n}`,
    raise: (a) => `上限を ${a} に引き上げる`,
    raiseHint:
      "引き上げのみ、最大で商館の全額まで。今日までに計上された日はそのまま残り、新しい上限は翌日から適用されます。支払うのは商館が実際に届けた分だけです。",
    errors: {
      rank: "村からです。",
      after: "先に前の段階を完成させてください。",
      busy: "すでに公共建築の現場があります。",
      money: "金庫のお金が足りません。",
      fail: "うまくいきませんでした。",
      place: "その場所はもう空いていないか、選択が古すぎます。もう一度場所を選んでください。",
      budget: "上限は引き上げのみ、最大で商館の全額までです。",
      done: "資材はすでにそろっています。",
    },
  },
};
