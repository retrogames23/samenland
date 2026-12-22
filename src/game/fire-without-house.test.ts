// A fire is news only when a house burns (player report 12/2026, Sellenthin: the bucket brigade fought a fire where no
// house stood, and the announced rebuild never came). Checked over many villages; the calendar itself is unchanged.
import { describe, it, expect, beforeAll } from "vitest";
import { structureAt, terrain, buildable, MAP, type Seed } from "./world";
import { fires, activeRuins, burningHouse, isRepair, canBurn, type Fire } from "./disasters";
import { chronicle } from "./chronicle";
import { townOf } from "./people";
import { tileFacts } from "./tile-info";
import { setRealm } from "./time";

const H = 3.6e6, now = Date.parse("2026-12-20T12:00:00Z");
type Case = { s: Seed; f: Fire; house: [number, number] | null };
const cases: Case[] = [];
beforeAll(() => {
  setRealm("europe");
  let r = 7; const rnd = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let v = 0; v < 70; v++) {
    const x = 150 + Math.floor(rnd() * 700), y = 150 + Math.floor(rnd() * 700); if (!buildable(terrain(x, y))) continue;
    const id = `${Math.floor(rnd() * 4e9).toString(16).padStart(8, "0")}-0000-4000-8000-${String(v).padStart(12, "0")}`;
    const s = { id, name: "t", owner: "t", x, y, hue: 0, created_at: new Date(now - (40 + rnd() * 80) * 24 * H).toISOString(), user_id: "u" + v, realm: "europe", bought: [] } as unknown as Seed;
    for (const f of fires(s, now)) {
      const t = f.tiles.find((k) => { const st = structureAt(k % MAP, Math.floor(k / MAP), [s], f.at - 1); return !!st && st.build == null && canBurn(st.homeKind ?? st.kind); });
      cases.push({ s, f, house: t === undefined ? null : [t % MAP, Math.floor(t / MAP)] });
    }
  }
});
const chain = (c: Case, at: number) => townOf(c.s, [c.s], at).people.filter((p) => p.fete?.fire);

describe("a fire that strikes no house", () => {
  it("the premise: the calendar draws many such spots, and fires beside a house as well", () => {
    expect(cases.filter((c) => !c.house).length).toBeGreaterThan(20);
    expect(cases.filter((c) => c.house && (c.house[0] !== c.f.x || c.house[1] !== c.f.y)).length).toBeGreaterThan(20);
  });
  it("is not reported, draws no bucket chain and offers no paid carpenters", () => {
    for (const c of cases.filter((q) => !q.house).slice(0, 25)) {
      const mid = c.f.at + (c.f.end - c.f.at) / 2;
      expect(chronicle(c.s, [c.s], c.f.at - H, c.f.at + H).events.filter((e) => e.code === "fire")).toEqual([]);
      expect(burningHouse(c.s, [c.s], c.f, mid)).toBeNull();
      expect(chain(c, mid)).toEqual([]);
      expect(activeRuins(c.s, c.f.end + H).some((q) => q.at === c.f.at)).toBe(true); // the calendar alone would offer it
      expect(activeRuins(c.s, c.f.end + H, [c.s]).some((q) => q.at === c.f.at)).toBe(false);
    }
  });
});
describe("a fire that strikes a house", () => {
  it("is reported at the house, the chain faces that house, and the rebuild is offered and visible", () => {
    let chains = 0;
    for (const c of cases.filter((q) => q.house).slice(0, 25)) {
      const mid = c.f.at + (c.f.end - c.f.at) / 2, [hx, hy] = c.house!;
      const e = chronicle(c.s, [c.s], c.f.at - H, c.f.at + H).events.find((q) => q.code === "fire");
      expect(e).toMatchObject({ x: hx, y: hy }); expect(e && "kind" in e && e.kind).toBeTruthy();
      expect(burningHouse(c.s, [c.s], c.f, mid)).toEqual([hx, hy]);
      expect(structureAt(hx, hy, [c.s], mid)?.fire).toBe(true);
      for (const p of chain(c, mid)) { chains++; expect(p.fete!.face).toEqual([hx, hy]); }
      expect(isRepair(structureAt(hx, hy, [c.s], c.f.end + H))).toBe(true);
      expect(activeRuins(c.s, c.f.end + H, [c.s]).some((q) => q.at === c.f.at)).toBe(true);
      expect(tileFacts(hx, hy, [c.s], c.f.end + H, false).rebuild?.kind).toBe("f");
    }
    expect(chains).toBeGreaterThan(10);
  });
  it("a new house that is still growing is no rebuild", () => {
    let seen = 0;
    for (const c of cases.slice(0, 60)) for (let j = -12; j <= 12; j++) for (let i = -12; i <= 12; i++) {
      const st = structureAt(c.s.x + i, c.s.y + j, [c.s], c.f.at - 1);
      if (!st || st.build === undefined || st.doneAt === undefined || !canBurn(st.kind)) continue;
      seen++; expect(isRepair(st)).toBe(false);
    }
    expect(seen).toBeGreaterThan(0);
    expect(isRepair(null)).toBe(false);
  });
});
