/** Kapitel I „Der neue Ritter“, Aufgaben 1 bis 4 (Fassung 2). */
import {
  je,
  k,
  ist,
  nicht,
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

/** Der Fürst hält von 9 bis 13 Uhr Hof; sonst spricht der Herold für ihn. Beides führt zum selben Abschluss. */
export const HEROLD_SPRICHT = {
  when: { not: { ctx: "hour", from: 9, to: 13 } } as C,
  id: "herold",
};
const herold = { herold: HEROLD_SPRICHT.when };

export const KAPITEL_1 = [
  szene(
    "a01_dorf",
    "herold",
    "dorf",
    [
      [schritt("r01_start"), "k_brief"],
      [schritt("r01_hof"), "k_danach"],
    ],
    {
      k_brief: k([sag("lesen", "k_lesen"), sag("was", "k_was")]),
      k_was: k([sag("lesen", "k_lesen")]),
      k_lesen: k([tu("annehmen", "k_danach", "r01_annahme"), sag("stiefel", "k_stiefel")]),
      k_stiefel: k([tu("annehmen", "k_danach", "r01_annahme")]),
      k_danach: k([]),
    },
  ),
  szene(
    "a01_hof",
    "fuerst",
    "hof",
    [
      [schritt("r01_hof"), "k_gruss"],
      [schritt("r02_start"), "k_antwort"],
    ],
    {
      k_gruss: k([sag("name", "k_mark"), sag("ruf", "k_mark")], { v: herold }),
      k_mark: k([sag("ausrichten", "k_auftrag"), sag("abt", "k_abt")], { v: herold }),
      k_abt: k([sag("ausrichten", "k_auftrag")], { v: herold }),
      k_auftrag: k(
        [
          tu("recht", "k_antwort", "r01_audienz", "recht"),
          tu("frieden", "k_antwort", "r01_audienz", "frieden"),
          tu("dienst", "k_antwort", "r01_audienz", "dienst"),
        ],
        { v: herold },
      ),
      k_antwort: k([weiter("k_weg")], { v: je("haltung", "recht", "frieden", "dienst") }),
      k_weg: k([]),
    },
    { standIn: HEROLD_SPRICHT },
  ),

  szene(
    "a02_hinrich",
    "hinrich",
    "oldenhorst",
    [
      [schritt("r02_start"), "k_gruss"],
      [schritt("r02_kerbholz"), "k_eggert"],
      [schritt("r02_entscheid"), "k_eggert"],
      [schritt("r03_start"), "k_danach"],
    ],
    {
      k_gruss: k([tu("zehnt", "k_eggert", "r02_auftakt"), sag("woher", "k_woher")]),
      k_woher: k([tu("zehnt", "k_eggert", "r02_auftakt")]),
      k_eggert: k([sag("meinung", "k_meinung")]),
      k_meinung: k([]),
      k_danach: k([weiter("k_steg")], {
        v: je("zehnt_eggert", "aufschub", "eintreiben", "buergschaft"),
      }),
      k_steg: k([]),
    },
  ),
  szene(
    "a02_eggert",
    "eggert",
    "eggert",
    [
      [schritt("r02_kerbholz"), "k_muetze"],
      [schritt("r02_entscheid"), "k_urteil"],
      [schritt("r03_start"), "k_danach"],
    ],
    {
      k_muetze: k([sag("wem", "k_wem")]),
      k_wem: k([sag("neuland", "k_kamp"), sag("beweis", "k_beweis")]),
      k_kamp: k([sag("beweis", "k_beweis")]),
      k_beweis: k([tu("nehmen", "k_urteil", "r02_kerbholz")]),
      k_urteil: k([
        tu("aufschub", "k_danach", "r02_entscheid", "aufschub"),
        tu("eintreiben", "k_danach", "r02_entscheid", "eintreiben"),
        tu("buergschaft", "k_danach", "r02_entscheid", "buergschaft"),
      ]),
      k_danach: k([], { v: je("zehnt_eggert", "aufschub", "eintreiben", "buergschaft") }),
    },
  ),

  szene(
    "a03_furt",
    "tideke",
    "furt",
    [
      [schritt("r03_start"), "k_steg"],
      [schritt("r03_gruss"), "k_ton"],
      [schritt("r03_kloster"), "k_abt"],
    ],
    {
      k_steg: k(
        [
          tu("zeigen", "k_ton", "r03_auftakt", "done", ist("geleitbrief", true)),
          sag("wem", "k_wem"),
        ],
        { who: "stegknecht" },
      ),
      k_wem: k([tu("zeigen", "k_ton", "r03_auftakt", "done", ist("geleitbrief", true))], {
        who: "stegknecht",
      }),
      k_ton: k([
        tu("foermlich", "k_antwort", "r03_gruss", "foermlich"),
        tu("herzlich", "k_antwort", "r03_gruss", "herzlich"),
        tu("fordernd", "k_antwort", "r03_gruss", "fordernd"),
      ]),
      k_antwort: k([weiter("k_abt")], { v: je("ton_tideke", "foermlich", "herzlich", "fordernd") }),
      k_abt: k([]),
    },
  ),
  szene("a03_tor", "pfoertner", "tor", [[schritt("r03_kloster"), "k_klappe"]], {
    k_klappe: k([sag("pferd", "k_pferd")]),
    k_pferd: k([]),
  }),
  szene(
    "a03_kellner",
    "kellner",
    "abtshaus",
    [
      [schritt("r03_kloster"), "k_empfang"],
      [schritt("r04_start"), "k_gabelung"],
    ],
    {
      k_empfang: k([tu("gruss", "k_dank", "r03_kloster")]),
      k_dank: k([sag("warum", "k_warum"), sag("sagen", "k_sagen")]),
      k_warum: k([weiter("k_gabelung")]),
      k_sagen: k([weiter("k_gabelung")]),
      k_gabelung: k([]),
    },
  ),

  szene(
    "a04_zeichen",
    "hinrich",
    "gabelung",
    [
      [schritt("r04_start"), "k_liegt"],
      [schritt("r04_fund"), "k_suche"],
      [schritt("r04_entscheid"), "k_hinrich"],
      [schritt("r05_start"), "k_kraemer"],
    ],
    {
      k_liegt: k([tu("ansehen", "k_suche", "r04_auftakt")]),
      k_suche: k([sag("stumpf", "k_stumpf"), sag("spur", "k_spur"), sag("gras", "k_gras")], {
        who: "umgebung",
      }),
      k_stumpf: k([zurueck("k_suche")], { who: "umgebung" }),
      k_spur: k([zurueck("k_suche")], { who: "umgebung" }),
      k_gras: k(
        [
          tu(
            "aufheben",
            "k_hinrich",
            "r04_fund",
            "done",
            und(sah("a04_zeichen.k_stumpf"), sah("a04_zeichen.k_spur")),
          ),
          {
            ...zurueck("k_suche"),
            when: nicht(und(sah("a04_zeichen.k_stumpf"), sah("a04_zeichen.k_spur"))),
          },
        ],
        { who: "umgebung" },
      ),
      k_hinrich: k([
        tu("gerichtet", "k_folge", "r04_entscheid", "gerichtet"),
        tu("liegt", "k_folge", "r04_entscheid", "liegt"),
      ]),
      k_folge: k([weiter("k_kraemer")], { v: je("wegzeichen", "gerichtet", "liegt") }),
      k_kraemer: k([]),
    },
  ),
];
