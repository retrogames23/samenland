/**
 * FT3-3 AP2 – Anfangsvorrat (E9) für Neugründungen: drei Bemessungen im Vergleich, an wachsenden Dörfern der Simulation.
 * Reine Messung; versorgungstag.ts, Rechenkern, Parameter und die E9-Formel bleiben unverändert. Entscheidung Stephan
 * 21.12.2026: E9 bleibt (A); der geschützte Vorrat ist verworfen und hier nur noch Vergleich
 * (docs/ft3-3-e9-neugruendungen.md).
 *
 * Bemessungen (alle nur Getreide, Garben in Hundertsteln):
 *   A   E9 wie beschlossen: Verbrauchstage des Gründungsmonats × Breibedarf der Esser des ersten Versorgungstags.
 *   B   wie A, aber mit der prognostizierten Esserzahl nach 30 Tagen.
 *   C   1,2 × kleinster Vorrat, mit dem die Prognose bis zur nächsten Ernte ohne Mangel bleibt (Bedarf minus eigene
 *       Erzeugung, mit dem Rechenkern Tag für Tag gerechnet; die 20 % Reserve einmal, wie in der E9-Tabelle).
 *   Bezugsgrößen: B* (tatsächliche Esser nach 30 Tagen), C* (wie C, aber am tatsächlichen Verlauf), C365 (wie C, aber
 *   über das ganze erste Jahr).
 * Prognose: die Welt zum Ende des ersten Versorgungstags, ohne spätere Käufe (das kann der Server bei der ersten Buchung
 *   wissen); Wachstum, Felder, Gebäude und Berufe folgen daraus mit der Zeit wie im Spiel.
 * Nächste Ernte: Gründung Oktober bis Mai → 1. Juni (Beginn des Sommers; Winter und Frühjahr tragen wenig, das Dorf
 *   zehrt vom Lager);
 *   Gründung Juni bis September → 1. Dezember (Ende der laufenden Ernte).
 * Ausgabe des Vorrats, je Bemessung zweimal:
 *   direkt      am ersten Tag in den Bestand gebucht (wie heute; was über der Getreidegrenze liegt, verdirbt am Tagesende)
 *   geschuetzt  MODELL, keine Regel (verworfen 21.12.2026): der Vorrat liegt getrennt und wird täglich so weit ausgegeben, dass der Bestand
 *               einen Tag Breibedarf deckt; er verdirbt nicht und wirkt nur, wenn das eigene Getreide nicht reicht.
 * Je Lauf außerdem mit und ohne Gäste (Antwort bei jedem Login freundlich, wie gaeste.test.ts) und mit den Erträgen
 * normal, 0,8 und 0,5 im ersten Jahr (Missjahr wie FT3-2: Faktor auf alle Saisonerträge).
 *
 * In der normalen Suite läuft nur die Rauchprobe. Messläufe schreiben nach docs/ft3-3/:
 *   E9_LAUF=365 [E9_TEIL=0/2] npx vitest run src/game/versorgung/kalibrierung/e9-neugruendung.test.ts
 *   E9_LAUF=730 …   (zusätzlich: Bestandsdorf, Aktivierung nach 365 Tagen, ausgewertet bis Tag 730)
 *   E9_LAUF=ursache …   (Gegenrechnung ohne Wachstum je Gründung, Bemessung A: dasselbe Dorf ohne jedes Wachstum gegen e9-365-tage.csv)
 */
import { describe, it, expect, vi } from "vitest";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { ANFANG_VERBRAUCHSTAGE, breibedarfJeTag, gaesteAm, tageseingabe, waisenAm, TAG_MS } from "../versorgungstag";
import { dorftag, pruefeErhaltung, leererBestand, type Eingabe, type Person } from "../dorftag";
import { saisonAn } from "../eingabe";
import { parameterSatz, pruefSatz, wert, type Parameter } from "../parameter";
import { pendingEncounter, type Decision } from "../../encounters";
import { clearStructureCaches, clearPlanCaches, type Seed } from "../../world";
import { clearRosterCache } from "../../households";

const P0 = parameterSatz();
const SAISON = Object.keys(P0).filter((k) => k.startsWith("saison_"));
const miss = (f: number): Parameter => (f === 1 ? P0 : pruefSatz(Object.fromEntries(SAISON.map((k) => [k, wert(P0, k as never) * f])) as Parameter));
const ERTRAG: [string, Parameter][] = [["normal", P0], ["miss0.8", miss(0.8)], ["miss0.5", miss(0.5)]];
const leeren = () => { clearStructureCaches(); clearPlanCaches(); clearRosterCache(); };

type Tag = { basis: Eingabe; bewohner: Person[]; waisen: number; gaeste: number };
type Daten = { login: number; c0: number; T: number; S: number | null; dec: Decision[]; ist: Tag[]; prog: Tag[]; progMs: number; progS: Tag[]; progSMs: number };
let D: Daten | null = null;

/** Nächste Ernte (siehe Kopf) als Zahl der Dorftage ab `c0`, deren Fenster davor beginnt. */
function ernteTage(c0: number): number {
  const d = new Date(c0), y = d.getUTCFullYear(), m = d.getUTCMonth();
  const ziel = m >= 5 && m <= 8 ? Date.UTC(y, 11, 1) : Date.UTC(m <= 4 ? y : y + 1, 5, 1);
  return Math.ceil((ziel - c0) / TAG_MS);
}
/** Index des Tages, an dessen Ende der erste 1. Dezember nach `c0` erreicht ist. */
function dezemberTag(c0: number): number {
  const d = new Date(c0), y = d.getUTCFullYear();
  let z = Date.UTC(y, 11, 1); if (z <= c0) z = Date.UTC(y + 1, 11, 1);
  return Math.ceil((z - c0) / TAG_MS) - 1;
}

type Stat = Record<string, number | string>;
type Reihe = { esser: number[]; getreide: number[]; ungedeckt: number[] };
/** Eine Kette über `tage`; `topf` = geschützter Vorrat (Modell), `direkt` = am ersten Tag in den Bestand. */
function kette(tage: Tag[], o: { direkt: number; topf: number; mitGaesten: boolean; param: (i: number) => Parameter; H: number; dez: number; reihe?: Reihe | undefined }): Stat {
  let bestand = { ...leererBestand(), getreide: o.direkt }, topf = o.topf;
  const s = { bedarfH: 0, gedecktH: 0, ungedecktH: 0, mangelH: 0, ersterMangel: 0, erzeugtH: 0, minH: Infinity, verdorbenTag1: 0, verdorben: 0, grenzeTag1: 0,
    mangelNachH: 0, ungedecktNachH: 0, mangelJahr2: 0, ungedecktJahr2: 0, getreideDez: -1, topfH: 0, mangel: 0, ungedeckt: 0, bedarf: 0 };
  tage.forEach((t, i) => {
    const personen: Person[] = [...t.bewohner];
    if (o.mitGaesten) { for (let k = 0; k < t.waisen; k++) personen.push({ rolle: "waise" }); for (let k = 0; k < t.gaeste; k++) personen.push({ rolle: "gast" }); }
    if (topf > 0) { const noetig = breibedarfJeTag(personen.length); if (bestand.getreide < noetig) { const x = Math.min(topf, noetig - bestand.getreide); bestand = { ...bestand, getreide: bestand.getreide + x }; topf -= x; } }
    const e: Eingabe = { ...t.basis, personen, bestand };
    const r = dorftag(e, o.param(i));
    pruefeErhaltung(e.bestand, r);
    bestand = r.bestand;
    const g = r.bestand.getreide + topf;
    if (i === 0) { s.verdorbenTag1 = r.verdorben.getreide; s.grenzeTag1 = r.getreidegrenze; }
    s.verdorben += r.verdorben.getreide; s.bedarf += r.bedarf; s.ungedeckt += r.ungedeckt; if (r.ungedeckt > 0) s.mangel++;
    if (i < o.H) {
      s.bedarfH += r.bedarf; s.gedecktH += r.gedeckt; s.ungedecktH += r.ungedeckt; s.erzeugtH += r.erzeugt.getreide; s.minH = Math.min(s.minH, g);
      if (r.ungedeckt > 0) { s.mangelH++; if (!s.ersterMangel) s.ersterMangel = i + 1; }
      if (i === o.H - 1) s.topfH = topf;
    } else if (i < 365) { if (r.ungedeckt > 0) { s.mangelNachH++; if (!s.ersterMangel) s.ersterMangel = i + 1; } s.ungedecktNachH += r.ungedeckt; }
    else { if (r.ungedeckt > 0) s.mangelJahr2++; s.ungedecktJahr2 += r.ungedeckt; }
    if (i === o.dez) s.getreideDez = g;
    if (o.reihe) { o.reihe.esser.push(r.esser); o.reihe.getreide.push(g); o.reihe.ungedeckt.push(r.ungedeckt); }
  });
  const G = (x: number) => Math.round(x / 100);
  return { anfang: G(o.direkt + o.topf), H: o.H, grenze_tag1: G(s.grenzeTag1), bedarf_bis_H: G(s.bedarfH), gedeckt_bis_H: G(s.gedecktH), erzeugung_getreide_bis_H: G(s.erzeugtH),
    mangeltage_bis_H: s.mangelH, ungedeckt_bis_H: G(s.ungedecktH), erster_mangel: s.ersterMangel || "", min_vorrat_bis_H: o.H ? G(s.minH) : "",
    verdorben_tag1: G(s.verdorbenTag1), verdorben_getreide: G(s.verdorben), vorrat_1dez: s.getreideDez < 0 ? "" : G(s.getreideDez), topf_rest_H: G(s.topfH),
    mangeltage_nach_H: s.mangelNachH, ungedeckt_nach_H: G(s.ungedecktNachH), mangeltage_jahr2: tage.length > 365 ? s.mangelJahr2 : "", ungedeckt_jahr2: tage.length > 365 ? G(s.ungedecktJahr2) : "",
    mangeltage: s.mangel, ungedeckt: G(s.ungedeckt), bedarf: G(s.bedarf), vorrat_ende: G(bestand.getreide + topf) };
}

/** Kleinster geschützter Vorrat (ganze Garben), mit dem `tage[0..H)` ohne Mangel bleiben (Ertrag normal, ohne Gäste). */
function kleinsterVorrat(tage: Tag[], H: number): number {
  const n = Math.min(H, tage.length);
  if (n <= 0) return 0;
  const deckt = (topf: number) => {
    let bestand = leererBestand(), rest = topf;
    for (let i = 0; i < n; i++) {
      const t = tages(tage[i]!);
      if (rest > 0) { const noetig = breibedarfJeTag(t.personen.length); if (bestand.getreide < noetig) { const x = Math.min(rest, noetig - bestand.getreide); bestand = { ...bestand, getreide: bestand.getreide + x }; rest -= x; } }
      const r = dorftag({ ...t, bestand }, P0);
      if (r.ungedeckt > 0) return false;
      bestand = r.bestand;
    }
    return true;
  };
  if (deckt(0)) return 0;
  let lo = 0, hi = 1000;
  while (!deckt(hi * 100)) { lo = hi; hi *= 2; if (hi > 1e9) throw new Error("kein Vorrat reicht"); }
  while (hi - lo > 1) { const m = Math.floor((lo + hi) / 2); if (deckt(m * 100)) hi = m; else lo = m; }
  return hi * 100;
}
const tages = (t: Tag): Eingabe => ({ ...t.basis, personen: t.bewohner });

vi.mock("../../simulation/versorgung-probe", () => ({
  versorgungsprobe: (s: Seed, seeds: Seed[], _now: number, day: number) => {
    const L = D!;
    const ist = (dorf: Seed, welt: Seed[], tag: number, mitDec: boolean): Tag => {
      const { eingabe, von, bis } = tageseingabe({ dorf, welt, tag, bestand: leererBestand() });
      const bewohner = eingabe.personen.filter((p) => p.rolle === "buerger" || p.rolle === "gesinde");
      if (!mitDec) return { basis: eingabe, bewohner, waisen: 0, gaeste: 0 };
      const d = { ...dorf, decisions: L.dec };
      return { basis: eingabe, bewohner, waisen: waisenAm(L.dec, von, bis), gaeste: gaesteAm(d, von, bis).reduce((a, b) => a + b.personen, 0) };
    };
    L.ist.push(ist(s, seeds, day, true));
    const prognose = (bis: number, ab: number): { tage: Tag[]; ms: number } => {
      const t0 = performance.now(); leeren();
      const welt = structuredClone(seeds), dorf = welt.find((x) => x.id === s.id)!, tage: Tag[] = [];
      for (let k = ab; k <= bis; k++) tage.push(ist(dorf, welt, k, false));
      leeren();
      return { tage, ms: performance.now() - t0 };
    };
    if (day === 1) { const p = prognose(Math.min(365, L.T), 1); L.prog = p.tage; L.progMs = p.ms; }
    if (L.S && day === L.S + 1) { const p = prognose(Math.min(L.S + 365, L.T), L.S + 1); L.progS = p.tage; L.progSMs = p.ms; }
    if (day % L.login === 0) {
      const bis = Date.parse(s.created_at) + day * TAG_MS, offen = pendingEncounter({ ...s, decisions: L.dec }, L.dec, bis);
      if (offen) L.dec = [...L.dec, { event: offen, choice: offen === "wedding" ? "feast" : offen === "orphan" ? "adopt" : "welcome", at: bis, cost: 0 }];
    }
    return { day };
  },
}));

const SZENARIEN: [string, string, string][] = [
  ["regelmaessig", "farm", "grain"], ["regelmaessig", "craft", "workshop"], ["regelmaessig", "trade", "gateway"], ["regelmaessig", "trade", "gateway-river"],
  ["regelmaessig", "craft", "workshop-tight"], ["regelmaessig", "farm", "grain-trap"], ["sparsam", "farm", "grain"], ["sparsam", "craft", "workshop"],
  ["sparsam", "trade", "gateway-river"], ["optimierer", "farm", "grain"], ["optimierer", "trade", "gateway"], ["optimierer", "trade", "gateway-river"],
  ["gelegenheit", "craft", "workshop"], ["gelegenheit", "farm", "grain-free"],
];
const REPRAESENTATIV = new Set(["regelmaessig farm grain 1", "regelmaessig farm grain 7", "regelmaessig farm grain 10"]);
const VAR_REIHE = new Set(["A direkt", "B direkt", "B geschuetzt", "C geschuetzt", "C365 geschuetzt"]);

type Ergebnis = { zeilen: Stat[]; bestand: Stat[]; prognose: Stat[]; reihen: Stat[]; mengen: Record<string, number> };

async function rechne(profil: string, satzung: string, ort: string, monat: number, T: number, S: number | null): Promise<Ergebnis> {
  const { simulate } = await import("../../simulation/engine");
  const { PROFILES } = await import("../../simulation/profiles");
  const p = PROFILES[profil as keyof typeof PROFILES]!, start = new Date(Date.UTC(2027, monat, 4)).toISOString(), c0 = Date.parse(start);
  D = { login: p.loginEvery, c0, T, S, dec: [], ist: [], prog: [], progMs: 0, progS: [], progSMs: 0 };
  simulate({ profile: p, charter: satzung as never, location: ort, days: T, start, neighbourDistance: 40, versorgungAt: Array.from({ length: T }, (_, i) => i + 1) });
  const L = D, kopf = { profil, satzung, standort: ort, startmonat: monat + 1, tage: T }, schluessel = `${profil} ${satzung} ${ort} ${monat + 1}`;
  const out: Ergebnis = { zeilen: [], bestand: [], prognose: [], reihen: [], mengen: {} };
  const tab = ANFANG_VERBRAUCHSTAGE[monat]!, esser = (t: Tag) => t.bewohner.length;
  const H = ernteTage(c0), dez = dezemberTag(c0);
  const m: Record<string, number> = {
    A: tab * breibedarfJeTag(esser(L.ist[0]!)), B: tab * breibedarfJeTag(esser(L.prog[29] ?? L.prog.at(-1)!)), "B*": tab * breibedarfJeTag(esser(L.ist[29] ?? L.ist.at(-1)!)),
    C: Math.round(1.2 * kleinsterVorrat(L.prog, H) / 100) * 100, "C*": Math.round(1.2 * kleinsterVorrat(L.ist, H) / 100) * 100, C365: Math.round(1.2 * kleinsterVorrat(L.prog, 365) / 100) * 100,
  };
  out.mengen = m;
  for (const [v, menge] of Object.entries(m)) for (const lief of ["direkt", "geschuetzt"]) for (const gaeste of [false, true]) for (const [ertrag, param] of ERTRAG) {
    const reihe = REPRAESENTATIV.has(schluessel) && VAR_REIHE.has(`${v} ${lief}`) && ertrag === "normal" && !gaeste ? { esser: [], getreide: [], ungedeckt: [] } as Reihe : undefined;
    // Missjahr nur im ersten Jahr (Tage 1–365), danach normal
    const st2 = kette(L.ist, { direkt: lief === "direkt" ? menge : 0, topf: lief === "direkt" ? 0 : menge, mitGaesten: gaeste, param: (i) => (i < 365 ? param : P0), H, dez, reihe });
    out.zeilen.push({ ...kopf, variante: v, ausgabe: lief, gaeste: gaeste ? "mit" : "ohne", ertrag, esser_tag1: esser(L.ist[0]!), esser_tag30_prognose: esser(L.prog[29] ?? L.prog.at(-1)!),
      esser_tag30_ist: esser(L.ist[29] ?? L.ist.at(-1)!), prognose_ms: Math.round(L.progMs), ...st2 });
    if (reihe) reihe.esser.forEach((_, i) => out.reihen.push({ dorf: schluessel, variante: `${v} ${lief}`, tag: i + 1, esser: reihe.esser[i]!, getreide: Math.round(reihe.getreide[i]! / 100), ungedeckt: Math.round(reihe.ungedeckt[i]! / 100) }));
  }
  for (const d of [1, 30, 60, 90, 180, 270, 365]) if (d <= L.prog.length) out.prognose.push({ ...kopf, art: "neugruendung", tag: d, esser_ist: esser(L.ist[d - 1]!), esser_prognose: esser(L.prog[d - 1]!) });
  if (S && L.progS.length) {
    const ab = L.ist.slice(S), cS = c0 + S * TAG_MS, mS = new Date(cS).getUTCMonth(), tS = ANFANG_VERBRAUCHSTAGE[mS]!, HS = ernteTage(cS), dezS = dezemberTag(cS);
    const mb: Record<string, number> = { A: tS * breibedarfJeTag(esser(ab[0]!)), B: tS * breibedarfJeTag(esser(L.progS[29]!)), C: Math.round(1.2 * kleinsterVorrat(L.progS, HS) / 100) * 100, "C*": Math.round(1.2 * kleinsterVorrat(ab, HS) / 100) * 100 };
    for (const [v, menge] of Object.entries(mb)) for (const lief of ["direkt", "geschuetzt"]) for (const gaeste of [false, true]) for (const [ertrag, param] of ERTRAG)
      out.bestand.push({ ...kopf, stichtag_monat: mS + 1, stichtag_tag: S, variante: v, ausgabe: lief, gaeste: gaeste ? "mit" : "ohne", ertrag, esser_tag1: esser(ab[0]!), esser_tag30_prognose: esser(L.progS[29]!),
        esser_tag30_ist: esser(ab[29]!), prognose_ms: Math.round(L.progSMs), ...kette(ab, { direkt: lief === "direkt" ? menge : 0, topf: lief === "direkt" ? 0 : menge, mitGaesten: gaeste, param: () => param, H: HS, dez: dezS }) });
    for (const d of [1, 30, 90, 180, 365]) if (d <= L.progS.length) out.prognose.push({ ...kopf, art: "bestand", tag: S + d, esser_ist: esser(ab[d - 1]!), esser_prognose: esser(L.progS[d - 1]!) });
  }
  return out;
}
/**
 * Gegenrechnung ohne Wachstum für Neugründungen mit Bemessung A (ohne Gäste, Ertrag normal; Maßstab Stephan 24.12.2026,
 * docs/ft3-3-e9-neugruendungen.md): Das Dorf des ersten Tages bleibt stehen, ohne Zuzug, Käufe, neue Felder und Hochwasser. Jeder
 * Mangel darin ist E9-relevant, auch der kleinste; es gibt keine Toleranz. Mangel nur mit Wachstum ist ein FT4-Befund.
 */
const einordnung = (mitWachstum: number, ohneWachstum: number) => ohneWachstum > 0
  ? (mitWachstum > ohneWachstum ? { ursache: "Startausstattung und Wachstum", einordnung: "E9-relevant, zusätzlich FT4-Anteil" } : { ursache: "Startausstattung", einordnung: "E9-relevant" })
  : (mitWachstum > 0 ? { ursache: "nur Wachstum", einordnung: "FT4-Befund" } : { ursache: "kein Mangel", einordnung: "kein Mangel" });

async function ersterDorftag(profil: string, satzung: string, ort: string, monat: number): Promise<{ c0: number; esser: number; basis: Eingabe }> {
  const { simulate } = await import("../../simulation/engine");
  const { PROFILES } = await import("../../simulation/profiles");
  const p = PROFILES[profil as keyof typeof PROFILES]!, start = new Date(Date.UTC(2027, monat, 4)).toISOString(), c0 = Date.parse(start);
  D = { login: p.loginEvery, c0, T: 1, S: null, dec: [], ist: [], prog: [], progMs: 0, progS: [], progSMs: 0 };
  simulate({ profile: p, charter: satzung as never, location: ort, days: 1, start, neighbourDistance: 40, versorgungAt: [1] });
  const t = D.ist[0]!;
  return { c0, esser: t.bewohner.length, basis: { ...t.basis, personen: t.bewohner, felder: t.basis.felder.map((f) => ({ ...f, betroffen: 0 })) } };
}
type Ohne = { mangel: { tag: number; fehlt: number; gegessen: Record<string, number>; rest: number }[]; mangel2: number; ungedeckt2: number; ungedeckt: number; bedarf: number; erzeugt: Record<string, number>; verdorben: number; anfang: number };
/** Das stehende Dorf über zwei Jahre ab `c0`; Mengen in Hundertsteln. */
function ohneWachstum(basis: Eingabe, esser: number, c0: number, tage = 730): Ohne {
  const anfang = ANFANG_VERBRAUCHSTAGE[new Date(c0).getUTCMonth()]! * breibedarfJeTag(esser), o: Ohne = { mangel: [], mangel2: 0, ungedeckt2: 0, ungedeckt: 0, bedarf: 0, erzeugt: {}, verdorben: 0, anfang };
  let bestand: Eingabe["bestand"] = { ...leererBestand(), getreide: anfang };
  for (let i = 0; i < tage; i++) {
    const r = dorftag({ ...basis, saison: saisonAn(c0 + i * TAG_MS + TAG_MS / 2), bestand }, P0);
    pruefeErhaltung(bestand, r); bestand = r.bestand;
    if (i >= 365) { if (r.ungedeckt > 0) o.mangel2++; o.ungedeckt2 += r.ungedeckt; continue; }
    o.bedarf += r.bedarf; o.ungedeckt += r.ungedeckt; o.verdorben += r.verdorben.getreide;
    for (const [w, n] of Object.entries(r.erzeugt)) o.erzeugt[w] = (o.erzeugt[w] ?? 0) + n;
    if (r.ungedeckt > 0) o.mangel.push({ tag: i + 1, fehlt: r.ungedeckt, gegessen: r.verbraucht, rest: Object.values(r.bestand).reduce((a, b) => a + b, 0) });
  }
  return o;
}
const datum = (c0: number, tag: number) => new Date(c0 + (tag - 1) * TAG_MS).toISOString().slice(5, 10);
const DORF = (p: string, c: string, o: string) => ({ profil: p, satzung: c, standort: o });
/** zusammenhängende Mangelzeiten */
function zeiten(o: Ohne): Ohne["mangel"][] {
  const aus: Ohne["mangel"][] = [];
  for (const m of o.mangel) { const l = aus.at(-1); if (l && l.at(-1)!.tag === m.tag - 1) l.push(m); else aus.push([m]); }
  return aus;
}
async function rechneUrsache(profil: string, satzung: string, ort: string, monat: number, ist: { mangeltage: number; ungedeckt: number }) {
  const { c0, esser, basis } = await ersterDorftag(profil, satzung, ort, monat), o = ohneWachstum(basis, esser, c0), H = ernteTage(c0), vor = o.mangel.filter((m) => m.tag <= H), kopf = { ...DORF(profil, satzung, ort), startmonat: monat + 1 }, g = (x: number) => x / 100;
  const zeile: Stat = { ...kopf, esser_tag1: esser, arbeitskraefte: basis.arbeitskraefte, felder_tag1: basis.felder.length, fischer: basis.gebaeude.fischer, jaeger: basis.gebaeude.jaeger, baecker: basis.gebaeude.baecker, anfang: g(o.anfang),
    mangeltage: ist.mangeltage, ungedeckt: ist.ungedeckt, mangeltage_ohne_wachstum: o.mangel.length, ungedeckt_ohne_wachstum: g(o.ungedeckt), bedarf_ohne_wachstum: g(o.bedarf), erster_mangel_ohne_wachstum: o.mangel[0]?.tag ?? "", erster_mangel_datum: o.mangel[0] ? datum(c0, o.mangel[0].tag) : "",
    mangeltage_vor_ernte: vor.length, ungedeckt_vor_ernte: g(vor.reduce((a, m) => a + m.fehlt, 0)), erzeugt_getreide: g(o.erzeugt["getreide"]!), erzeugt_fisch: g(o.erzeugt["fisch"]!), erzeugt_wild: g(o.erzeugt["wild"]!), verdorben_getreide: g(o.verdorben),
    mangeltage_jahr2: o.mangel2, ungedeckt_jahr2: g(o.ungedeckt2), ...einordnung(ist.ungedeckt, g(o.ungedeckt)) };
  const perioden: Stat[] = zeiten(o).map((l) => ({ ...kopf, von_tag: l[0]!.tag, bis_tag: l.at(-1)!.tag, von_datum: datum(c0, l[0]!.tag), bis_datum: datum(c0, l.at(-1)!.tag), tage: l.length, ungedeckt_mahlzeiten: g(l.reduce((a, m) => a + m.fehlt, 0)), hoechstens_je_tag: g(Math.max(...l.map((m) => m.fehlt))), bedarf_je_tag: esser,
    ...Object.fromEntries(Object.keys(l[0]!.gegessen).map((w) => [`gegessen_${w}`, g(l.reduce((a, m) => a + m.gegessen[w]!, 0))])), vorrat_aller_waren_am_tagesende: g(Math.max(...l.map((m) => m.rest))) }));
  return { zeile, perioden, basis, esser };
}
const KOPF = (z: Stat[]) => Object.keys(z[0]!).join(";");
const csv = (z: Stat[]) => z.map((r) => Object.values(r).join(";")).join("\n");
function schreibe(datei: string, z: Stat[]) {
  if (!z.length) return;
  if (!existsSync(datei)) writeFileSync(datei, KOPF(z) + "\n");
  appendFileSync(datei, csv(z) + "\n");
}

describe("E9-Anfangsvorrat für Neugründungen", () => {
  const modus = process.env["E9_LAUF"];
  if (!modus) it("Gegenrechnung ohne Wachstum: jeder Mangel ohne Wachstum ist E9-relevant, auch der kleinste; sonst FT4-Befund", async () => {
    expect([[0, 0], [9, 0], [9, 0.01], [9, 9], [4, 9], [0, 0.01]].map(([a, b]) => einordnung(a!, b!).einordnung)).toEqual(["kein Mangel", "FT4-Befund", "E9-relevant, zusätzlich FT4-Anteil", "E9-relevant", "E9-relevant", "E9-relevant"]);
    const mai = await rechneUrsache("sparsam", "farm", "grain", 4, { mangeltage: 13, ungedeckt: 478 }), jan = await rechneUrsache("regelmaessig", "craft", "workshop", 0, { mangeltage: 132, ungedeckt: 29063 });
    expect(mai.zeile).toMatchObject({ einordnung: "E9-relevant", erster_mangel_ohne_wachstum: 19 }); expect(jan.zeile).toMatchObject({ einordnung: "FT4-Befund", mangeltage_ohne_wachstum: 0 }); expect(jan.perioden).toEqual([]);
    expect(mai.perioden.reduce((n, z) => n + Number(z["ungedeckt_mahlzeiten"]), 0)).toBeCloseTo(Number(mai.zeile["ungedeckt_ohne_wachstum"]), 6); expect(mai.perioden.reduce((n, z) => n + Number(z["tage"]), 0)).toBe(mai.zeile["mangeltage_ohne_wachstum"]);
    // die gespeicherten Messdaten gehören zu diesem Rechenweg
    const lies = (n: string) => { const [k, ...z] = readFileSync(`docs/ft3-3/${n}.csv`, "utf8").trim().split("\n").map((x) => x.split(";")); return z.map((x) => Object.fromEntries(k!.map((s, i) => [s, x[i]!]))); }, alle = lies("e9-ursache-365");
    for (const z of [mai.zeile, jan.zeile]) expect(alle.find((x) => ["profil", "satzung", "standort", "startmonat"].every((s) => x[s] === String(z[s])))).toEqual(Object.fromEntries(Object.entries(z).map(([s, w]) => [s, String(w)])));
    expect(alle).toHaveLength(168); for (const z of alle) expect(einordnung(Number(z["ungedeckt"]), Number(z["ungedeckt_ohne_wachstum"]))).toEqual({ ursache: z["ursache"], einordnung: z["einordnung"] });
    expect(alle.filter((z) => z["einordnung"]!.startsWith("E9-relevant"))).toHaveLength(36); expect(alle.filter((z) => z["einordnung"] === "FT4-Befund")).toHaveLength(132);
    expect(lies("e9-ohne-wachstum-mangelzeiten").reduce((n, z) => n + Number(z["ungedeckt_mahlzeiten"]), 0)).toBeCloseTo(alle.reduce((n, z) => n + Number(z["ungedeckt_ohne_wachstum"]), 0), 4);
  }, 120_000);
  if (!modus) it("Rauchprobe: Dezember-Gründung, 45 Tage", async () => {
    const r = await rechne("regelmaessig", "farm", "grain", 11, 45, null);
    const z = (v: string, a: string, g = "ohne", e = "normal") => r.zeilen.find((x) => x["variante"] === v && x["ausgabe"] === a && x["gaeste"] === g && x["ertrag"] === e)!;
    const a = z("A", "direkt");
    expect(r.mengen["A"]).toBe(112 * breibedarfJeTag(Number(a["esser_tag1"])));                       // E9 unverändert
    expect(Number(a["esser_tag30_prognose"])).toBeGreaterThan(Number(a["esser_tag1"]));
    expect(a["verdorben_tag1"]).toBe(0);                                                             // A liegt unter der Getreidegrenze
    const b = z("B", "direkt");
    expect(r.mengen["B"]).toBeGreaterThan(Number(b["grenze_tag1"]) * 100);                          // B liegt über der Grenze des ersten Tages …
    // … und verdirbt am Tagesende bis auf die Grenze (Überhang abzüglich dessen, was der erste Tag selbst verbraucht hat)
    expect(Number(b["verdorben_tag1"])).toBeGreaterThan(0.95 * (r.mengen["B"]! / 100 - Number(b["grenze_tag1"])));
    expect(Number(b["verdorben_tag1"])).toBeLessThanOrEqual(r.mengen["B"]! / 100 - Number(b["grenze_tag1"]));
    expect(z("B", "geschuetzt")["verdorben_tag1"]).toBe(0);                                          // geschützt: nichts verdirbt
    expect(z("C*", "geschuetzt")["mangeltage_bis_H"]).toBe(0);                                       // C* deckt den tatsächlichen Verlauf
    expect(Number(z("A", "direkt", "mit")["bedarf"])).toBeGreaterThan(Number(a["bedarf"]));
    expect(Number(z("A", "direkt", "ohne", "miss0.5")["ungedeckt"])).toBeGreaterThanOrEqual(Number(a["ungedeckt"]));
  }, 600_000);
  else if (modus === "ursache") it("Messlauf Ursache", async () => {
    const [kopf, ...zeilen] = readFileSync("docs/ft3-3/e9-365-tage.csv", "utf8").trim().split("\n").map((z) => z.split(";")), sp = (n: string) => kopf!.indexOf(n);
    const A = zeilen.filter((z) => z[sp("variante")] === "A" && z[sp("ausgabe")] === "direkt" && z[sp("gaeste")] === "ohne" && z[sp("ertrag")] === "normal"), out: Stat[] = [];
    const perioden: Stat[] = [], tage: Stat[] = [];
    for (const [p, c, o] of SZENARIEN) for (let m = 0; m < 12; m++) {
      const z = A.filter((x) => x[0] === p && x[1] === c && x[2] === o && x[3] === String(m + 1)); expect(z).toHaveLength(1);
      const r = await rechneUrsache(p, c, o, m, { mangeltage: Number(z[0]![sp("mangeltage")]), ungedeckt: Number(z[0]![sp("ungedeckt")]) });
      expect([r.zeile["esser_tag1"], r.zeile["anfang"]].map(String)).toEqual([z[0]![sp("esser_tag1")], z[0]![sp("anfang")]]);   // dasselbe Dorf wie im Messlauf
      out.push(r.zeile); perioden.push(...r.perioden);
      // Gegenprobe: derselbe erste Dorftag, gegründet an jedem anderen Tag des Monats
      for (let t = Date.UTC(2027, m, 1); new Date(t).getUTCMonth() === m; t += TAG_MS) { const x = ohneWachstum(r.basis, r.esser, t, 365); tage.push({ ...DORF(p, c, o), monat: m + 1, tag: new Date(t).getUTCDate(), mangeltage: x.mangel.length, ungedeckt: x.ungedeckt / 100, erster_mangel: x.mangel[0]?.tag ?? "" }); }
    }
    for (const [n, z] of [["e9-ursache-365", out], ["e9-ohne-wachstum-mangelzeiten", perioden], ["e9-ohne-wachstum-gruendungstage", tage]] as const) writeFileSync(`docs/ft3-3/${n}.csv`, KOPF(z) + "\n" + csv(z) + "\n");
  }, 3_600_000);
  else it(`Messlauf ${modus}`, async () => {
    const T = Number(modus), [teil, von] = (process.env["E9_TEIL"] ?? "0/1").split("/").map(Number) as [number, number];
    const laeufe = T === 730 ? [SZENARIEN[0]!, SZENARIEN[7]!].flatMap((s) => Array.from({ length: 12 }, (_, m) => [...s, m] as const))
      : SZENARIEN.flatMap((s) => Array.from({ length: 12 }, (_, m) => [...s, m] as const));
    let i = 0;
    for (const [p, c, o, m] of laeufe) {
      if (i++ % von !== teil) continue;
      const r = await rechne(p, c, o, m, T, T === 730 ? 365 : null);
      schreibe(`docs/ft3-3/e9-${T}-tage.teil${teil}.csv`, r.zeilen);
      schreibe(`docs/ft3-3/e9-bestand.teil${teil}.csv`, r.bestand);
      schreibe(`docs/ft3-3/e9-prognose-${T}.teil${teil}.csv`, r.prognose);
      schreibe(`docs/ft3-3/e9-verlaeufe.teil${teil}.csv`, r.reihen);
    }
  }, 36_000_000);
});
