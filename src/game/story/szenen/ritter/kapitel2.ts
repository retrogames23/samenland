/** Kapitel II „Unruhe in der Mark“, Aufgaben 5 bis 9 (Fassung 2). */
import {
  je,
  ist,
  k,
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

/** Wer im eigenen Dorf die Ruten misst; ohne Zimmermann und Schmied (oder unbekannt) spricht ein älterer Bewohner. */
const zimmermann: C = { ctx: "measurer", in: ["carpenter"] };
const schmied: C = { ctx: "measurer", in: ["smith"] };
const spuren = und(sah("a07_feuer.k_asche"), sah("a07_gleise.k_gleise"));

export const KAPITEL_2 = [
  szene(
    "a05_ludeke",
    "ludeke",
    "dorf",
    [
      [schritt("r05_start"), "k_klage"],
      [schritt("r05_nagel"), "k_rad"],
      [schritt("r05_urteil"), "k_urteil"],
      [schritt("r06_start"), "k_bote"],
    ],
    {
      k_klage: k([tu("anhoeren", "k_rad", "r05_auftakt")]),
      k_rad: k([
        tu("vorlegen", "k_urteil", "r05_vorlegen", "done", ist("radnagel", true)),
        sag("umweg", "k_umweg"),
      ]),
      k_umweg: k([tu("vorlegen", "k_urteil", "r05_vorlegen", "done", ist("radnagel", true))]),
      k_urteil: k([
        tu("busse", "k_folge", "r05_urteilen", "busse"),
        tu("zeuge", "k_folge", "r05_urteilen", "zeuge"),
      ]),
      k_folge: k([weiter("k_bote")], { v: je("kraemer", "busse", "zeuge") }),
      k_bote: k([]),
    },
  ),

  szene(
    "a06_dorf",
    "herold",
    "dorf",
    [
      [schritt("r06_start"), "k_bote"],
      [schritt("r06_abelke"), "k_los"],
    ],
    {
      k_bote: k([
        tu("suchen", "k_los", "r06_auftakt"),
        sag("wer", "k_wer"),
        sag("brief", "k_brief"),
      ]),
      k_wer: k([tu("suchen", "k_los", "r06_auftakt"), sag("brief", "k_brief")]),
      k_brief: k([tu("suchen", "k_los", "r06_auftakt"), sag("wer", "k_wer")]),
      k_los: k([]),
    },
  ),
  szene(
    "a06_abelke",
    "abelke",
    "oldenhorst",
    [
      [schritt("r06_abelke"), "k_brunnen"],
      [schritt("r06_furt"), "k_drueben"],
    ],
    {
      k_brunnen: k([sag("bote", "k_pferd")]),
      k_pferd: k([tu("damm", "k_hinrich", "r06_abelke")]),
      k_hinrich: k([weiter("k_drueben")], { who: "hinrich" }),
      k_drueben: k([]),
    },
  ),
  szene(
    "a06_furt",
    "stegknecht",
    "furt",
    [
      [schritt("r06_furt"), "k_schwur"],
      [schritt("r06_meldung"), "k_gabelung"],
    ],
    {
      k_schwur: k([sag("sicher", "k_sicher")]),
      k_sicher: k([sag("tideke", "k_tideke")]),
      k_tideke: k([tu("nacht", "k_gabelung", "r06_furt"), sag("selbst", "k_selbst")], {
        who: "tideke",
        v: { herzlich: ist("ton_tideke", "herzlich"), fordernd: ist("ton_tideke", "fordernd") },
      }),
      k_selbst: k([tu("nacht", "k_gabelung", "r06_furt")], { who: "tideke" }),
      k_gabelung: k([], { who: "umgebung" }),
    },
  ),
  szene(
    "a06_meldung",
    "herold",
    "gabelung",
    [
      [schritt("r06_meldung"), "k_frage"],
      [schritt("r07_start"), "k_pferd"],
    ],
    {
      k_frage: k([
        tu("oldenhorst", "k_folge", "r06_meldung", "oldenhorst"),
        tu("wendhagen", "k_folge", "r06_meldung", "wendhagen"),
        tu("niemand", "k_folge", "r06_meldung", "niemand"),
      ]),
      k_folge: k([weiter("k_pferd")], { v: je("verdacht", "oldenhorst", "wendhagen", "niemand") }),
      k_pferd: k([]),
    },
  ),

  szene(
    "a07_kind",
    "hirtenkind",
    "waldrand",
    [
      [schritt("r07_start"), "k_pferd"],
      [schritt("r07_spuren"), "k_richtung"],
    ],
    {
      k_pferd: k([sag("woher", "k_woher"), sag("beissen", "k_beissen")]),
      k_beissen: k([sag("woher", "k_woher")]),
      k_woher: k([tu("folgen", "k_richtung", "r07_auftakt")]),
      k_richtung: k([sag("lichter", "k_lichter")]),
      k_lichter: k([]),
    },
  ),
  szene("a07_feuer", "umgebung", "feuerstelle", [[schritt("r07_spuren"), "k_asche"]], {
    k_asche: k([]),
  }),
  szene("a07_gleise", "umgebung", "gleise", [[schritt("r07_spuren"), "k_gleise"]], {
    k_gleise: k([]),
  }),
  szene(
    "a07_damm",
    "umgebung",
    "moorrand",
    [
      [schritt("r07_spuren"), "k_rand"],
      [schritt("r07_entscheid"), "k_entscheid"],
      [schritt("r08_start"), "k_eisen"],
    ],
    {
      k_rand: k([
        tu("fuss", "k_entscheid", "r07_spuren", "done", spuren),
        sag("warum", "k_warum", nicht(spuren)),
      ]),
      k_warum: k([]),
      k_entscheid: k([
        tu("sofort", "k_folge", "r07_entscheid", "sofort"),
        tu("besonnen", "k_folge", "r07_entscheid", "besonnen"),
      ]),
      k_folge: k([weiter("k_eisen")], { v: je("moor_mut", "sofort", "besonnen") }),
      k_eisen: k([]),
    },
  ),

  szene(
    "a08_furt",
    "umgebung",
    "furt",
    [
      [schritt("r08_start"), "k_wasser"],
      [schritt("r08_hilfe"), "k_streit"],
      [schritt("r08_getan"), "k_anpacken"],
      [schritt("r09_start"), "k_streifen"],
    ],
    {
      k_wasser: k([tu("hinein", "k_streit", "r08_auftakt")]),
      k_streit: k([
        tu("vieh", "k_anpacken", "r08_hilfe", "vieh"),
        tu("heu", "k_anpacken", "r08_hilfe", "heu"),
        tu("gemeinsam", "k_anpacken", "r08_hilfe", "gemeinsam"),
      ]),
      k_anpacken: k([sag("alte", "k_alte")], { v: je("hilfe", "vieh", "heu", "gemeinsam") }),
      k_alte: k([sag("rinne", "k_rinne")]),
      k_rinne: k([tu("getan", "k_trocken", "r08_getan")], { who: "abelke" }),
      k_trocken: k([weiter("k_streifen")], { v: je("hilfe", "vieh", "heu", "gemeinsam") }),
      k_streifen: k([]),
    },
  ),

  szene(
    "a09_kamp",
    "hinrich",
    "kamp",
    [
      [schritt("r09_start"), "k_pfloecke"],
      [schritt("r09_ruten"), "k_ruten"],
      [schritt("r09_befund"), "k_heim"],
    ],
    {
      k_pfloecke: k([tu("zuhoeren", "k_ruten", "r09_auftakt")]),
      k_ruten: k([tu("nehmen", "k_heim", "r09_ruten"), sag("pfloecke", "k_abstand")], {
        who: "tideke",
      }),
      k_abstand: k([tu("nehmen", "k_heim", "r09_ruten")], { who: "umgebung" }),
      k_heim: k([]),
    },
  ),
  szene(
    "a09_dorf",
    "messer",
    "dorf",
    [
      [schritt("r09_befund"), "k_stangen"],
      [schritt("r09_entscheid"), "k_entscheid"],
      [schritt("r10_start"), "k_stein"],
    ],
    {
      k_stangen: k([sag("gefaelscht", "k_mass")], { v: { zimmermann, schmied } }),
      k_mass: k([tu("ehrlich", "k_entscheid", "r09_befund")]),
      k_entscheid: k([
        tu("offen", "k_folge", "r09_entscheid", "offen"),
        tu("verschwiegen", "k_folge", "r09_entscheid", "verschwiegen"),
      ]),
      k_folge: k([weiter("k_stein")], { v: je("mass", "offen", "verschwiegen") }),
      k_stein: k([]),
    },
  ),
];
