/** Kapitel III „Das Geheimnis des Grenzbriefs“, Aufgaben 10 bis 14 (Fassung 2). */
import { da, je, ist, k, nicht, sag, sah, schritt, szene, tu, und, weiter, zurueck } from "../bau";

const stein = und(sah("a10_stein.k_fuerst"), sah("a10_stein.k_abt"), sah("a10_stein.k_kerbe"));
const turm = und(sah("a11_turm.k_stroh"), sah("a11_turm.k_schiene"));
const nische = und(sah("a12_turm.k_stroh"), sah("a12_turm.k_wand"));

export const KAPITEL_3 = [
  szene(
    "a10_mette",
    "mette",
    "mette",
    [
      [schritt("r10_start"), "k_huhn"],
      [schritt("r10_zeuge"), "k_zeuge"],
      [schritt("r10_stein"), "k_weg"],
    ],
    {
      k_huhn: k([tu("stein", "k_zeuge", "r10_auftakt"), sag("wer", "k_wer")]),
      k_wer: k([tu("stein", "k_zeuge", "r10_auftakt")]),
      k_zeuge: k([
        tu("hinrich", "k_weg", "r10_zeuge", "hinrich"),
        tu("tideke", "k_weg", "r10_zeuge", "tideke"),
        tu("beide", "k_weg", "r10_zeuge", "beide"),
      ]),
      k_weg: k([], { v: je("steinzeuge", "hinrich", "tideke", "beide") }),
    },
  ),
  szene(
    "a10_stein",
    "umgebung",
    "stein",
    [
      [schritt("r10_stein"), "k_dornen"],
      [schritt("r11_start"), "k_turm"],
    ],
    {
      k_dornen: k([sag("frei", "k_stein")], { v: je("steinzeuge", "hinrich", "tideke", "beide") }),
      k_stein: k([
        sag("links", "k_fuerst", nicht(sah("a10_stein.k_fuerst"))),
        sag("rechts", "k_abt", nicht(sah("a10_stein.k_abt"))),
        sag("oben", "k_kerbe", nicht(sah("a10_stein.k_kerbe"))),
        tu("linie", "k_blick", "r10_stein", "done", stein),
      ]),
      k_fuerst: k([zurueck("k_stein")]),
      k_abt: k([zurueck("k_stein")]),
      k_kerbe: k([zurueck("k_stein")]),
      k_blick: k([weiter("k_turm")], { v: je("steinzeuge", "hinrich", "tideke", "beide") }),
      k_turm: k([]),
    },
  ),

  szene(
    "a11_gesche",
    "gesche",
    "kate",
    [
      [schritt("r11_start"), "k_spaten"],
      [schritt("r11_weg"), "k_wahl"],
      [schritt("r11_turm"), "k_damm"],
    ],
    {
      k_spaten: k([tu("turm", "k_wahl", "r11_auftakt"), sag("kalb", "k_kalb")], {
        v: { sofort: ist("moor_mut", "sofort"), besonnen: ist("moor_mut", "besonnen") },
      }),
      k_kalb: k([tu("turm", "k_wahl", "r11_auftakt")]),
      k_wahl: k([
        tu("wort", "k_damm", "r11_weg", "wort"),
        tu("befohlen", "k_damm", "r11_weg", "befohlen", ist("geleitbrief", true)),
        tu("allein", "k_damm", "r11_weg", "allein"),
        sag("angst", "k_angst", nicht(sah("a11_gesche.k_angst"))),
      ]),
      k_angst: k([zurueck("k_wahl")]),
      k_damm: k([sag("pfahl", "k_pfahl_1", ist("gesche", "allein"))], {
        v: je("gesche", "wort", "befohlen", "allein"),
      }),
      // drei Pfähle, rein erzählt: Wer falsch tritt, wird nass und versucht es noch einmal
      k_pfahl_1: k([sag("moos", "k_pfahl_2"), sag("gerade", "k_nass_1")], { who: "umgebung" }),
      k_nass_1: k([zurueck("k_pfahl_1")], { who: "umgebung" }),
      k_pfahl_2: k([sag("schief", "k_pfahl_3"), sag("neu", "k_nass_2")], { who: "umgebung" }),
      k_nass_2: k([zurueck("k_pfahl_2")], { who: "umgebung" }),
      k_pfahl_3: k([], { who: "umgebung" }),
    },
  ),
  szene("a11_turm", "umgebung", "turm", [[schritt("r11_turm"), "k_tuer"]], {
    k_tuer: k([sag("hinein", "k_innen")], { v: je("gesche", "wort", "befohlen", "allein") }),
    k_innen: k([
      sag("stroh", "k_stroh", nicht(sah("a11_turm.k_stroh"))),
      sag("schiene", "k_schiene", nicht(sah("a11_turm.k_schiene"))),
      tu("buechse", "k_buechse", "r11_turm", "done", turm),
    ]),
    k_stroh: k([zurueck("k_innen")]),
    k_schiene: k([zurueck("k_innen")]),
    k_buechse: k([]),
  }),

  szene(
    "a12_turm",
    "umgebung",
    "turm",
    [
      [schritt("r12_start"), "k_leer"],
      [schritt("r12_brief"), "k_suche"],
      [schritt("r12_buechse"), "k_kommt"],
    ],
    {
      k_leer: k([tu("suchen", "k_suche", "r12_auftakt")]),
      k_suche: k([
        sag("stroh", "k_stroh", nicht(sah("a12_turm.k_stroh"))),
        sag("wand", "k_wand", nicht(sah("a12_turm.k_wand"))),
        sag("nische", "k_nische"),
      ]),
      k_stroh: k([zurueck("k_suche")]),
      k_wand: k([zurueck("k_suche")]),
      k_nische: k([
        tu("ziehen", "k_brief", "r12_brief", "done", nische),
        { ...zurueck("k_suche"), when: nicht(nische) },
      ]),
      k_brief: k([weiter("k_kommt")]),
      k_kommt: k([], { who: "gesche" }),
    },
  ),
  szene(
    "a12_kate",
    "clawes",
    "kate",
    [
      [schritt("r12_buechse"), "k_lager"],
      [schritt("r12_siegel"), "k_siegel"],
      [schritt("r13_start"), "k_alte"],
    ],
    {
      k_lager: k([sag("geschehen", "k_nacht")]),
      k_nacht: k([sag("karren", "k_karren")]),
      k_karren: k([tu("buechse", "k_siegel", "r12_buechse", "done", ist("botenbuechse", true))], {
        plus: je("verdacht", "oldenhorst", "wendhagen", "niemand"),
      }),
      k_siegel: k([
        tu("erbrochen", "k_folge", "r12_siegel", "erbrochen", ist("kanzleibrief", true)),
        tu("kloster", "k_folge", "r12_siegel", "kloster", ist("kanzleibrief", true)),
        tu("kanzlei", "k_folge", "r12_siegel", "kanzlei", ist("kanzleibrief", true)),
      ]),
      k_folge: k([weiter("k_inhalt")], { v: je("siegel", "erbrochen", "kloster", "kanzlei") }),
      k_inhalt: k([weiter("k_alte")], { who: "umgebung" }),
      k_alte: k([], { who: "gesche" }),
    },
  ),

  szene(
    "a13_mette",
    "mette",
    "mette",
    [
      [schritt("r13_start"), "k_mann"],
      [schritt("r13_anselm"), "k_kloster"],
      [schritt("r13_lade"), "k_wahl"],
      [schritt("r14_start"), "k_danach"],
    ],
    {
      k_mann: k([tu("tag", "k_bach", "r13_auftakt")]),
      k_bach: k([sag("lade", "k_lade")]),
      k_lade: k([sag("kloster", "k_kloster")]),
      k_kloster: k([]),
      k_wahl: k([
        tu("schluessel", "k_danach", "r13_lade", "schluessel"),
        tu("aufbrechen", "k_danach", "r13_lade", "aufbrechen"),
        sag("wort", "k_wort", nicht(sah("a13_mette.k_wort"))),
      ]),
      k_wort: k([zurueck("k_wahl")]),
      k_danach: k([], { v: je("lade_weg", "schluessel", "aufbrechen") }),
    },
  ),
  szene("a13_tor", "pfoertner", "tor", [[schritt("r13_anselm"), "k_weg"]], {
    k_weg: k([], { v: { kloster: ist("siegel", "kloster") } }),
  }),
  szene(
    "a13_anselm",
    "anselm",
    "kreuzgang",
    [
      [schritt("r13_anselm"), "k_sonne"],
      [schritt("r13_lade"), "k_gruss"],
    ],
    {
      k_sonne: k([sag("tag", "k_wachs")]),
      k_wachs: k([sag("bach", "k_steine")]),
      k_steine: k([tu("lade", "k_herd", "r13_anselm")]),
      k_herd: k([weiter("k_gruss")]),
      k_gruss: k([]),
    },
  ),

  szene(
    "a14_turm",
    "umgebung",
    "turm",
    [
      [schritt("r14_start"), "k_zwei"],
      [schritt("r14_lade"), "k_lade"],
      [schritt("r14_zuerst"), "k_urkunde"],
      [schritt("r15_start"), "k_eggert"],
    ],
    {
      k_zwei: k([tu("suchen", "k_herd", "r14_auftakt")]),
      k_herd: k([sag("heben", "k_treppe")]),
      k_treppe: k([weiter("k_lade")]),
      k_lade: k(
        [
          tu(
            "schluessel",
            "k_urkunde",
            "r14_lade_offen",
            "schluessel",
            ist("turmschluessel", true),
          ),
          tu(
            "aufgebrochen",
            "k_urkunde",
            "r14_lade_offen",
            "aufgebrochen",
            ist("lade_weg", "aufbrechen"),
          ),
        ],
        { v: je("lade_weg", "schluessel", "aufbrechen") },
      ),
      k_urkunde: k([sag("lesen", "k_linie")]),
      k_linie: k([sag("lesen", "k_garbe")]),
      k_garbe: k([sag("denken", "k_zuerst")]),
      k_zuerst: k([
        tu("fuerst", "k_folge", "r14_zuerst", "fuerst", da("grenzurkunde")),
        tu("beide", "k_folge", "r14_zuerst", "beide", da("grenzurkunde")),
        tu("tideke", "k_folge", "r14_zuerst", "tideke", da("grenzurkunde")),
      ]),
      k_folge: k([weiter("k_eggert")], { v: je("urkunde_zuerst", "fuerst", "beide", "tideke") }),
      k_eggert: k([]),
    },
  ),
];
