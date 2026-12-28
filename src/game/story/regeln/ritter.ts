/**
 * Rittergeschichte „Die strittige Mark“ (Fassung 2, Teil C): alle 24 Aufgaben, 74 gespeicherte Aktionen.
 *
 * Prüfklassen nach Architektur Fassung 3 und den Festlegungen vom 27.12.2026:
 *   strong  Annahme der Geschichte, jede Entscheidung, jede Übergabe eines gespeicherten Gegenstands und der Abschluss
 *           (r24_brief prüft den Baubrief und die drei Fakten aus Aufgabe 23).
 *   weak    Auftakte ab Aufgabe 2, Besuche, Untersuchungen, Funde und jedes bloße Vorlegen (r16_haelften, r20_siegel_abt,
 *           r23_*). Belegt ist nur, dass der Schritt offen ist. r14_lade_offen ist strong mit Schlüssel, weak ohne.
 *   medium  kommt nicht vor: Keine Handlung dieser Geschichte hängt für ihre Erfüllung an der Kartenuhr.
 * An keiner Aktion hängt Geld, Rang, Wachstum oder ein anderer Vorteil.
 */
import { defineStory, type FactsOf, type Outcome } from "../rules";

const flag = { kind: "flag" } as const;
const item = { kind: "item" } as const;
const wahl = <const V extends readonly [string, ...string[]]>(...values: V) =>
  ({ kind: "choice", values }) as const;

const FAKTEN = {
  // Entscheidungen
  haltung: wahl("recht", "frieden", "dienst"),
  zehnt_eggert: wahl("aufschub", "eintreiben", "buergschaft"),
  ton_tideke: wahl("foermlich", "herzlich", "fordernd"),
  wegzeichen: wahl("gerichtet", "liegt"),
  kraemer: wahl("busse", "zeuge"),
  verdacht: wahl("oldenhorst", "wendhagen", "niemand"),
  moor_mut: wahl("sofort", "besonnen"),
  hilfe: wahl("vieh", "heu", "gemeinsam"),
  mass: wahl("offen", "verschwiegen"),
  steinzeuge: wahl("hinrich", "tideke", "beide"),
  gesche: wahl("wort", "befohlen", "allein"),
  siegel: wahl("erbrochen", "kloster", "kanzlei"),
  lade_weg: wahl("schluessel", "aufbrechen"),
  urkunde_zuerst: wahl("fuerst", "beide", "tideke"),
  abgabe: wahl("zurueck", "verrechnet"),
  tideke_weg: wahl("recht", "nutzen"),
  furt: wahl("alt", "neu"),
  rute_hut: wahl("ritter", "mette", "beide"),
  spruch: wahl("busse", "gnade"),
  friede_wort: wahl("ritter", "alte"),
  wappen: wahl("stein", "turm", "furt", "rute"),
  sitz_lage: wahl("dorf", "feld", "strasse"),
  gesche_ende: wahl("kate", "haus"),
  // selbsttätige Vermerke
  kloster_bekannt: flag,
  altbett_gesehen: flag,
  kerbe_turm: flag,
  rute_gesehen: flag,
  vergleich_bekannt: flag,
  haelften_gefuegt: flag,
  abt_gesiegelt: flag,
  marke_hinrich: flag,
  marke_tideke: flag,
  abt_willigt: flag,
  // Gegenstände
  geleitbrief: item,
  kerbholz: item,
  radnagel: item,
  messruten: item,
  botenbuechse: item,
  kanzleibrief: item,
  turmschluessel: item,
  grenzurkunde: item,
  turmrute: item,
  spruchbrief: item,
  /** Entsteht beim Auftakt von Aufgabe 23, ungezeichnet. Fertig ist er erst mit den drei Fakten marke_… und abt_willigt. */
  baubrief: item,
} as const;
export type RitterFacts = FactsOf<typeof FAKTEN>;
type F = RitterFacts;

type Mehr = Omit<Partial<Outcome<F>>, "check" | "next">;
/** Setzt nur, was noch nicht vorliegt: `absent` folgt aus `set`. */
const ausgang = <const S extends string>(check: "strong" | "weak", next: S, m: Mehr = {}) => ({
  check,
  next,
  ...m,
  ...(m.set ? { absent: Object.keys(m.set) as (keyof F & string)[] } : {}),
});
/** Aktion ohne Wahl. */
const tut = <const S extends string>(check: "strong" | "weak", next: S, m: Mehr = {}) => ({
  outcomes: { done: ausgang(check, next, m) },
});
/** Schwache erste Aktion einer Aufgabe; nur sie unterliegt dem Kartentag. */
const auftakt = <const S extends string>(next: S, m: Mehr = {}) => ({
  startsTask: true as const,
  ...tut("weak", next, m),
});
/** Entscheidung: Jeder Ausgang führt zum selben Schritt, nie verlangt einer einen bestimmten früheren. */
const entscheid = <const S extends string, K extends keyof F & string>(
  key: K,
  next: S,
  m: Mehr = {},
) => ({
  outcomes: Object.fromEntries(
    (FAKTEN[key] as unknown as { values: readonly string[] }).values.map((v) => [
      v,
      ausgang("strong", next, { ...m, set: { ...m.set, [key]: v } as Partial<F> }),
    ]),
  ),
});

export const RITTER = defineStory(
  "r01_start",
  "r01_hof",
  "r02_start",
  "r02_kerbholz",
  "r02_entscheid",
  "r03_start",
  "r03_gruss",
  "r03_kloster",
  "r04_start",
  "r04_fund",
  "r04_entscheid",
  "r05_start",
  "r05_nagel",
  "r05_urteil",
  "r06_start",
  "r06_abelke",
  "r06_furt",
  "r06_meldung",
  "r07_start",
  "r07_spuren",
  "r07_entscheid",
  "r08_start",
  "r08_hilfe",
  "r08_getan",
  "r09_start",
  "r09_ruten",
  "r09_befund",
  "r09_entscheid",
  "r10_start",
  "r10_zeuge",
  "r10_stein",
  "r11_start",
  "r11_weg",
  "r11_turm",
  "r12_start",
  "r12_brief",
  "r12_buechse",
  "r12_siegel",
  "r13_start",
  "r13_anselm",
  "r13_lade",
  "r14_start",
  "r14_lade",
  "r14_zuerst",
  "r15_start",
  "r15_entscheid",
  "r16_start",
  "r16_weg",
  "r16_kerbholz",
  "r16_haelften",
  "r17_start",
  "r17_altbett",
  "r17_furt",
  "r18_start",
  "r18_rute",
  "r18_messen",
  "r19_start",
  "r19_spruch",
  "r20_start",
  "r20_siegel",
  "r20_verlesen",
  "r21_start",
  "r21_schild",
  "r21_wappen",
  "r22_start",
  "r22_lage",
  "r22_gemeinde",
  "r23_start",
  "r23_marken",
  "r24_start",
  "r24_gesche",
  "r24_brief",
)({
  story: "ritter",
  version: 1,
  access: "knight",
  pace: "one_task_per_realm_day",
  first: "r01_start",
  outside: [],
  facts: FAKTEN,
  steps: {
    // ---- Kapitel I: Der neue Ritter
    r01_start: {
      task: "a01",
      actions: { r01_annahme: { startsTask: true, ...tut("strong", "r01_hof") } },
    },
    r01_hof: {
      task: "a01",
      actions: {
        r01_audienz: entscheid("haltung", "r02_start", {
          set: { geleitbrief: true },
          event: "brief_des_fuersten",
        }),
      },
    },

    r02_start: { task: "a02", actions: { r02_auftakt: auftakt("r02_kerbholz") } },
    r02_kerbholz: {
      task: "a02",
      actions: { r02_kerbholz: tut("weak", "r02_entscheid", { set: { kerbholz: true } }) },
    },
    r02_entscheid: {
      task: "a02",
      actions: { r02_entscheid: entscheid("zehnt_eggert", "r03_start") },
    },

    r03_start: {
      task: "a03",
      actions: { r03_auftakt: auftakt("r03_gruss", { requires: { geleitbrief: true } }) },
    },
    r03_gruss: { task: "a03", actions: { r03_gruss: entscheid("ton_tideke", "r03_kloster") } },
    r03_kloster: {
      task: "a03",
      actions: { r03_kloster: tut("weak", "r04_start", { set: { kloster_bekannt: true } }) },
    },

    r04_start: { task: "a04", actions: { r04_auftakt: auftakt("r04_fund") } },
    r04_fund: {
      task: "a04",
      actions: { r04_fund: tut("weak", "r04_entscheid", { set: { radnagel: true } }) },
    },
    r04_entscheid: {
      task: "a04",
      actions: { r04_entscheid: entscheid("wegzeichen", "r05_start") },
    },

    // ---- Kapitel II: Unruhe in der Mark
    r05_start: { task: "a05", actions: { r05_auftakt: auftakt("r05_nagel") } },
    r05_nagel: {
      task: "a05",
      actions: {
        r05_vorlegen: tut("strong", "r05_urteil", {
          requires: { radnagel: true },
          drop: ["radnagel"],
        }),
      },
    },
    r05_urteil: { task: "a05", actions: { r05_urteilen: entscheid("kraemer", "r06_start") } },

    r06_start: { task: "a06", actions: { r06_auftakt: auftakt("r06_abelke") } },
    r06_abelke: { task: "a06", actions: { r06_abelke: tut("weak", "r06_furt") } },
    r06_furt: { task: "a06", actions: { r06_furt: tut("weak", "r06_meldung") } },
    r06_meldung: { task: "a06", actions: { r06_meldung: entscheid("verdacht", "r07_start") } },

    r07_start: { task: "a07", actions: { r07_auftakt: auftakt("r07_spuren") } },
    r07_spuren: { task: "a07", actions: { r07_spuren: tut("weak", "r07_entscheid") } },
    r07_entscheid: { task: "a07", actions: { r07_entscheid: entscheid("moor_mut", "r08_start") } },

    r08_start: { task: "a08", actions: { r08_auftakt: auftakt("r08_hilfe") } },
    r08_hilfe: {
      task: "a08",
      actions: { r08_hilfe: entscheid("hilfe", "r08_getan", { set: { altbett_gesehen: true } }) },
    },
    r08_getan: { task: "a08", actions: { r08_getan: tut("weak", "r09_start") } },

    r09_start: { task: "a09", actions: { r09_auftakt: auftakt("r09_ruten") } },
    r09_ruten: {
      task: "a09",
      actions: { r09_ruten: tut("weak", "r09_befund", { set: { messruten: true } }) },
    },
    r09_befund: { task: "a09", actions: { r09_befund: tut("weak", "r09_entscheid") } },
    r09_entscheid: {
      task: "a09",
      actions: {
        r09_entscheid: entscheid("mass", "r10_start", {
          requires: { messruten: true },
          drop: ["messruten"],
        }),
      },
    },

    // ---- Kapitel III: Das Geheimnis des Grenzbriefs
    r10_start: { task: "a10", actions: { r10_auftakt: auftakt("r10_zeuge") } },
    r10_zeuge: { task: "a10", actions: { r10_zeuge: entscheid("steinzeuge", "r10_stein") } },
    r10_stein: {
      task: "a10",
      actions: { r10_stein: tut("weak", "r11_start", { set: { kerbe_turm: true } }) },
    },

    r11_start: { task: "a11", actions: { r11_auftakt: auftakt("r11_weg") } },
    r11_weg: {
      task: "a11",
      actions: {
        r11_weg: {
          outcomes: {
            wort: ausgang("strong", "r11_turm", { set: { gesche: "wort" } }),
            befohlen: ausgang("strong", "r11_turm", {
              requires: { geleitbrief: true },
              set: { gesche: "befohlen" },
            }),
            allein: ausgang("strong", "r11_turm", { set: { gesche: "allein" } }),
          },
        },
      },
    },
    r11_turm: {
      task: "a11",
      actions: {
        r11_turm: tut("weak", "r12_start", { set: { botenbuechse: true, rute_gesehen: true } }),
      },
    },

    r12_start: { task: "a12", actions: { r12_auftakt: auftakt("r12_brief") } },
    r12_brief: {
      task: "a12",
      actions: { r12_brief: tut("weak", "r12_buechse", { set: { kanzleibrief: true } }) },
    },
    r12_buechse: {
      task: "a12",
      actions: {
        r12_buechse: tut("strong", "r12_siegel", {
          requires: { botenbuechse: true },
          drop: ["botenbuechse"],
        }),
      },
    },
    r12_siegel: {
      task: "a12",
      actions: {
        r12_siegel: entscheid("siegel", "r13_start", {
          requires: { kanzleibrief: true },
          drop: ["kanzleibrief"],
          set: { vergleich_bekannt: true },
        }),
      },
    },

    r13_start: { task: "a13", actions: { r13_auftakt: auftakt("r13_anselm") } },
    r13_anselm: { task: "a13", actions: { r13_anselm: tut("weak", "r13_lade") } },
    r13_lade: {
      task: "a13",
      actions: {
        r13_lade: {
          outcomes: {
            schluessel: ausgang("strong", "r14_start", {
              set: { lade_weg: "schluessel", turmschluessel: true },
            }),
            aufbrechen: ausgang("strong", "r14_start", { set: { lade_weg: "aufbrechen" } }),
          },
        },
      },
    },

    r14_start: { task: "a14", actions: { r14_auftakt: auftakt("r14_lade") } },
    r14_lade: {
      task: "a14",
      actions: {
        r14_lade_offen: {
          outcomes: {
            schluessel: ausgang("strong", "r14_zuerst", {
              requires: { turmschluessel: true },
              drop: ["turmschluessel"],
              set: { grenzurkunde: true },
              event: "grenzbrief_gefunden",
            }),
            aufgebrochen: ausgang("weak", "r14_zuerst", {
              requires: { lade_weg: "aufbrechen" },
              set: { grenzurkunde: true },
              event: "grenzbrief_gefunden",
            }),
          },
        },
      },
    },
    r14_zuerst: {
      task: "a14",
      actions: {
        r14_zuerst: entscheid("urkunde_zuerst", "r15_start", { requires: { grenzurkunde: true } }),
      },
    },

    // ---- Kapitel IV: Recht und Ausgleich
    r15_start: { task: "a15", actions: { r15_auftakt: auftakt("r15_entscheid") } },
    r15_entscheid: {
      task: "a15",
      actions: {
        r15_entscheid: entscheid("abgabe", "r16_start", { requires: { grenzurkunde: true } }),
      },
    },

    r16_start: { task: "a16", actions: { r16_auftakt: auftakt("r16_weg") } },
    r16_weg: { task: "a16", actions: { r16_weg: entscheid("tideke_weg", "r16_kerbholz") } },
    r16_kerbholz: {
      task: "a16",
      actions: {
        r16_kerbholz: tut("strong", "r16_haelften", {
          requires: { kerbholz: true },
          drop: ["kerbholz"],
        }),
      },
    },
    r16_haelften: {
      task: "a16",
      actions: {
        r16_haelften: tut("weak", "r17_start", {
          requires: { grenzurkunde: true },
          set: { haelften_gefuegt: true },
        }),
      },
    },

    r17_start: { task: "a17", actions: { r17_auftakt: auftakt("r17_altbett") } },
    r17_altbett: { task: "a17", actions: { r17_altbett: tut("weak", "r17_furt") } },
    r17_furt: {
      task: "a17",
      actions: { r17_furt: entscheid("furt", "r18_start", { event: "furt_bestimmt" }) },
    },

    r18_start: { task: "a18", actions: { r18_auftakt: auftakt("r18_rute") } },
    r18_rute: {
      task: "a18",
      actions: { r18_rute: tut("weak", "r18_messen", { set: { turmrute: true } }) },
    },
    r18_messen: {
      task: "a18",
      actions: {
        r18_messen: {
          outcomes: {
            // Hütet sie der Ritter, bleibt sie bei ihm; sonst gibt er sie aus der Hand.
            ritter: ausgang("strong", "r19_start", {
              requires: { turmrute: true },
              set: { rute_hut: "ritter" },
            }),
            mette: ausgang("strong", "r19_start", {
              requires: { turmrute: true },
              drop: ["turmrute"],
              set: { rute_hut: "mette" },
            }),
            beide: ausgang("strong", "r19_start", {
              requires: { turmrute: true },
              drop: ["turmrute"],
              set: { rute_hut: "beide" },
            }),
          },
        },
      },
    },

    r19_start: { task: "a19", actions: { r19_auftakt: auftakt("r19_spruch") } },
    r19_spruch: {
      task: "a19",
      actions: {
        r19_spruch: entscheid("spruch", "r20_start", {
          requires: { grenzurkunde: true },
          drop: ["grenzurkunde"],
          set: { spruchbrief: true },
          event: "spruch_des_fuersten",
        }),
      },
    },

    // ---- Kapitel V: Frieden und Rittersitz
    r20_start: { task: "a20", actions: { r20_auftakt: auftakt("r20_siegel") } },
    r20_siegel: {
      task: "a20",
      actions: {
        r20_siegel_abt: tut("weak", "r20_verlesen", {
          requires: { spruchbrief: true },
          set: { abt_gesiegelt: true },
        }),
      },
    },
    r20_verlesen: {
      task: "a20",
      actions: {
        r20_verlesen: entscheid("friede_wort", "r21_start", {
          requires: { spruchbrief: true, abt_gesiegelt: true },
          drop: ["spruchbrief"],
          event: "friede_an_der_furt",
        }),
      },
    },

    r21_start: { task: "a21", actions: { r21_auftakt: auftakt("r21_schild") } },
    r21_schild: { task: "a21", actions: { r21_schild: tut("weak", "r21_wappen") } },
    r21_wappen: { task: "a21", actions: { r21_wappen: entscheid("wappen", "r22_start") } },

    r22_start: { task: "a22", actions: { r22_auftakt: auftakt("r22_lage") } },
    r22_lage: { task: "a22", actions: { r22_lage: entscheid("sitz_lage", "r22_gemeinde") } },
    r22_gemeinde: { task: "a22", actions: { r22_gemeinde: tut("weak", "r23_start") } },

    r23_start: {
      task: "a23",
      actions: { r23_auftakt: auftakt("r23_marken", { set: { baubrief: true } }) },
    },
    r23_marken: {
      task: "a23",
      actions: {
        r23_hinrich: tut("weak", "stay", {
          requires: { baubrief: true },
          set: { marke_hinrich: true },
        }),
        r23_tideke: tut("weak", "stay", {
          requires: { baubrief: true },
          set: { marke_tideke: true },
        }),
        r23_abt: tut("weak", "stay", { requires: { baubrief: true }, set: { abt_willigt: true } }),
      },
      complete: {
        when: { marke_hinrich: true, marke_tideke: true, abt_willigt: true },
        event: "mark_willigt_ein",
        next: "r24_start",
      },
    },

    r24_start: { task: "a24", actions: { r24_auftakt: auftakt("r24_gesche") } },
    r24_gesche: { task: "a24", actions: { r24_gesche: entscheid("gesche_ende", "r24_brief") } },
    r24_brief: {
      task: "a24",
      actions: {
        r24_brief: tut("strong", "end", {
          requires: { baubrief: true, marke_hinrich: true, marke_tideke: true, abt_willigt: true },
          event: "recht_zum_rittersitz",
        }),
      },
    },
  },
});
