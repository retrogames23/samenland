// The split of the suite over the CI jobs (scripts/ci-testaufteilung.cjs) must never leave a test file out.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type T = { alleDateien(w: string): string[]; aufteilen(d: string[], s: Record<string, number>, n: number): string[][]; gruppe(d: string[], g: string): string[]; istDatenbank(f: string): boolean; maengel(d: string[], e: { gruppe: string; version: string; dateien: string[] }[]): string[] };
const A = createRequire(import.meta.url)("../../scripts/ci-testaufteilung.cjs") as T, dateien = A.alleDateien("."), dauern = JSON.parse(readFileSync("scripts/ci-testdauern.json", "utf8")) as Record<string, number>;
const G = { logik: ["ohne"], datenbank: ["16", "17"] }, lauf = () => Object.entries(G).flatMap(([gruppe, v]) => v.flatMap((version) => A.aufteilen(A.gruppe(dateien, gruppe), dauern, 3).map((d) => ({ gruppe, version, dateien: d }))));

describe("CI-Aufteilung der Testsuite", () => {
  it("die Teile enthalten jede Testdatei genau einmal, auch ohne gemessene Dauern", () => {
    expect(dateien).toContain("src/lib/ci-testaufteilung.test.ts"); expect(dateien.some((f) => f.startsWith("src/game/simulation/"))).toBe(false);
    for (const d of [dauern, {}]) for (const n of [1, 2, 5, 9]) expect(A.aufteilen(dateien, d, n).flat().sort()).toEqual(dateien);
  });
  it("wer die Testdatenbank anspricht, heißt *.pg.test.ts", () => {
    for (const f of dateien) if (/process\.env(\["|\.)BUILD_MAIL_TEST_PG/.test(readFileSync(f, "utf8")) && f !== "src/lib/ci-testaufteilung.test.ts") expect(A.istDatenbank(f), f).toBe(true);
  });
  it("die Prüfung meldet fehlende, doppelte und falsch einsortierte Dateien", () => {
    expect(A.maengel(dateien, lauf())).toEqual([]); expect(A.maengel(dateien, []).length).toBeGreaterThanOrEqual(dateien.length);
    const l = lauf(), weg = l[0]!.dateien.pop()!; expect(A.maengel(dateien, l)).toEqual([`logik ohne: ${weg} lief 0-mal statt einmal`]);
    l[1]!.dateien.push(weg, weg); expect(A.maengel(dateien, l)[0]).toContain("2-mal"); expect(A.maengel(dateien, lauf().filter((x) => x.version !== "17")).every((m) => m.startsWith("datenbank 17"))).toBe(true);
  });
  it("der Workflow startet je Gruppe und Version alle Teile", () => {
    const y = readFileSync(".github/workflows/tests.yml", "utf8"), z = [...y.matchAll(/gruppe: (\w+), postgres: "?(\w+)"?, teil: (\d+), teile: (\d+)/g)].map((m) => [m[1], m[2], Number(m[3]), Number(m[4])] as const);
    for (const [g, vs] of Object.entries(G)) for (const v of vs) { const t = z.filter((x) => x[0] === g && x[1] === v); expect(t.length).toBeGreaterThan(0); expect(t.map((x) => x[2])).toEqual(Array.from({ length: t[0]![3] }, (_, i) => i + 1)); expect(new Set(t.map((x) => x[3])).size).toBe(1); }
  });
});
