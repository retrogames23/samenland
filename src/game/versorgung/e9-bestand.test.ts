/**
 * FT3-3 P4: Werkzeug der E9-Bestandsprüfung (scripts/e9-bestand, docs/ft3-3-e9-bestandspruefung.md) an künstlichen Exporten: Dörfer der
 * ausgewürfelten Karte aus scripts/chronik-120, keine Spielerdaten. Der Weg aus der Datenbank: src/lib/e9-bestand-sql.pg.test.ts.
 */
import { execSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
// Die ausgewürfelte Karte ist älter als das Feld der Mark (mark-field.ts, 28.12.2026): drei ihrer 89 erfundenen Dörfer stehen
// darin oder daran. Damit es dieselbe Karte bleibt, wird hier ohne Feld gerechnet; die Regel prüft mark-field.test.ts.
vi.mock("../mark-field", async (orig) => ({
  ...(await orig<typeof import("../mark-field")>()),
  inMark: () => false,
  nearMark: () => false,
}));

import { chronikWelt, HEUTE as WELT_BIS } from "../../../scripts/chronik-120/welt";
import { abnahme, auffaellige, mangelfrei, URSACHEN, ursache, werteAus, type Auswertung } from "../../../scripts/e9-bestand/auswertung";
import { BESCHLUSS_GARBEN, BESCHLUSS_SCHONFRIST, BESCHLUSS_TAGE, beschlussGarben, beschlussMonat } from "../../../scripts/e9-bestand/beschluss";
import { DATENSAETZE, Exportfehler, leseExport } from "../../../scripts/e9-bestand/einlesen";
import { main } from "../../../scripts/e9-bestand/lauf";
import { ganzesJahr, imFenster, reihe, stichtage, versorgungsbeginn, zeitraumFuer } from "../../../scripts/e9-bestand/rechnung";
import { gelockert, QUITTUNGEN_AB, Steuerabweichung } from "../../../scripts/e9-bestand/steuerabgleich";
import { townCharacter } from "../character";
import { economyWorldAt, type EconomyWorld } from "../economy-world";
import { residentTax } from "../resident-tax";
import { setRealm } from "../time";
import { leererBestand, type Person } from "./dorftag";
import { ANFANG_VERBRAUCHSTAGE, anfangsbestandFuer, breibedarfJeTag, ersterTag, SCHONFRIST_TAGE, tagesanfang, TAG_MS, versorgungskette } from "./versorgungstag";

type Zeile = Record<string, unknown>;
type Export = Record<string, Zeile[]> & { anzahl: Record<string, number> };
const iso = (t: number) => new Date(t).toISOString(), kopie = (e: Export) => JSON.parse(JSON.stringify(e)) as Export;
/** sechs Dörfer, je zwei Ebene, Hügelland und Küste, das tätigste und ein stilles */
/** Export 15 Tage nach dem letzten Ereignis der künstlichen Karte: Dann ist jedes gewählte Dorf aus der Schonfrist. */
const HEUTE = WELT_BIS + 15 * TAG_MS;
let ein: EconomyWorld, exp: Export, text: string, r: Auswertung;
/** nur die beiden jüngsten Dörfer: für Abgleich und Befehlszeile, wo der Umfang nichts zeigt */
let klein: Export;

/** Baut aus der künstlichen Karte ein Exportdokument, wie 02_export_lesend.sql es liefert, mit Quittungen der letzten Tage. */
function exportAus(w: EconomyWorld, at: number, quittungen: number): Export {
  const nur = <T extends object>(l: T[], ...felder: string[]) => l.map((z) => Object.fromEntries(felder.map((f) => [f, (z as Zeile)[f] ?? null])));
  const steuer = w.seeds.flatMap((s) => { const letzter = Math.floor((at - Date.parse(s.created_at)) / TAG_MS); return Array.from({ length: Math.min(quittungen, letzter) }, (_, i) => letzter - Math.min(quittungen, letzter) + 1 + i).map((day) => { const t = Date.parse(s.created_at) + day * TAG_MS, welt = economyWorldAt(w, t); return { seed_id: s.id, day, population: residentTax(welt.find((x) => x.id === s.id)!, welt, t).population, assessed_at: iso(t) }; }); });
  const e = { seeds: w.seeds.map((s) => ({ id: s.id, x: s.x, y: s.y, realm: "europe", created_at: s.created_at, hat_spieler: !!s.user_id })), purchases: nur(w.purchases, "id", "seed_id", "item", "created_at", "x", "y"), blessings: nur(w.blessings, "id", "seed_id", "created_at"),
    charters: nur(w.charters, "id", "seed_id", "path", "created_at"), encounters: nur(w.encounters, "id", "seed_id", "event", "choice", "cost", "created_at", "request_id"), roads: nur(w.roads, "id", "seed_id", "target_id", "created_at"), votes: [], works: [], gifts: [], civic: [], roadArchive: [], worldRev: [], steuer };
  return { fassung: 2, realm: "europe", exportiert: iso(at), anzahl: Object.fromEntries(DATENSAETZE.map((k) => [k, e[k].length])), ...e } as unknown as Export;
}
const zeitlich = (l: { created_at: string; id?: string }[]) => l.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || (a.id! < b.id! ? -1 : 1));

beforeAll(() => {
  setRealm("europe");
  const alle = chronikWelt({ bis: WELT_BIS }), n = (id: string) => alle.purchases.filter((p) => p.seed_id === id).length;
  const wahl = (["grain", "workshop", "gateway"] as const).flatMap((c) => { const l = alle.seeds.filter((s) => townCharacter(s).main === c).sort((a, b) => n(b.id) - n(a.id) || (a.id < b.id ? -1 : 1)); return [l[0]!, l.at(-2)!]; }), ids = new Set(wahl.map((s) => s.id));
  const eigen = <T extends { seed_id: string }>(l: T[]) => l.filter((z) => ids.has(z.seed_id));
  ein = { ...alle, seeds: zeitlich(wahl) as never, purchases: zeitlich(eigen(alle.purchases) as never) as never, blessings: eigen(alle.blessings), charters: eigen(alle.charters), encounters: zeitlich(eigen(alle.encounters) as never) as never, roads: zeitlich(eigen(alle.roads).filter((z) => ids.has(z.target_id)) as never) as never };
  exp = exportAus(ein, HEUTE, 4); text = JSON.stringify(exp);
  r = werteAus({ exporte: [{ quelle: "künstlich", text }] });
  const zwei = new Set(ein.seeds.slice(-2).map((s) => s.id)), davon = <T extends { seed_id: string }>(l: T[]) => l.filter((z) => zwei.has(z.seed_id));
  klein = exportAus({ ...ein, seeds: ein.seeds.slice(-2), purchases: davon(ein.purchases), blessings: davon(ein.blessings), charters: davon(ein.charters), encounters: davon(ein.encounters), roads: davon(ein.roads).filter((z) => zwei.has(z.target_id)) }, HEUTE, 4);
}, 120000);

describe("Auswertung an künstlichen Dörfern aller drei Siedlungstypen", () => {
  it("rechnet jedes Dorf: Einwohner wie die Steuer, E9 wie anfangsbestandFuer, zwölf Monate mal Ertrag mal Gäste", () => {
    expect(r.doerfer).toHaveLength(6); expect(r.ohneTag).toEqual([]);
    expect(new Set(r.doerfer.map((d) => d.charakter))).toEqual(new Set(["grain", "workshop", "gateway"]));
    ein.seeds.forEach((s, i) => {
      const d = r.doerfer[i]!, bis = Date.parse(s.created_at) + d.stand * TAG_MS, welt = economyWorldAt(ein, bis);
      expect(d.dorf).toBe(`europe #0${i + 1}`); expect(d.einwohner).toBe(residentTax(welt.find((x) => x.id === s.id)!, welt, bis).population); expect(d.esser).toBe(d.einwohner + d.waisen); expect(d.bestaetigt).toBe(true);
      expect(d.monate).toHaveLength(12 * 8);
      for (const m of d.monate) { expect(m.e9).toBe(ANFANG_VERBRAUCHSTAGE[m.monat - 1]! * breibedarfJeTag(d.esser)); expect(m.r.niedrigster).toBeGreaterThanOrEqual(0); expect(m.r.nachErnte).not.toBeNull(); }
      const je = (ertrag: string, gaeste: boolean) => d.monate.filter((m) => m.start === "erster" && m.ertrag === ertrag && m.gaeste === gaeste).map((m) => m.r.ungedeckt);
      je("normal", false).forEach((u, k) => { expect(je("0,8", false)[k]).toBeGreaterThanOrEqual(u); expect(je("0,5", false)[k]).toBeGreaterThanOrEqual(je("0,8", false)[k]!); /* nicht im Juni: Gäste erhöhen den Bedarf und damit die Zahl der Bauern; ohne Startvorrat kann das am ersten Tag mehr bringen als kosten */ if (k !== 5) expect(je("normal", true)[k]).toBeGreaterThanOrEqual(u); });
    });
    expect(r.doerfer.some((d) => d.gaesteFolge.some((g) => g > 0))).toBe(true);
  });
  it("die Rückschau mit Gästen ist genau die Versorgungskette des Spiels, für 30 Tage und ab der Gründung; 90 Tage gibt es für kein so junges Dorf", () => {
    ein.seeds.slice(0, 3).forEach((s, i) => {
      const d = r.doerfer[i]!, arten = d.rueckschau.filter((x) => x.moeglich).map((x) => x.art);
      expect(d.rueckschau.find((x) => x.art === "90 Tage")!.moeglich).toBe(false); expect(arten).toContain("ab Gründung");
      for (const x of d.rueckschau) {
        if (!x.moeglich) continue;
        const stichtag = x.art === "30 Tage" ? HEUTE - 30 * TAG_MS : Date.parse(s.created_at), vonTag = ersterTag(s, stichtag), welt = economyWorldAt(ein, Date.parse(s.created_at) + vonTag * TAG_MS);
        const a = anfangsbestandFuer({ dorf: welt.find((y) => y.id === s.id)!, welt, stichtag }), kette = versorgungskette({ dorf: s, weltAm: (t) => economyWorldAt(ein, t), vonTag, bisTag: d.stand, bestand: a.bestand });
        expect(x.e9).toBe(a.bestand.getreide); expect(x.vonTag).toBe(vonTag);
        expect(x.mitGaesten.endbestand).toEqual(kette.at(-1)!.ende); expect(x.mitGaesten.ungedeckt).toBe(kette.reduce((n, b) => n + b.ergebnis.ungedeckt, 0));
        expect(x.mitGaesten.mangeltage).toBe(kette.filter((b) => b.ergebnis.ungedeckt > 0).length);
      }
    });
  }, 60000);
  it("älter als 90 Tage: auch diese Rückschau wird gerechnet, mit dem Monat ihres Stichtags", () => {
    const alt = { ...ein, seeds: [ein.seeds[0]!], ...Object.fromEntries((["purchases", "blessings", "charters", "encounters"] as const).map((k) => [k, (ein[k] as { seed_id: string }[]).filter((z) => z.seed_id === ein.seeds[0]!.id)])), roads: [] } as EconomyWorld;
    const at = Date.parse(alt.seeds[0]!.created_at) + 145.5 * TAG_MS, x = werteAus({ exporte: [{ quelle: "alt", text: JSON.stringify(exportAus(alt, at, 1)) }] }).doerfer[0]!.rueckschau.find((y) => y.art === "90 Tage")!;
    if (!x.moeglich) throw new Error("90 Tage fehlen"); expect(x.vonTag).toBe(56); expect(x.bisTag).toBe(145); expect(x.monat).toBe(new Date(at - 90 * TAG_MS).getUTCMonth() + 1); 
    const mit = (wirklich: number, stehend: number) => ursache({ ...x, ohneGaeste: { ...x.ohneGaeste, ungedeckt: wirklich }, danach: { ...x.danach, ungedeckt: 0 }, prognose: { ...x.prognose, ungedeckt: stehend }, prognoseDanach: { ...x.prognoseDanach, ungedeckt: 0 } });
    expect([mit(0, 5), mit(9, 0), mit(9, 5), mit(5, 5), mit(4, 5)]).toEqual(["kein Mangel", "nur Wachstum", "Startausstattung und Wachstum", "Startausstattung", "Startausstattung"]);
  }, 60000);
  it("Dorf in der Schonfrist: Es beginnt an Tag 46 mit dem Dorf und dem Monat dieses Tages, nicht mit dem kleinen Dorf des Exports", () => {
    const s = ein.seeds[0]!, eins = { ...ein, seeds: [s], ...Object.fromEntries((["purchases", "blessings", "charters", "encounters"] as const).map((k) => [k, (ein[k] as { seed_id: string; created_at: string }[]).filter((z) => z.seed_id === s.id && Date.parse(z.created_at) < Date.parse(s.created_at) + 3 * TAG_MS)])), roads: [] } as EconomyWorld;
    const g = Date.parse(s.created_at), at = g + 3.5 * TAG_MS, von = Math.floor(at / TAG_MS + 1) * TAG_MS, d = werteAus({ exporte: [{ quelle: "jung", text: JSON.stringify(exportAus(eins, at, 1)) }], zeitraum: { von, bis: von + 400 * TAG_MS } }).doerfer[0]!;
    const frueh = d.fenster.filter((x) => x.stichtag < g + SCHONFRIST_TAGE * TAG_MS), spaet = d.fenster.find((x) => x.stichtag >= g + (SCHONFRIST_TAGE + 1) * TAG_MS)!, esser = (x: (typeof d.fenster)[number], monat: number) => x.e9 / (ANFANG_VERBRAUCHSTAGE[monat]! * breibedarfJeTag(1)), monat = new Date(g + SCHONFRIST_TAGE * TAG_MS).getUTCMonth();
    // the forecast is marked, counts at every reference date, and stands beside the observed state of the export, which stays as it was
    const nurBeobachtet = economyWorldAt(eins, g + 3 * TAG_MS).find((x) => x.id === s.id)!; expect(d.einwohner).toBe(residentTax(nurBeobachtet, economyWorldAt(eins, g + 3 * TAG_MS), g + 3 * TAG_MS).population);
    expect(d.prognose!.esser).toBeGreaterThan(2 * d.esser); for (const x of d.fenster) { const vorrat = (n: number) => ANFANG_VERBRAUCHSTAGE[new Date(Math.max(x.stichtag, g + SCHONFRIST_TAGE * TAG_MS)).getUTCMonth()]! * breibedarfJeTag(n); expect(x.e9).toBe(vorrat(d.prognose!.esser)); expect(x.beobachtet!.e9).toBe(vorrat(d.esser)); expect(x.beobachtet!.r.bedarf).toBeLessThan(x.r.bedarf); }
    for (const x of frueh) { expect(x.beginn).toBe(g + SCHONFRIST_TAGE * TAG_MS); if (ANFANG_VERBRAUCHSTAGE[monat]) expect(esser(x, monat)).toBeGreaterThan(2 * d.esser); } expect(spaet.beginn).toBeLessThanOrEqual(spaet.stichtag);
  }, 60000);
  it("wiederholbar: Zeichen für Zeichen dieselben Dateien; keine Kennung, keine Koordinaten, keine Namen darin; alle vier Gruppen und die Einzelfälle im Bericht", () => {
    const nochmal = werteAus({ exporte: [{ quelle: "künstlich", text }] }); expect(nochmal.dateien).toEqual(r.dateien);
    const alles = Object.values(r.dateien).join("\n"); for (const s of ein.seeds) { expect(alles).not.toContain(s.id); expect(alles).not.toContain(`;${s.x};${s.y}`); } expect(alles).not.toMatch(/Dorf \d|spieler;spieler/);
    const b = r.dateien["BERICHT.md"]!; for (const t of ["### Größe", "### Alter", "### Siedlungscharakter", "### Gründungsmonat", "Ebene (grain)", "Hügelland (workshop)", "Küste und Fluss (gateway)", "## 7. Auffällige Dörfer", "entscheidet Stephan"]) expect(b).toContain(t);
    expect(b).toContain(`**Rechnerisch ${r.abnahme.kriteriumErfuellt ? "erfüllt" : "nicht erfüllt"}, formal nicht abgenommen.**`);
    for (const t of ["Fehlen Käufe schon in der SQL-Abfrage", "belegt nicht, dass der vorliegende Export vollständig ist", "laufende Dorftag", "Prüfzeitraum"]) expect(b).toContain(t);
    expect(r.dateien["monate.csv"]!.trim().split("\n")).toHaveLength(1 + 6 * 96); for (const c of ["doerfer.csv", "aktivierungstage.csv", "monate.csv", "rueckschau.csv", "steuerabgleich.csv"]) { const z = r.dateien[c]!.trim().split("\n"); expect(new Set(z.map((x) => x.split(";").length)).size, c).toBe(1); }
    const f = auffaellige(r.doerfer); expect(new Set(f.map((x) => x.d.dorf)).size).toBe(f.length); expect(f.length).toBeGreaterThan(0);
  }, 300000);   // two full years twice, about 30 s, up to a minute on a slow CI machine
  it("verbindlicher Maßstab: jeder zulässige Aktivierungstag, 1. Dezember bis 28./29. Februar und 1. Juni bis 21. September, und kein anderer", () => {
    expect([[12, 1], [12, 31], [1, 31], [2, 28], [2, 29], [6, 1], [9, 21]].every(([m, t]) => imFenster(m!, t!))).toBe(true); expect([[3, 1], [5, 31], [9, 22], [10, 1], [11, 30]].some(([m, t]) => imFenster(m!, t!))).toBe(false);
    const alle = stichtage(r.zeitraum), je = new Map<string, number>(); for (const x of alle) je.set(`${x.monat}-${x.tag}`, (je.get(`${x.monat}-${x.tag}`) ?? 0) + 1);
    expect(iso(r.zeitraum.von)).toBe(iso((Math.floor(HEUTE / TAG_MS) + 1) * TAG_MS)); expect(je.size).toBeGreaterThanOrEqual(203); for (const [t, n] of je) if (t !== "2-29") expect(n, t).toBe(2); expect(ganzesJahr(r.zeitraum)).toBe(true);
    for (const d of r.doerfer) {
      expect(d.fenster.map((x) => x.stichtag)).toEqual(alle.map((x) => x.stichtag));
      for (const x of d.fenster) expect(x.e9).toBe(ANFANG_VERBRAUCHSTAGE[x.monat - 1]! * breibedarfJeTag(d.esser));
      for (const m of d.monate.filter((y) => y.start === "erster" && y.ertrag === "normal" && !y.gaeste && y.imFenster)) expect(d.fenster.find((x) => x.stichtag === m.stichtag)!.r).toEqual(m.r);
    }
    expect(r.dateien["aktivierungstage.csv"]!.trim().split("\n")).toHaveLength(1 + 6 * alle.length);
  });
  it("der erste Versorgungstag jedes Dorfs ist an jedem Stichtag der laufende Dorftag wie im Spiel, nicht 00:00 Uhr", () => {
    r.doerfer.forEach((d, i) => { const s = ein.seeds[i]!; for (const x of d.fenster) {
      expect(x.beginn).toBe(tagesanfang(s, ersterTag(s, x.stichtag))); expect(x.beginn).toBeLessThanOrEqual(x.stichtag); expect(x.beginn).toBeGreaterThan(x.stichtag - TAG_MS); expect((x.beginn - Date.parse(s.created_at)) % TAG_MS).toBe(0);
    } });
    expect(r.doerfer.some((d) => d.fenster.some((x) => x.beginn < x.stichtag))).toBe(true);
  });
  it("nur Mangel an zulässigen Tagen entscheidet das Kriterium; die zwölf Monate bleiben vollständig als Diagnose, Neugründungen stehen getrennt", () => {
    const zwoelf = r.doerfer.filter((d) => d.monate.some((m) => m.start === "erster" && m.ertrag === "normal" && !m.gaeste && m.r.mangeltage > 0)).map((d) => d.dorf), fenster = r.doerfer.filter((d) => d.fenster.some((x) => x.r.mangeltage > 0)).map((d) => d.dorf);
    expect(r.abnahme.zwoelfMonate).toEqual(zwoelf); expect(r.abnahme.imFenster).toEqual(fenster); expect(r.abnahme.kriteriumErfuellt).toBe(fenster.length === 0);
    const b = r.dateien["BERICHT.md"]!, teil = (von: string, bis: string) => b.slice(b.indexOf(von), b.indexOf(bis)); expect(teil("## 3. Diagnose", "## 4.").match(/^\| (Jan|Feb|Mär|Apr|Mai|Jun|Jul|Aug|Sep|Okt|Nov|Dez) /gm)).toHaveLength(12); expect(teil("## 6. Neugründungen", "## 7.").match(/^\| (Jan|Feb|Mär|Apr|Mai|Jun|Jul|Aug|Sep|Okt|Nov|Dez) /gm)).toHaveLength(12);
    expect(teil("## 5.", "## 6.")).not.toContain("ab Gründung"); for (const u of new Set(r.doerfer.flatMap((d) => d.rueckschau.flatMap((x) => (x.moeglich && x.art !== "ab Gründung" ? [ursache(x)] : []))))) if (u !== "kein Mangel") expect(b).toContain(u); expect(b).toContain("kein Abnahmehindernis");
  });
  it("Mangel nur außerhalb der Zeiträume verletzt das Kriterium nicht, Mangel an einem einzigen zulässigen Tag schon", () => {
    const satt = <X extends { r: { mangeltage: number } }>(x: X, mangel: boolean): X => ({ ...x, r: { ...x.r, mangeltage: mangel ? 3 : 0 } });
    const mit = (monat: number, fenstertag: readonly [number, number] | null) => abnahme(r.welten, r.abgleich, undefined, [{ ...r.doerfer[0]!, monate: r.doerfer[0]!.monate.map((m) => satt(m, m.monat === monat)), fenster: r.doerfer[0]!.fenster.map((x) => satt(x, !!fenstertag && x.monat === fenstertag[0] && x.tag === fenstertag[1])) }], [], r.zeitraum);
    for (const m of [3, 4, 5, 10, 11]) expect(mit(m, null)).toMatchObject({ kriteriumErfuellt: true, imFenster: [], zwoelfMonate: ["europe #01"], offen: [] });
    for (const t of [[12, 17], [2, 29], [6, 2], [9, 21]] as const) { const x = mit(0, t); expect(x).toMatchObject({ kriteriumErfuellt: false, imFenster: ["europe #01"], zwoelfMonate: [] }); expect(x.offen.join()).toContain("nicht erfüllt"); }
    expect(abnahme(r.welten, r.abgleich, undefined, [], [], r.zeitraum).kriteriumErfuellt).toBe(false);
    for (const regel of [{ ab: QUITTUNGEN_AB + 1 }, { ausnahmen: ["europe #01"] }]) expect(abnahme(r.welten, r.abgleich, regel, r.doerfer, [], r.zeitraum).offen.join()).toContain("gelockerte Regel"); for (const regel of [{ ausnahmen: [] }, { ab: QUITTUNGEN_AB }]) expect(abnahme(r.welten, r.abgleich, regel, r.doerfer, [], r.zeitraum).offen.join()).not.toContain("gelockerte Regel");
  });
  it("formal bestanden meldet es nie; eine gelockerte Steuerregel steht als offener Punkt mit der Zahl der Abweichungen", () => {
    const b = r.dateien["BERICHT.md"]!; expect(r.abnahme.offen.filter((x) => !x.includes("Kriterium"))).toEqual([]); expect(b).toContain("formal nicht abgenommen"); expect(b).toContain("nie als formal bestanden"); expect(b).not.toMatch(/E9 ist .*bestätigt|formal (bestanden|abgenommen)\*\*/);
    const e = kopie(klein), q = e["steuer"]!.filter((z) => z["seed_id"] === e["seeds"]![1]!["id"]); (q[0]!["population"] as number)++;
    const x = werteAus({ exporte: [{ quelle: "x", text: JSON.stringify(e) }], regel: { ausnahmen: ["europe #02"] } }); expect(x.abnahme.offen.join(" ")).toMatch(/beschlossene Steuerabgleich ist nicht bestanden.*1 von \d+ Quittungen weichen ab, ungelöst/); expect(x.dateien["BERICHT.md"]).toContain(x.abnahme.offen.find((y) => y.includes("ungelöst"))!);
  }, 60000);
});

describe("Beschlüsse vom 26.12.2026: Quittungen, Datenlage, junge Dörfer", () => {
  it("aktueller Abgleich ab 18.12. ohne Ausnahme; strenger ist erlaubt, weicher heißt gelockert", () => {
    expect(iso(QUITTUNGEN_AB)).toBe("2026-12-18T00:00:00.000Z"); expect([undefined, {}, { ab: 0 }, { ab: QUITTUNGEN_AB, ausnahmen: [] }].map(gelockert)).toEqual([false, false, false, false]); expect([{ ab: QUITTUNGEN_AB + TAG_MS }, { ab: QUITTUNGEN_AB, ausnahmen: ["x"] }].map(gelockert)).toEqual([true, true]);
  });
  it("ein Dorf ohne aktuelle Quittung bleibt in der Rechnung, mit demselben Ergebnis wie bestätigt, und steht getrennt; ältere Abweichungen sind sichtbar und halten nichts an", () => {
    const e = kopie(klein), id = e["seeds"]![1]!["id"], fremd = e["steuer"]!.filter((z) => z["seed_id"] === id), letzte = Math.max(...e["steuer"]!.filter((z) => z["seed_id"] !== id).map((z) => Date.parse(z["assessed_at"] as string)));
    // the second village keeps only its oldest receipt, booked with a deviating number before the start of the current comparison
    (fremd[0]!["population"] as number) += 5; e["steuer"] = e["steuer"]!.filter((z) => z["seed_id"] !== id || z === fremd[0]); e.anzahl["steuer"] = e["steuer"]!.length; const ab = letzte - 1;
    expect(Date.parse(fremd[0]!["assessed_at"] as string)).toBeLessThan(ab);
    const x = werteAus({ exporte: [{ quelle: "x", text: JSON.stringify(e) }], regel: { ab } }), voll = werteAus({ exporte: [{ quelle: "x", text: JSON.stringify(klein) }] }), b = x.dateien["BERICHT.md"]!;
    expect(x.doerfer.map((d) => d.bestaetigt)).toEqual([true, false]); expect(x.doerfer.map((d) => d.fenster)).toEqual(voll.doerfer.map((d) => d.fenster)); expect(x.abnahme.imFenster).toEqual(voll.abnahme.imFenster); expect([...x.abnahme.bestaetigt, ...x.abnahme.unbestaetigt].sort()).toEqual([...x.abnahme.imFenster].sort());
    expect(b).toMatch(/Historische Diagnose: \d+ ältere Quittungen, 1 abweichend/); expect(b).toMatch(/Aktueller Abgleich: 1 Quittungen, 0 abweichend/); expect(b).toContain("belegt weder Mangelfreiheit noch Mangel"); for (const n of ["| aktuell bestätigt | 1 |", "| nicht aktuell bestätigt | 1 |", "| **gemeinsam** | 2 |"]) expect(b).toContain(n);
  }, 60000);
  it("ein Dorf ohne vollendeten Dorftag fällt nicht heraus: allein als Prognose gerechnet, benannt, ohne beobachteten Stand, und gleich dem Ergebnis eines späteren Exports", () => {
    const s = ein.seeds[0]!, g = Date.parse(s.created_at), eins = { ...ein, seeds: [s], purchases: [], blessings: [], charters: [], encounters: [], roads: [] } as EconomyWorld, von = Math.floor(g / TAG_MS + 4) * TAG_MS, zeitraum = { von, bis: von + 400 * TAG_MS };
    // an older village without purchases carries the receipt that the reconciliation needs
    const zwei = { ...eins, seeds: zeitlich([s, { ...s, id: "00000000-0000-4000-8000-000000000001", x: s.x + 40, created_at: iso(g - 5.5 * TAG_MS) }] as never) as never } as EconomyWorld;
    const lauf = (at: number) => werteAus({ exporte: [{ quelle: "neu", text: JSON.stringify(exportAus(zwei, at, 1)) }], zeitraum }), x = lauf(g + 5 * 3600_000), spaeter = lauf(g + 2.5 * TAG_MS), d = x.doerfer[1]!, b = x.dateien["BERICHT.md"]!;
    expect(x.doerfer).toHaveLength(2); expect(x.ohneTag).toEqual(["europe #02"]); expect(d).toMatchObject({ dorf: "europe #02", neu: true, bestaetigt: false, stand: 0, alter: 0 }); expect(d.rueckschau.map((r) => r.moeglich)).toEqual([false, false, false]); expect(d.prognose!.esser).toBeGreaterThan(0);
    expect(d.fenster.length).toBeGreaterThan(0); expect(d.fenster.every((f) => f.beobachtet === null)).toBe(true);
    expect(spaeter.ohneTag).toEqual([]); expect(spaeter.doerfer[1]!.neu).toBe(false); expect(d.prognose).toEqual(spaeter.doerfer[1]!.prognose); expect(d.fenster.map((f) => [f.stichtag, f.e9, f.r])).toEqual(spaeter.doerfer[1]!.fenster.map((f) => [f.stichtag, f.e9, f.r]));
    expect(b).toContain("**Noch ohne vollendeten Dorftag:** 1 Dörfer (europe #02)"); expect(b).toContain("| nicht aktuell bestätigt | 1 | 1 |"); expect(x.abnahme.offen.join()).toContain("1 von 2 Dörfern hatten beim Export noch keinen vollendeten Dorftag");
    for (const c of ["doerfer.csv", "aktivierungstage.csv"]) expect(x.dateien[c]).toContain("europe #02;" + (c === "doerfer.csv" ? "europe;" : "") + "nein;" + (c === "doerfer.csv" ? "" : iso(d.fenster[0]!.stichtag).slice(0, 10) + ";") + "prognose ohne vollendeten Dorftag;");
  }, 60000);
  it("mangelfreie Stichtage: lückenlose Abschnitte, ein Mangeltag und die Sperrzeit trennen sie", () => {
    const z = { von: Date.UTC(2027, 1, 1), bis: Date.UTC(2027, 5, 5), uhrzeit: 0 }, d = r.doerfer[0]!, tage = stichtage(z).map((x) => ({ ...d.fenster[0]!, ...x, r: { ...d.fenster[0]!.r, mangeltage: iso(x.stichtag).startsWith("2027-02-10") ? 1 : 0 } }));
    expect(mangelfrei([{ ...d, fenster: tage }], z).map((x) => [iso(x.von).slice(0, 10), iso(x.bis).slice(0, 10)])).toEqual([["2027-02-01", "2027-02-09"], ["2027-02-11", "2027-02-28"], ["2027-06-01", "2027-06-05"]]);
  });
});

describe("Beginn des ersten Versorgungstags und wirklicher Kalender", () => {
  /** knappes Dorf: 11 Bauern auf 6 Feldern, ohne Bäcker, Fischer und Jäger; `esser` steuert, wie knapp */
  const dorf = (esser: number) => ({ personen: Array.from({ length: esser }, (): Person => ({ rolle: "buerger" })), arbeitskraefte: 11, felder: Array.from({ length: 6 }, (_, kachel) => ({ kachel, art: "acker" as const, betroffen: 0 })),
    gebaeude: { fischer: 0, jaeger: 0, muehle: 0, baecker: 0, kaeser: 0, molkerei: false, erntedankhalle3: false, leuchtturm1: false, kornspeicher: false, speicher2: false, speicher3: false, bauernmarkGeselle: false } });
  const T = (j: number, m: number, t: number, h = 0) => Date.UTC(j, m - 1, t, h);
  /** gegründet um `h` Uhr; Lauf am Stichtag mit dem Beginn, den das Werkzeug nimmt, und zum Vergleich ab dem Stichtag selbst */
  const lauf = (esser: number, stichtag: number, h: number) => { const s = { created_at: iso(T(2026, 11, 3, h)) }, vorrat = { ...leererBestand(), getreide: ANFANG_VERBRAUCHSTAGE[new Date(stichtag).getUTCMonth()]! * breibedarfJeTag(esser) }, beginn = versorgungsbeginn(s, stichtag);
    return { beginn, spiel: reihe(beginn, 365, vorrat, () => dorf(esser), undefined, stichtag), mitternacht: reihe(stichtag, 365, vorrat, () => dorf(esser)) }; };

  it("Beginn: der laufende Dorftag, bis zu 24 Stunden vor dem Stichtag, auch über Monats-, Jahres- und Schalttagsgrenzen; genau am Tageswechsel der neue", () => {
    for (const [st, h, soll] of [[T(2027, 1, 1), 1, T(2026, 12, 31, 1)], [T(2027, 2, 1), 18, T(2027, 1, 31, 18)], [T(2027, 6, 1), 7, T(2027, 5, 31, 7)], [T(2027, 12, 1), 12, T(2027, 11, 30, 12)], [T(2028, 3, 1), 6, T(2028, 2, 29, 6)], [T(2028, 2, 29), 6, T(2028, 2, 28, 6)], [T(2027, 1, 1), 0, T(2027, 1, 1)], [T(2027, 1, 1, 15), 9, T(2027, 1, 1, 9)], [T(2027, 1, 1, 15), 16, T(2026, 12, 31, 16)]] as const)
      expect(iso(versorgungsbeginn({ created_at: iso(T(2026, 11, 3, h)) }, st))).toBe(iso(soll));
  });
  it("Monatsanfänge: Der angebrochene Tag des alten Monats muss aus der kleineren Menge des neuen Monats gedeckt werden – der Lauf ab 00:00 Uhr übersieht den Mangel", () => {
    // 1. Juni: E9 ist 0. Um 00:00 Uhr deckt die Ernte dieses Dorf gerade noch, am 31. Mai nicht.
    const esser = [...Array(40).keys()].map((n) => n + 1).filter((n) => { const x = lauf(n, T(2027, 6, 1), 1); return x.spiel.mangeltage > 0 && x.mitternacht.mangeltage === 0; });
    expect(esser.length).toBeGreaterThan(0); expect(lauf(esser[0]!, T(2027, 6, 1), 1).spiel.ersterMangel).toBe(1);
    // Januar und Februar: Der Vorrat reicht vom früheren Beginn an nie weiter, an mindestens einer Dorfgröße weniger weit
    for (const m of [1, 2]) { const l = [...Array(40).keys()].map((n) => lauf(n + 1, T(2027, m, 1), 1)); for (const x of l) expect(x.spiel.ungedeckt).toBeGreaterThanOrEqual(x.mitternacht.ungedeckt); expect(l.some((x) => x.spiel.ungedeckt > x.mitternacht.ungedeckt), String(m)).toBe(true); }
  });
  it("Schaltjahr: Stichtage im Dezember 2027 und im Januar und Februar 2028 laufen über den 29. Februar 2028, der Winter ist einen Tag länger als im Jahr davor", () => {
    let neu = 0;
    for (const [j, m, t] of [[2027, 12, 1], [2027, 12, 4], [2028, 1, 1], [2028, 1, 2], [2028, 2, 1], [2028, 2, 2]] as const) {
      const paare = [...Array(40).keys()].map((n) => [lauf(n + 1, T(j, m, t), 0).spiel, lauf(n + 1, T(j - 1, m, t), 0).spiel] as const);
      // gleicher Vorrat, gleiches Dorf, gleiche 365 Tage: Ein Unterschied kann nur aus dem Kalender kommen
      expect(paare.some(([schalt, davor]) => schalt.ungedeckt > davor.ungedeckt), `${j}-${m}-${t}`).toBe(true); neu += paare.filter(([schalt, davor]) => schalt.mangeltage > 0 && davor.mangeltage === 0).length;
    }
    expect(neu).toBeGreaterThan(0);   // Dorfgrößen, deren Mangel ein Kalender ohne Schalttag ganz übersieht
  });
  it("Prüfzeitraum: wirkliche Kalendertage, der 29. Februar nur, wo es ihn gibt; ohne Angabe zwei Jahre ab dem Tag nach dem Export", () => {
    const tage = (von: number, bis: number) => stichtage({ von, bis, uhrzeit: 0 }), hat = (l: ReturnType<typeof tage>, t: number) => l.some((x) => x.stichtag === t);
    const z = zeitraumFuer(T(2026, 12, 21, 23)); expect([iso(z.von), iso(z.bis)]).toEqual([iso(T(2026, 12, 22)), iso(T(2028, 12, 21))]); const l = stichtage(z);
    for (const t of [T(2027, 1, 1), T(2027, 2, 28), T(2027, 6, 1), T(2027, 9, 21), T(2027, 12, 1), T(2028, 1, 1), T(2028, 2, 1), T(2028, 2, 29)]) expect(hat(l, t), iso(t)).toBe(true); for (const t of [T(2027, 3, 1), T(2027, 5, 31), T(2027, 9, 22), T(2027, 11, 30), T(2028, 3, 1)]) expect(hat(l, t), iso(t)).toBe(false);
    expect(l).toHaveLength(2 * 203 + 1); expect(tage(T(2027, 1, 1), T(2027, 12, 31))).toHaveLength(203); expect(tage(T(2028, 1, 1), T(2028, 12, 31))).toHaveLength(204); expect(tage(T(2032, 1, 1), T(2032, 12, 31)).some((x) => x.monat === 2 && x.tag === 29)).toBe(true);
    expect(ganzesJahr({ von: T(2027, 1, 1), bis: T(2027, 12, 31), uhrzeit: 0 })).toBe(true); expect(ganzesJahr({ von: T(2027, 6, 1), bis: T(2027, 9, 21), uhrzeit: 0 })).toBe(false);
    expect(() => zeitraumFuer(T(2026, 12, 21, 23), { von: T(2026, 12, 21) })).toThrow(/vor dem Export/); expect(() => zeitraumFuer(T(2026, 12, 21), { von: T(2027, 3, 1), bis: T(2027, 5, 31) })).toThrow(/kein zulässiger/); expect(() => zeitraumFuer(0, { von: 5 })).toThrow(/ganze Tage/);
  });
  it("ein bestimmter Stichtag mit Uhrzeit: nur dieser Tag, der Bericht nennt ihn und den unvollständigen Zeitraum", () => {
    const tag = (Math.floor(Date.parse(iso(HEUTE)) / TAG_MS) + 1) * TAG_MS; let t = tag; while (!imFenster(new Date(t).getUTCMonth() + 1, new Date(t).getUTCDate())) t += TAG_MS;
    const x = werteAus({ exporte: [{ quelle: "x", text: JSON.stringify(klein) }], zeitraum: { von: t, bis: t, uhrzeit: 15 * 3_600_000 } });
    x.doerfer.forEach((d, i) => { expect(d.fenster).toHaveLength(1); expect(d.fenster[0]!.stichtag).toBe(t + 15 * 3_600_000); expect(d.fenster[0]!.beginn).toBe(versorgungsbeginn(ein.seeds.slice(-2)[i]!, t + 15 * 3_600_000)); });
    expect(x.abnahme.offen.join()).toContain("nicht jeden zulässigen Aktivierungstag"); expect(x.dateien["BERICHT.md"]).toContain("15:00 Uhr UTC");
  }, 60000);
});

describe("Kennzahlen und unabhängige Nachrechnung", () => {
  it("von Hand: 10 Esser ohne Feld und Bäcker, 100 Garben: fünf Tage satt, ab dem sechsten Mangel", () => {
    const basis = { personen: Array.from({ length: 10 }, (): Person => ({ rolle: "buerger" })), arbeitskraefte: 7, felder: [], gebaeude: { ...{ fischer: 0, jaeger: 0, muehle: 0, baecker: 0, kaeser: 0 }, kornspeicher: false, speicher2: false, speicher3: false, geselle: false, molkerei: false, leuchtturm: false, erntedank: false } } as never;
    const x = reihe(Date.UTC(2025, 0, 1), 8, { ...leererBestand(), getreide: 10000 }, () => basis);
    expect(x).toMatchObject({ mangeltage: 3, ersterMangel: 6, laengster: 3, ungedeckt: 3000, bedarf: 8000, niedrigster: 0, vorErnteTage: 3, vorErnteUngedeckt: 3000, nachErnte: null, ende: 0 });
    expect(reihe(Date.UTC(2025, 5, 1), 8, leererBestand(), () => basis)).toMatchObject({ mangeltage: 8, vorErnteTage: 0 });
    expect(reihe(Date.UTC(2025, 10, 28), 8, { ...leererBestand(), getreide: 10000 }, () => basis).nachErnte).toBe(4000);
  });
  it("E9 aus dem Beschlussdokument abgeschrieben, gleich der Tabelle des Spiels; Monat nach Stichtag, bei jüngeren Dörfern nach dem Ende der Schonfrist", () => {
    const satz = /Jan (\d+), Feb (\d+), Mär (\d+), Apr (\d+), Mai (\d+), Jun–Sep (\d+), Okt (\d+),\s+Nov (\d+), Dez (\d+)/.exec(readFileSync("docs/ft3-2-kalibrierung.md", "utf8"))!.slice(1).map(Number);
    expect(BESCHLUSS_TAGE).toEqual([...satz.slice(0, 5), satz[5], satz[5], satz[5], satz[5], ...satz.slice(6)]); expect(BESCHLUSS_TAGE).toEqual(ANFANG_VERBRAUCHSTAGE); expect(BESCHLUSS_GARBEN * 100).toBe(breibedarfJeTag(1));
    expect(beschlussGarben(100, 12)).toBe(22400); expect(beschlussMonat(Date.UTC(2026, 9, 5), Date.UTC(2027, 1, 28, 23))).toBe(2); expect(beschlussMonat(Date.UTC(2027, 5, 1, 23, 30), Date.UTC(2027, 1, 1))).toBe(7); expect(beschlussMonat(Date.UTC(2027, 0, 20), Date.UTC(2027, 1, 8))).toBe(3); expect(BESCHLUSS_SCHONFRIST).toBe(SCHONFRIST_TAGE);
  });
});

describe("fehlerhafte und unvollständige Exporte: nichts wird gerechnet", () => {
  const nein = (was: (e: Export) => void, re: RegExp) => { const e = kopie(exp); was(e); let f: unknown; try { leseExport(JSON.stringify(e), "x"); } catch (x) { f = x; } expect(f, String(re)).toBeInstanceOf(Exportfehler); expect((f as Exportfehler).fehler.join(" | ")).toMatch(re); };
  it("abgeschnittene Datei, fehlende Teile, Zeilen und Felder, falsche Fassung", () => {
    for (const t of [text.slice(0, -1), text.slice(0, text.length / 2), "", "[]", "null"]) expect(() => leseExport(t, "x")).toThrow(Exportfehler);
    for (const k of [...DATENSAETZE, "realm", "exportiert", "anzahl"]) nein((e) => { delete e[k]; }, new RegExp(`fehlt: ${k}`));
    for (const k of ["seeds", "purchases", "blessings", "charters", "encounters", "roads", "steuer"]) { nein((e) => { e[k]!.pop(); }, new RegExp(`${k}: \\d+ Zeilen statt`)); nein((e) => { delete e[k]![0]![k === "steuer" ? "population" : "created_at"]; }, new RegExp(`${k}: Feld .* fehlt`)); }
    nein((e) => { delete (e as Zeile)["fassung"]; delete (e as Zeile)["anzahl"]; }, /Fassung 1/); nein((e) => { (e as Zeile)["fassung"] = 3; }, /unbekannte Fassung/); nein((e) => { (e as Zeile)["realm"] = "mond"; }, /unbekannte Karte/); nein((e) => { e["seeds"] = []; e.anzahl["seeds"] = 0; }, /keine Dörfer/);
    const alt = kopie(exp); delete (alt as Zeile)["fassung"]; delete (alt as Zeile)["anzahl"]; expect(leseExport(JSON.stringify(alt), "x", { ohneZahlen: true }).hinweise[0]).toMatch(/Fassung 1/);
  });
  it("Namen, Konten oder Spielerkennungen im Export werden abgewiesen", () => {
    for (const f of ["name", "owner", "user_id", "email"]) nein((e) => { e["seeds"]![0]![f] = "x"; }, new RegExp(`seeds: Feld ${f} nicht vorgesehen`)); nein((e) => { e["encounters"]![0]!["user_id"] = "x"; }, /encounters: Feld user_id nicht vorgesehen/); nein((e) => { e["konten"] = []; }, /nicht vorgesehen: konten/);
  });
  it("unstimmige Bezüge, Zeiten, Reihenfolge, Doppelte und Lücken", () => {
    nein((e) => { e["purchases"]![0]!["seed_id"] = "fremd"; }, /purchases: Zeile eines unbekannten Dorfs/); nein((e) => { e["roads"]![0]!["target_id"] = "fremd"; }, /target_id zeigt auf ein unbekanntes Dorf/); nein((e) => { e["seeds"]![1]!["realm"] = "asia"; }, /Dorf einer anderen Karte/);
    nein((e) => { e["encounters"]!.at(-1)!["created_at"] = iso(HEUTE + TAG_MS); }, /nach dem Export/); nein((e) => { e["blessings"]![0]!["created_at"] = iso(0); }, /vor der Gründung/); nein((e) => { e["charters"]![0]!["created_at"] = "gestern"; }, /Feld created_at ungültig/);
    nein((e) => { e["purchases"]!.reverse(); }, /nicht in der Reihenfolge des Servers/); nein((e) => { e["seeds"]!.reverse(); }, /seeds: nicht in der Reihenfolge/); nein((e) => { e["purchases"]![1] = { ...e["purchases"]![0]! }; }, /purchases: Zeile doppelt/);
    nein((e) => { e["steuer"]!.splice(1, 1); e.anzahl["steuer"]!--; }, /Lücke zwischen den Quittungen/); nein((e) => { e["steuer"]![0]!["assessed_at"] = iso(Date.parse(e["steuer"]![0]!["assessed_at"] as string) + 5000); }, /nicht am Ende ihres Dorftags/); nein((e) => { e["steuer"]![0]!["population"] = 1.5; }, /population ungültig/);
  });
});

describe("Steuerabgleich: Die Welt muss die gebuchten Quittungen ergeben, sonst keine E9-Zahl", () => {
  const lauf = (e: Export, regel = {}) => werteAus({ exporte: [{ quelle: "x", text: JSON.stringify(e) }], regel }), faellt = (e: Export, re: RegExp, regel = {}) => { let f: unknown; try { lauf(e, regel); } catch (x) { f = x; } expect(f, String(re)).toBeInstanceOf(Steuerabweichung); expect((f as Steuerabweichung).abgleich.verstoesse.join(" | ")).toMatch(re); };
  it("eine einzige abweichende Quittung hält an; ebenso fehlende Eingaben, die der Aufbau nicht verrät, und ein Export ganz ohne Quittungen", () => {
    const eine = kopie(klein); (eine["steuer"]![0]!["population"] as number)++; faellt(eine, /europe #\d+ Tag \d+: gebucht \d+, berechnet \d+/);
    const ohneKaeufe = kopie(klein); ohneKaeufe["purchases"] = []; ohneKaeufe.anzahl["purchases"] = 0; faellt(ohneKaeufe, /berechnet/);
    const leer = kopie(klein); leer["steuer"] = []; leer.anzahl["steuer"] = 0; faellt(leer, /durch nichts bestätigt/);
  }, 60000);
  it("späterer Prüfbeginn und Ausnahmen gelten nur auf Angabe, stehen im Bericht und schützen nie die jüngste Quittung", () => {
    const e = kopie(klein), id = e["seeds"]![1]!["id"], q = e["steuer"]!.filter((z) => z["seed_id"] === id); (q[0]!["population"] as number)++;
    const nach = Date.parse(q[0]!["assessed_at"] as string) + 1; faellt(e, /europe #02/);
    const ab = lauf(e, { ab: nach }); expect(ab.dateien["BERICHT.md"]).toContain("ältere sind historische Diagnose und zählen nicht"); expect(ab.doerfer[1]!.bestaetigt).toBe(true);
    const aus = lauf(e, { ausnahmen: ["europe #02"] }); expect(aus.dateien["BERICHT.md"]).toContain("Ausnahmen: europe #02"); faellt(e, /gibt es nicht/, { ab: nach, ausnahmen: ["europe #77"] });
    (q.at(-1)!["population"] as number)++; faellt(e, /jüngste Quittung weicht ab/, { ausnahmen: ["europe #02"] }); faellt(e, /durch nichts bestätigt/, { ab: HEUTE + TAG_MS });
  }, 120000);
});

describe("Befehlszeile und Grenzen", () => {
  const ordner = mkdtempSync(path.join(tmpdir(), "e9-")), datei = path.join(ordner, "welt.json"); afterAll(() => rmSync(ordner, { recursive: true, force: true }));
  it("schreibt sieben Dateien; bei schlechtem Export oder Abgleich keine E9-Datei; nie ins Repository und nie in einen gefüllten Ordner", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {}), err = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const wurzel = process.cwd(), aus = (n: string) => path.join(ordner, n), start = (n: string, ...a: string[]) => main(["--ausgabe", aus(n), "--quittungen-ab", "2026-01-01", ...a, datei], wurzel, "test");
      const text = JSON.stringify(klein); writeFileSync(datei, text); expect(start("gut")).toBe(0); expect(readdirSync(aus("gut")).sort()).toEqual(["BERICHT.md", "aktivierungstage.csv", "befund.json", "doerfer.csv", "monate.csv", "rueckschau.csv", "steuerabgleich.csv"]);
      const bf = JSON.parse(readFileSync(path.join(aus("gut"), "befund.json"), "utf8")) as Record<string, unknown>; expect(bf).toMatchObject({ quittungenAb: "2026-01-01", abweichend: 0, historisch: 0, doerfer: 2, unbestaetigt: 0, tageMitMangelUnbestaetigt: [] }); expect(bf["tageMitMangel"]).toEqual(bf["tageMitMangelBestaetigt"]);
      expect(main(["--ausgabe", aus("vorgabe"), datei], wurzel, "test")).toBe(0); expect(JSON.parse(readFileSync(path.join(aus("vorgabe"), "befund.json"), "utf8"))).toMatchObject({ quittungenAb: "2026-12-18", ausnahmen: 0 });   // decided rule without any option
      expect(() => start("gut")).toThrow(/nicht leer/);
      writeFileSync(datei, text.slice(0, -5)); expect(start("kaputt")).toBe(2); expect(readdirSync(aus("kaputt"))).toEqual([]);
      const e = kopie(klein); (e["steuer"]![0]!["population"] as number)++; writeFileSync(datei, JSON.stringify(e)); expect(start("abweichend")).toBe(3); expect(readdirSync(aus("abweichend"))).toEqual(["steuerabgleich.csv"]);
      expect(() => main(["--ausgabe", "docs/e9", datei], wurzel, "test")).toThrow(/liegt im Repository/); expect(existsSync("docs/e9")).toBe(false); expect(() => main(["--ausgabe", aus("x"), "package.json"], wurzel, "test")).toThrow(/liegt im Repository/);
      for (const a of [[], ["--ausgabe"], ["--quittungen-ab", "bald", "--ausgabe", aus("y"), datei], ["--unsinn", datei], ["--von", "2027-02-30", "--ausgabe", aus("y"), datei], ["--uhrzeit", "25:00", "--ausgabe", aus("y"), datei]]) expect(() => main(a, wurzel, "test")).toThrow();
    } finally { log.mockRestore(); err.mockRestore(); }
  }, 120000);
  it("kein Spielcode benutzt das Werkzeug, und es öffnet weder Netz noch Datenbank", () => {
    const suche = (was: string, wo: string) => execSync(`grep -rlE --include=*.ts --include=*.tsx --include=*.mjs "${was}" ${wo} || true`, { encoding: "utf8" }).split("\n").filter(Boolean);
    expect(suche("scripts/e9-bestand", "src").sort()).toEqual(["src/game/versorgung/e9-bestand.test.ts", "src/game/versorgung/e9-neugruendungen.test.ts", "src/game/versorgung/versorgungstag.test.ts", "src/lib/e9-bestand-sql.pg.test.ts"]);
    expect(suche("supabase|postgres|fetch[(]|https?:|node:(net|http)", "scripts/e9-bestand")).toEqual([]);
  });
});
