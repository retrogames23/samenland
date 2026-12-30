/** Kapitel IV „Recht und Ausgleich“, Aufgaben 15 bis 19 (Fassung 2). */
import { je, ist, k, nicht, oder, sag, sah, schritt, szene, tu, weiter, zurueck } from "../bau";
import { HEROLD_SPRICHT } from "./kapitel1";

const herold = { herold: HEROLD_SPRICHT.when };

export const KAPITEL_4 = [
  szene(
    "a15_eggert",
    "eggert",
    "eggert",
    [
      [schritt("r15_start"), "k_schon"],
      [schritt("r15_entscheid"), "k_rechnen"],
      [schritt("r16_start"), "k_kerbholz"],
    ],
    {
      k_schon: k([tu("lesen", "k_finger", "r15_auftakt")], {
        v: je("zehnt_eggert", "aufschub", "eintreiben", "buergschaft"),
      }),
      k_finger: k([sag("halbe", "k_rechnen")]),
      k_rechnen: k([
        tu("zurueck", "k_folge", "r15_entscheid", "zurueck", ist("grenzurkunde", true)),
        tu("verrechnet", "k_folge", "r15_entscheid", "verrechnet", ist("grenzurkunde", true)),
      ]),
      k_folge: k([weiter("k_vergessen")], { v: je("abgabe", "zurueck", "verrechnet") }),
      k_vergessen: k([weiter("k_kerbholz")], {
        v: je("zehnt_eggert", "aufschub", "eintreiben", "buergschaft"),
      }),
      k_kerbholz: k([]),
    },
  ),

  szene(
    "a16_tideke",
    "tideke",
    "furt",
    [
      [schritt("r16_start"), "k_gruss"],
      [schritt("r16_weg"), "k_furcht"],
      [schritt("r16_kerbholz"), "k_gehen"],
    ],
    {
      k_gruss: k([weiter("k_sache")], {
        v: je("ton_tideke", "foermlich", "herzlich", "fordernd"),
        plus: {
          vieh: ist("hilfe", "vieh"),
          heu: ist("hilfe", "heu"),
          gemeinsam: ist("hilfe", "gemeinsam"),
        },
      }),
      k_sache: k([tu("reden", "k_furcht", "r16_auftakt")], {
        v: je("urkunde_zuerst", "fuerst", "beide", "tideke"),
        plus: {
          verdacht: ist("verdacht", "wendhagen"),
          erbrochen: ist("siegel", "erbrochen"),
          kloster: ist("siegel", "kloster"),
        },
      }),
      k_furcht: k([
        tu("recht", "k_gehen", "r16_weg", "recht"),
        tu("nutzen", "k_gehen", "r16_weg", "nutzen"),
        sag("kellner", "k_kellner", nicht(sah("a16_tideke.k_kellner"))),
      ]),
      k_kellner: k([zurueck("k_furcht")]),
      k_gehen: k([], { v: je("tideke_weg", "recht", "nutzen") }),
    },
  ),
  szene(
    "a16_kellner",
    "kellner",
    "wirtschaftshof",
    [
      [schritt("r16_kerbholz"), "k_bund"],
      [schritt("r16_haelften"), "k_vergleich"],
    ],
    {
      k_bund: k([tu("kerbholz", "k_passt", "r16_kerbholz", "done", ist("kerbholz", true))], {
        v: je("siegel", "erbrochen", "kloster", "kanzlei"),
        plus: je("abgabe", "zurueck", "verrechnet"),
      }),
      k_passt: k([sag("vergleich", "k_vergleich")]),
      k_vergleich: k([]),
    },
  ),
  szene(
    "a16_abt",
    "abt",
    "abtshaus",
    [
      [schritt("r16_haelften"), "k_empfang"],
      [schritt("r17_start"), "k_furt"],
    ],
    {
      k_empfang: k([sag("weg", "k_rede")]),
      k_rede: k([sag("truhe", "k_truhe")], { v: je("tideke_weg", "recht", "nutzen") }),
      k_truhe: k([tu("haelften", "k_zacken", "r16_haelften", "done", ist("grenzurkunde", true))]),
      k_zacken: k([weiter("k_furt")]),
      k_furt: k([]),
    },
  ),

  szene(
    "a17_furt",
    "umgebung",
    "furt",
    [
      [schritt("r17_start"), "k_steg"],
      [schritt("r17_altbett"), "k_hin"],
    ],
    {
      k_steg: k([tu("gehen", "k_hin", "r17_auftakt")]),
      k_hin: k([], { who: "abelke" }),
    },
  ),
  szene(
    "a17_altbett",
    "umgebung",
    "altbett",
    [
      [schritt("r17_altbett"), "k_pfaehle"],
      [schritt("r17_furt"), "k_zuerst"],
      [schritt("r18_start"), "k_mass"],
    ],
    {
      k_pfaehle: k([sag("anfassen", "k_seile")]),
      k_seile: k([tu("abgehen", "k_zuerst", "r17_altbett")], {
        v: je("steinzeuge", "hinrich", "tideke", "beide"),
      }),
      // Oldenhorst zuerst, wenn der Ritter Mette sein Wort gegeben hat; beide Reden sind in jedem Fall zu hören
      k_zuerst: k(
        [
          sag("hinrich", "k_hinrich"),
          sag("tideke", "k_tideke", nicht(ist("lade_weg", "schluessel"))),
        ],
        {
          v: { wort: ist("lade_weg", "schluessel") },
        },
      ),
      k_hinrich: k(
        [
          sag("tideke", "k_tideke", nicht(sah("a17_altbett.k_tideke"))),
          sag("eggert", "k_eggert", sah("a17_altbett.k_tideke")),
        ],
        { who: "hinrich" },
      ),
      k_tideke: k(
        [
          sag("hinrich", "k_hinrich", nicht(sah("a17_altbett.k_hinrich"))),
          sag("eggert", "k_eggert", sah("a17_altbett.k_hinrich")),
        ],
        { who: "tideke" },
      ),
      k_eggert: k(
        [tu("alt", "k_folge", "r17_furt", "alt"), tu("neu", "k_folge", "r17_furt", "neu")],
        { who: "eggert" },
      ),
      k_folge: k([weiter("k_mass")], { v: je("furt", "alt", "neu") }),
      k_mass: k([]),
    },
  ),

  szene(
    "a18_turm",
    "umgebung",
    "turm",
    [
      [schritt("r18_start"), "k_schiene"],
      [schritt("r18_rute"), "k_hasel"],
      [schritt("r18_messen"), "k_tragen"],
    ],
    {
      k_schiene: k([tu("messen", "k_hasel", "r18_auftakt")]),
      k_hasel: k([tu("kerben", "k_gesche", "r18_rute")]),
      k_gesche: k([weiter("k_tragen")], {
        who: "gesche",
        v: je("gesche", "wort", "befohlen", "allein"),
      }),
      k_tragen: k([]),
    },
  ),
  szene(
    "a18_kamp",
    "umgebung",
    "kamp",
    [
      [schritt("r18_messen"), "k_enden"],
      [schritt("r19_start"), "k_siegel"],
    ],
    {
      k_enden: k([sag("ablesen", "k_fuss")], { v: je("mass", "offen", "verschwiegen") }),
      k_fuss: k([
        tu("ritter", "k_folge", "r18_messen", "ritter", ist("turmrute", true)),
        tu("mette", "k_folge", "r18_messen", "mette", ist("turmrute", true)),
        tu("beide", "k_folge", "r18_messen", "beide", ist("turmrute", true)),
      ]),
      k_folge: k([weiter("k_siegel")], { v: je("rute_hut", "ritter", "mette", "beide") }),
      k_siegel: k([]),
    },
  ),

  szene(
    "a19_dorf",
    "herold",
    "dorf",
    [
      [schritt("r19_start"), "k_ruf"],
      [schritt("r19_spruch"), "k_los"],
    ],
    {
      k_ruf: k([tu("kommen", "k_los", "r19_auftakt"), sag("laune", "k_laune")]),
      k_laune: k([tu("kommen", "k_los", "r19_auftakt")]),
      k_los: k([]),
    },
  ),
  szene(
    "a19_hof",
    "fuerst",
    "hof",
    [
      [schritt("r19_spruch"), "k_lesen"],
      [schritt("r20_start"), "k_abt"],
    ],
    {
      k_lesen: k([sag("bericht", "k_haltung")], { v: herold }),
      k_haltung: k([weiter("k_bericht")], { v: je("haltung", "recht", "frieden", "dienst") }),
      k_bericht: k([sag("furt", "k_frage")], {
        v: herold,
        plus: {
          erbrochen: ist("siegel", "erbrochen"),
          kloster: ist("siegel", "kloster"),
          kanzlei: ist("siegel", "kanzlei"),
          zuerst: oder(ist("urkunde_zuerst", "beide"), ist("urkunde_zuerst", "tideke")),
        },
      }),
      k_frage: k(
        [
          tu("busse", "k_folge", "r19_spruch", "busse", ist("grenzurkunde", true)),
          tu("gnade", "k_folge", "r19_spruch", "gnade", ist("grenzurkunde", true)),
        ],
        { v: je("furt", "alt", "neu") },
      ),
      k_folge: k([weiter("k_abt")], { v: je("spruch", "busse", "gnade") }),
      k_abt: k([], { v: herold }),
    },
    { standIn: HEROLD_SPRICHT },
  ),
];
