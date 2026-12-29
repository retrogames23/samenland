// Zeitkennungen von Lauf 2 (docs/lauf2-0230-0232.md): Das Werkzeug vergibt sie nur nach dem echten Lauf 1.
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

type Eintrag = { idx: number; version: string; when: number; tag: string; breakpoints: boolean };
type Journal = { entries: Eintrag[] };
const { erneuert, PAKET } = createRequire(import.meta.url)("../../scripts/lauf2-journal.cjs") as {
  erneuert: (
    basis: Journal,
    tag: string,
    produktion: number,
    sqlVon: (tag: string) => string,
    jetzt: number,
  ) => Journal;
  PAKET: [string, string][];
};
const e = (tag: string, when: number): Eintrag => ({
  idx: Number(tag.slice(0, 4)),
  version: "7",
  when,
  tag,
  breakpoints: true,
});
const vor = [e("0227_ft4_e1_oeffentlicher_stichtag", 100), e("0228_ft4_e1_schonfrist_45", 200)];
const BEGLEIT = "0229_apply_0227_0228";
const datei = (t: string) => `drizzle/migrations/${t}.sql`;
const sql = (t: string) =>
  t === BEGLEIT ? "-- Freigabe\nSELECT 1;\n" : readFileSync(datei(t), "utf8");
const lauf1 = { entries: [...vor, e(BEGLEIT, 5000)] };
const [a, b] = PAKET.map(([t]) => t) as [string, string];

describe("Zeitkennungen von Lauf 2", () => {
  it("ohne 0229 auf der Basis: Abbruch, auch wenn 0230 dort schon steht", () => {
    expect(() => erneuert({ entries: vor }, a, 5000, sql, 9000)).toThrow(
      /Lauf 1 ist nicht erledigt/,
    );
    expect(() => erneuert({ entries: [...vor, e(a, 300)] }, b, 5000, sql, 9000)).toThrow(
      /Lauf 1 ist nicht erledigt/,
    );
  });
  it("0229 muss die Zeitkennung der Produktion haben und eine Begleitmigration sein", () => {
    expect(() => erneuert(lauf1, a, 4999, sql, 9000)).toThrow(/aus der Produktion wurde 4999/);
    expect(() =>
      erneuert(lauf1, a, 5000, (t) => (t === BEGLEIT ? "DROP TABLE x;" : sql(t)), 9000),
    ).toThrow(/keine Begleitmigration/);
  });
  it("hängt genau den einen Eintrag hinter 0229 an, später als 0229", () => {
    const neu = erneuert(lauf1, a, 5000, sql, 9000);
    expect(neu.entries).toEqual([...lauf1.entries, e(a, 9000)]);
    expect(() => erneuert(lauf1, a, 5000, sql, 5000)).toThrow(/steigen nicht streng/);
  });
  it("Reihenfolge und Fremdes: nur 0230, 0231, 0232, jede hinter ihrer Vorgängerin; geänderte Dateien fallen auf", () => {
    expect(() => erneuert(lauf1, b, 5000, sql, 9000)).toThrow(/erwartet: 0230_mark_schutz/);
    expect(() =>
      erneuert({ entries: [...lauf1.entries, e("0230_fremd", 6000)] }, a, 5000, sql, 9000),
    ).toThrow(/0230_fremd/);
    expect(() => erneuert(lauf1, "0233_x", 5000, sql, 9000)).toThrow(/gehört nicht zu Lauf 2/);
    expect(() => erneuert(lauf1, a, 5000, (t) => (t === a ? sql(t) + " " : sql(t)), 9000)).toThrow(
      /nicht die geprüfte Fassung/,
    );
  });
  it("das Paket nennt die Dateien dieses Zweigs mit ihrem Hash", () => {
    let basis: Journal = lauf1,
      jetzt = 9000;
    for (const [t] of PAKET.filter(([t]) => existsSync(datei(t))))
      basis = erneuert(basis, t, 5000, sql, jetzt++);
    expect(basis.entries.length).toBeGreaterThan(lauf1.entries.length);
  });
});
