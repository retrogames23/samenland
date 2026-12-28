/** Was die Leute der Mark sagen, wenn gerade keine Aufgabe bei ihnen liegt. Speichert und bewirkt nichts. */
import { da, ist, k, szene, type C } from "../bau";

/** Die jüngste zutreffende Zeit steht zuerst; der neutrale Text gilt davor. */
const zeiten = (...z: [string, C][]) => Object.fromEntries(z);
const friede: [string, C] = ["friede", da("friede_wort")];
const einer = (id: string, figur: string, ort: string, ab: C, v: Record<string, C>) =>
  szene(id, figur, ort, [[ab, "k_wort"]], { k_wort: k([], { v }) });

export const ALLTAG = [
  einer(
    "z_hinrich",
    "hinrich",
    "oldenhorst",
    da("zehnt_eggert"),
    zeiten(
      friede,
      ["urkunde", da("urkunde_zuerst")],
      ["verdacht", ist("verdacht", "oldenhorst")],
      ["flut", da("hilfe")],
    ),
  ),
  einer("z_abelke", "abelke", "oldenhorst", da("verdacht"), zeiten(friede, ["flut", da("hilfe")])),
  einer(
    "z_eggert",
    "eggert",
    "eggert",
    da("zehnt_eggert"),
    zeiten(friede, ["abgabe", da("abgabe")]),
  ),
  einer(
    "z_mette",
    "mette",
    "mette",
    da("steinzeuge"),
    zeiten(friede, ["rute", ist("rute_hut", "mette")], ["lade", da("lade_weg")]),
  ),
  einer(
    "z_tideke",
    "tideke",
    "wendhagen",
    da("ton_tideke"),
    zeiten(
      friede,
      ["furt", da("furt")],
      ["verdacht", ist("verdacht", "wendhagen")],
      ["flut", da("hilfe")],
    ),
  ),
  einer(
    "z_stegknecht",
    "stegknecht",
    "furt",
    da("ton_tideke"),
    zeiten(friede, ["bote", da("vergleich_bekannt")]),
  ),
  einer(
    "z_gesche",
    "gesche",
    "kate",
    da("gesche"),
    zeiten(["ende", da("gesche_ende")], friede, ["bote", da("vergleich_bekannt")]),
  ),
  einer("z_pfoertner", "pfoertner", "tor", da("kloster_bekannt"), zeiten(friede)),
  einer(
    "z_kellner",
    "kellner",
    "abtshaus",
    da("kloster_bekannt"),
    zeiten(friede, ["haelften", da("haelften_gefuegt")]),
  ),
  einer(
    "z_anselm",
    "anselm",
    "kreuzgang",
    da("lade_weg"),
    zeiten(friede, ["urkunde", da("urkunde_zuerst")]),
  ),
];
