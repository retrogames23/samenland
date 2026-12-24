/**
 * FT3-3 P4: Werkzeug der E9-Bestandsprüfung (scripts/e9-bestand, docs/ft3-3-e9-bestandspruefung.md) an künstlichen Exporten: Dörfer der
 * ausgewürfelten Karte aus scripts/chronik-120, keine Spielerdaten. Der Weg aus der Datenbank: src/lib/e9-bestand-sql.pg.test.ts.
 */
import { execSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { chronikWelt, HEUTE } from "../../../scripts/chronik-120/welt";
import { abnahme, auffaellige, URSACHEN, ursache, werteAus, type Auswertung } from "../../../scripts/e9-bestand/auswertung";
import { BESCHLUSS_GARBEN, BESCHLUSS_TAGE, beschlussGarben, beschlussMonat } from "../../../scripts/e9-bestand/beschluss";
import { DATENSAETZE, Exportfehler, leseExport } from "../../../scripts/e9-bestand/einlesen";
import { main } from "../../../scripts/e9-bestand/lauf";
import { FENSTERTAGE, imFenster, reihe } from "../../../scripts/e9-bestand/rechnung";
import { Steuerabweichung } from "../../../scripts/e9-bestand/steuerabgleich";
import { townCharacter } from "../character";
import { economyWorldAt, type EconomyWorld } from "../economy-world";
import { residentTax } from "../resident-tax";
import { setRealm } from "../time";
import { leererBestand, type Person } from "./dorftag";
import { ANFANG_VERBRAUCHSTAGE, anfangsbestandFuer, breibedarfJeTag, ersterTag, TAG_MS, versorgungskette } from "./versorgungstag";

type Zeile = Record<string, unknown>;
type Export = Record<string, Zeile[]> & { anzahl: Record<string, number> };
const iso = (t: number) => new Date(t).toISOString(), kopie = (e: Export) => JSON.parse(JSON.stringify(e)) as Export;
/** sechs Dörfer, je zwei Ebene, Hügelland und Küste, das tätigste und ein stilles */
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
  const alle = chronikWelt({ bis: HEUTE }), n = (id: string) => alle.purchases.filter((p) => p.seed_id === id).length;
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
      je("normal", false).forEach((u, k) => { expect(je("0,8", false)[k]).toBeGreaterThanOrEqual(u); expect(je("0,5", false)[k]).toBeGreaterThanOrEqual(je("0,8", false)[k]!); expect(je("normal", true)[k]).toBeGreaterThanOrEqual(u); });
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
    const at = Date.parse(alt.seeds[0]!.created_at) + 100.5 * TAG_MS, x = werteAus({ exporte: [{ quelle: "alt", text: JSON.stringify(exportAus(alt, at, 1)) }] }).doerfer[0]!.rueckschau.find((y) => y.art === "90 Tage")!;
    if (!x.moeglich) throw new Error("90 Tage fehlen"); expect(x.vonTag).toBe(11); expect(x.bisTag).toBe(100); expect(x.monat).toBe(new Date(at - 90 * TAG_MS).getUTCMonth() + 1); 
    const mit = (wirklich: number, stehend: number) => ursache({ ...x, ohneGaeste: { ...x.ohneGaeste, ungedeckt: wirklich }, danach: { ...x.danach, ungedeckt: 0 }, prognose: { ...x.prognose, ungedeckt: stehend }, prognoseDanach: { ...x.prognoseDanach, ungedeckt: 0 } });
    expect([mit(0, 5), mit(9, 0), mit(9, 5), mit(5, 5), mit(4, 5)]).toEqual(["kein Mangel", "nur Wachstum", "Startausstattung und Wachstum", "Startausstattung", "Startausstattung"]);
  }, 60000);
  it("wiederholbar: Zeichen für Zeichen dieselben Dateien; keine Kennung, keine Koordinaten, keine Namen darin; alle vier Gruppen und die Einzelfälle im Bericht", () => {
    const nochmal = werteAus({ exporte: [{ quelle: "künstlich", text }] }); expect(nochmal.dateien).toEqual(r.dateien);
    const alles = Object.values(r.dateien).join("\n"); for (const s of ein.seeds) { expect(alles).not.toContain(s.id); expect(alles).not.toContain(`;${s.x};${s.y}`); } expect(alles).not.toMatch(/Dorf \d|spieler;spieler/);
    const b = r.dateien["BERICHT.md"]!; for (const t of ["### Größe", "### Alter", "### Siedlungscharakter", "### Gründungsmonat", "Ebene (grain)", "Hügelland (workshop)", "Küste und Fluss (gateway)", "## 7. Auffällige Dörfer", "entscheidet Stephan"]) expect(b).toContain(t);
    expect(b).toContain(`**Rechnerisch ${r.abnahme.kriteriumErfuellt ? "erfüllt" : "nicht erfüllt"}, formal nicht abgenommen.**`);
    expect(r.dateien["monate.csv"]!.trim().split("\n")).toHaveLength(1 + 6 * 96); for (const c of ["doerfer.csv", "aktivierungstage.csv", "monate.csv", "rueckschau.csv", "steuerabgleich.csv"]) { const z = r.dateien[c]!.trim().split("\n"); expect(new Set(z.map((x) => x.split(";").length)).size, c).toBe(1); }
    const f = auffaellige(r.doerfer); expect(new Set(f.map((x) => x.d.dorf)).size).toBe(f.length); expect(f.length).toBeGreaterThan(0);
  }, 60000);
  it("verbindlicher Maßstab: jeder zulässige Aktivierungstag, 1. Dezember bis 28./29. Februar und 1. Juni bis 21. September, und kein anderer", () => {
    expect([[12, 1], [12, 31], [1, 31], [2, 28], [2, 29], [6, 1], [9, 21]].every(([m, t]) => imFenster(m!, t!))).toBe(true); expect([[3, 1], [5, 31], [9, 22], [10, 1], [11, 30]].some(([m, t]) => imFenster(m!, t!))).toBe(false);
    expect(FENSTERTAGE).toHaveLength(31 + 31 + 29 + 30 + 31 + 31 + 21); expect(new Set(FENSTERTAGE.map((x) => `${x.monat}-${x.tag}`)).size).toBe(204); expect(new Date(FENSTERTAGE.find((x) => x.monat === 2 && x.tag === 29)!.beginn).toISOString()).toBe("2028-02-29T00:00:00.000Z");
    for (const d of r.doerfer) {
      expect(d.fenster.map((x) => [x.monat, x.tag])).toEqual(FENSTERTAGE.map((x) => [x.monat, x.tag]));
      for (const x of d.fenster) expect(x.e9).toBe(ANFANG_VERBRAUCHSTAGE[x.monat - 1]! * breibedarfJeTag(d.esser));
      for (const m of d.monate.filter((y) => y.start === "erster" && y.ertrag === "normal" && !y.gaeste && y.imFenster)) expect(d.fenster.find((x) => x.monat === m.monat && x.tag === 1)!.r).toEqual(m.r);
    }
    expect(r.dateien["aktivierungstage.csv"]!.trim().split("\n")).toHaveLength(1 + 6 * 204);
  });
  it("nur Mangel an zulässigen Tagen entscheidet das Kriterium; die zwölf Monate bleiben vollständig als Diagnose, Neugründungen stehen getrennt", () => {
    const zwoelf = r.doerfer.filter((d) => d.monate.some((m) => m.start === "erster" && m.ertrag === "normal" && !m.gaeste && m.r.mangeltage > 0)).map((d) => d.dorf), fenster = r.doerfer.filter((d) => d.fenster.some((x) => x.r.mangeltage > 0)).map((d) => d.dorf);
    expect(r.abnahme.zwoelfMonate).toEqual(zwoelf); expect(r.abnahme.imFenster).toEqual(fenster); expect(r.abnahme.kriteriumErfuellt).toBe(fenster.length === 0);
    const b = r.dateien["BERICHT.md"]!, teil = (von: string, bis: string) => b.slice(b.indexOf(von), b.indexOf(bis)); expect(teil("## 3. Diagnose", "## 4.").match(/^\| (Jan|Feb|Mär|Apr|Mai|Jun|Jul|Aug|Sep|Okt|Nov|Dez) /gm)).toHaveLength(12); expect(teil("## 6. Neugründungen", "## 7.").match(/^\| (Jan|Feb|Mär|Apr|Mai|Jun|Jul|Aug|Sep|Okt|Nov|Dez) /gm)).toHaveLength(12);
    expect(teil("## 5.", "## 6.")).not.toContain("ab Gründung"); for (const u of URSACHEN) expect(b).toContain(u); expect(b).toContain("kein Abnahmehindernis");
  });
  it("Mangel nur außerhalb der Zeiträume verletzt das Kriterium nicht, Mangel an einem einzigen zulässigen Tag schon", () => {
    const satt = <X extends { r: { mangeltage: number } }>(x: X, mangel: boolean): X => ({ ...x, r: { ...x.r, mangeltage: mangel ? 3 : 0 } });
    const mit = (monat: number, fenstertag: readonly [number, number] | null) => abnahme(r.welten, r.abgleich, undefined, [{ ...r.doerfer[0]!, monate: r.doerfer[0]!.monate.map((m) => satt(m, m.monat === monat)), fenster: r.doerfer[0]!.fenster.map((x) => satt(x, !!fenstertag && x.monat === fenstertag[0] && x.tag === fenstertag[1])) }], []);
    for (const m of [3, 4, 5, 10, 11]) expect(mit(m, null)).toMatchObject({ kriteriumErfuellt: true, imFenster: [], zwoelfMonate: ["europe #01"], offen: [] });
    for (const t of [[12, 17], [2, 29], [6, 2], [9, 21]] as const) { const x = mit(0, t); expect(x).toMatchObject({ kriteriumErfuellt: false, imFenster: ["europe #01"], zwoelfMonate: [] }); expect(x.offen.join()).toContain("nicht erfüllt"); }
    expect(abnahme(r.welten, r.abgleich, undefined, [], []).kriteriumErfuellt).toBe(false);
    for (const regel of [{ ab: 0 }, { ausnahmen: ["europe #01"] }]) expect(abnahme(r.welten, r.abgleich, regel, r.doerfer, []).offen.join()).toContain("gelockerte Regel"); expect(abnahme(r.welten, r.abgleich, { ausnahmen: [] }, r.doerfer, []).offen.join()).not.toContain("gelockerte Regel");
  });
  it("formal bestanden meldet es nie; eine gelockerte Steuerregel steht als offener Punkt mit der Zahl der Abweichungen", () => {
    const b = r.dateien["BERICHT.md"]!; expect(r.abnahme.offen.filter((x) => !x.includes("Kriterium"))).toEqual([]); expect(b).toContain("formal nicht abgenommen"); expect(b).toContain("nie als formal bestanden"); expect(b).not.toMatch(/E9 ist .*bestätigt|formal (bestanden|abgenommen)\*\*/);
    const e = kopie(klein), q = e["steuer"]!.filter((z) => z["seed_id"] === e["seeds"]![1]!["id"]); (q[0]!["population"] as number)++;
    const x = werteAus({ exporte: [{ quelle: "x", text: JSON.stringify(e) }], regel: { ausnahmen: ["europe #02"] } }); expect(x.abnahme.offen.join(" ")).toMatch(/strenge Steuerabgleich ist nicht bestanden.*1 von \d+ Quittungen weichen ab, ungelöst/); expect(x.dateien["BERICHT.md"]).toContain(x.abnahme.offen.find((y) => y.includes("ungelöst"))!);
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
  it("E9 aus dem Beschlussdokument abgeschrieben, gleich der Tabelle des Spiels; Monat nach Stichtag, bei späterer Gründung nach Gründung", () => {
    const satz = /Jan (\d+), Feb (\d+), Mär (\d+), Apr (\d+), Mai (\d+), Jun–Sep (\d+), Okt (\d+),\s+Nov (\d+), Dez (\d+)/.exec(readFileSync("docs/ft3-2-kalibrierung.md", "utf8"))!.slice(1).map(Number);
    expect(BESCHLUSS_TAGE).toEqual([...satz.slice(0, 5), satz[5], satz[5], satz[5], satz[5], ...satz.slice(6)]); expect(BESCHLUSS_TAGE).toEqual(ANFANG_VERBRAUCHSTAGE); expect(BESCHLUSS_GARBEN * 100).toBe(breibedarfJeTag(1));
    expect(beschlussGarben(100, 12)).toBe(22400); expect(beschlussMonat(Date.UTC(2026, 9, 5), Date.UTC(2027, 1, 28, 23))).toBe(2); expect(beschlussMonat(Date.UTC(2027, 5, 30, 23, 30), Date.UTC(2027, 1, 1))).toBe(6);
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
    const ab = lauf(e, { ab: nach }); expect(ab.dateien["BERICHT.md"]).toContain("ältere sind nur protokolliert"); expect(ab.doerfer[1]!.bestaetigt).toBe(true);
    const aus = lauf(e, { ausnahmen: ["europe #02"] }); expect(aus.dateien["BERICHT.md"]).toContain("Ausnahmen: europe #02"); faellt(e, /gibt es nicht/, { ab: nach, ausnahmen: ["europe #77"] });
    (q.at(-1)!["population"] as number)++; faellt(e, /jüngste Quittung weicht ab/, { ausnahmen: ["europe #02"] }); faellt(e, /durch nichts bestätigt/, { ab: HEUTE + TAG_MS });
  }, 120000);
});

describe("Befehlszeile und Grenzen", () => {
  const ordner = mkdtempSync(path.join(tmpdir(), "e9-")), datei = path.join(ordner, "welt.json"); afterAll(() => rmSync(ordner, { recursive: true, force: true }));
  it("schreibt sechs Dateien; bei schlechtem Export oder Abgleich keine E9-Datei; nie ins Repository und nie in einen gefüllten Ordner", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {}), err = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const wurzel = process.cwd(), aus = (n: string) => path.join(ordner, n), start = (n: string, ...a: string[]) => main(["--ausgabe", aus(n), ...a, datei], wurzel, "test");
      const text = JSON.stringify(klein); writeFileSync(datei, text); expect(start("gut")).toBe(0); expect(readdirSync(aus("gut")).sort()).toEqual(["BERICHT.md", "aktivierungstage.csv", "doerfer.csv", "monate.csv", "rueckschau.csv", "steuerabgleich.csv"]);
      expect(() => start("gut")).toThrow(/nicht leer/);
      writeFileSync(datei, text.slice(0, -5)); expect(start("kaputt")).toBe(2); expect(readdirSync(aus("kaputt"))).toEqual([]);
      const e = kopie(klein); (e["steuer"]![0]!["population"] as number)++; writeFileSync(datei, JSON.stringify(e)); expect(start("abweichend")).toBe(3); expect(readdirSync(aus("abweichend"))).toEqual(["steuerabgleich.csv"]);
      expect(() => main(["--ausgabe", "docs/e9", datei], wurzel, "test")).toThrow(/liegt im Repository/); expect(existsSync("docs/e9")).toBe(false); expect(() => main(["--ausgabe", aus("x"), "package.json"], wurzel, "test")).toThrow(/liegt im Repository/);
      for (const a of [[], ["--ausgabe"], ["--quittungen-ab", "bald", "--ausgabe", aus("y"), datei], ["--unsinn", datei]]) expect(() => main(a, wurzel, "test")).toThrow();
    } finally { log.mockRestore(); err.mockRestore(); }
  }, 120000);
  it("kein Spielcode benutzt das Werkzeug, und es öffnet weder Netz noch Datenbank", () => {
    const suche = (was: string, wo: string) => execSync(`grep -rlE --include=*.ts --include=*.tsx --include=*.mjs "${was}" ${wo} || true`, { encoding: "utf8" }).split("\n").filter(Boolean);
    expect(suche("scripts/e9-bestand", "src").sort()).toEqual(["src/game/versorgung/e9-bestand.test.ts", "src/lib/e9-bestand-sql.pg.test.ts"]);
    expect(suche("supabase|postgres|fetch[(]|https?:|node:(net|http)", "scripts/e9-bestand")).toEqual([]);
  });
});
