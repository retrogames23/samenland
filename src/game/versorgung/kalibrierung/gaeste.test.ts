/**
 * FT3-3 AP2 – Wirkung der Begegnungsgäste auf die Versorgung, an wachsenden Dörfern der Simulation gemessen.
 *
 * Die Simulation des Spiels rechnet ein Dorf Tag für Tag (Käufe nach Spielerprofil). An jedem Tagesende läuft hier
 * derselbe Versorgungstag wie in versorgungstag.ts, in mehreren Ketten nebeneinander:
 *   ohne        – ohne Gästeverbrauch (wie die FT3-2-Kalibrierung)
 *   nie         – mit Gästen; der Schulze antwortet nie (der erste Besucher wartet dauerhaft)
 *   freundlich  – mit Gästen; Antwort bei jedem Login des Profils (loginEvery), freundlich (Waise: Pflegefamilie)
 *   abweisend   – mit Gästen; Antwort bei jedem Login, abweisend
 * jeweils mit dem Anfangsbestand E9 für Bewohner und Waisen (std) und zusätzlich mit den Gästen des ersten Tages (mitG).
 * Die Gastfolge entsteht aus encounters.ts (pendingEncounter, guestNow) – keine angenommene Häufigkeit; angenommen ist
 * allein, WANN geantwortet wird (beim Login des Profils) und WIE. Die Versorgung wirkt nicht auf das Wachstum zurück.
 *
 * In der normalen Suite läuft nur die Rauchprobe. Die Messläufe schreiben nach docs/ft3-3/:
 *   GAESTE_LAUF=365 [GAESTE_TEIL=0/2] npx vitest run src/game/versorgung/kalibrierung/gaeste.test.ts
 *   GAESTE_LAUF=730 …
 *   GAESTE_LAUF=fest …   (stationäre Gegenprobe wie FT3-2: der Zustand beim Erreichen von 10/25/50/100/200 Bewohnern, 365 Tage
 *                         festgehalten, mit Jahreszeit und Gästen des jeweiligen Tages; Anfangsbestand E9 des Monats)
 */
import { describe, it, expect, vi } from "vitest";
import { appendFileSync, existsSync, writeFileSync } from "node:fs";
import { anfangsbestand, gaesteAm, tageseingabe, waisenAm, tagesanfang, TAG_MS } from "../versorgungstag";
import { dorftag, pruefeErhaltung, esserZahl, leererBestand, WAREN, type Bestand, type Eingabe, type Person } from "../dorftag";
import { parameterSatz } from "../parameter";
import { pendingEncounter, type Decision } from "../../encounters";
import type { Seed } from "../../world";

const P = parameterSatz();
const VERHALTEN = ["nie", "freundlich", "abweisend"] as const;
type Verhalten = (typeof VERHALTEN)[number];
const GROESSEN = [[0, 17, "≈10"], [18, 37, "≈25"], [38, 75, "≈50"], [76, 150, "≈100"], [151, 300, "≈200"], [301, 1e9, ">300"]] as const;
const klasse = (n: number) => GROESSEN.findIndex(([a, b]) => n >= a && n <= b);

type Kette = {
  bestand: Bestand; mangeltage: number; ungedeckt: number; bedarf: number; ersterMangel: number; letzterMangel: number; mangelNach180: number; mangelJahr2: number;
  verbraucht: Record<string, number>; verdorben: number; getreide: Record<number, number>; minGetreideNach180: number;
};
const neueKette = (bestand: Bestand): Kette => ({ bestand, mangeltage: 0, ungedeckt: 0, bedarf: 0, ersterMangel: 0, letzterMangel: 0, mangelNach180: 0, mangelJahr2: 0,
  verbraucht: Object.fromEntries(WAREN.map((w) => [w, 0])), verdorben: 0, getreide: {}, minGetreideNach180: Infinity });
type Gastzahlen = { tage: number; personen: number; max: number; waisentage: number; jeKlasse: { tage: number; gaeste: number; bewohner: number; gasttage: number }[] };
type Lauf = {
  login: number; c0: number; dec: Record<Verhalten, Decision[]>; gast: Record<Verhalten, Gastzahlen>; ketten: Record<string, Kette> | null; start: Record<string, number>;
  bewohner: Record<number, number>;
  /** stationäre Gegenprobe (wie FT3-2): der Dorfzustand beim Erreichen einer Größe, 365 Tage festgehalten */
  fest: { ziel: number; tag0: number; monat: number; bewohner: Person[]; basis: Eingabe; schritte: number; gast: Record<Verhalten, number>; gasttage: Record<Verhalten, number>; ketten: Record<string, Kette> }[];
};
const FEST_GROESSEN = [10, 25, 50, 100, 200];
let lauf: Lauf | null = null;

function schritt(k: Kette, basis: Eingabe, bewohner: Person[], waisen: number, gaeste: number, day: number) {
  const personen: Person[] = [...bewohner];
  for (let i = 0; i < waisen; i++) personen.push({ rolle: "waise" });
  for (let i = 0; i < gaeste; i++) personen.push({ rolle: "gast" });
  const e: Eingabe = { ...basis, personen, bestand: k.bestand };
  const r = dorftag(e, P);
  pruefeErhaltung(e.bestand, r);
  k.bestand = r.bestand; k.bedarf += r.bedarf; k.ungedeckt += r.ungedeckt;
  if (r.ungedeckt > 0) { k.mangeltage++; if (!k.ersterMangel) k.ersterMangel = day; k.letzterMangel = day; if (day > 180) k.mangelNach180++; if (day > 365) k.mangelJahr2++; }
  for (const w of WAREN) { k.verbraucht[w]! += r.verbraucht[w]; k.verdorben += r.verdorben[w]; }
  if (day === 30 || day === 90 || day === 180 || day === 365 || day === 730) k.getreide[day] = r.bestand.getreide;
  if (day > 180) k.minGetreideNach180 = Math.min(k.minGetreideNach180, r.bestand.getreide);
}

vi.mock("../../simulation/versorgung-probe", () => ({
  versorgungsprobe: (s: Seed, seeds: Seed[], _now: number, day: number) => {
    const L = lauf!;
    const { eingabe, von, bis } = tageseingabe({ dorf: s, welt: seeds, tag: day, bestand: leererBestand() });
    const bewohner = eingabe.personen.filter((p) => p.rolle === "buerger" || p.rolle === "gesinde");
    const n: Record<Verhalten, { gaeste: number; waisen: number }> = { nie: { gaeste: 0, waisen: 0 }, freundlich: { gaeste: 0, waisen: 0 }, abweisend: { gaeste: 0, waisen: 0 } };
    for (const v of VERHALTEN) {
      const d: Seed = { ...s, decisions: L.dec[v] };
      n[v] = { gaeste: gaesteAm(d, von, bis).reduce((a, b) => a + b.personen, 0), waisen: waisenAm(L.dec[v], von, bis) };
      const g = L.gast[v], kl = g.jeKlasse[klasse(bewohner.length)]!;
      if (n[v].gaeste) { g.tage++; kl.gasttage++; } g.personen += n[v].gaeste; g.max = Math.max(g.max, n[v].gaeste); g.waisentage += n[v].waisen;
      kl.tage++; kl.gaeste += n[v].gaeste; kl.bewohner += bewohner.length;
    }
    if (!L.ketten) {                                                               // erster Versorgungstag: Anfangsbestand E9 nach Gründungsmonat
      const monat = new Date(L.c0).getUTCMonth(), esser = esserZahl(bewohner).esser;
      L.ketten = { ohne: neueKette(anfangsbestand(esser, monat)) }; L.start = { esser, std: anfangsbestand(esser, monat).getreide };
      for (const v of VERHALTEN) {
        L.ketten[`${v}/std`] = neueKette(anfangsbestand(esser + n[v].waisen, monat));
        L.ketten[`${v}/mitG`] = neueKette(anfangsbestand(esser + n[v].waisen + n[v].gaeste, monat));
        L.start[`${v}/mitG`] = anfangsbestand(esser + n[v].waisen + n[v].gaeste, monat).getreide; L.start[`gaeste1/${v}`] = n[v].gaeste;
      }
    }
    schritt(L.ketten["ohne"]!, eingabe, bewohner, 0, 0, day);
    for (const v of VERHALTEN) for (const a of ["std", "mitG"]) schritt(L.ketten[`${v}/${a}`]!, eingabe, bewohner, n[v].waisen, n[v].gaeste, day);
    if (day === 1 || day === 30 || day === 90 || day === 180 || day === 365 || day === 730) L.bewohner[day] = bewohner.length;
    // stationäre Gegenprobe: beim ersten Erreichen jeder Zielgröße den Zustand festhalten (Felder ohne Hochwasser) …
    for (const ziel of FEST_GROESSEN) if (bewohner.length >= ziel && !L.fest.some((f) => f.ziel === ziel)) {
      const monat = new Date(bis).getUTCMonth(), start = anfangsbestand(esserZahl(bewohner).esser, monat);
      L.fest.push({ ziel, tag0: day, monat, bewohner, basis: { ...eingabe, felder: eingabe.felder.map((f) => ({ ...f, betroffen: 0 })) }, schritte: 0,
        gast: { nie: 0, freundlich: 0, abweisend: 0 }, gasttage: { nie: 0, freundlich: 0, abweisend: 0 },
        ketten: Object.fromEntries(["ohne", ...VERHALTEN].map((v) => [v, neueKette({ ...start })])) });
    }
    // … und 365 Tage mit der Jahreszeit und den Gästen des jeweiligen Tages rechnen
    for (const f of L.fest) if (f.schritte < 365) {
      f.schritte++;
      const heute = { ...f.basis, saison: eingabe.saison };
      schritt(f.ketten["ohne"]!, heute, f.bewohner, 0, 0, f.schritte);
      for (const v of VERHALTEN) { schritt(f.ketten[v]!, heute, f.bewohner, 0, n[v].gaeste, f.schritte); f.gast[v] += n[v].gaeste; if (n[v].gaeste) f.gasttage[v]++; }
    }
    // Login des Profils am Tagesende: offene Begegnung beantworten (zählt ab dem nächsten Tag)
    if (day % L.login === 0) for (const v of ["freundlich", "abweisend"] as const) {
      const offen = pendingEncounter({ ...s, decisions: L.dec[v] }, L.dec[v], bis);
      if (offen) L.dec[v] = [...L.dec[v], { event: offen, choice: offen === "wedding" ? "feast" : v === "abweisend" ? "pass" : offen === "orphan" ? "adopt" : "welcome", at: bis, cost: 0 }];
    }
    void tagesanfang; void TAG_MS;
    return { day };
  },
}));

const SZENARIEN: [string, string, string][] = [
  ["regelmaessig", "farm", "grain"], ["regelmaessig", "craft", "workshop"], ["regelmaessig", "trade", "gateway"], ["regelmaessig", "trade", "gateway-river"],
  ["regelmaessig", "craft", "workshop-tight"], ["regelmaessig", "farm", "grain-trap"], ["sparsam", "farm", "grain"], ["sparsam", "craft", "workshop"],
  ["sparsam", "trade", "gateway-river"], ["optimierer", "farm", "grain"], ["optimierer", "trade", "gateway"], ["optimierer", "trade", "gateway-river"],
  ["gelegenheit", "craft", "workshop"], ["gelegenheit", "farm", "grain-free"],
];
const KOPF = ["profil", "satzung", "standort", "startmonat", "tage", "verhalten", "anfang", "bewohner_tag1", "bewohner_tag30", "bewohner_tag90", "bewohner_tag365", "bewohner_ende",
  "gasttage", "gastmahlzeiten", "gaeste_max", "gaeste_mittel", "waisentage", "anfang_garben", "bedarf_mahlzeiten", "gastanteil_bedarf_pct", "mangeltage", "ungedeckt_mahlzeiten",
  "erster_mangel_tag", "letzter_mangel_tag", "mangeltage_nach_180", "mangeltage_jahr2", "verbrauch_getreide_garben", "verbrauch_brot", "verbrauch_fisch", "verbrauch_wild", "verbrauch_kaese",
  "verdorben", "getreide_tag30", "getreide_tag90", "getreide_tag180", "getreide_tag365", "getreide_ende", "min_getreide_nach_180"].join(";");
const KOPF_FEST = "profil;satzung;standort;startmonat;zielgroesse;bewohner;festgehalten_am_tag;monat_des_zustands;tage;verhalten;gasttage;gastmahlzeiten;bedarf_mahlzeiten;gastanteil_bedarf_pct;mangeltage;ungedeckt_mahlzeiten;ungedeckt_pct;erster_mangel_tag;letzter_mangel_tag;getreide_ende";
const KOPF_KLASSE = "profil;satzung;standort;startmonat;tage;verhalten;groesse;dorftage;gasttage;gastmahlzeiten;bewohnermahlzeiten;gastanteil_pct";

async function rechne(profil: string, satzung: string, ort: string, monat: number, tage: number) {
  const { simulate } = await import("../../simulation/engine");
  const { PROFILES } = await import("../../simulation/profiles");
  const p = PROFILES[profil as keyof typeof PROFILES]!, start = new Date(Date.UTC(2027, monat, 4)).toISOString();
  const leer = (): Gastzahlen => ({ tage: 0, personen: 0, max: 0, waisentage: 0, jeKlasse: GROESSEN.map(() => ({ tage: 0, gaeste: 0, bewohner: 0, gasttage: 0 })) });
  lauf = { login: p.loginEvery, c0: Date.parse(start), dec: { nie: [], freundlich: [], abweisend: [] }, gast: { nie: leer(), freundlich: leer(), abweisend: leer() }, ketten: null, start: {}, bewohner: {}, fest: [] };
  simulate({ profile: p, charter: satzung as never, location: ort, days: tage, start, neighbourDistance: 40, versorgungAt: Array.from({ length: tage }, (_, i) => i + 1) });
  const L = lauf, h = (x: number) => (x / 100).toFixed(0), zeilen: string[] = [], klassen: string[] = [];
  const kopf = [profil, satzung, ort, monat + 1, tage];
  for (const [name, k] of Object.entries(L.ketten!)) {
    const [v, a] = name === "ohne" ? ["ohne", "std"] : name.split("/") as [Verhalten, string], g = v === "ohne" ? null : L.gast[v as Verhalten];
    zeilen.push([...kopf, v, a, L.bewohner[1], L.bewohner[30] ?? "", L.bewohner[90] ?? "", L.bewohner[365] ?? "", L.bewohner[tage] ?? "",
      g?.tage ?? 0, g?.personen ?? 0, g?.max ?? 0, g ? (g.personen / tage).toFixed(2) : 0, g?.waisentage ?? 0,
      h(name === "ohne" ? L.start["std"]! : a === "mitG" ? L.start[`${v}/mitG`]! : L.start["std"]!), h(k.bedarf), g ? (100 * g.personen * 100 / k.bedarf).toFixed(2) : 0,
      k.mangeltage, h(k.ungedeckt), k.ersterMangel || "", k.letzterMangel || "", k.mangelNach180, k.mangelJahr2,
      h(k.verbraucht["getreide"]!), h(k.verbraucht["brot"]!), h(k.verbraucht["fisch"]!), h(k.verbraucht["wild"]!), h(k.verbraucht["kaese"]!), h(k.verdorben),
      h(k.getreide[30] ?? 0), h(k.getreide[90] ?? 0), h(k.getreide[180] ?? 0), h(k.getreide[365] ?? 0), h(k.bestand.getreide), h(k.minGetreideNach180 === Infinity ? 0 : k.minGetreideNach180)].join(";"));
  }
  for (const v of VERHALTEN) L.gast[v].jeKlasse.forEach((c, i) => { if (c.tage) klassen.push([...kopf, v, GROESSEN[i]![2], c.tage, c.gasttage, c.gaeste, c.bewohner, (100 * c.gaeste / (c.gaeste + c.bewohner)).toFixed(2)].join(";")); });
  const fest: string[] = [];
  for (const f of L.fest) for (const [v, k] of Object.entries(f.ketten)) fest.push([profil, satzung, ort, monat + 1, f.ziel, f.bewohner.length, f.tag0, f.monat + 1, f.schritte, v,
    v === "ohne" ? 0 : f.gasttage[v as Verhalten], v === "ohne" ? 0 : f.gast[v as Verhalten], h(k.bedarf), v === "ohne" ? 0 : (100 * f.gast[v as Verhalten] * 100 / k.bedarf).toFixed(2),
    k.mangeltage, h(k.ungedeckt), (100 * k.ungedeckt / k.bedarf).toFixed(2), k.ersterMangel || "", k.letzterMangel || "", h(k.bestand.getreide)].join(";"));
  return { L, zeilen, klassen, fest };
}

describe("Gästewirkung auf die Versorgung (gekoppelt mit der Simulation)", () => {
  const modus = process.env["GAESTE_LAUF"];
  if (!modus) it("Rauchprobe: 45 Tage, drei Verhalten – Gäste erhöhen den Bedarf um genau ihre Mahlzeiten und mindern nie die Deckung der anderen Kette", async () => {
    const { L } = await rechne("regelmaessig", "farm", "grain", 2, 45);
    const k = L.ketten!;
    for (const v of VERHALTEN) {
      expect(k[`${v}/std`]!.bedarf - k["ohne"]!.bedarf).toBe((L.gast[v].personen + L.gast[v].waisentage) * 100);
      expect(k[`${v}/std`]!.ungedeckt).toBeGreaterThanOrEqual(k["ohne"]!.ungedeckt);
      expect(k[`${v}/mitG`]!.ungedeckt).toBeLessThanOrEqual(k[`${v}/std`]!.ungedeckt);
      expect(L.gast[v].tage).toBeGreaterThan(0);
    }
    expect(L.dec.freundlich.length).toBeGreaterThan(10); expect(L.dec.nie.length).toBe(0);
    expect(L.gast.nie.tage).toBe(45);                                              // unbeantwortet steht jeden Tag ein Besucher am Brunnen
  }, 600_000);
  else if (modus === "fest") it("Messlauf stationär: 10, 25, 50, 100, 200 Bewohner, je 365 Tage", async () => {
    const [teil, von] = (process.env["GAESTE_TEIL"] ?? "0/1").split("/").map(Number) as [number, number], a = `docs/ft3-3/gaeste-stationaer-365-tage.teil${teil}.csv`;
    if (!existsSync(a)) writeFileSync(a, KOPF_FEST + "\n");
    let i = 0;
    for (const sz of [SZENARIEN[0]!, SZENARIEN[1]!, SZENARIEN[3]!, SZENARIEN[6]!]) for (let m = 0; m < 12; m++) { if (i++ % von !== teil) continue; appendFileSync(a, (await rechne(sz[0], sz[1], sz[2], m, 420)).fest.join("\n") + "\n"); }
  }, 36_000_000);
  else it(`Messlauf ${modus} Tage`, async () => {
    const tage = Number(modus), [teil, von] = (process.env["GAESTE_TEIL"] ?? "0/1").split("/").map(Number) as [number, number];
    const lauefe = tage === 730 ? [0, 3, 6, 9].flatMap((m) => [SZENARIEN[0]!, SZENARIEN[1]!, SZENARIEN[3]!, SZENARIEN[6]!].map((s) => [...s, m] as const))
      : SZENARIEN.flatMap((s) => Array.from({ length: 12 }, (_, m) => [...s, m] as const));
    const a = `docs/ft3-3/gaeste-${tage}-tage.teil${teil}.csv`, b = `docs/ft3-3/gaeste-${tage}-tage-nach-groesse.teil${teil}.csv`;
    if (!existsSync(a)) { writeFileSync(a, KOPF + "\n"); writeFileSync(b, KOPF_KLASSE + "\n"); }
    let i = 0;
    for (const [p, c, o, m] of lauefe) { if (i++ % von !== teil) continue; const r = await rechne(p, c, o, m, tage); appendFileSync(a, r.zeilen.join("\n") + "\n"); appendFileSync(b, r.klassen.join("\n") + "\n"); }
  }, 36_000_000);
});
