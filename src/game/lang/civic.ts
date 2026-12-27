import type { Lang } from "../i18n";
import type { CivicStage } from "../civic";

/** "12 wood and 8 stone" without a resource that is complete */
const lacks = (w: number, s: number, wood: (n: number) => string, stone: (n: number) => string, and: string) =>
  [w > 0 ? wood(w) : "", s > 0 ? stone(s) : ""].filter(Boolean).join(and);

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
  /** three short lines: no prepayment, deliveries from full payment on, the quota (daily amount, builds up to its maximum) */
  kontorFacts: [string, string, string];
  /**
   * Paying in while the building price is open (phase "funding"): when and how often (any time, each payment at once and
   * only on the click — nothing runs by itself), what a full payment starts (material, then `days` of building, then the
   * effect), and the most that can be paid right now with its reason: the chest holds no more, or no more is open.
   */
  payHow: string;
  payThen: (days: number) => string;
  payMax: { cash: (max: string) => string; rest: (max: string) => string; none: string };
  /** button that fills in that maximum (paying stays the separate click) */
  maxBtn: string;
  kontorOneWay: string;
  /** shown while no answer is chosen (the start button is disabled) */
  choose: string;
  /** why the Kontor delivers nothing more to the open stage right now (civic.ts civicKontorStop) */
  /** `limit`: the rest of the limit pays no further delivery — not necessarily spent to the last Mark */
  stop: { none: string; unpaid: string; limit: string; cash: string; quota: string };
  /** the village store alone completes the material at the next booked day (civic.ts civicFromStore) */
  storeCovers: string;
  /** what the open stage still lacks, shown prominently when the limit is used up (a resource that is complete is left out) */
  missing: (wood: number, stone: number) => string;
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
      "Die Baustelle nimmt zuerst Material aus deinem Lager – alles über 40 Holz und 30 Stein. Was fehlt, kann das Kontor ergänzen.",
    optNone: ["Kein Kontor-Zukauf", "Die Baustelle wartet, bis dein Lager genug eigenes Material hergibt. Dadurch kann der Bau erheblich länger dauern."],
    optFull: (max) => ["Fehlendes Material vollständig zukaufen", `Das Kontor ergänzt alles, was fehlt – nicht auf einmal, sondern Schritt für Schritt, soweit das Kontingent reicht. Obergrenze: ${max}.`],
    optOwn: (min, max) => ["Eigenes Ausgabenlimit festlegen", `Höchste Gesamtausgabe für Kontor-Käufe dieser Baustufe, von ${min} bis ${max}. Das ist nicht der Baupreis und keine Vorauszahlung.`],
    ownLabel: "Limit in Mark",
    kontorFacts: [
      "Keine Vorauszahlung: Abgebucht wird nur, was das Kontor tatsächlich liefert.",
      "Geliefert wird erst, wenn der Baupreis voll eingezahlt ist.",
      "Kontingent: täglich 4 Holz und 3 Stein. Was du nicht nutzt, sammelt sich bis 120 Holz und 90 Stein an und bleibt später nutzbar.",
    ],
    kontorOneWay: "Die Obergrenze kannst du später erhöhen, aber nicht senken.",
    choose: "Wähle zuerst eine der drei Möglichkeiten.",
    stop: {
      none: "Du hast keinen Kontor-Zukauf freigegeben. Die Baustelle nimmt nur Material aus deinem Lager über 40 Holz und 30 Stein.",
      unpaid: "Das Kontor liefert erst, wenn der Baupreis voll eingezahlt ist.",
      limit: "Das verbleibende Limit reicht nicht mehr für eine weitere Lieferung.",
      cash: "Zu wenig Geld in der Truhe für die nächste Lieferung.",
      quota: "Kontingent für heute verbraucht. Täglich kommen 4 Holz und 3 Stein dazu.",
    },
    storeCovers: "Dein Lager reicht: Beim nächsten Tageswechsel holt sich die Baustelle Holz und Stein selbst. Dann beginnt die Bauzeit.",
    missing: (w, s) => `Es fehlen noch ${lacks(w, s, (n) => `${n} Holz`, (n) => `${n} Stein`, " und ")}.`,
    payHow:
      "Einzahlen kannst du jederzeit und beliebig oft. Jede Einzahlung wird sofort und einmalig aus der Truhe abgebucht – nichts läuft automatisch.",
    payThen: (d) => `Ist der Baupreis voll eingezahlt, sammelt die Baustelle Holz und Stein. Danach dauert der Bau ${d} Tage – erst dann wirkt das Gebäude.`,
    payMax: {
      cash: (m) => `Jetzt kannst du höchstens ${m} einzahlen – mehr liegt nicht in der Truhe.`,
      rest: (m) => `Jetzt kannst du höchstens ${m} einzahlen – mehr fehlt nicht zum Baupreis.`,
      none: "Die Truhe ist leer – im Moment kannst du nichts einzahlen.",
    },
    maxBtn: "Maximum",
    rate: "Rate in Mark",
    price: (p) => `Baupreis: ${p}`,
    kontor: (s, l) => `Material vom Kontor (kommt zum Baupreis hinzu): bisher ${s} ausgegeben, höchstens ${l}`,
    open: (n) => `${n} beginnen`,
    pay: (a) => `${a} einzahlen`,
    paid: (p, t) => `Eingezahlt: ${p} von ${t}`,
    material: (w, nw, s, ns) =>
      `Material: Holz ${w}/${nw}, Stein ${s}/${ns}`,
    quota: (w, s) => `Kontingent: ${w} Holz, ${s} Stein`,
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
      "The site first takes material from your store – everything above 40 wood and 30 stone. What is missing, the Kontor can supply.",
    optNone: ["No Kontor purchases", "The site waits until your store yields enough material of your own. The building can take considerably longer that way."],
    optFull: (max) => ["Buy all missing material", `The Kontor supplies everything that is missing – not all at once, but step by step, as far as the quota allows. Upper limit: ${max}.`],
    optOwn: (min, max) => ["Set your own spending limit", `The highest total spending on Kontor purchases for this stage, from ${min} to ${max}. It is not the building price and not a prepayment.`],
    ownLabel: "Limit in mark",
    kontorFacts: [
      "No prepayment: only what the Kontor actually delivers is charged.",
      "Deliveries start once the building price is fully paid.",
      "Quota: 4 wood and 3 stone a day. What you do not use builds up to 120 wood and 90 stone and can be used later.",
    ],
    kontorOneWay: "You can raise the limit later, but not lower it.",
    choose: "Choose one of the three options first.",
    stop: {
      none: "You have not released any Kontor purchases. The site takes only material from your store above 40 wood and 30 stone.",
      unpaid: "The Kontor delivers only once the building price is fully paid.",
      limit: "The remaining limit is not enough for another delivery.",
      cash: "Too little money in the chest for the next delivery.",
      quota: "Quota used up for today. 4 wood and 3 stone are added every day.",
    },
    storeCovers: "Your store is enough: when the day turns, the site fetches the wood and stone by itself. Then the building time begins.",
    missing: (w, s) => `Still missing: ${lacks(w, s, (n) => `${n} wood`, (n) => `${n} stone`, " and ")}.`,
    payHow:
      "You can pay in at any time and as often as you like. Each payment is taken from the chest at once, one time only – nothing runs by itself.",
    payThen: (d) => `Once the building price is paid in full, the site gathers wood and stone. Then building takes ${d} days – only then does the building take effect.`,
    payMax: {
      cash: (m) => `Right now you can pay in at most ${m} – the chest holds no more.`,
      rest: (m) => `Right now you can pay in at most ${m} – no more is missing from the building price.`,
      none: "The chest is empty – you cannot pay in anything right now.",
    },
    maxBtn: "Maximum",
    rate: "Instalment in Mark",
    price: (p) => `Building price: ${p}`,
    kontor: (s, l) => `Material from the Kontor (on top of the building price): ${s} spent so far, at most ${l}`,
    open: (n) => `Start ${n}`,
    pay: (a) => `Pay in ${a}`,
    paid: (p, t) => `Paid in: ${p} of ${t}`,
    material: (w, nw, s, ns) =>
      `Material: wood ${w}/${nw}, stone ${s}/${ns}`,
    quota: (w, s) => `Quota: ${w} wood, ${s} stone`,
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
      "Le chantier prend d’abord les matériaux de ta réserve – tout ce qui dépasse 40 bois et 30 pierres. Ce qui manque, le comptoir peut le fournir.",
    optNone: ["Aucun achat au comptoir", "Le chantier attend que ta réserve fournisse assez de matériaux à toi. La construction peut ainsi durer nettement plus longtemps."],
    optFull: (max) => ["Acheter tout le matériau manquant", `Le comptoir fournit tout ce qui manque – pas en une fois, mais peu à peu, dans la mesure du contingent. Plafond : ${max}.`],
    optOwn: (min, max) => ["Fixer ta propre limite de dépense", `La dépense totale maximale pour les achats au comptoir de cette étape, de ${min} à ${max}. Ce n’est ni le prix de construction ni un paiement d’avance.`],
    ownLabel: "Limite en marcs",
    kontorFacts: [
      "Aucun paiement d’avance : seul ce que le comptoir livre vraiment est débité.",
      "Les livraisons commencent quand le prix de construction est entièrement versé.",
      "Contingent : 4 bois et 3 pierres par jour. Ce que tu n’utilises pas s’accumule jusqu’à 120 bois et 90 pierres et reste utilisable plus tard.",
    ],
    kontorOneWay: "Tu pourras relever le plafond plus tard, mais pas le baisser.",
    choose: "Choisis d’abord l’une des trois possibilités.",
    stop: {
      none: "Tu n’as autorisé aucun achat au comptoir. Le chantier ne prend que les matériaux de ta réserve au-dessus de 40 bois et 30 pierres.",
      unpaid: "Le comptoir ne livre qu’une fois le prix de construction entièrement versé.",
      limit: "Le plafond restant ne suffit plus pour une nouvelle livraison.",
      cash: "Trop peu d’argent dans le coffre pour la prochaine livraison.",
      quota: "Contingent épuisé pour aujourd’hui. 4 bois et 3 pierres s’ajoutent chaque jour.",
    },
    storeCovers: "Ta réserve suffit : au prochain changement de jour, le chantier prend lui-même le bois et la pierre. La durée de construction commence alors.",
    missing: (w, s) => `Il manque encore ${lacks(w, s, (n) => `${n} bois`, (n) => `${n} pierres`, " et ")}.`,
    payHow:
      "Tu peux verser à tout moment et aussi souvent que tu veux. Chaque versement est prélevé du coffre aussitôt et une seule fois – rien ne se fait automatiquement.",
    payThen: (d) => `Une fois le prix entièrement versé, le chantier rassemble le bois et la pierre. La construction dure ensuite ${d} jours – le bâtiment n’agit qu’après.`,
    payMax: {
      cash: (m) => `Pour l’instant, tu peux verser au plus ${m} – le coffre ne contient pas davantage.`,
      rest: (m) => `Pour l’instant, tu peux verser au plus ${m} – il ne manque pas davantage au prix.`,
      none: "Le coffre est vide – tu ne peux rien verser pour l’instant.",
    },
    maxBtn: "Maximum",
    rate: "Versement en marks",
    price: (p) => `Prix de construction : ${p}`,
    kontor: (s, l) => `Matériaux du comptoir (en plus du prix de construction) : ${s} dépensés jusqu’ici, ${l} au plus`,
    open: (n) => `Commencer ${n}`,
    pay: (a) => `Verser ${a}`,
    paid: (p, t) => `Versé : ${p} sur ${t}`,
    material: (w, nw, s, ns) =>
      `Matériaux : bois ${w}/${nw}, pierre ${s}/${ns}`,
    quota: (w, s) => `Contingent : ${w} bois, ${s} pierres`,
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
      "La obra toma primero material de tu almacén: todo lo que pasa de 40 de madera y 30 de piedra. Lo que falte puede suministrarlo el depósito.",
    optNone: ["Sin compras en el depósito", "La obra espera a que tu almacén dé suficiente material propio. Así la construcción puede durar bastante más."],
    optFull: (max) => ["Comprar todo el material que falte", `El depósito suministra todo lo que falta, no de una vez, sino poco a poco, hasta donde alcance el cupo. Tope: ${max}.`],
    optOwn: (min, max) => ["Fijar tu propio límite de gasto", `El gasto total máximo en compras al depósito para esta etapa, de ${min} a ${max}. No es el precio de construcción ni un pago por adelantado.`],
    ownLabel: "Límite en marcos",
    kontorFacts: [
      "Sin pago por adelantado: solo se cobra lo que el depósito entrega de verdad.",
      "Las entregas empiezan cuando el precio de construcción está pagado del todo.",
      "Cupo: 4 de madera y 3 de piedra al día. Lo que no uses se acumula hasta 120 de madera y 90 de piedra y se puede usar más tarde.",
    ],
    kontorOneWay: "Más tarde podrás subir el tope, pero no bajarlo.",
    choose: "Elige primero una de las tres opciones.",
    stop: {
      none: "No has autorizado compras en el depósito. La obra solo toma material de tu almacén por encima de 40 de madera y 30 de piedra.",
      unpaid: "El depósito solo entrega cuando el precio de construcción está pagado del todo.",
      limit: "El tope restante ya no alcanza para otra entrega.",
      cash: "Muy poco dinero en el arca para la próxima entrega.",
      quota: "Cupo agotado por hoy. Cada día se suman 4 de madera y 3 de piedra.",
    },
    storeCovers: "Tu almacén alcanza: con el próximo cambio de día, la obra toma por sí sola la madera y la piedra. Entonces empieza el tiempo de construcción.",
    missing: (w, s) => `Faltan aún ${lacks(w, s, (n) => `${n} de madera`, (n) => `${n} de piedra`, " y ")}.`,
    payHow:
      "Puedes aportar en cualquier momento y tantas veces como quieras. Cada aporte se descuenta del cofre al instante y una sola vez; nada ocurre automáticamente.",
    payThen: (d) => `Cuando el precio esté aportado por completo, la obra reúne madera y piedra. Después la construcción dura ${d} días; solo entonces el edificio surte efecto.`,
    payMax: {
      cash: (m) => `Ahora puedes aportar como máximo ${m}: el cofre no tiene más.`,
      rest: (m) => `Ahora puedes aportar como máximo ${m}: no falta más para el precio.`,
      none: "El cofre está vacío: ahora no puedes aportar nada.",
    },
    maxBtn: "Máximo",
    rate: "Plazo en marcos",
    price: (p) => `Precio de construcción: ${p}`,
    kontor: (s, l) => `Material del depósito (además del precio de la obra): ${s} gastados hasta ahora, ${l} como máximo`,
    open: (n) => `Empezar ${n}`,
    pay: (a) => `Aportar ${a}`,
    paid: (p, t) => `Aportado: ${p} de ${t}`,
    material: (w, nw, s, ns) =>
      `Material: madera ${w}/${nw}, piedra ${s}/${ns}`,
    quota: (w, s) => `Cupo: ${w} madera, ${s} piedra`,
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
      "تأخذ الورشة أولًا المواد من مخزونك: كل ما يزيد على 40 خشبًا و30 حجرًا. وما ينقص يستطيع المخزن أن يكمله.",
    optNone: ["بلا شراء من المخزن", "تنتظر الورشة حتى يوفّر مخزونك ما يكفي من موادك الخاصة. وبذلك قد يطول البناء كثيرًا."],
    optFull: (max) => ["شراء كل المواد الناقصة", `يكمل المخزن كل ما ينقص، لا دفعة واحدة بل شيئًا فشيئًا بقدر ما تسمح به الحصة. الحد الأعلى: ${max}.`],
    optOwn: (min, max) => ["تحديد حد إنفاق خاص بك", `أقصى إنفاق إجمالي على مشتريات المخزن لهذه المرحلة، من ${min} إلى ${max}. ليس ثمن البناء وليس دفعًا مقدّمًا.`],
    ownLabel: "الحد بالمارك",
    kontorFacts: [
      "لا دفع مقدّمًا: لا يُخصم إلا ما يسلّمه المخزن فعلًا.",
      "يبدأ التسليم بعد دفع ثمن البناء كاملًا.",
      "الحصة: 4 خشب و3 حجر كل يوم. ما لا تستعمله يتراكم حتى 120 خشبًا و90 حجرًا ويبقى صالحًا للاستعمال لاحقًا.",
    ],
    kontorOneWay: "تستطيع رفع الحد الأعلى لاحقًا، لا خفضه.",
    choose: "اختر أولًا أحد الخيارات الثلاثة.",
    stop: {
      none: "لم تأذن بأي شراء من المخزن. تأخذ الورشة المواد من مخزونك فقط مما يزيد على 40 خشبًا و30 حجرًا.",
      unpaid: "لا يسلّم المخزن إلا بعد دفع ثمن البناء كاملًا.",
      limit: "ما بقي من الحد الأعلى لا يكفي لتسليم آخر.",
      cash: "المال في الخزينة لا يكفي للتسليم القادم.",
      quota: "استُنفدت حصة اليوم. يُضاف كل يوم 4 خشب و3 حجر.",
    },
    storeCovers: "مخزونك يكفي: عند بداية اليوم التالي تأخذ الورشة الخشب والحجر بنفسها، ثم تبدأ مدة البناء.",
    missing: (w, s) => `ما زال ينقص: ${lacks(w, s, (n) => `${n} خشب`, (n) => `${n} حجر`, " و")}.`,
    payHow:
      "يمكنك الدفع في أي وقت وبأي عدد من المرات. يُخصم كل مبلغ من الخزانة فورًا ولمرة واحدة فقط – لا شيء يجري تلقائيًا.",
    payThen: (d) => `عند اكتمال دفع ثمن البناء يجمع الموقع الخشب والحجر. بعد ذلك يستغرق البناء ${d} يومًا – وعندها فقط يبدأ أثر المبنى.`,
    payMax: {
      cash: (m) => `يمكنك الآن دفع ${m} على الأكثر – لا يوجد في الخزانة أكثر من ذلك.`,
      rest: (m) => `يمكنك الآن دفع ${m} على الأكثر – لا ينقص ثمن البناء أكثر من ذلك.`,
      none: "الخزانة فارغة – لا يمكنك دفع شيء الآن.",
    },
    maxBtn: "الحد الأقصى",
    rate: "القسط بالمارك",
    price: (p) => `ثمن البناء: ${p}`,
    kontor: (s, l) => `مواد من المخزن (تُضاف إلى ثمن البناء): أُنفق ${s} حتى الآن، والحد الأقصى ${l}`,
    open: (n) => `ابدأ ${n}`,
    pay: (a) => `ادفع ${a}`,
    paid: (p, t) => `المدفوع: ${p} من ${t}`,
    material: (w, nw, s, ns) =>
      `المواد: خشب ${w}/${nw}، حجر ${s}/${ns}`,
    quota: (w, s) => `الحصة: ${w} خشب، ${s} حجر`,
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
      "निर्माण-स्थल पहले तुम्हारे भंडार से सामग्री लेता है – 40 लकड़ी और 30 पत्थर से ऊपर का सब कुछ। जो कम पड़े, वह कोठी पूरा कर सकती है।",
    optNone: ["कोठी से कोई ख़रीद नहीं", "निर्माण-स्थल तब तक प्रतीक्षा करता है जब तक तुम्हारा भंडार अपनी पर्याप्त सामग्री न दे। इससे निर्माण में काफ़ी अधिक समय लग सकता है।"],
    optFull: (max) => ["कम पड़ने वाली सारी सामग्री ख़रीदें", `जो भी कम है, कोठी पूरा करती है – एक साथ नहीं, बल्कि धीरे-धीरे, जितना कोटा अनुमति दे। ऊपरी सीमा: ${max}।`],
    optOwn: (min, max) => ["अपनी ख़र्च-सीमा तय करें", `इस चरण के लिए कोठी की ख़रीद पर अधिकतम कुल ख़र्च, ${min} से ${max} तक। यह निर्माण का दाम नहीं है और अग्रिम भुगतान भी नहीं।`],
    ownLabel: "सीमा (Mark में)",
    kontorFacts: [
      "कोई अग्रिम भुगतान नहीं: केवल वही काटा जाता है जो कोठी सच में पहुँचाती है।",
      "आपूर्ति तभी शुरू होती है जब निर्माण का दाम पूरा जमा हो जाए।",
      "कोटा: रोज़ 4 लकड़ी और 3 पत्थर। जो तुम उपयोग नहीं करते, वह 120 लकड़ी और 90 पत्थर तक जमा होता है और बाद में काम आता है।",
    ],
    kontorOneWay: "ऊपरी सीमा तुम बाद में बढ़ा सकते हो, घटा नहीं सकते।",
    choose: "पहले तीन विकल्पों में से एक चुनो।",
    stop: {
      none: "तुमने कोठी से कोई ख़रीद स्वीकृत नहीं की है। निर्माण-स्थल केवल तुम्हारे भंडार से 40 लकड़ी और 30 पत्थर के ऊपर की सामग्री लेता है।",
      unpaid: "कोठी तभी पहुँचाती है जब निर्माण का दाम पूरा जमा हो जाए।",
      limit: "बची हुई सीमा अगली आपूर्ति के लिए पर्याप्त नहीं है।",
      cash: "अगली आपूर्ति के लिए संदूक में पैसा कम है।",
      quota: "आज का कोटा ख़त्म। रोज़ 4 लकड़ी और 3 पत्थर जुड़ते हैं।",
    },
    storeCovers: "तुम्हारा भंडार काफ़ी है: अगला दिन शुरू होते ही निर्माण-स्थल लकड़ी और पत्थर ख़ुद ले लेगा। तब निर्माण की अवधि शुरू होगी।",
    missing: (w, s) => `अभी कम है: ${lacks(w, s, (n) => `${n} लकड़ी`, (n) => `${n} पत्थर`, " और ")}।`,
    payHow:
      "आप कभी भी और जितनी बार चाहें जमा कर सकते हैं। हर राशि तुरंत और केवल एक बार संदूक से कटती है – अपने आप कुछ नहीं होता।",
    payThen: (d) => `निर्माण मूल्य पूरा जमा होते ही निर्माण-स्थल लकड़ी और पत्थर जुटाता है। उसके बाद निर्माण में ${d} दिन लगते हैं – तभी भवन असर करता है।`,
    payMax: {
      cash: (m) => `अभी आप अधिकतम ${m} जमा कर सकते हैं – संदूक में इससे अधिक नहीं है।`,
      rest: (m) => `अभी आप अधिकतम ${m} जमा कर सकते हैं – निर्माण मूल्य में इससे अधिक बाकी नहीं है।`,
      none: "संदूक खाली है – अभी आप कुछ जमा नहीं कर सकते।",
    },
    maxBtn: "अधिकतम",
    rate: "किस्त (मार्क में)",
    price: (p) => `निर्माण-मूल्य: ${p}`,
    kontor: (s, l) => `कोठी से सामग्री (निर्माण मूल्य के अतिरिक्त): अब तक ${s} ख़र्च, अधिकतम ${l}`,
    open: (n) => `${n} शुरू करें`,
    pay: (a) => `${a} जमा करें`,
    paid: (p, t) => `जमा: ${t} में से ${p}`,
    material: (w, nw, s, ns) =>
      `सामग्री: लकड़ी ${w}/${nw}, पत्थर ${s}/${ns}`,
    quota: (w, s) => `कोटा: ${w} लकड़ी, ${s} पत्थर`,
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
      "工地先从你的库存取材料——超过 40 木材和 30 石料的部分全部取用。缺少的可以由商栈补足。",
    optNone: ["不向商栈购买", "工地会一直等到你的库存有足够的自有材料。这样建造可能明显更久。"],
    optFull: (max) => ["缺少的材料全部购买", `缺多少，商栈补多少——不是一次到齐，而是按配额逐步供应。上限：${max}。`],
    optOwn: (min, max) => ["自己设定支出上限", `这一级向商栈购买材料的最高总支出，从 ${min} 到 ${max}。它不是建造价款，也不是预付款。`],
    ownLabel: "上限（马克）",
    kontorFacts: [
      "无需预付：只扣商栈实际供应的部分。",
      "价款付清后才开始供货。",
      "配额：每天 4 木材和 3 石料。没用掉的会累积，最多 120 木材和 90 石料，以后仍可使用。",
    ],
    kontorOneWay: "上限以后可以提高，但不能降低。",
    choose: "请先在三个选项中选择一个。",
    stop: {
      none: "你没有批准向商栈购买。工地只取用你库存中超过 40 木材和 30 石料的部分。",
      unpaid: "价款付清后，商栈才开始供货。",
      limit: "剩余的上限不够再供一次货。",
      cash: "金库里的钱不够下一次供货。",
      quota: "今天的配额已用完。每天增加 4 木材和 3 石料。",
    },
    storeCovers: "你的库存足够：下一次日期更替时，工地会自行取用木材和石料，随后开始计算工期。",
    missing: (w, s) => `还缺：${lacks(w, s, (n) => `木材 ${n}`, (n) => `石料 ${n}`, "、")}。`,
    payHow:
      "你可以随时存入，次数不限。每笔款项都会立即从钱箱中一次性扣除——不会自动进行。",
    payThen: (d) => `造价全部付清后，工地开始收集木材和石料。之后建造需要 ${d} 天——建成后建筑才生效。`,
    payMax: {
      cash: (m) => `现在最多可存入 ${m}——钱箱里没有更多了。`,
      rest: (m) => `现在最多可存入 ${m}——造价只差这么多。`,
      none: "钱箱空了——现在无法存入。",
    },
    maxBtn: "最大额",
    rate: "每期金额（马克）",
    price: (p) => `建造价：${p}`,
    kontor: (s, l) => `从商栈购买材料（造价之外另付）：已花 ${s}，上限 ${l}`,
    open: (n) => `开始建造${n}`,
    pay: (a) => `存入 ${a}`,
    paid: (p, t) => `已付：${p} / ${t}`,
    material: (w, nw, s, ns) =>
      `材料：木材 ${w}/${nw}，石料 ${s}/${ns}`,
    quota: (w, s) => `配额：木材 ${w}，石料 ${s}`,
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
      "現場はまずあなたの蓄えから資材を取ります。木材 40 と石材 30 を超える分すべてです。足りない分は商館が補えます。",
    optNone: ["商館からは買わない", "現場は、あなたの蓄えから十分な資材が出るまで待ちます。そのため建設がかなり長引くことがあります。"],
    optFull: (max) => ["足りない資材をすべて買い足す", `足りない分はすべて商館が補います。一度にではなく、割当の範囲で少しずつ届きます。上限：${max}。`],
    optOwn: (min, max) => ["自分で支出の上限を決める", `この段階で商館での買い足しに使う総額の上限で、${min} から ${max} までです。建設費でも前払いでもありません。`],
    ownLabel: "上限（マルク）",
    kontorFacts: [
      "前払いはありません。引き落とされるのは商館が実際に届けた分だけです。",
      "納入は建設費を全額払い込んでから始まります。",
      "割当：毎日 木材 4 と石材 3。使わなかった分は木材 120 と石材 90 まで貯まり、後で使えます。",
    ],
    kontorOneWay: "上限は後から引き上げられますが、下げることはできません。",
    choose: "まず三つの選択肢から一つを選んでください。",
    stop: {
      none: "商館での買い足しを許可していません。現場は、あなたの蓄えのうち木材 40 と石材 30 を超える分だけを使います。",
      unpaid: "商館が届けるのは、建設費を全額払い込んでからです。",
      limit: "残りの上限では、次の納入に足りません。",
      cash: "次の納入には金庫のお金が足りません。",
      quota: "今日の割当は使い切りました。毎日 木材 4 と石材 3 が加わります。",
    },
    storeCovers: "蓄えは足りています。次に日付が変わると、現場が木材と石材を自分で運び出し、そこから工期が始まります。",
    missing: (w, s) => `まだ足りない資材：${lacks(w, s, (n) => `木材 ${n}`, (n) => `石材 ${n}`, "、")}。`,
    payHow:
      "払い込みはいつでも何度でもできます。払い込むたびに、その額がすぐに一度だけ金庫から引かれます。自動では何も行われません。",
    payThen: (d) => `建設費をすべて払い込むと、現場が木材と石材を集めます。その後、建設に${d}日かかり、完成してから効果が出ます。`,
    payMax: {
      cash: (m) => `いま払い込めるのは最大${m}です。金庫にそれ以上ありません。`,
      rest: (m) => `いま払い込めるのは最大${m}です。建設費の残りはそれだけです。`,
      none: "金庫が空です。いまは払い込めません。",
    },
    maxBtn: "最大額",
    rate: "分割額（マルク）",
    price: (p) => `建設費：${p}`,
    kontor: (s, l) => `商館からの資材（建設費とは別払い）：これまで ${s}、上限 ${l}`,
    open: (n) => `${n}を始める`,
    pay: (a) => `${a}を払い込む`,
    paid: (p, t) => `払込済み：${p} / ${t}`,
    material: (w, nw, s, ns) =>
      `資材：木材 ${w}/${nw}、石材 ${s}/${ns}`,
    quota: (w, s) => `割当：木材 ${w}、石材 ${s}`,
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
