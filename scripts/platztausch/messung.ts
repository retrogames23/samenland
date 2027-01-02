// Messung zum Platztausch (docs/hausplatz-kaeufe.md). Nur Modelldörfer, keine Produktionsdaten, keine Gesamtsimulation.
//
//   npx tsx scripts/platztausch/messung.ts            rechnet alles und schreibt die Ergebnisse nach docs/validierung/
//   npx tsx scripts/platztausch/messung.ts --pruefe   rechnet alles neu und vergleicht mit den abgelegten Ergebnissen (Ende 1 bei Abweichung)
//   npx tsx scripts/platztausch/messung.ts teil <kaeufe|dorf|versorgung|zwilling|gruendung|zwversorgung> <Lage> <Tag|Satz>   ein einzelner Lauf, Ausgabe auf der Konsole
//
// kaeufe: Universität (4 Felder) an Tag 1, 3, 5, 10 auf bis zu 60 der erlaubten Plätze, drei Lagen; jeder Kauf 60 Tage lang mit
//         demselben Dorf ohne diesen Kauf verglichen, einmal ohne und einmal mit Platztausch (464 Käufe).
// dorf:   ein ganzes Dorf mit allen Bauten an zufälligen erlaubten Plätzen, 4 Läufe zu je 10 Zeitpunkten (40 Messpunkte):
//         heute, mit Platztausch und „unberührt“ (dieselben Bauten 60 Felder außerhalb); jede Steuerdifferenz wird zerlegt.
//
// Immer mit Node (V8, wie Server und Chrome) rechnen: Bun rundet Winkelfunktionen anders und bekommt an der Küste etwas anderes
// Gelände (478 statt 464 Käufe). Das Skript bricht unter Bun ab.
//
// versorgung: Käufe auf Hausplätzen in einem gekoppelten Dorf, Schonfrist und 100 wirklich gerechnete Versorgungstage.
//
// zwilling: Zwillingsdörfer in zehn Abständen (sieben davon enger als der Mindestabstand von 40 Feldern, weil dort Häuser an der
//         Straße stehen), Gemeinschaftsbau 1, 20 oder 60 Tage nach dem Zusammenwachsen; verglichen mit derselben Welt und derselben Wirkung,
//         in der der Platz des Baus weit draußen liegt.
//
// gruendung: neue Dörfer rund um einen vergebenen Platz, 90 Tage lang, alle drei Dörfer gegen dieselbe Welt mit dem Platz weit draußen;
//         `gesperrt` = 1: diese Gründung lehnt der Server ab (platzSperrtGruendung).
//
// zwversorgung: der gemeinsame Bau in zwei gekoppelten Dörfern, 60 wirklich gerechnete Versorgungstage nach der Zahlung.
//
// Jede Ergebnisdatei nennt die Prüfsumme dieses Skripts samt Kaufliste und die des Spielcodes (src/game und src/game/versorgung ohne Tests).
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import * as W from "../../src/game/world";
import { HOME_SIZES, belegtePlaetze, occupiedHomes, townTiles, type Household } from "../../src/game/households";
import { residentTax, taxSharesAt } from "../../src/game/resident-tax";
import { ESTATE_TAX, estateOf } from "../../src/game/prosperity";
import { goodSpots } from "../../src/game/placement";
import { LOCATIONS } from "../../src/game/simulation/profiles";
import { setRealm } from "../../src/game/time";
import { PLATZTAUSCH_TEST } from "../../src/game/platztausch";
import { mitZwillingen, platzSperrtGruendung, zwillingsplatzFuer } from "../../src/game/zwillingsplatz";
import { anfangsbestandFuer, ersterTag, inGruendungsfolge } from "../../src/game/versorgung/versorgungstag";
import { gekoppelterTag } from "../../src/game/versorgung/zuzug";

type Seed = W.Seed;
type Kauf = { item: string; at: number; x?: number; y?: number };
type Lage = "grain" | "workshop" | "gateway";
const HIER = import.meta.dirname, WURZEL = resolve(HIER, "../.."), D = 864e5;
/** Gründung des Modelldorfs; nur der Versorgungslauf rechnet auch eine Herbstgründung. */
let T0 = Date.parse("2027-01-20T00:00:00Z");
const DORF = JSON.parse(readFileSync(resolve(HIER, "kaeufe.json"), "utf8")) as Record<Lage, { satzung: W.CharterPath; kaeufe: [string, number][] }>;
const LAGEN: Lage[] = ["grain", "workshop", "gateway"], KAUFTAGE = [1, 3, 5, 10], DAUER = 60, PLAETZE = 60, BAU = "university1";
const TAGE = [10, 20, 30, 50, 75, 120, 160, 200, 250, 295], DORFLAEUFE: [Lage, number][] = [["grain", 1], ["workshop", 1], ["gateway", 1], ["grain", 2]];

function welt(ort: Lage, bought: Kauf[]): Seed[] {
  const [x, y] = LOCATIONS[ort]!.at;
  const nb = (id: string, dx: number) => ({ id, name: id, owner: "nb", x: x + dx, y, hue: 0, realm: "europe", created_at: new Date(T0 - 60 * D).toISOString() });
  return [{ id: `00000000-hp-${ort}`, name: "S", owner: "s", x, y, hue: 0, realm: "europe", user_id: "s", created_at: new Date(T0).toISOString(), charter: { path: DORF[ort].satzung, at: T0 + D }, bought,
    roads: [{ target: "nb1", at: T0 + 14 * D }, { target: "nb2", at: T0 + 45 * D }], civicRoads: [{ at: T0 + 14 * D }, { at: T0 + 45 * D }] }, nb("nb1", 40), nb("nb2", -40)] as unknown as Seed[];
}
const kaeufe = (ort: Lage): Kauf[] => DORF[ort].kaeufe.map(([item, tag]) => ({ item, at: T0 + tag * D }));
/** Schaltet die Regel um und vergisst über den Kartenwechsel jeden Zwischenspeicher des Spiels. Im Spiel steht der Stichtag fest; nur hier laufen beide
 *  Regeln in einem Prozess, und nicht jeder Speicher kennt den Schalter (leaveMemo in households.ts: welche Familie gerade verreist ist). */
const tausch = (an: boolean) => { if (an) PLATZTAUSCH_TEST["europe"] = T0 - 60 * D; else delete PLATZTAUSCH_TEST["europe"]; W.clearPlanCaches(); setRealm("asia"); setRealm("europe"); };

/** Was an einem Tag gezählt wird. Bewohnt = Wohnungen − unbewohnbar − verreist. */
export type Stand = { wohnungen: number; unbewohnbar: number; verreist: number; bewohnt: number; brand: string; wasser: string; neubau: string };
export function stand(w: Seed[], t: number): Stand {
  const s = w[0]!, tt = townTiles(s, w, t), wohnungen = belegtePlaetze(s, w, t, tt.byKind, Infinity) ?? -1;
  const da = occupiedHomes(s, w, t, tt.byKind, false).length, bewohnt = occupiedHomes(s, w, t, tt.byKind).length;
  const l: Record<"brand" | "wasser" | "neubau", string[]> = { brand: [], wasser: [], neubau: [] };
  for (const [x, y] of tt.sites) { const b = W.structureAt(x, y, w, t)!; if (HOME_SIZES[b.homeKind ?? b.kind]) l[b.burnt ? "brand" : b.doneAt === undefined ? "wasser" : "neubau"].push(`${x - s.x}/${y - s.y}`); }
  return { wohnungen, unbewohnbar: wohnungen - da, verreist: da - bewohnt, bewohnt, brand: l.brand.join(" "), wasser: l.wasser.join(" "), neubau: l.neubau.join(" ") };
}

const KOPF_KAEUFE = "regel;lage;kauftag;dx;dy;feld;wohnungen_am_kauftag;tage_wohnungen_weniger;kleinste_diff_wohnungen;tage_bewohnt_weniger;kleinste_diff_bewohnt;groesste_diff_bewohnt";
const KOPF_TAGE = "regel;lage;kauftag;dx;dy;tag_nach_kauf;wohnungen_ohne;wohnungen_mit;unbewohnbar_ohne;unbewohnbar_mit;verreist_ohne;verreist_mit;bewohnt_ohne;bewohnt_mit;brand_ohne;brand_mit;hochwasser_ohne;hochwasser_mit;neubau_ohne;neubau_mit";
/** Die Käufe vor dem gemessenen Kauf mit ihren Plätzen, und die erlaubten Plätze eines Baus unter einer Regel. */
function vorher(ort: Lage, jetzt: number) {
  // Beide Regeln vergleichen dieselben Käufe. Frühere Bauten stehen deshalb nur, wo beide Regeln sie erlauben; der gemessene Kauf
  // wird unter jeder Regel gerechnet, die ihn erlaubt (mit Platztausch kann auf dem Feld schon ein umgezogenes Haus stehen: Feld „verboten“).
  const orteBei = (an: boolean, item: string, b: Kauf[], t: number) => { tausch(an); const w = welt(ort, b); return goodSpots(item, w[0]!, w, t, (a: number, z: number) => W.canPlaceSpecial(item, a, z, w[0]!, w, t) === null) as [number, number][]; };
  const orte = (item: string, b: Kauf[], t: number) => { const auch = new Set(orteBei(true, item, b, t).map(String)); return orteBei(false, item, b, t).filter((p) => auch.has(String(p))); };
  let own: Kauf[] = [], i = 0;
  for (const b of kaeufe(ort).filter((q) => q.at <= jetzt && q.item !== BAU).sort((a, z) => a.at - z.at)) {
    i++; if (!W.SPECIAL_KIND[b.item]) { own = [...own, b]; continue; }
    const o = orte(b.item, own, b.at), p = o.length ? o[Math.floor(W.hash(i, 7, 99) * o.length)]! : null; own = [...own, p ? { ...b, x: p[0], y: p[1] } : b];
  }
  return { own, orteBei };
}
export function kaufLauf(ort: Lage, tag: number, nur?: (dx: number, dy: number) => boolean): { kaeufe: string[]; tage: string[] } {
  const [x, y] = LOCATIONS[ort]!.at, jetzt = T0 + tag * D, out = { kaeufe: [] as string[], tage: [] as string[] };
  {
    const { own, orteBei } = vorher(ort, jetzt);
    const erlaubt = [false, true].map((an) => new Set(orteBei(an, BAU, own, jetzt).map(String))), beide = [...new Set([...erlaubt[0]!, ...erlaubt[1]!])].map((q) => q.split(",").map(Number) as [number, number]);
    const wahl = beide.map((p) => [W.hash(p[0], p[1], 31), p] as const).sort((a, b) => a[0] - b[0] || a[1][0] - b[1][0] || a[1][1] - b[1][1]).slice(0, PLAETZE).map((q) => q[1]).filter((p) => !nur || nur(p[0] - x, p[1] - y));
    tausch(false); const w0 = welt(ort, own), pl = W.villagePlan(w0[0]!, w0, W.effAge(w0[0]!, w0, jetzt), jetzt);
    const haus = (p: [number, number]) => [[0, 0], ...W.FOOT2_BACK].some(([a, b]) => { const e = pl?.tab.lots.get((p[1] + b!) * W.MAP + p[0] + a!); return !!e?.kind && W.PLAN_HOMES.has(e.kind); });
    for (const an of [false, true]) {
      tausch(an); const regel = an ? "platztausch" : "heute";
      const lauf = (b: Kauf[]) => { const w = welt(ort, b); return Array.from({ length: DAUER }, (_, d) => stand(w, jetzt + (d + 1) * D - 1000)); }, ohne = lauf(own);
      for (const p of wahl) {
        if (!erlaubt[an ? 1 : 0]!.has(String(p))) { out.kaeufe.push(`${regel};${ort};${tag};${p[0] - x};${p[1] - y};verboten;${ohne[0]!.wohnungen};;;;;`); continue; }
        const mit = lauf([...own, { item: BAU, at: jetzt, x: p[0], y: p[1] }]), wo = mit.map((m, d) => m.wohnungen - ohne[d]!.wohnungen), be = mit.map((m, d) => m.bewohnt - ohne[d]!.bewohnt), ort5 = `${regel};${ort};${tag};${p[0] - x};${p[1] - y}`;
        out.kaeufe.push([ort5, haus(p) ? "hausplatz" : "frei", ohne[0]!.wohnungen, wo.filter((q) => q < 0).length, Math.min(...wo), be.filter((q) => q < 0).length, Math.min(...be), Math.max(...be)].join(";"));
        mit.forEach((m, d) => { const o = ohne[d]!; if (wo[d] || be[d]) out.tage.push([ort5, d + 1, o.wohnungen, m.wohnungen, o.unbewohnbar, m.unbewohnbar, o.verreist, m.verreist, o.bewohnt, m.bewohnt, o.brand, m.brand, o.wasser, m.wasser, o.neubau, m.neubau].join(";")); });
      }
    }
    tausch(false);
  }
  return out;
}

/** Ein Haushalt mit seiner Stelle im Dorfplan: der umgezogene Hausplatz behält sie, daran werden zwei Dörfer verglichen. */
type Zeile = { h: Household; id: string; stand: keyof typeof ESTATE_TAX; wurf: number; hof: number };
function zeilen(w: Seed[], t: number): { z: Map<string, Zeile>; anteile: { skilled: number; wealthy: number }; steuer: number; veranlagt: number; einwohner: number; st: Stand } {
  const s = w[0]!, tt = townTiles(s, w, t), hh = occupiedHomes(s, w, t, tt.byKind), tax = residentTax(s, w, t), anteile = taxSharesAt(s, w, t, tax.population).shares, pl = W.villagePlan(s, w, W.effAge(s, w, t), t), z = new Map<string, Zeile>();
  for (const h of hh) {
    const [hx, hy] = h.home, k = hy * W.MAP + hx, gast = h.gast, // wer beim Nachbarn wohnt, bis sein Haus steht, zählt als Familie dieses Hauses
      her = gast ? gast.von[1]! * W.MAP + gast.von[0]! : W.umgezogenVon(s, w, k, t), von = pl?.tab.neu?.her.has(k) ? k : her, n = gast ? [...pl!.tab.neu!.wart.values()].find((q) => q.von === her)!.n : pl && von === k ? W.planOrder(pl, hx, hy) : null, unit = gast?.unit ?? h.unit ?? 0, r = HOME_SIZES[h.kind]!;
    const wurf = r[0] + Math.floor(W.hash(her % W.MAP, Math.floor(her / W.MAP), 400 + unit * 40) * (r[1] - r[0] + 1));
    z.set(`${n !== null && n >= 0 ? `n${n}` : `${(von % W.MAP) - s.x}/${Math.floor(von / W.MAP) - s.y}`}|${unit}`, { h, id: `${hx},${hy}`, stand: estateOf(anteile, hx, hy), wurf, hof: h.size - wurf });
  }
  return { z, anteile, steuer: tax.income, veranlagt: tax.assessed, einwohner: tax.population, st: stand(w, t) };
}
/**
 * Zerlegt die Steuerdifferenz b − a der Reihe nach, bis nichts übrig bleibt: Haushalte, die nur ein Dorf hat; Familiengröße und
 * Stand, die das Spiel aus dem Feld des Hauses würfelt (die Größe nimmt ein umgezogenes Haus mit, den Stand nicht); Gesinde (Scheune neben dem Hof); andere Hausart;
 * Standesanteile des ganzen Dorfs; Krankheit, Rundung und Handelszuschlag.
 */
export function zerlege(a: ReturnType<typeof zeilen>, b: ReturnType<typeof zeilen>) {
  const o = { belegung: 0, groesse_feld: 0, stand_feld: 0, gesinde: 0, hausart: 0, anteile: 0, rest: 0 }, T = ESTATE_TAX;
  for (const [k, q] of b.z) if (!a.z.has(k)) o.belegung += q.h.size * T[q.stand];
  for (const [k, p] of a.z) {
    const q = b.z.get(k); if (!q) { o.belegung -= p.h.size * T[p.stand]; continue; }
    const art = p.h.kind !== q.h.kind; let v = p.h.size * T[p.stand];
    const setz = (f: "groesse_feld" | "stand_feld" | "gesinde" | "hausart" | "anteile", n: number) => { o[f] += n - v; v = n; };
    setz(art ? "hausart" : "groesse_feld", (q.wurf + p.hof) * T[p.stand]);
    setz("gesinde", q.h.size * T[p.stand]);
    setz("stand_feld", q.h.size * T[estateOf(a.anteile, q.h.home[0], q.h.home[1])]);
    setz("anteile", q.h.size * T[q.stand]);
  }
  o.rest = b.steuer - a.steuer - (o.belegung + o.groesse_feld + o.stand_feld + o.gesinde + o.hausart + o.anteile);
  return o;
}
const TEILE = ["belegung", "groesse_feld", "stand_feld", "gesinde", "hausart", "anteile", "rest"] as const;
const KOPF_DORF = `lage;satz;tag;${["unberuehrt", "heute", "tausch"].flatMap((n) => ["wohnungen", "unbewohnbar", "verreist", "bewohnt", "einwohner", "steuer"].map((f) => `${f}_${n}`)).join(";")};${["tausch_gegen_heute", "tausch_gegen_unberuehrt"].flatMap((n) => ["steuer", ...TEILE].map((f) => `${n}_${f}`)).join(";")}`;
export function dorfLauf(ort: Lage, satz: number): string[] {
  const [x, y] = LOCATIONS[ort]!.at, out: string[] = [];
  {
    tausch(true); let own: Kauf[] = [], i = satz * 100;
    for (const b of kaeufe(ort).sort((a, z) => a.at - z.at)) {
      i++; if (!W.SPECIAL_KIND[b.item]) { own = [...own, b]; continue; }
      const w = welt(ort, own), o: [number, number][] = [];
      for (let dy = -20; dy <= 20; dy++) for (let dx = -20; dx <= 20; dx++) if (W.canPlaceSpecial(b.item, x + dx, y + dy, w[0]!, w, b.at) === null) o.push([x + dx, y + dy]);
      const p = o.length ? o[Math.floor(W.hash(i, 7, 99) * o.length)]! : null; own = [...own, p ? { ...b, x: p[0], y: p[1] } : b];
    }
    // „unberührt“: dieselben Bauten weit außerhalb, mit Abstand. Überlappen sich dort zwei, setzt das Spiel einen davon selbst in den
    // Ort – die erste Messung (31.12.2026) hatte diesen Fehler (Küste, Theater ab Tag 136 auf einem Hüttenfeld) und sah 2 Haushalte zu wenig.
    let j = 0; const leer = own.map((b) => (W.SPECIAL_KIND[b.item] ? { ...b, x: x + 60 + 3 * (j % 8), y: y + 3 * Math.floor(j++ / 8) } : b));
    for (const k of W.specialSites(welt(ort, leer)[0]!).keys()) if (Math.hypot((k % W.MAP) - x, Math.floor(k / W.MAP) - y) < 50) throw new Error("Vergleichsdorf: ein Bau steht im Ort");
    const lauf = (b: Kauf[], an: boolean) => { tausch(an); const w = welt(ort, b); return TAGE.map((d) => zeilen(w, T0 + d * D - 1000)); };
    const u = lauf(leer, false), h = lauf(own, false), m = lauf(own, true); tausch(false);
    TAGE.forEach((d, j) => {
      const f = (q: ReturnType<typeof zeilen>) => [q.st.wohnungen, q.st.unbewohnbar, q.st.verreist, q.st.bewohnt, q.einwohner, q.steuer], g = (a: ReturnType<typeof zeilen>) => { const o = zerlege(a, m[j]!); return [m[j]!.steuer - a.steuer, ...TEILE.map((k) => o[k])]; };
      out.push([ort, satz, d, ...f(u[j]!), ...f(h[j]!), ...f(m[j]!), ...g(h[j]!), ...g(u[j]!)].join(";"));
    });
  }
  return out;
}

const KOPF_VERSORGUNG = `gruendung;lage;kauftag;dx;dy;dorftag;${["haushalte", "felder", "ungedeckt", "grenze"].flatMap((f) => ["heute", "tausch"].flatMap((g) => [`${f}_${g}_ohne`, `${f}_${g}_mit`])).join(";")}`;
const VERSORGT = 100;
/**
 * Käufe in einem gekoppelten Dorf mit wirklich gerechneten Versorgungstagen: Schonfrist (45 Tage) und Anfangsbestand E9 wie im Spiel, danach
 * 100 Dorftage mit Zuzugsentscheidung, Ernte und Bedarf (gekoppelterTag). Bis zu 2 Hausplätze je Kauftag; ein Kauf vor und einer nach der Schonfrist,
 * dazu eine Gründung im Herbst, bei der die Nahrung den Zuzug begrenzt.
 */
export function versorgungsLauf(ort: Lage, tag: number, gruendung = "2027-01-20", umfang: { plaetze?: number; tage?: number } = {}): string[] {
  const jan = T0; T0 = Date.parse(`${gruendung}T00:00:00Z`);
  try { return versorgt(ort, tag, gruendung, umfang.plaetze ?? 2, umfang.tage ?? VERSORGT); } finally { T0 = jan; }
}
function versorgt(ort: Lage, tag: number, gruendung: string, plaetze: number, tage: number): string[] {
  const [x, y] = LOCATIONS[ort]!.at, out: string[] = [], at = T0 + tag * D;
  {
    const kette = (b: Kauf[], an: boolean) => {
      tausch(an); let dorf = welt(ort, b)[0]!, bisher: number | null = null; const nb = welt(ort, b).slice(1), start = ersterTag(dorf, T0 - 60 * D), w0 = inGruendungsfolge([dorf, ...nb]);
      let bestand = anfangsbestandFuer({ dorf, welt: w0, stichtag: T0 - 60 * D }).bestand; const l: { n: number; f: number; u: number; g: string }[] = [];
      for (let d = start; d < start + tage; d++) {
        const q = gekoppelterTag({ dorf, welt: inGruendungsfolge([dorf, ...nb]), tag: d, bestand, bisher }); dorf = q.dorf; bestand = q.ergebnis.bestand; bisher = q.zuzug.haushalte;
        const tt = townTiles(dorf, inGruendungsfolge([dorf, ...nb]), T0 + d * D); l.push({ n: bisher, f: ["field", "garden", "pasture"].reduce((a, k) => a + (tt.byKind.get(k as W.Kind)?.length ?? 0), 0), u: q.ergebnis.ungedeckt, g: q.zuzug.grenze });
      }
      return { start, l };
    };
    const { own, orteBei } = vorher(ort, at), beide = new Set(orteBei(true, BAU, own, at).map(String)), frei = orteBei(false, BAU, own, at).filter((p) => beide.has(String(p)));
    tausch(false); const w0 = welt(ort, own), pl = W.villagePlan(w0[0]!, w0, W.effAge(w0[0]!, w0, at), at)!;
    const haus = (p: [number, number]) => { const e = pl.tab.lots.get(p[1] * W.MAP + p[0]); return !!e?.kind && W.PLAN_HOMES.has(e.kind) && e.cross === Infinity && e.prov < pl.age + 400; };
    const wahl = frei.filter(haus).sort((a, b) => W.hash(a[0], a[1], 31) - W.hash(b[0], b[1], 31)).slice(0, plaetze), ohneH = kette(own, false), ohneT = kette(own, true);
    for (const p of wahl) {
      const b = [...own, { item: BAU, at, x: p[0], y: p[1] }], h = kette(b, false), m = kette(b, true);
      ohneH.l.forEach((o, i) => { const f = (k: "n" | "f" | "u" | "g") => [o[k], h.l[i]![k], ohneT.l[i]![k], m.l[i]![k]]; out.push([gruendung, ort, tag, p[0] - x, p[1] - y, ohneH.start + i, ...f("n"), ...f("f"), ...f("u"), ...f("g")].join(";")); });
    }
    tausch(false);
  }
  return out;
}

const ZW_ABSTAENDE = [[12, -6], [19, 9], [15, 0], [26, -6], [0, 17], [-14, 11], [22, 13], [40, 0], [-30, 28], [8, 41]] as const, ZW_TAGE = [0.1, 1, 1.9, 2.1, 3, 5, 8, 12, 17, 23, 30, 45, 70, 100];
const KOPF_ZWILLING = "lage;dx;dy;abstand;altersunterschied;tage_nach_zusammenwachsen;feld_der_alten_regel;platz_dx;platz_dy;tage_mit_abweichung_tausch;kleinste_diff_wohnungen_tausch;groesste_diff_wohnungen_tausch;kleinste_diff_bewohnt_tausch;groesste_diff_bewohnt_tausch";
const ISO = (t: number) => new Date(t).toISOString();
const ZW_KAEUFE = (t0: number) => ["hunter", "fisher", "herbs", "granary", "backhaus", "granary2", "backhaus2", "smokehouse"].map((item, i) => ({ item, at: t0 + (i + 1) * 0.5 * D }));
/** Ein vergebener Platz (twin_sites). Die Vergleichswelt bekommt denselben Bau auf Kachel 0 weit draußen: gleiches Wachstum, kein Feld weg. */
const vergeben = (w: Seed[], k: number, at: number) => mitZwillingen(w, [{ a_seed: "zw-n", b_seed: "zw-s", work: "hall", x: k % W.MAP, y: Math.floor(k / W.MAP), created_at: ISO(at) }]);
/** Der gemeinsame Bau zweier Zwillingsdörfer (zwillingsplatz.ts), mit Platztausch, je Zeitpunkt und Dorf gegen dieselbe Welt ohne ihn. */
export function zwillingsLauf(ort: Lage): string[] {
  const [x, y] = LOCATIONS[ort]!.at, fern = LOCATIONS[ort === "grain" ? "workshop" : "grain"]!.at, out: string[] = [];
  const paar = (dx: number, dy: number, alter: number, bau: number | null): Seed[] => {
    const dorf = (id: string, a: number, b: number, t0: number, partner: string, e: object) => ({ id, name: id, owner: id, user_id: id, x: a, y: b, hue: 0, realm: "europe", created_at: ISO(t0), charter: { path: "farm", at: t0 + D }, bought: ZW_KAEUFE(t0), ...(bau ? { works: [{ partner, work: "hall", cost: 300, at: bau }] } : {}), ...e });
    return [dorf("zw-s", x, y, T0, "zw-n", { roads: [{ target: "zw-n", at: T0 + D }] }), dorf("zw-n", x + dx, y + dy, T0 - alter * D, "zw-s", {}), { id: "fern", name: "f", owner: "f", x: fern[0], y: fern[1], hue: 0, realm: "europe", created_at: ISO(T0 - 300 * D) }] as unknown as Seed[];
  };
  const zahl = (w: Seed[], ab: number) => ZW_TAGE.flatMap((d) => [0, 1].map((i) => { const t = ab + d * D, n = townTiles(w[i]!, w, t).byKind; return [belegtePlaetze(w[i]!, w, t, n, Infinity)!, occupiedHomes(w[i]!, w, t, n).length] as const; }));
  for (const [dx, dy] of ZW_ABSTAENDE) for (const alter of [20, 150]) {
    tausch(false); const leer = paar(dx, dy, alter, null), l = W.links(leer)[0], ts = l ? W.twinSince(l, leer) : null; if (!l || !ts) continue;
    const m = Math.floor(l.tiles.length / 2), [ax, ay] = l.tiles[m - 1]!, [bx, by] = l.tiles[m + 1]!, ux = l.tiles[m]![0] + (-Math.sign(by - ay) * 2 || 2), uy = l.tiles[m]![1] + Math.sign(bx - ax) * 2;
    for (const nach of [1, 20, 60]) {
      const at = ts + nach * D; tausch(false); const feld = W.structureAt(ux, uy, leer, at)?.kind ?? (W.buildable(W.terrain(ux, uy)) ? "frei" : "kein Bauland");
      tausch(true); const k = zwillingsplatzFuer(l, leer, at), kopf = [ort, dx, dy, Math.round(Math.hypot(dx, dy)), alter, nach, feld];
      if (k === null) { out.push([...kopf, "", "", ...Array(7).fill("")].join(";").replace(/;$/, "")); continue; } // kein Platz: keine Zahlung, kein Bau
      const o = zahl(vergeben(paar(dx, dy, alter, at), 0, at), at), n = zahl(vergeben(paar(dx, dy, alter, at), k, at), at), diff = (q: typeof o, f: 0 | 1) => q.map((v, i) => v[f] - o[i]![f]), nw = diff(n, 0), nb = diff(n, 1);
      out.push([...kopf, (k % W.MAP) - ux, Math.floor(k / W.MAP) - uy, nw.filter((v, i) => v || nb[i]).length, Math.min(...nw), Math.max(...nw), Math.min(...nb), Math.max(...nb)].join(";"));
    }
  }
  tausch(false);
  return out;
}
const KOPF_GRUENDUNG = "lage;partner_dx;partner_dy;neu_dx;neu_dy;gesperrt;abweichungen;min_wohnungen;max_wohnungen;min_bewohnt;max_bewohnt";
const GR_ABSTAENDE = [[80, 0], [0, 85], [-80, 20], [95, 30]] as const, GR_TAGE = [0.2, 1, 2, 3, 5, 10, 30, 90];
/** Gründungen rund um einen vergebenen Platz (neu_dx/neu_dy: Lage des neuen Dorfs vom Platz aus), alle drei Dörfer gegen dieselbe Welt mit dem
 *  Bau weit draußen. Gesperrte Gründungen (platzSperrtGruendung) lehnt der Server ab; sie werden nur gezählt. */
export function gruendungsLauf(ort: Lage, jede = 9, nur?: (dx: number, dy: number, ox: number, oy: number) => boolean): string[] {
  const [x, y] = LOCATIONS[ort]!.at, out: string[] = []; let j = 0; tausch(true);
  const at = T0 + D, t0 = at + 5 * D, dorf = (id: string, a: number, b: number, t: number, e: object = {}) => ({ id, name: id, owner: id, user_id: id, x: a, y: b, hue: 0, realm: "europe", created_at: ISO(t), charter: { path: "farm", at: t + D }, bought: ZW_KAEUFE(t), ...e }) as unknown as Seed;
  for (const [dx, dy] of GR_ABSTAENDE) {
    if (!W.buildable(W.terrain(x + dx, y + dy))) continue;
    const w = [dorf("zw-s", x, y, T0 - 900 * D, { roads: [{ target: "zw-n", at: T0 - 890 * D }] }), dorf("zw-n", x + dx, y + dy, T0 - 899 * D)], l = W.links(w)[0], k = l ? zwillingsplatzFuer(l, w, at) : null; if (k === null) continue;
    const welt = vergeben(w, k, at);
    for (let ox = -12; ox <= 12; ox++) for (let oy = -12; oy <= 12; oy++) {
      const c = dorf("neu", (k % W.MAP) + ox, Math.floor(k / W.MAP) + oy, t0); if (W.canPlant(c.x, c.y, w) !== null) continue;
      if (nur ? !nur(dx, dy, ox, oy) : ++j % jede) continue;
      if (platzSperrtGruendung(c, welt)) { out.push([ort, dx, dy, ox, oy, 1, "", "", "", "", ""].join(";")); continue; }
      const zahl = (v: Seed[]) => GR_TAGE.flatMap((d) => v.map((s) => { const t = t0 + d * D, n = townTiles(s, v, t).byKind; return [belegtePlaetze(s, v, t, n, Infinity)!, occupiedHomes(s, v, t, n).length] as const; }));
      const o = zahl(vergeben([...w, c], 0, at)), n = zahl(vergeben([...w, c], k, at)), nw = n.map((v, i) => v[0] - o[i]![0]), nb = n.map((v, i) => v[1] - o[i]![1]);
      out.push([ort, dx, dy, ox, oy, 0, nw.filter((v, i) => v || nb[i]).length, Math.min(...nw), Math.max(...nw), Math.min(...nb), Math.max(...nb)].join(";"));
    }
  }
  tausch(false);
  return out;
}

const KOPF_ZWVERSORGUNG = "gruendung;lage;dx;dy;dorf;zahlung_dorftag;tage;felder_differenz;tage_feld_weniger;tage_nahrungsgrenze;tage_haushalte_weniger;groesster_rueckstand;tage_weniger_als_ohne_bau;groesster_rueckstand_ohne_bau;haushaltstage_gegen_ohne_bau;ungedeckt_mit;ungedeckt_fern;getreide_differenz_ende";
const ZW_VERSORGT = [[26, -6], [22, 13], [40, 0]] as const;
/**
 * Der gemeinsame Bau in gekoppelten Dörfern mit wirklich gerechneten Versorgungstagen: Schonfrist und Anfangsbestand wie im Spiel, Zahlung am zehnten
 * Versorgungstag (oder sobald die Dörfer Zwillinge sind), danach 60 Tage. Beide Dörfer sind gekoppelt, die Welt steht in der Reihenfolge des Servers,
 * und der Platz wird in genau dem Stand gesucht, den die Tage bis dahin ergeben haben. Je Dorf gegen dieselbe Welt mit dem Bau weit draußen (gleiche
 * Wirkung, kein Feld weg) und gegen dieselbe Welt ohne Zahlung.
 */
export function zwillingsVersorgung(ort: Lage, gruendung: string, abstand: number, tage = 60): string[] {
  const [x, y] = LOCATIONS[ort]!.at, [dx, dy] = ZW_VERSORGT[abstand]!, t0 = Date.parse(`${gruendung}T00:00:00Z`), out: string[] = []; tausch(true);
  const dorf = (id: string, a: number, b: number, partner: string, bau: number | null, e: object = {}) => ({ id, name: id, owner: id, user_id: id, x: a, y: b, hue: 0, realm: "europe", created_at: ISO(t0), charter: { path: "farm", at: t0 + D }, bought: ZW_KAEUFE(t0), ...(bau ? { works: [{ partner, work: "hall", cost: 300, at: bau }] } : {}), ...e });
  const paar = (bau: number | null) => inGruendungsfolge([dorf("zw-s", x, y, "zw-n", bau, { roads: [{ target: "zw-n", at: t0 + D }] }), dorf("zw-n", x + dx, y + dy, "zw-s", bau)] as unknown as Seed[]);
  const leer = paar(null), l = W.links(leer)[0], ts = l ? W.twinSince(l, leer) : null, start = ersterTag(leer[0]!, t0 - 60 * D); if (!l || !ts) { tausch(false); return out; }
  const at = Math.max(ts, t0 + (start + 9) * D) + 0.3 * D, zahltag = Math.ceil((at - t0) / D);
  type Stand = { zuzug: Seed["zuzug"]; bisher: number | null; bestand: ReturnType<typeof anfangsbestandFuer>["bestand"] }; type Tag = { n: number; f: number; u: number; g: string; b: number };
  const mit = (w: Seed[], st: Stand[]) => w.map((s, i) => (st[i]!.zuzug ? { ...s, zuzug: st[i]!.zuzug! } : s));
  const kette = (w0: () => Seed[], von: number, bis: number, st: Stand[]): { st: Stand[]; z: Tag[][] } => {
    const z: Tag[][] = [[], []];
    for (let d = von; d < bis; d++) {
      const w = mit(w0(), st);
      st = st.map((v, i) => {
        const q = gekoppelterTag({ dorf: w[i]!, welt: w, tag: d, bestand: v.bestand, bisher: v.bisher }), n = townTiles(q.dorf, w.map((s, j) => (j === i ? q.dorf : s)), t0 + d * D).byKind;
        z[i]!.push({ n: q.zuzug.haushalte, f: (["field", "garden", "pasture"] as W.Kind[]).reduce((a, r) => a + (n.get(r)?.length ?? 0), 0), u: q.ergebnis.ungedeckt, g: q.zuzug.grenze, b: q.ergebnis.bestand.getreide });
        return { zuzug: q.dorf.zuzug, bestand: q.ergebnis.bestand, bisher: q.zuzug.haushalte };
      });
    }
    return { st, z };
  };
  const vor = kette(() => paar(null), start, zahltag, leer.map((s) => ({ zuzug: undefined, bisher: null, bestand: anfangsbestandFuer({ dorf: s, welt: leer, stichtag: t0 - 60 * D }).bestand }))).st;
  const jetzt = mit(paar(null), vor), k = zwillingsplatzFuer(W.links(jetzt)[0]!, jetzt, at); if (k === null) { out.push([gruendung, ort, dx, dy, "kein Platz", zahltag, ...Array(12).fill("")].join(";")); tausch(false); return out; }
  const danach = (w0: () => Seed[]) => kette(w0, zahltag, zahltag + tage, vor).z, echt = danach(() => vergeben(paar(at), k, at)), fern = danach(() => vergeben(paar(at), 0, at)), ohne = danach(() => paar(null));
  leer.forEach((s, i) => {
    const e = echt[i]!, g = fern[i]!, o = ohne[i]!, n = e.map((v, j) => v.n - g[j]!.n), f = e.map((v, j) => v.f - g[j]!.f), summe = (a: Tag[]) => a.reduce((q, v) => q + v.u, 0);
    out.push([gruendung, ort, dx, dy, s.id === "zw-s" ? "gruender" : "partner", zahltag, e.length, Math.min(...f), f.filter((v) => v < 0).length, e.filter((v) => v.g === "nahrung").length, n.filter((v) => v < 0).length, Math.min(0, ...n), e.filter((v, j) => v.n < o[j]!.n).length, Math.min(0, ...e.map((v, j) => v.n - o[j]!.n)), e.reduce((q, v, j) => q + v.n - o[j]!.n, 0), summe(e), summe(g), e.at(-1)!.b - g.at(-1)!.b].join(";"));
  });
  tausch(false); return out;
}

const sha = (texte: (string | Buffer)[]) => { const h = createHash("sha256"); for (const t of texte) h.update(t); return h.digest("hex").slice(0, 16); };
/** Prüfsumme dieses Skripts und seiner Kaufliste. */
export const skriptSumme = () => sha(["messung.ts", "kaeufe.json"].map((f) => readFileSync(resolve(HIER, f))));
/** Prüfsumme des Spielcodes: src/game und src/game/versorgung ohne Tests. Nur zur Einordnung, sie ändert sich mit jeder Regel. */
export const codeSumme = () => sha(["src/game", "src/game/versorgung"].flatMap((o) => { const g = resolve(WURZEL, o); return readdirSync(g).filter((f) => f.endsWith(".ts") && !f.includes(".test.") && !f.includes(".bench.")).sort().map((f) => readFileSync(resolve(g, f))); }));

/** Ein Lauf in einem eigenen Prozess (gleiche Laufzeit, gleiche Lader). */
const kind = (args: string[]) => new Promise<string>((ok, nein) => {
  const p = spawn(process.execPath, [...process.execArgv, import.meta.filename, "teil", ...args], { cwd: WURZEL, stdio: ["ignore", "pipe", "inherit"] }); let t = "";
  p.stdout.on("data", (d: Buffer) => { t += d.toString(); }); p.on("error", nein); p.on("close", (c) => (c ? nein(new Error(`Lauf ${args.join(" ")} gescheitert`)) : ok(t)));
});
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if ("Bun" in globalThis) throw new Error("Bitte mit Node rechnen: npx tsx scripts/platztausch/messung.ts");
  const [a, b, c, d, e] = process.argv.slice(2);
  if (a === "teil") {
    if (b === "kaeufe") process.stdout.write(JSON.stringify(kaufLauf(c as Lage, Number(d)))); else if (b === "gruendung") process.stdout.write(JSON.stringify({ gruendung: gruendungsLauf(c as Lage) })); else if (b === "zwversorgung") process.stdout.write(JSON.stringify({ zwversorgung: zwillingsVersorgung(c as Lage, d!, Number(e)) })); else if (b === "zwilling") process.stdout.write(JSON.stringify({ zwilling: zwillingsLauf(c as Lage) })); else if (b === "versorgung") process.stdout.write(JSON.stringify({ versorgung: versorgungsLauf(c as Lage, Number(d), e) })); else process.stdout.write(JSON.stringify({ dorf: dorfLauf(c as Lage, Number(d)) }));
  } else {
    const jobs = [...DORFLAEUFE.map(([o, n]) => ["dorf", o, n] as const), ...LAGEN.flatMap((o) => ([[5, "2027-01-20"], [60, "2027-01-20"], [60, "2027-09-20"]] as const).map(([t, g]) => ["versorgung", o, t, g] as const)), ...LAGEN.map((o) => ["zwilling", o] as const), ...LAGEN.map((o) => ["gruendung", o] as const), ...LAGEN.flatMap((o) => ["2027-01-20", "2027-09-20"].flatMap((g) => ZW_VERSORGT.map((_, i) => ["zwversorgung", o, g, i] as const))), ...LAGEN.flatMap((o) => KAUFTAGE.map((t) => ["kaeufe", o, t] as const))], erg: Record<string, string[]>[] = [];
    let n = 0; const einer = async () => { while (n < jobs.length) { const j = n++; erg[j] = JSON.parse(await kind(jobs[j]!.map(String))); } };
    await Promise.all(Array.from({ length: Number(process.env["SIM_JOBS"] ?? cpus().length) }, einer));
    const kopf = `# Skript ${skriptSumme()} · Spielcode ${codeSumme()} · npx tsx scripts/platztausch/messung.ts`, alle = (k: string) => erg.flatMap((e) => e[k] ?? []);
    const dateien: [string, string, string[]][] = [["platztausch-kaeufe.csv", KOPF_KAEUFE, alle("kaeufe")], ["platztausch-tage.csv", KOPF_TAGE, alle("tage")], ["platztausch-dorf.csv", KOPF_DORF, alle("dorf")], ["platztausch-versorgung.csv", KOPF_VERSORGUNG, alle("versorgung")], ["platztausch-zwilling.csv", KOPF_ZWILLING, alle("zwilling")], ["platztausch-gruendung.csv", KOPF_GRUENDUNG, alle("gruendung")], ["platztausch-zwilling-versorgung.csv", KOPF_ZWVERSORGUNG, alle("zwversorgung")]]; let gut = true;
    for (const [f, k, z] of dateien) {
      const pfad = resolve(process.env["AUSGABE"] ?? resolve(WURZEL, "docs/validierung"), f), neu = `${kopf}\n${k}\n${z.join("\n")}\n`;
      if (a === "--pruefe") { const alt = readFileSync(pfad, "utf8"), ohne = (q: string) => q.slice(q.indexOf("\n")), gleich = ohne(alt) === ohne(neu); gut &&= gleich; console.log(`${f}: ${gleich ? "gleich" : "ABWEICHUNG"} (${z.length} Zeilen), Kopf ${alt.split("\n")[0] === kopf ? "gleich" : "anders"}`); }
      else { writeFileSync(pfad, neu); console.log(`${f}: ${z.length} Zeilen`); }
    }
    if (!gut) process.exit(1);
  }
}
