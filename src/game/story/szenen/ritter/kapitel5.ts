/** Kapitel V „Frieden und Rittersitz“, Aufgaben 20 bis 24 (Fassung 2). */
import {
  je,
  ist,
  k,
  nicht,
  offen,
  oder,
  sag,
  sah,
  schritt,
  szene,
  tu,
  und,
  weiter,
  zurueck,
  type C,
} from "../bau";

const metteHuetet = ist("rute_hut", "mette");
/** Offener oder schon erledigter Besuch in Aufgabe 23, auch noch am Tag danach. */
const besuch = (
  marke: "marke_hinrich" | "marke_tideke" | "abt_willigt",
): [[C, string], [C, string]] => [
  [und(schritt("r23_marken"), offen(marke)), "k_bitte"],
  [oder(schritt("r23_marken"), schritt("r24_start")), "k_danach"],
];
const stellen = und(sah("a22_arnd.k_nah"), sah("a22_arnd.k_feld"), sah("a22_arnd.k_strasse"));

export const KAPITEL_5 = [
  szene(
    "a20_tor",
    "pfoertner",
    "tor",
    [
      [schritt("r20_start"), "k_tor"],
      [schritt("r20_siegel"), "k_glocke"],
    ],
    {
      k_tor: k([tu("spruch", "k_glocke", "r20_auftakt")]),
      k_glocke: k([]),
    },
  ),
  szene(
    "a20_kapitel",
    "abt",
    "kapitelsaal",
    [
      [schritt("r20_siegel"), "k_saal"],
      [schritt("r20_verlesen"), "k_gehen"],
    ],
    {
      k_saal: k([sag("verlesen", "k_zeilen")]),
      k_zeilen: k([tu("siegeln", "k_wachs", "r20_siegel_abt", "done", ist("spruchbrief", true))], {
        v: je("furt", "alt", "neu"),
      }),
      k_wachs: k([weiter("k_gehen")]),
      k_gehen: k([]),
    },
  ),
  szene(
    "a20_furt",
    "herold",
    "furt",
    [
      [schritt("r20_verlesen"), "k_alle"],
      [schritt("r21_start"), "k_schild"],
    ],
    {
      k_alle: k([sag("lesen", "k_haelften")], { plus: { ludeke: ist("kraemer", "zeuge") } }),
      k_haelften: k([sag("spruch", "k_spruch")], { who: "anselm" }),
      k_spruch: k(
        [
          tu("ritter", "k_friede", "r20_verlesen", "ritter", ist("spruchbrief", true)),
          tu("alte", "k_friede", "r20_verlesen", "alte", ist("spruchbrief", true)),
        ],
        {
          who: "umgebung",
          v: je("spruch", "busse", "gnade"),
          plus: { nutzen: ist("tideke_weg", "nutzen") },
        },
      ),
      k_friede: k([sag("gesche", "k_gesche")], {
        who: "umgebung",
        v: je("friede_wort", "ritter", "alte"),
      }),
      k_gesche: k([weiter("k_fest")], { who: "gesche", v: je("gesche", "wort", "befohlen") }),
      k_fest: k([weiter("k_schild")], {
        who: "umgebung",
        v: je("hilfe", "vieh", "heu", "gemeinsam"),
      }),
      k_schild: k([]),
    },
  ),

  szene(
    "a21_dorf",
    "herold",
    "dorf",
    [
      [schritt("r21_start"), "k_brett"],
      [schritt("r21_schild"), "k_los"],
      [schritt("r21_wappen"), "k_wahl"],
      [schritt("r22_start"), "k_arnd"],
    ],
    {
      k_brett: k([tu("turm", "k_los", "r21_auftakt"), sag("wozu", "k_wozu")]),
      k_wozu: k([tu("turm", "k_los", "r21_auftakt")]),
      k_los: k([]),
      k_wahl: k([
        tu("stein", "k_folge", "r21_wappen", "stein"),
        tu("turm", "k_folge", "r21_wappen", "turm"),
        tu("furt", "k_folge", "r21_wappen", "furt"),
        tu("rute", "k_folge", "r21_wappen", "rute"),
      ]),
      k_folge: k([weiter("k_arnd")], { v: je("wappen", "stein", "turm", "furt", "rute") }),
      k_arnd: k([]),
    },
  ),
  szene(
    "a21_turm",
    "gesche",
    "turm",
    [
      [schritt("r21_schild"), "k_efeu"],
      [schritt("r21_wappen"), "k_heim"],
    ],
    {
      k_efeu: k([sag("loesen", "k_leer")], { who: "umgebung" }),
      k_leer: k([sag("warum", "k_amt")], { who: "umgebung" }),
      k_amt: k([tu("verstehen", "k_heim", "r21_schild")], {
        v: { mette: metteHuetet, befohlen: ist("gesche", "befohlen") },
      }),
      k_heim: k([], { who: "umgebung" }),
    },
    { standIn: { when: metteHuetet, id: "mette" } },
  ),

  szene(
    "a22_arnd",
    "arnd",
    "dorf",
    [
      [schritt("r22_start"), "k_schritte"],
      [schritt("r22_lage"), "k_stellen"],
    ],
    {
      k_schritte: k([tu("gehen", "k_stellen", "r22_auftakt")]),
      k_stellen: k([
        sag("nah", "k_nah", nicht(sah("a22_arnd.k_nah"))),
        sag("feld", "k_feld", nicht(sah("a22_arnd.k_feld"))),
        sag("strasse", "k_strasse", nicht(sah("a22_arnd.k_strasse"))),
        sag("wahl", "k_wahl", stellen),
      ]),
      k_nah: k([zurueck("k_stellen")]),
      k_feld: k([zurueck("k_stellen")]),
      k_strasse: k([zurueck("k_stellen")]),
      k_wahl: k([
        tu("dorf", "k_folge", "r22_lage", "dorf"),
        tu("feld", "k_folge", "r22_lage", "feld"),
        tu("strasse", "k_folge", "r22_lage", "strasse"),
      ]),
      k_folge: k([], { v: je("sitz_lage", "dorf", "feld", "strasse") }),
    },
  ),
  szene(
    "a22_gemeinde",
    "aeltester",
    "dorf",
    [
      [schritt("r22_gemeinde"), "k_bank"],
      [schritt("r23_start"), "k_schrift"],
    ],
    {
      k_bank: k([sag("fragen", "k_bedingung")]),
      k_bedingung: k([tu("versprechen", "k_einig", "r22_gemeinde")], {
        v: je("sitz_lage", "dorf", "feld", "strasse"),
      }),
      k_einig: k([weiter("k_schrift")]),
      k_schrift: k([], { who: "arnd" }),
    },
  ),

  szene(
    "a23_herold",
    "herold",
    "dorf",
    [
      [schritt("r23_start"), "k_brief"],
      [schritt("r23_marken"), "k_unterwegs"],
    ],
    {
      k_brief: k([sag("lesen", "k_wortlaut")]),
      k_wortlaut: k([tu("annehmen", "k_unterwegs", "r23_auftakt"), sag("warum", "k_warum")]),
      k_warum: k([tu("annehmen", "k_unterwegs", "r23_auftakt")]),
      k_unterwegs: k([]),
    },
  ),
  szene("a23_hinrich", "hinrich", "oldenhorst", besuch("marke_hinrich"), {
    k_bitte: k([tu("vorlegen", "k_danach", "r23_hinrich", "done", ist("baubrief", true))]),
    k_danach: k([], {
      v: {
        streifen: ist("furt", "neu"),
        buergschaft: ist("zehnt_eggert", "buergschaft"),
        vieh: ist("hilfe", "vieh"),
        heu: ist("hilfe", "heu"),
      },
    }),
  }),
  szene("a23_tideke", "tideke", "wendhagen", besuch("marke_tideke"), {
    k_bitte: k([tu("vorlegen", "k_danach", "r23_tideke", "done", ist("baubrief", true))], {
      v: { warten: und(ist("ton_tideke", "fordernd"), ist("siegel", "erbrochen")) },
    }),
    k_danach: k([], {
      v: { nutzen: ist("tideke_weg", "nutzen"), recht: ist("tideke_weg", "recht") },
    }),
  }),
  szene("a23_abt", "abt", "abtshaus", besuch("abt_willigt"), {
    k_bitte: k([tu("vorlegen", "k_danach", "r23_abt", "done", ist("baubrief", true))]),
    k_danach: k([]),
  }),

  szene(
    "a24_dorf",
    "clawes",
    "dorf",
    [
      [schritt("r24_start"), "k_reiter"],
      [schritt("r24_gesche"), "k_gesche"],
      [schritt("r24_brief"), "k_verlesen"],
      [schritt("end"), "k_ende"],
    ],
    {
      k_reiter: k([tu("empfangen", "k_gesche", "r24_auftakt")]),
      k_gesche: k(
        [
          tu("kate", "k_antwort", "r24_gesche", "kate"),
          tu("haus", "k_antwort", "r24_gesche", "haus"),
        ],
        {
          who: "umgebung",
          v: je("gesche", "wort", "befohlen", "allein"),
        },
      ),
      k_antwort: k([weiter("k_verlesen")], { who: "gesche", v: je("gesche_ende", "kate", "haus") }),
      k_verlesen: k([sag("hoeren", "k_wortlaut")], {
        who: "herold",
        v: je("haltung", "recht", "frieden", "dienst"),
      }),
      k_wortlaut: k(
        [
          tu(
            "nehmen",
            "k_pflock",
            "r24_brief",
            "done",
            und(
              ist("baubrief", true),
              ist("marke_hinrich", true),
              ist("marke_tideke", true),
              ist("abt_willigt", true),
            ),
          ),
        ],
        {
          who: "herold",
          plus: {
            alt: ist("furt", "alt"),
            neu: ist("furt", "neu"),
            busse: ist("spruch", "busse"),
            gnade: ist("spruch", "gnade"),
            ...je("wappen", "stein", "turm", "furt", "rute"),
          },
        },
      ),
      k_pflock: k([sag("mette", "k_mette")], { who: "arnd" }),
      k_mette: k([weiter("k_ende")], {
        who: "mette",
        v: { schluessel: ist("lade_weg", "schluessel"), aufbrechen: ist("lade_weg", "aufbrechen") },
      }),
      k_ende: k([], { who: "umgebung", v: je("sitz_lage", "dorf", "feld", "strasse") }),
    },
  ),
];
