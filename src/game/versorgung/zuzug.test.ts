/** FT4 E1: Zuzug an die Versorgung gekoppelt (zuzug.ts, docs/ft4-e1-zuzug.md). Kurze Läufe; die zwölf Gründungsmonate stehen im Dokument. */
import { execSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { chronikWelt, HEUTE } from "../../../scripts/chronik-120/welt";
import { economyWorldAt } from "../economy-world";
import { bauziel, belegtePlaetze, householdsOf, townTiles, zugelassen } from "../households";
import { labourOf, nahrungsrang, rosterOf } from "../people";
import { residentTax } from "../resident-tax";
import { simulate } from "../simulation/engine";
import { PROFILES } from "../simulation/profiles";
import type { SimConfig } from "../simulation/types";
import { kurveB, kurveBSince } from "../growth-curve";
import { effAge, PLAN_DEMAND_SINCE, seedsKey, structureAt, type Kind, type Seed } from "../world";
import { leererBestand, type Eingabe, type Person } from "./dorftag";
import { tagesende, TAG_MS, versorgungstag, vollendeteTage } from "./versorgungstag";
import { PARAMETER, parameterSatz, pruefSatz } from "./parameter";
import { gekoppelterTag, mitZulassung, tagMitZuzug, versorgt, zuzugstag } from "./zuzug";

const namen = (l: { home: readonly number[]; unit?: number }[]) => l.map((h) => `${h.home.join(",")}|${h.unit ?? 0}`);
const ein = chronikWelt({ bis: HEUTE });
/** tätigstes Dorf, das nach dem Stichtag der Planung schon stand, und ein später gegründetes, falls es eines gibt */
const kaeufe = (id: string) => ein.purchases.filter((p) => p.seed_id === id).length;
const alt = [...ein.seeds].filter((s) => s.user_id && Date.parse(s.created_at) < PLAN_DEMAND_SINCE).sort((a, b) => kaeufe(b.id) - kaeufe(a.id))[0]!.id;
const am = (id: string, t: number) => { const welt = economyWorldAt(ein, t); return { welt, dorf: welt.find((s) => s.id === id)! }; };
const ersetze = (welt: Seed[], a: Seed, b: Seed) => welt.map((s) => (s === a ? b : s));
const lauf = (monat: number, days: number, zuzug?: SimConfig["zuzug"]) => simulate({ profile: PROFILES.regelmaessig!, charter: "farm", location: "grain", days, start: new Date(Date.UTC(2027, monat, 4)).toISOString(), neighbourDistance: 40, ...(zuzug ? { zuzug } : {}) });

describe("Haushaltsverzeichnis mit Zulassung (households.ts)", () => {
  it("ohne Eintrag keine Grenze und kein anderer Schlüssel; der jüngste Eintrag bis zum Zeitpunkt gilt", () => {
    const s = { zuzug: [{ at: 10, n: 5, bau: 5 }, { at: 20, n: 9, bau: 7 }] } as unknown as Seed;
    expect([zugelassen({} as Seed, 99), zugelassen(s, 9), zugelassen(s, 10), zugelassen(s, 19), zugelassen(s, 20)]).toEqual([Infinity, Infinity, 5, 5, 9]);
    expect([bauziel({} as Seed, 99), bauziel(s, 9), bauziel(s, 19), bauziel(s, 20)]).toEqual([Infinity, Infinity, 5, 7]);
    const { welt, dorf } = am(alt, HEUTE); expect(seedsKey(ersetze(welt, dorf, { ...dorf, zuzug: [{ at: HEUTE, n: 9, bau: 9 }] }))).not.toBe(seedsKey(welt));
  });
  const nach = PLAN_DEMAND_SINCE + 40 * TAG_MS;
  it("die Grenze nimmt nur vom Ende der festen Reihe: jede kleinere Zahl ist ein Anfang der größeren, die Familien bleiben dieselben", () => {
    const { welt, dorf } = am(alt, nach), alle = householdsOf(dorf, welt, nach), kacheln = townTiles(dorf, welt, nach), voll = belegtePlaetze(dorf, welt, nach, kacheln.byKind, Infinity)!;
    let davor: string[] = [];
    for (const n of [voll - 8, voll - 3, voll]) {
      const mit = { ...dorf, zuzug: [{ at: nach, n, bau: 1e6 }] }, l = householdsOf(mit, ersetze(welt, dorf, mit), nach);
      expect(namen(l).slice(0, davor.length)).toEqual(davor); expect(namen(alle).slice(0, l.length)).toEqual(namen(l)); davor = namen(l);
    }
    expect(davor).toEqual(namen(alle));
  });
  it("wer am Stichtag der Planung da war, bleibt auch bei Zulassung null: keine Verdrängung", () => {
    const { welt, dorf } = am(alt, nach), davor = am(alt, PLAN_DEMAND_SINCE - 1), da = householdsOf(davor.dorf, davor.welt, PLAN_DEMAND_SINCE - 1).length;
    const mit = { ...dorf, zuzug: [{ at: nach, n: 0, bau: 1e6 }] }; expect(da).toBeGreaterThan(20); expect(householdsOf(mit, ersetze(welt, dorf, mit), nach).length).toBeGreaterThanOrEqual(da - 6);   // Häuser, die inzwischen einem Kauf wichen, und Reisende
  });
});

describe("versorgt: zwei Jahre Vorschau mit 20 % Reserve", () => {
  const dorf = (esser: number, kraefte: number, felder: number): Eingabe => ({ saison: { winter: 0, fruehling: 1, sommer: 0, herbst: 0 }, bestand: leererBestand(), arbeitskraefte: kraefte,
    personen: Array.from({ length: esser }, (): Person => ({ rolle: "buerger" })), felder: Array.from({ length: felder }, (_, kachel) => ({ kachel, art: "acker" as const, betroffen: 1 })),
    gebaeude: { fischer: 0, jaeger: 0, muehle: 0, baecker: 0, kaeser: 0, molkerei: false, erntedankhalle3: false, leuchtturm1: false, kornspeicher: false, speicher2: false, speicher3: false, bauernmarkGeselle: false } });
  const JUNI = Date.UTC(2027, 5, 5, 12), JANUAR = Date.UTC(2027, 0, 5, 12), garben = (n: number) => ({ ...leererBestand(), getreide: n * 100 });
  it("im Juni trägt die Ernte, im Januar fehlt ohne Vorrat das Brot bis zum Sommer", () => {
    expect(versorgt(dorf(20, 14, 14), leererBestand(), JUNI)).toBe(true); expect(versorgt(dorf(20, 14, 14), leererBestand(), JANUAR)).toBe(false); expect(versorgt(dorf(20, 14, 14), garben(6000), JANUAR)).toBe(true);
  });
  it("ein voller Speicher verdeckt kein dauerhaftes Defizit: im ersten Jahr satt, im zweiten nicht", () => {
    const knapp = dorf(22, 15, 6), vorrat = garben(7000); expect(versorgt(knapp, vorrat, JUNI, 200)).toBe(true); expect(versorgt(knapp, vorrat, JUNI)).toBe(false);
  });
  it("Gäste, Waisen und eine laufende Flut entscheiden nicht mit", () => {
    const e = dorf(20, 14, 14), mit = { ...e, personen: [...e.personen, ...Array.from({ length: 50 }, (): Person => ({ rolle: "gast" })), { rolle: "waise" } as Person] };
    expect(versorgt(mit, leererBestand(), JUNI)).toBe(true);
  });
});

describe("Zuzugsentscheidung an einem Dorf der künstlichen Karte", () => {
  const s0 = ein.seeds.find((s) => s.id === alt)!, tag = vollendeteTage(s0, PLAN_DEMAND_SINCE + 30 * TAG_MS), bis = tagesende(s0, tag), { welt, dorf } = am(alt, bis);
  const da = belegtePlaetze(dorf, welt, bis, townTiles(dorf, welt, bis).byKind, Infinity)!, satt = { ...leererBestand(), getreide: 1e8 };
  it("erster Versorgungstag: Wer da wohnt, bleibt, auch mit leerem Speicher", () => {
    expect(zuzugstag({ dorf, welt, tag, bestand: leererBestand(), bisher: null })).toMatchObject({ haushalte: da, bisher: da });
  });
  it("ohne Nahrung kommt niemand, und niemand geht; mit Nahrung kommt jemand; die Entscheidung ist wiederholbar", () => {
    const winter = zuzugstag({ dorf, welt, tag, bestand: leererBestand(), bisher: da - 10 }); expect(winter).toMatchObject({ haushalte: da - 10, bisher: da - 10, grenze: "nahrung" });
    const z = { dorf, welt, tag, bestand: satt, bisher: da - 10 }, a = zuzugstag(z); expect(a.haushalte).toBeGreaterThan(da - 10); expect(a.haushalte).toBeLessThanOrEqual(a.kurve); expect(zuzugstag(z)).toEqual(a);
    // Takt nach einer Pause: vom heutigen Stand aus nicht mehr, als Kurve B an diesem Tag hergibt, auch wenn Wohnungen und Nahrung reichten
    const stunden = effAge(dorf, welt, bis) - effAge(dorf, welt, bis - TAG_MS), schritt = Math.max(1, Math.ceil(kurveB(kurveBSince(da - 10) + stunden)) - (da - 10));
    expect(schritt).toBeLessThan(10); expect(a.haushalte - (da - 10)).toBeLessThanOrEqual(schritt);
  });
  it("Mangeltag: Bleibt der wirkliche Tag mit den Neuen ungedeckt, kommt niemand und nichts wird gebaut; sonst bleibt die Entscheidung, wie sie ist", () => {
    const vorher = da - 10, d0: Seed = { ...dorf, zuzug: [{ at: tagesende(dorf, tag - 1), n: vorher, bau: 1e6 }] }, z = { dorf: d0, welt: ersetze(welt, dorf, d0), tag, bestand: satt, bisher: vorher }, plan = zuzugstag(z); expect(plan.haushalte).toBeGreaterThan(vorher);
    const gerechnet: number[] = [], rechne = (d: Seed, w: Seed[]) => { expect(w).toContain(d); const n = zugelassen(d, tagesende(d, tag)); gerechnet.push(n); return n; };
    expect(tagMitZuzug(z, rechne, () => 0).zuzug).toEqual(plan); expect(gerechnet.splice(0)).toEqual([plan.haushalte]);
    const m = tagMitZuzug(z, rechne, (n) => (n > vorher ? 1 : 0)); expect(gerechnet).toEqual([plan.haushalte, vorher]); expect(m.dorf).toBe(d0); expect(m.zuzug).toMatchObject({ haushalte: vorher, bau: 1e6, grenze: "mangel" }); expect(m.tag).toBe(vorher);
  });
  it("W2: Die Zulassung gilt ab dem Tagesende, die Neuen essen den ganzen Tag und zählen am selben Tag für die Steuer", () => {
    const t = gekoppelterTag({ dorf, welt, tag, bestand: satt, bisher: da - 10 }), neu = ersetze(welt, dorf, t.dorf);
    expect(t.dorf.zuzug).toEqual([{ at: bis, n: t.zuzug.haushalte, bau: t.zuzug.bau }]); expect(t.ergebnis).toEqual(versorgungstag({ dorf: t.dorf, welt: neu, tag, bestand: satt }).ergebnis);
    expect(residentTax(t.dorf, neu, bis).population).toBeLessThanOrEqual(t.ergebnis.esser); expect(householdsOf(t.dorf, neu, bis - 1)).toEqual(householdsOf(dorf, welt, bis - 1));
    expect(mitZulassung(t.dorf, { tag: tag + 1, haushalte: t.zuzug.haushalte, bau: t.zuzug.bau })).toBe(t.dorf);
  });
});

/** Alle Kacheln eines Dorfs mit ihrer Art, Baustellen eingeschlossen. */
const kacheln = (dorf: Seed, welt: Seed[], t: number) => { const { x0, x1, y0, y1 } = townTiles(dorf, welt, t), m = new Map<string, Kind>(); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const st = structureAt(x, y, welt, t); if (st?.seed.id === dorf.id) m.set(`${x},${y}`, st.kind); } return m; };
const haeuser = (dorf: Seed, welt: Seed[], t: number) => { const { byKind } = townTiles(dorf, welt, t); return ["hut", "farmhouse", "cottage", "house", "townhouse"].reduce((n, k) => n + (byKind.get(k as Kind)?.length ?? 0), 0); };

/** Ein eben gegründetes Dorf am Platz von `alt`, ohne Käufe und Nachbarn. */
const neugruendung = (t0: number) => ({ ...am(alt, HEUTE).dorf, id: "neu", created_at: new Date(t0).toISOString(), bought: [], roads: [], works: [], sent: [], letters: [], aid: [], moves: [], votes: [], decisions: [], civicRoads: [], civic: [], blessed: [], charter: undefined }) as unknown as Seed;

describe("Dorfplan baut nur für zugelassene Haushalte", () => {
  it("Bestandsdorf am ersten Versorgungstag: keine Kachel ändert sich, auch danach fällt kein Haus weg", () => {
    const s0 = ein.seeds.find((s) => s.id === alt)!, tag = vollendeteTage(s0, PLAN_DEMAND_SINCE + 30 * TAG_MS), bis = tagesende(s0, tag), { welt, dorf } = am(alt, bis);
    const z = zuzugstag({ dorf, welt, tag, bestand: leererBestand(), bisher: null }), mit = mitZulassung(dorf, z), neu = ersetze(welt, dorf, mit);
    expect([...kacheln(mit, neu, bis)]).toEqual([...kacheln(dorf, welt, bis)]); expect(namen(householdsOf(mit, neu, bis))).toEqual(namen(householdsOf(dorf, welt, bis)));
    const spaeter = bis + 20 * TAG_MS; expect(haeuser(mit, neu, spaeter)).toBeGreaterThanOrEqual(haeuser(mit, neu, bis) - 2); expect(haeuser(mit, neu, spaeter)).toBeLessThan(haeuser(dorf, welt, spaeter));
  });
  it("Häuser mit mehreren Wohnungen halten das Dorf nicht an: Das Bauziel ist das kleinste, das die Familien unterbringt; „wohnung“ heißt, dass auch der volle Plan keine mehr hergibt", () => {
    const satt = { ...leererBestand(), getreide: 1e8 }, s0 = ein.seeds.find((s) => s.id === alt)!, t0 = Date.UTC(2027, 9, 4), erster = vollendeteTage(s0, PLAN_DEMAND_SINCE + 30 * TAG_MS);
    const neu = { ...neugruendung(t0), bought: ["granary", "market", "school", "dairy"].map((item, i) => ({ item, at: t0 + (5 + i) * TAG_MS })) }, folge = (von: number, n: number) => Array.from({ length: n }, (_, i) => von + i);
    let gebaut = 0, voll = 0;
    // eine Gründung nach 138 Tagen Pause und ein eng umbautes Bestandsdorf
    for (const [start, welt0, tage] of [[neu, [neu], [12, ...folge(150, 14)]], [am(alt, HEUTE).dorf, am(alt, tagesende(s0, erster)).welt, folge(erster, 14)]] as [Seed, Seed[], number[]][]) {
      let welt = welt0, dorf = welt.find((s) => s.id === start.id)!, bisher: number | null = null, bau = 0;
      for (const tag of tage) {
        const z = zuzugstag({ dorf, welt, tag, bestand: satt, bisher }), bis = tagesende(dorf, tag), basis = dorf, w0 = welt;
        const mitZiel = (b: number) => { const d = mitZulassung(basis, { tag, haushalte: 1e6, bau: b }), w = ersetze(w0, basis, d); return belegtePlaetze(d, w, bis, townTiles(d, w, bis).byKind, Infinity)!; };
        expect(mitZiel(z.bau)).toBeGreaterThanOrEqual(z.haushalte);
        if (bisher !== null && z.bau > bau) { gebaut++; expect(mitZiel(z.bau - 1)).toBeLessThan(z.haushalte); }
        if (z.grenze === "wohnung") { voll++; expect(mitZiel(1e6)).toBe(z.haushalte); }
        const d = mitZulassung(dorf, z); welt = ersetze(welt, dorf, d); dorf = d; bisher = z.haushalte; bau = z.bau;
      }
    }
    expect(gebaut).toBeGreaterThan(5); expect(voll).toBeGreaterThan(5);
  }, 60000);
  it("Pause und Übergang: Solange niemand zuzieht, wächst das Bauziel nicht; danach kommen Häuser und Familien im Takt von Kurve B", () => {
    // Gründung am 4. Oktober: Die Kopplung selbst wird mit leerem und dann vollem Speicher geführt, damit beide Lagen kurz geprüft sind
    const t0 = Date.UTC(2027, 9, 4); let dorf = neugruendung(t0);
    let bisher: number | null = null; const reihe: { h: number; bau: number; haus: number; voll: number }[] = [];
    for (let tag = 1; tag <= 34; tag++) {
      const bestand = tag > 8 && tag <= 26 ? leererBestand() : { ...leererBestand(), getreide: 1e8 }, z = zuzugstag({ dorf, welt: [dorf], tag, bestand, bisher }); dorf = mitZulassung(dorf, z);
      const bis = tagesende(dorf, tag); reihe.push({ h: z.haushalte, bau: z.bau, haus: haeuser(dorf, [dorf], bis), voll: belegtePlaetze(dorf, [dorf], bis, townTiles(dorf, [dorf], bis).byKind, Infinity)! });
      expect(householdsOf(dorf, [dorf], bis).length).toBe(z.haushalte); bisher = z.haushalte;
    }
    for (let i = 1; i < reihe.length; i++) { const a = reihe[i - 1]!, b = reihe[i]!; expect(b.h).toBeGreaterThanOrEqual(a.h); expect(b.bau).toBeGreaterThanOrEqual(a.bau); expect(b.haus).toBeGreaterThanOrEqual(a.haus); if (b.h === a.h) expect(b.bau).toBe(a.bau); }
    const pause = reihe.slice(8, 26), danach = reihe.slice(26);
    expect(pause.at(-1)!.h).toBe(pause[0]!.h); expect(danach.at(-1)!.h).toBeGreaterThan(pause.at(-1)!.h);
    const ziel = Math.ceil(kurveB(kurveBSince(pause.at(-1)!.h) + effAge(dorf, [dorf], tagesende(dorf, 34)) - effAge(dorf, [dorf], tagesende(dorf, 26))));
    expect(danach.at(-1)!.h).toBeLessThanOrEqual(ziel + 8);   // je Tag höchstens auf die nächste ganze Familie gerundet
  }, 60000);
});

describe("Vorrang der Nahrungsberufe im gekoppelten Dorf (E5, Entscheidung Stephan 25.12.2026)", () => {
  it("Rang: Bauern, dann Fischer und Jäger, dann Müller, Bäcker und Käser, dann die übrigen", () => {
    expect([nahrungsrang({ job: "farmer", kind: "harvesthall" }), nahrungsrang({ job: "fisher" }), nahrungsrang({ job: "hunter" }), nahrungsrang({ job: "miller" }), nahrungsrang({ job: "baker" }), nahrungsrang({ job: "farmer", kind: "dairy" }), nahrungsrang({ job: "builder" }), nahrungsrang({ job: "woodcutter" }), nahrungsrang({ job: "innkeeper" })]).toEqual([0, 1, 1, 2, 2, 2, 3, 3, 3]);
  });
  const t0 = Date.UTC(2027, 10, 4), bis = t0 + 60 * TAG_MS, klein = { ...neugruendung(t0), bought: ["bakery", "lodge", "fishery", "dairy", "herberge", "infirmary"].map((item, i) => ({ item, at: t0 + (2 + i) * TAG_MS })) };
  const mit = (n: number, at = bis): Seed => ({ ...klein, zuzug: [{ at, n, bau: 1e6 }] });
  it("kleines Winterdorf mit mehr Stellen als Kräften: Keine Nahrungsstelle bleibt leer, solange jemand, der sie haben kann, einen übrigen Beruf hat", () => {
    for (const n of [8, 11, 14]) {
      const d = mit(n), ro = rosterOf(d, [d], bis), nach = labourOf(ro), ohne = { ...d, zuzug: [{ at: bis - 1, n, bau: 1e6 }] };
      expect(rosterOf(ohne, [ohne], bis).people).toEqual(ro.people);   // gleich, ob die Zulassung von heute oder von gestern ist
      const stellen = ro.people.filter((p) => p.post), rang = stellen.map((p) => nahrungsrang({ job: p.job, ...(p.postKind ? { kind: p.postKind } : {}) }));
      expect(rang.some((r) => r === 3)).toBe(true); expect(nach.baker).toBeGreaterThan(0); expect(nach.miller).toBeGreaterThan(0);
      expect(rang).toEqual([...rang].sort((a, b) => a - b));   // vergeben wird in der Reihe der Bewohner: erst alle Nahrungsstellen, dann der Rest
    }
  });
  it("Einwohner, Alter und Zahl der Beschäftigten bleiben gleich, nur die Verteilung ändert sich", () => {
    const vorher = rosterOf(klein, [klein], bis), d = mit(1e6), nachher = rosterOf(d, [d], bis), wer = (r: typeof vorher) => r.people.map((p) => [p.id, p.age, p.sex, p.role]);
    expect(wer(nachher)).toEqual(wer(vorher)); expect(labourOf(nachher).workers).toBe(labourOf(vorher).workers); expect(nachher.people.map((p) => p.job)).not.toEqual(vorher.people.map((p) => p.job));
  });
  it("ohne Kopplung und vor der ersten Zulassung ändert sich keine Beschäftigung", () => {
    const spaeter = mit(5, bis + 1); expect(rosterOf(spaeter, [spaeter], bis).people).toEqual(rosterOf(klein, [klein], bis).people);
    const { welt, dorf } = am(alt, HEUTE), z = { ...dorf, zuzug: [{ at: HEUTE + 1, n: 5, bau: 5 }] }; expect(rosterOf(z, ersetze(welt, dorf, z), HEUTE).people).toEqual(rosterOf(dorf, welt, HEUTE).people);
  });
});

describe("gekoppelte Simulation", () => {
  it("Gründung im November: In der Pause baut der Plan nichts, das Dorf hat weniger Häuser als ohne Kopplung und verliert keinen Haushalt", () => {
    const z = lauf(10, 45, { ab: 1 }).zuzug!; for (let i = 1; i < z.length; i++) { expect(z[i]!.haushalte).toBeGreaterThanOrEqual(z[i - 1]!.haushalte); if (z[i]!.haushalte === z[i - 1]!.haushalte) expect(z[i]!.bau).toBe(z[i - 1]!.bau); }
    expect(z.at(-1)!.haushalte).toBe(z[24]!.haushalte); expect(z.at(-1)!.bau).toBeLessThanOrEqual(z.at(-1)!.haushalte); expect(z.every((x) => x.ungedeckt === 0)).toBe(true);
  }, 120000);
  it("Gründung im Juli: Die Nahrung bremst nicht, kein Mangel", () => {
    const z = lauf(6, 20, { ab: 1 }).zuzug!; expect(z.some((x) => x.ungedeckt > 0 || x.grenze === "nahrung")).toBe(false); expect(z.at(-1)!.haushalte).toBeGreaterThan(3 * z[0]!.haushalte);
  }, 60000);
  it("Ernteausfall: An keinem Mangeltag zieht jemand zu, niemand geht, danach wächst das Dorf im Takt von Kurve B weiter, ohne nachzuholen", () => {
    const P = parameterSatz(), ausfall = pruefSatz(Object.fromEntries(Object.keys(PARAMETER).filter((k) => k.startsWith("saison_")).map((k) => [k, 0]))), zu = (d: number) => d >= 12 && d <= 26;
    const z = lauf(5, 45, { ab: 1, ertrag: (d) => (zu(d) ? ausfall : P) }).zuzug!, frei = lauf(5, 45, { ab: 1 }).zuzug!, mangel = z.filter((x) => x.ungedeckt > 0), h = (d: number) => z[d - 1]!.haushalte;
    expect(mangel.length).toBeGreaterThan(5); expect(mangel.some((x) => x.grenze === "mangel")).toBe(true);
    for (const x of mangel) { expect(x.haushalte, `Tag ${x.day}`).toBe(h(x.day - 1)); expect(x.bau).toBe(z[x.day - 2]!.bau); }
    for (let d = 2; d <= 45; d++) expect(h(d)).toBeGreaterThanOrEqual(h(d - 1));
    const letzter = mangel.at(-1)!.day; expect(h(45)).toBeGreaterThan(h(letzter)); expect(h(45)).toBeLessThan(frei.at(-1)!.haushalte);
    // kein Nachholen: kein Tag nach dem Mangel bringt mehr als der stärkste Tag des ungestörten Dorfs in derselben Größe
    for (let d = letzter + 1; d <= 45; d++) { const i = frei.findIndex((x) => x.haushalte >= h(d - 1)); expect(h(d) - h(d - 1), `Tag ${d}`).toBeLessThanOrEqual(Math.max(...frei.slice(Math.max(1, i - 1), i + 3).map((x) => x.haushalte - frei[x.day - 2]!.haushalte)) + 1); }
  }, 120000);
  it("Gründung im Januar: weniger Zuzug, nie ein Tag mit Mangel, nie ein Haushalt weniger; ohne Lauf der Kopplung keine Spalte", () => {
    const frei = lauf(0, 45), mit = lauf(0, 45, { ab: 1 }), n = mit.zuzug!.map((z) => z.haushalte); expect(frei.zuzug).toBeUndefined();
    expect(mit.daily.at(-1)!.households).toBeLessThan(frei.daily.at(-1)!.households); expect(mit.zuzug!.filter((z) => z.ungedeckt > 0)).toEqual([]); expect(n.every((x, i) => !i || x >= n[i - 1]!)).toBe(true); expect(n.at(-1)).toBeGreaterThan(n[0]!);
  }, 120000);
  it("Schonfrist: ohne Angabe beginnt die Kopplung an Tag 46 mit einem einmaligen Vorrat; bis dahin wächst das Winterdorf wie ohne Kopplung, danach ohne Mangel", () => {
    const frei = lauf(0, 75), mit = lauf(0, 75, {}), z = mit.zuzug!; expect(z[0]!.day).toBe(46); expect(z).toHaveLength(30); expect(z.every((x) => x.ungedeckt === 0)).toBe(true);
    expect(mit.daily.slice(0, 45).map((d) => d.households)).toEqual(frei.daily.slice(0, 45).map((d) => d.households)); expect(mit.daily.at(-1)!.households).toBeGreaterThan(mit.daily[45]!.households);
    for (let i = 1; i < z.length; i++) expect(z[i]!.getreide).toBeLessThan(z[i - 1]!.getreide);   // January: the stock only shrinks, nothing is added later
  }, 60000);
});

it("nicht verdrahtet: außerhalb von Rechnung, Verzeichnis und Simulation trägt niemand eine Zulassung ein", () => {
  const nutzer = execSync("grep -rlE --include=*.ts --include=*.tsx \"versorgung/zuzug|[.]zuzug|zuzug:\" src || true", { encoding: "utf8" }).split("\n").filter((f) => f && !f.startsWith("src/game/versorgung/") && !f.startsWith("src/game/simulation/"));
  expect(nutzer.sort()).toEqual(["src/components/Game.tsx", "src/game/economy-world.ts", "src/game/economy.ts", "src/game/households.ts", "src/game/lang/nahrung-lage.ts", "src/game/platztausch-luecken.test.ts", "src/game/stiftung-wachstum.test.ts", "src/game/walz.ts", "src/game/world.ts", "src/game/zwillingsbau.test.ts", "src/game/zwillingsplatz.ts", "src/lib/ft4-e1-fortschreibung.pg.test.ts", "src/lib/ft4-e1-lab.pg.test.ts", "src/lib/ft4-e1-migration.pg.test.ts", "src/lib/ft4-e1-schonfrist.pg.test.ts", "src/lib/stiftung-wachstum.pg.test.ts", "src/lib/treasury.server.ts"]);   // zwillingsplatz.ts trägt nichts ein, es kürzt die Welt auf einen früheren Augenblick (weltBis); geladen nur für gekoppelte Karten (zulassungen.test.ts)
});
