import { describe, expect, it } from "vitest";
import { MARK_H, MARK_W } from "./mark-field";
import {
  ALTBETT,
  BACH,
  BEETE,
  BRUCH,
  KAMP,
  MARK_BAUTEN,
  MAUER,
  markLocal,
  OBST,
  PFAEHLE,
  STEG,
  STEIN,
  TURM,
} from "./mark-map";
import { storyAt, type StorySpot } from "./mark-paint";
import { MARK_ORTE, type MarkOrt } from "./story/orte";

const frei = (x: number, y: number) => markLocal(x, y)?.fest === false;
/** Acht Richtungen wie die Wegsuche des Schulzen (mayorRoute): Auch schräg darf nichts durchlassen; `zu` sperrt zusätzlich. */
function wege(zu: (x: number, y: number) => boolean = () => false) {
  const d = new Map<number, number>();
  const start = MARK_ORTE.gabelung;
  const q: [number, number][] = [[start[0], start[1]]];
  d.set(start[1] * MARK_W + start[0], 0);
  for (const [x, y] of q)
    for (const [i, j] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ] as const) {
      const k = (y + j) * MARK_W + x + i;
      if (!frei(x + i, y + j) || zu(x + i, y + j) || d.has(k)) continue;
      d.set(k, d.get(y * MARK_W + x)! + 1);
      q.push([x + i, y + j]);
    }
  return (o: MarkOrt) => d.get(MARK_ORTE[o][1] * MARK_W + MARK_ORTE[o][0]);
}
const steg = (x: number, y: number) => x >= STEG.x0 && x <= STEG.x1 && y >= STEG.y0 && y <= STEG.y1;

describe("Brookmark: räumliche Beziehungen aus Fassung 2", () => {
  it("jeder Ort ist frei und von der Weggabelung aus zu erreichen, die Mitte in weniger als 90 Schritten", () => {
    const w = wege();
    for (const o of Object.keys(MARK_ORTE) as MarkOrt[]) {
      expect(frei(...(MARK_ORTE[o] as unknown as [number, number])), o).toBe(true);
      expect(w(o), o).toBeLessThan(90);
    }
  });
  it("der Bach trennt die Dörfer: ohne Furt und Steg führt nur der Weg um Quelle oder Bruch herum hinüber", () => {
    const ohne = wege(steg);
    const zu = wege((x, y) => steg(x, y) || y < BACH[0]![1] || y > BRUCH[3]);
    for (const o of ["wendhagen", "altbett", "kamp"] as const)
      expect(ohne(o)!, o).toBeGreaterThan(wege()(o)! + 5);
    for (const o of ["wendhagen", "tor", "abtshaus", "altbett", "kamp"] as const) {
      expect(zu(o), o).toBeUndefined();
    }
    for (const o of ["oldenhorst", "kate", "turm", "stein"] as const)
      expect(zu(o), o).toBeDefined();
  });
  it("Stein, alte Furtpfähle und Turm liegen auf einer Geraden, der Bach fließt daneben", () => {
    expect(new Set([STEIN[0], TURM[0], ...PFAEHLE.map((p) => p[0])]).size).toBe(1);
    expect(STEIN[1]).toBeLessThan(PFAEHLE[0]![1]);
    expect(PFAEHLE[1]![1]).toBeLessThan(TURM[1]);
    expect(ALTBETT.some(([x]) => x === PFAEHLE[0]![0])).toBe(true);
    expect(PFAEHLE[0]![0]).toBeGreaterThan(STEG.x1);
  });
  it("Eggerts Kamp liegt zwischen heutigem Bach und altem Bett", () => {
    for (const [x, y] of KAMP) {
      const bach = Array.from({ length: MARK_W }, (_, i) => i).filter(
        (i) => markLocal(i, y)!.grund === "bach",
      );
      expect(x).toBeGreaterThan(Math.max(...bach));
      expect(x).toBeLessThan(PFAEHLE[0]![0]);
    }
  });
  it("zum Turm führt nur der Damm, das Bruch trägt sonst nirgends", () => {
    expect(wege((x, y) => markLocal(x, y)!.grund === "damm")("turm")).toBeUndefined();
    for (let y = 0; y < MARK_H; y++)
      for (let x = 0; x < MARK_W; x++)
        if (markLocal(x, y)!.grund === "bruch") expect(frei(x, y)).toBe(false);
  });
  it("Bäume und Beete des Klosters lassen jeden Gesprächsort und das Feld darum frei", () => {
    for (const [x, y] of [...OBST, ...BEETE]) {
      expect(MARK_BAUTEN.some((b) => b.x === x && b.y === y)).toBe(false);
      for (const [o, [i, j]] of Object.entries(MARK_ORTE))
        expect(Math.max(Math.abs(i - x), Math.abs(j - y)), `${o} ${x},${y}`).toBeGreaterThan(1);
    }
  });
  it("das Kloster liegt jenseits von Wendhagen und hat genau ein Tor", () => {
    expect(MARK_ORTE.tor[0]).toBeGreaterThan(MARK_ORTE.wendhagen[0]);
    const zu = wege((x) => x === MARK_ORTE.tor[0] + 1);
    for (const o of ["kreuzgang", "abtshaus", "wirtschaftshof", "kapitelsaal"] as const)
      expect(zu(o), o).toBeUndefined();
  });
});

// Ein zweites Mal ausgeschrieben, wie die elf Ecken in mark-field.test.ts: Wer eine Zahl ändert, braucht einen neuen Beschluss.
describe("Kartenfassung, Beschluss Stephan 30.12.2026", () => {
  it("die drei angenommenen Abweichungen vom früheren Entwurf stehen so", () => {
    expect(MAUER).toEqual({ x0: 52, y0: 4, x1: 65, y1: 16, tor: 11 });
    expect(BRUCH).toEqual([6, 34, 66, 49]);
    expect(MARK_BAUTEN).toContainEqual({ kind: "hut", x: 13, y: 25, v: 1 });
    expect(MARK_ORTE.mette).toEqual([14, 26]);
  });
});

describe("Antippen in der Mark", () => {
  const an = (id: string, x: number, y: number, important = false): StorySpot => ({
    id,
    x,
    y,
    tile: [0, 0],
    important,
  });
  it("trifft die nächste Figur, von den Füßen bis zur Sprechblase, sonst nichts", () => {
    // zwei Figuren auf Nachbarkacheln, wie Abt und Kellner im Abtshaus
    const s = [an("abt", 0, 0, true), an("kellner", 0, 16)];
    const t = (x: number, y: number) => storyAt(s, x, y, 9, 14.5)?.id;
    expect([t(0, -3), t(1, 13), t(0, -14.5), t(4, 9)]).toEqual([
      "abt",
      "kellner",
      "abt",
      "kellner",
    ]);
    expect([t(0, -30), t(20, 0), t(0, 27)]).toEqual([undefined, undefined, undefined]);
  });
});
