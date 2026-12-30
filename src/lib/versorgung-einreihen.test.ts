// Zurückgestellte Versorgung (docs/versorgung-zurueckgestellt.md): Solange 0227 und 0228 warten, führt kein Lauf sie aus; das Werkzeug reiht sie nur
// auf einem abgearbeiteten Journal und unverändert wieder ein.
import * as fs from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { FRIST_45, imJournal, STICHTAG, versorgungsSql } from "./versorgung-lauf.testkit";

type Eintrag = { idx: number; version: string; when: number; tag: string; breakpoints: boolean };
type Journal = { entries: Eintrag[] };
type Sql = (tag: string) => string;
const { eingereiht, reiheEin, PAKET, ABLAGE } = createRequire(import.meta.url)("../../scripts/versorgung-einreihen.cjs") as {
  eingereiht: (j: Journal, produktion: number, sqlVon: Sql, ablage: Sql, jetzt: number) => { journal: Journal; namen: [string, string][] };
  reiheEin: (wurzel: string, produktion: number, jetzt: number, dateien?: typeof fs) => { journal: Journal; namen: [string, string][] };
  PAKET: [string, string][]; ABLAGE: string;
};
const e = (tag: string, when: number): Eintrag => ({ idx: Number(tag.slice(0, 4)), version: "7", when, tag, breakpoints: true });
const sql: Sql = (t) => (t.includes("_apply_") ? "-- Freigabe\nSELECT 1;\n" : "DO $$ BEGIN END $$;");
const nachRittern: Journal = { entries: [e("0226_apply_x", 100), e("0232_ritter_sitze", 200), e("0233_apply_y", 5000)] };

describe("Zurückgestellte Versorgung", () => {
  it("beide zusammen entweder in der Ablage und nicht im Migrationsordner oder in dieser Folge im Journal", () => {
    expect(PAKET.map(([t]) => t)).toEqual([STICHTAG, FRIST_45]);
    const drin = [STICHTAG, FRIST_45].map(imJournal), ordner = fs.readdirSync("drizzle/migrations").filter((f) => /oeffentlicher_stichtag|schonfrist_45/.test(f));
    if (drin[0]) expect(Number(drin[1]?.slice(0, 4))).toBe(Number(drin[0].slice(0, 4)) + 1); else expect(drin[1]).toBeUndefined();
    expect(ordner).toHaveLength(drin[0] ? 2 : 0);
    for (const [t] of PAKET) expect(fs.existsSync(`${ABLAGE}${t}.sql`)).toBe(!drin[0]);
  });
  it("nach dem Ritterlauf: die nächsten zwei Nummern, spätere Zeitkennungen, Inhalt mit geprüftem Hash", () => {
    const { journal, namen } = eingereiht(nachRittern, 5000, sql, versorgungsSql, 9000);
    expect(namen).toEqual([[STICHTAG, "0234_ft4_e1_oeffentlicher_stichtag"], [FRIST_45, "0235_ft4_e1_schonfrist_45"]]);
    expect(journal.entries).toEqual([...nachRittern.entries, e(namen[0]![1], 9000), e(namen[1]![1], 9001)]);
  });
  it("Rückfall ohne Ritterlauf: auf 0226 wieder unter den alten Nummern", () => {
    expect(eingereiht({ entries: [e("0226_apply_x", 100)] }, 100, sql, versorgungsSql, 9000).namen.map(([a, b]) => a === b)).toEqual([true, true]);
  });
  it("bricht ab: Ausstehendes auf main, andere Zeitkennung in der Produktion, falsche Uhr, geänderte Datei, schon eingereiht", () => {
    const offen = { entries: nachRittern.entries.slice(0, 2) };
    expect(() => eingereiht(offen, 200, sql, versorgungsSql, 9000)).toThrow(/keine Begleitmigration/);
    expect(() => eingereiht(nachRittern, 4999, sql, versorgungsSql, 9000)).toThrow(/aus der Produktion wurde 4999/);
    expect(() => eingereiht(nachRittern, 5000, sql, versorgungsSql, 5000)).toThrow(/Systemuhr/);
    expect(() => eingereiht(nachRittern, 5000, sql, (t) => versorgungsSql(t) + " ", 9000)).toThrow(/nicht die geprüfte Fassung/);
    expect(() => eingereiht(eingereiht(nachRittern, 5000, sql, versorgungsSql, 9000).journal, 9001, sql, versorgungsSql, 9999)).toThrow(/schon im Journal/);
  });
});

describe("Einreihen auf der Platte: ganz oder gar nicht", () => {
  const ORT = "drizzle/migrations", J = `${ORT}/meta/_journal.json`, wurzeln: string[] = [];
  const Z1 = `${ORT}/0234_ft4_e1_oeffentlicher_stichtag.sql`, Z2 = `${ORT}/0235_ft4_e1_schonfrist_45.sql`;
  afterEach(() => { for (const w of wurzeln.splice(0)) fs.rmSync(w, { recursive: true, force: true }); });
  /** Wegwerfordner im Stand nach dem Ritterlauf, mit den echten zwei Dateien */
  const ordner = () => {
    const w = fs.mkdtempSync(join(tmpdir(), "einreihen-")); wurzeln.push(w);
    const lege = (p: string, inhalt: string) => { fs.mkdirSync(dirname(join(w, p)), { recursive: true }); fs.writeFileSync(join(w, p), inhalt); };
    lege(J, JSON.stringify({ version: "7", dialect: "postgresql", ...nachRittern }, null, 2) + "\n");
    for (const x of nachRittern.entries) lege(`${ORT}/${x.tag}.sql`, sql(x.tag));
    for (const [t] of PAKET) lege(`${ABLAGE}${t}.sql`, versorgungsSql(t));
    return { w, lege };
  };
  const stand = (w: string) => Object.fromEntries((fs.readdirSync(w, { recursive: true, withFileTypes: true })).filter((x) => x.isFile())
    .map((x) => join(x.parentPath, x.name)).sort().map((p) => [p.slice(w.length + 1), fs.readFileSync(p, "utf8")]));
  /** Dateisystem, dessen Aufruf `name` mit passendem Pfad scheitert; `danach`: Die Änderung ist geschehen, gemeldet wird trotzdem ein Fehler */
  const kaputt = (name: "renameSync" | "writeFileSync" | "rmSync", trifft: (...pfade: string[]) => boolean, tu: (...a: unknown[]) => void = () => {}) =>
    ({ ...fs, [name]: (...a: unknown[]) => { if (trifft(...(a.map(String)))) { tu(...a); throw new Error("Platte voll"); } return (fs[name] as (...x: unknown[]) => unknown)(...a); } }) as typeof fs;
  const nach = (ziel: string) => (_von: string, zu?: string) => !!zu?.endsWith(ziel);
  const echt = (...a: unknown[]) => fs.renameSync(a[0] as string, a[1] as string);

  it("gelingt: beide Dateien byte-gleich unter den neuen Namen, Journal vollständig, sonst ändert sich nichts", () => {
    const { w } = ordner(), vor = stand(w); reiheEin(w, 5000, 9000); const jetzt = stand(w);
    expect([jetzt[Z1], jetzt[Z2]]).toEqual([versorgungsSql(STICHTAG), versorgungsSql(FRIST_45)]);
    expect(JSON.parse(jetzt[J]!)).toEqual({ version: "7", dialect: "postgresql", entries: [...nachRittern.entries, e("0234_ft4_e1_oeffentlicher_stichtag", 9000), e("0235_ft4_e1_schonfrist_45", 9001)] });
    const rest = (s: Record<string, string>) => Object.fromEntries(Object.entries(s).filter(([p]) => p !== J && p !== Z1 && p !== Z2 && !p.startsWith(ABLAGE)));
    expect(rest(jetzt)).toEqual(rest(vor)); expect(Object.keys(jetzt).filter((p) => p.startsWith(ABLAGE))).toEqual([]);
  });

  it.each<[string, typeof fs]>([
    ["erste Umbenennung", kaputt("renameSync", nach(Z1))],
    ["erste Umbenennung, geschehen und trotzdem als Fehler gemeldet", kaputt("renameSync", nach(Z1), echt)],
    ["zweite Umbenennung", kaputt("renameSync", nach(Z2))],
    ["zweite Umbenennung, geschehen und trotzdem als Fehler gemeldet", kaputt("renameSync", nach(Z2), echt)],
    ["Schreiben des Journals", kaputt("writeFileSync", (p) => p.includes("_journal.json"))],
    ["Schreiben des Journals bricht mittendrin ab", kaputt("writeFileSync", (p) => p.includes("_journal.json"), (p, t) => fs.writeFileSync(p as string, (t as string).slice(0, 200)))],
    ["Ersetzen des Journals", kaputt("renameSync", nach(J))],
    ["Ersetzen des Journals, geschehen und trotzdem als Fehler gemeldet", kaputt("renameSync", nach(J), echt)],
  ])("Fehler: %s – danach ist jede Datei wie vorher, und ein neuer Versuch gelingt", (_was, dateien) => {
    const { w } = ordner(), vor = stand(w);
    expect(() => reiheEin(w, 5000, 9000, dateien)).toThrow(/Platte voll\. Der ursprüngliche Zustand ist wiederhergestellt/);
    expect(stand(w)).toEqual(vor);
    reiheEin(w, 5000, 9000); expect(Object.keys(stand(w))).toEqual(expect.arrayContaining([Z1, Z2]));
  });

  it("still unvollständig geschriebenes Journal und eine beim Verschieben veränderte Datei fallen auf", () => {
    const { w } = ordner(), vor = stand(w);
    const kurz = { ...fs, writeFileSync: (p: string, t: string, o: object) => fs.writeFileSync(p, t.slice(0, -5), o) } as unknown as typeof fs;
    expect(() => reiheEin(w, 5000, 9000, kurz)).toThrow(/unvollständig geschrieben.*wiederhergestellt/); expect(stand(w)).toEqual(vor);
    const anders = { ...fs, readFileSync: (p: string, k?: "utf8") => (p.endsWith(Z2) ? Buffer.from("x") : fs.readFileSync(p, k)) } as unknown as typeof fs;
    expect(() => reiheEin(w, 5000, 9000, anders)).toThrow(/nach dem Verschieben verändert.*wiederhergestellt/); expect(stand(w)).toEqual(vor);
  });

  it("gelingt auch das Zurückstellen nicht, nennt die Meldung genau, was von Hand zu tun ist; das Journal ist unberührt", () => {
    const { w } = ordner(), vor = stand(w);
    const dateien = kaputt("renameSync", (von, zu) => zu!.endsWith(Z2) || von.endsWith(Z1));
    expect(() => reiheEin(w, 5000, 9000, dateien)).toThrow(/ACHTUNG, nicht alles ist zurückgestellt.*0234_ft4_e1_oeffentlicher_stichtag\.sql zurück nach docs\/sql/);
    expect(stand(w)[J]).toBe(vor[J]);
  });

  it("prüft vorab und ändert nichts: fehlende oder geänderte Datei, belegte Nummer, Rest eines abgebrochenen Laufs, jede bisherige Prüfung", () => {
    const faelle: [(o: ReturnType<typeof ordner>) => void, RegExp, number?][] = [
      [({ w }) => fs.rmSync(join(w, `${ABLAGE}${FRIST_45}.sql`)), /In der Ablage fehlt .*0228_ft4_e1_schonfrist_45/],
      [({ lege }) => lege(`${ABLAGE}${FRIST_45}.sql`, versorgungsSql(FRIST_45) + "\n"), /nicht die geprüfte Fassung/],
      [({ lege }) => lege(Z2, "fremd"), /schon belegt: 0235_ft4_e1_schonfrist_45\.sql/],
      [({ lege }) => lege(`${ORT}/0234_etwas_anderes.sql`, "fremd"), /schon belegt: 0234_etwas_anderes\.sql/],
      [({ lege }) => lege(`${J}.neu`, "{"), /abgebrochenen Lauf/],
      [({ lege }) => lege(J, "{"), /JSON/],
      [() => {}, /aus der Produktion wurde 4999/, 4999],
    ];
    for (const [stoere, meldung, produktion] of faelle) {
      const o = ordner(); stoere(o); const vor = stand(o.w);
      expect(() => reiheEin(o.w, produktion ?? 5000, 9000)).toThrow(meldung); expect(stand(o.w)).toEqual(vor);
    }
  });
});
