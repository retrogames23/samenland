// Zurückgestellte Versorgung (docs/versorgung-zurueckgestellt.md): Solange 0227 und 0228 warten, führt kein Lauf sie aus; das Werkzeug reiht sie nur
// auf einem abgearbeiteten Journal und unverändert wieder ein.
import { existsSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { FRIST_45, imJournal, STICHTAG, versorgungsSql } from "./versorgung-lauf.testkit";

type Eintrag = { idx: number; version: string; when: number; tag: string; breakpoints: boolean };
type Journal = { entries: Eintrag[] };
type Sql = (tag: string) => string;
const { eingereiht, PAKET, ABLAGE } = createRequire(import.meta.url)("../../scripts/versorgung-einreihen.cjs") as {
  eingereiht: (j: Journal, produktion: number, sqlVon: Sql, ablage: Sql, jetzt: number) => { journal: Journal; namen: [string, string][] };
  PAKET: [string, string][]; ABLAGE: string;
};
const e = (tag: string, when: number): Eintrag => ({ idx: Number(tag.slice(0, 4)), version: "7", when, tag, breakpoints: true });
const sql: Sql = (t) => (t.includes("_apply_") ? "-- Freigabe\nSELECT 1;\n" : "DO $$ BEGIN END $$;");
const nachRittern: Journal = { entries: [e("0226_apply_x", 100), e("0232_ritter_sitze", 200), e("0233_apply_y", 5000)] };

describe("Zurückgestellte Versorgung", () => {
  it("beide zusammen entweder in der Ablage und nicht im Migrationsordner oder in dieser Folge im Journal", () => {
    expect(PAKET.map(([t]) => t)).toEqual([STICHTAG, FRIST_45]);
    const drin = [STICHTAG, FRIST_45].map(imJournal), ordner = readdirSync("drizzle/migrations").filter((f) => /oeffentlicher_stichtag|schonfrist_45/.test(f));
    if (drin[0]) expect(Number(drin[1]?.slice(0, 4))).toBe(Number(drin[0].slice(0, 4)) + 1); else expect(drin[1]).toBeUndefined();
    expect(ordner).toHaveLength(drin[0] ? 2 : 0);
    for (const [t] of PAKET) expect(existsSync(`${ABLAGE}${t}.sql`)).toBe(!drin[0]);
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
