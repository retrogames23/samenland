// E9 for new villages with the rule of the game (scripts/e9-bestand/neugruendungen.ts) and the state of all E9 criteria (kriterien.ts).
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { alsMarkdown, kriterien, type BefundBestand, type BefundNeu } from "../../../scripts/e9-bestand/kriterien";
import { main, verbinde } from "../../../scripts/e9-bestand/lauf";
import { DOERFER, stehend } from "../../../scripts/e9-bestand/neugruendungen";

const T = (t: string) => Date.parse(`${t}T00:00:00Z`);

describe("Neugründungen im Herbst: die umgesetzte Regel", () => {
  it("erster und letzter verlängerter Gründungstag und die beiden schlimmsten ohne Verlängerung: kein Dorf mit Mangel", () => {
    for (const t of ["2027-08-17", "2027-08-31", "2027-09-16", "2027-10-01"]) for (const d of DOERFER) expect(stehend(d, T(t)).r.mangeltage, `${t} ${d.join("/")}`).toBe(0);
  }, 120000);
  it("Uhrzeit: Gründung mittags und kurz vor Mitternacht an den Grenztagen; auch dort kein Mangel", () => {
    for (const t of ["2027-08-16", "2027-08-31", "2027-09-15", "2027-10-01"]) for (const h of [43_200_000, 86_399_999]) for (const d of [DOERFER[0], DOERFER[3], DOERFER[7]] as const) expect(stehend(d, T(t) + h).r.mangeltage, `${t} ${h} ${d.join("/")}`).toBe(0);
  }, 120000);
  it("die Prüfung schlägt an: ohne Verlängerung und ohne Schonfrist findet sie den bekannten Mangel", () => {
    expect(stehend(DOERFER[0], T("2027-10-01"), "30").r.mangeltage).toBeGreaterThan(30); expect(DOERFER.some((d) => stehend(d, T("2027-10-31"), "ohne").r.mangeltage > 0)).toBe(true);
  }, 60000);
});

const neu = (o: Partial<BefundNeu> = {}): BefundNeu => ({ art: "neugruendungen", codestand: "a", jahr: 2027, uhrzeit: "00:00", regel: "spiel", faelle: 5110, gruendungstage: 365, tageImJahr: 365, mitMangel: 0, tageMitMangel: [], ...o });
const alt = (o: Partial<BefundBestand> = {}): BefundBestand => ({ art: "bestand", codestand: "a", exportiert: "2027-01-10T08:00:00.000Z", karten: [{ karte: "europe", fassung: 2, doerfer: 3 }], doerfer: 3, ohneTag: 0, quittungenAb: "2026-12-18", quittungen: 9, abweichend: 0, historisch: 5, historischAbweichend: 2, ausnahmen: 0, unbestaetigt: 0, prognosen: 0, von: "2027-01-11", bis: "2029-01-10", tage: 406, ganzesJahr: true, mitMangel: 0, mitMangelBestaetigt: 0, mitMangelBeobachtet: 0, tageMitMangel: [], tageMitMangelBestaetigt: [], tageMitMangelUnbestaetigt: [], tageMitMangelBeobachtet: [], mangelfrei: [], ...o });
describe("Stand der Kriterien", () => {
  const stand = (n: BefundNeu | null, b: BefundBestand | null, o = {}) => Object.fromEntries(kriterien(n, b, o).map((k) => [k.nr, k.stand])), ja = "rechnerisch erfüllt", nein = "nicht erfüllt", offen = "Entscheidung offen", fehlt = "nicht geprüft", halb = "mit Einschränkung";
  it("bestandene Neugründungen erfüllen E9 nicht: Alles zum Bestand bleibt ungeprüft, die Abnahme immer offen", () => {
    expect(stand(neu(), null)).toEqual({ N1: ja, B1: fehlt, B2: fehlt, B3: fehlt, B4: fehlt, B4a: fehlt, B4b: fehlt, B5: fehlt, C1: fehlt, A1: offen });
    expect(stand(neu(), alt(), { karten: ["europe"], stichtag: "2027-01-20" })).toEqual({ N1: ja, B1: ja, B2: ja, B3: ja, B4: ja, B4a: ja, B4b: fehlt, B5: offen, C1: ja, A1: offen }); expect(alsMarkdown(kriterien(neu(), alt()))).toContain("**E9 ist nicht abgenommen.**");
  });
  it("jede Lücke steht in ihrer Zeile", () => {
    for (const [n, b, o, nr, soll] of [[neu({ mitMangel: 1, tageMitMangel: ["2027-09-28"] }), alt(), {}, "N1", nein], [neu({ gruendungstage: 364 }), alt(), {}, "N1", fehlt], [neu({ regel: "30" }), alt(), {}, "N1", fehlt], [neu(), alt(), {}, "B1", fehlt], [neu(), alt(), { karten: ["europe", "asia"] }, "B1", nein],
      [neu(), alt({ karten: [{ karte: "europe", fassung: 1, doerfer: 3 }] }), { karten: ["europe"] }, "B1", nein], [neu(), alt({ abweichend: 2 }), {}, "B2", nein], [neu(), alt({ quittungenAb: "2026-12-19" }), {}, "B2", offen], [neu(), alt({ ausnahmen: 1 }), {}, "B2", offen], [neu(), alt({ historischAbweichend: 5 }), {}, "B2", ja], [neu(), alt({ unbestaetigt: 1 }), {}, "B3", halb], [neu(), alt({ ohneTag: 1 }), {}, "B3", halb],
      [neu(), alt({ mitMangel: 1, tageMitMangel: ["2027-06-01"] }), {}, "B4", nein], [neu(), alt({ mitMangel: 1, tageMitMangel: ["2027-06-01"] }), { stichtag: "2027-06-01" }, "B4", nein], [neu(), alt({ mitMangel: 1, tageMitMangel: ["2027-06-01"] }), { stichtag: "2027-01-20" }, "B4", ja], [neu(), alt(), { stichtag: "2027-01-05" }, "B4", fehlt],
      [neu(), alt({ ganzesJahr: false }), {}, "B4", fehlt], [neu(), alt({ codestand: "b" }), {}, "C1", nein], [neu({ codestand: "a mit lokalen Änderungen" }), alt({ codestand: "a mit lokalen Änderungen" }), {}, "C1", nein]] as const) expect(stand(n, b, o)[nr], nr + JSON.stringify(o)).toBe(soll);
  });
  it("bestätigte und nicht aktuell bestätigte Dörfer getrennt: Fehlende Quittungen machen aus einem Ergebnis ohne Mangel keinen Nachweis und aus einem bestätigten Ergebnis keinen Mangel", () => {
    const ohne = alt({ unbestaetigt: 1 }), mit = alt({ unbestaetigt: 1, mitMangel: 1, tageMitMangel: ["2027-06-01"], tageMitMangelUnbestaetigt: ["2027-06-01"] }), drei = (b: BefundBestand, o = {}) => { const s = stand(neu(), b, o); return [s["B4"], s["B4a"], s["B4b"]]; };
    expect(drei(ohne)).toEqual([halb, ja, halb]); expect(drei(mit)).toEqual([nein, ja, nein]); expect(drei(mit, { stichtag: "2027-01-20" })).toEqual([halb, ja, halb]); expect(drei(mit, { stichtag: "2027-06-01" })).toEqual([nein, ja, nein]); expect(drei(alt({ unbestaetigt: 3 }))).toEqual([halb, fehlt, halb]);
    const text = alsMarkdown(kriterien(neu(), mit)); expect(text).toContain("kein Beleg für oder gegen Mangel"); expect(text).toContain("Historische Diagnose, zählt nicht: 2 von 5 älteren");
  });
  it("ein zulässiger Stichtag wird verlangt: außerhalb des Fensters gilt das Bestandskriterium als nicht erfüllt", () => { expect(stand(neu(), alt(), { stichtag: "2027-10-10" })["B4"]).toBe(nein); });
  it("Teile eines Laufs werden zusammengeführt; Verschiedenes und Doppeltes nicht", () => {
    expect(verbinde([neu({ gruendungstage: 183, faelle: 2562, mitMangel: 1, tageMitMangel: ["2027-09-01"] }), neu({ gruendungstage: 182, faelle: 2548 })])).toMatchObject({ gruendungstage: 365, faelle: 5110, mitMangel: 1, tageMitMangel: ["2027-09-01"] }); expect(verbinde([])).toBeNull();
    expect(() => verbinde([neu({ gruendungstage: 183 }), neu({ gruendungstage: 183 })])).toThrow(/überschneiden/); expect(() => verbinde([neu({ gruendungstage: 1 }), neu({ gruendungstage: 1, codestand: "b" })])).toThrow(/codestand/);
  });
  it("Befehlszeile: Neugründungen und Kriterien ohne Produktionsdaten, wiederholbar", () => {
    const o = mkdtempSync(path.join(tmpdir(), "e9n-")), log = vi.spyOn(console, "log").mockImplementation(() => {}); aufraeumen.push(o);
    try {
      const a = (n: string) => ["neugruendungen", "--ausgabe", path.join(o, n), "--jahr", "2027", "--von", "2027-09-28", "--bis", "2027-09-28"], lies = (n: string) => ["neugruendungen.csv", "befund.json"].map((x) => readFileSync(path.join(o, n, x), "utf8"));
      expect(main(a("a"), process.cwd(), "test")).toBe(0); expect(main(a("b"), process.cwd(), "test")).toBe(0); expect(lies("a")).toEqual(lies("b")); expect(lies("a")[0]!.trim().split("\n")).toHaveLength(15); expect(() => main(a("a"), process.cwd(), "test")).toThrow(/nicht leer/);
      expect(main(["kriterien", path.join(o, "a")], process.cwd(), "test")).toBe(0); expect(log.mock.lastCall![0]).toContain("0 von 14 Fällen, 1 von 365 Gründungstagen"); expect(() => main(["kriterien", path.join(o, "a"), path.join(o, "b")], process.cwd(), "test")).toThrow(/überschneiden/);
      for (const x of [["neugruendungen"], ["neugruendungen", "--jahr", "2027", "--regel", "keine", "--ausgabe", path.join(o, "c")], ["neugruendungen", "--jahr", "2027", "--von", "2026-12-31", "--ausgabe", path.join(o, "c")], ["gekoppelt", "--ausgabe", path.join(o, "c")], ["kriterien"]]) expect(() => main(x, process.cwd(), "test")).toThrow();
    } finally { log.mockRestore(); }
  }, 120000);
});
const aufraeumen: string[] = []; afterAll(() => aufraeumen.forEach((p) => rmSync(p, { recursive: true, force: true })));
