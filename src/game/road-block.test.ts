import { afterEach, describe, expect, it } from "vitest";
import { PROFILE } from "./lang/profile";
import { profileOf, roadBlock } from "./profile";
import { setRealm } from "./time";
import { roadCandidates, type Seed } from "./world";

const t0 = Date.UTC(2026, 10, 20);
const mk = (id: string, x: number, y = 512, o: Partial<Seed> = {}): Seed =>
  ({ id, name: id, owner: id, x, y, hue: 0, realm: "europe", user_id: `u-${id}`, created_at: new Date(t0).toISOString(), roads: [], ...o }) as Seed;
afterEach(() => setRealm("europe"));

// Tavern, 29.12.2026 (Molly Thies): the profile suggests trading fish, but no road to that town is offered and nothing says why.
describe("Steckbrief: warum keine Straße möglich ist", () => {
  it("kein Hinweis, wenn das Straßenmenü den Ort anbietet", () => {
    setRealm("europe");
    const a = mk("a", 400), b = mk("b", 460);
    expect(roadCandidates(a, [a, b])).toContain(b);
    expect(roadBlock(a, b, [a, b])).toBeNull();
  });
  it("zu weit: Entfernung aufgerundet und die eigene Reichweite (80, in Randlage 120)", () => {
    const a = mk("a", 400), b = mk("b", 480, 513), near = [mk("n1", 380), mk("n2", 370)], far = [mk("m1", 500), mk("m2", 510)];
    expect(roadBlock(a, b, [a, b, ...near, ...far])).toEqual({ why: "far", dist: 81, reach: 80 });
    expect(roadBlock(a, mk("c", 530), [a, mk("c", 530)])).toEqual({ why: "far", dist: 130, reach: 120 });
  });
  it("nur der andere Ort reicht weit genug; ein herrenloser Ort beschließt nichts", () => {
    setRealm("europe");
    const a = mk("a", 400), b = mk("b", 485), near = [mk("n1", 380), mk("n2", 370)], all = [a, b, ...near];
    expect(roadCandidates(a, all)).not.toContain(b); expect(roadCandidates(b, all)).toContain(a);
    expect(roadBlock(a, b, all)).toEqual({ why: "theirs" });
    expect(roadBlock(a, { ...b, user_id: null } as unknown as Seed, all)).toMatchObject({ why: "far" });
  });
  it("zu viel Wasser dazwischen", () => {
    setRealm("europe-3");
    const birk = mk("birk", 353, 413, { realm: "europe-3" }), esch = mk("esch", 402, 498, { realm: "europe-3" });
    expect(roadBlock(esch, birk, [birk, esch])).toEqual({ why: "water" });
  });
  it("eine beschlossene Straße braucht keinen Grund; alle acht Sprachen haben eigene Texte", () => {
    setRealm("europe");
    const b = mk("b", 460), a = mk("a", 400, 512, { roads: [{ target: "b", at: t0 }] });
    expect(profileOf(b, a, [a, b], t0 + 9e8).vs).toMatchObject({ road: true, block: null });
    const L = Object.values(PROFILE);
    for (const k of ["water", "noWay", "theirs"] as const) expect(new Set(L.map((d) => d[k])).size).toBe(8);
    for (const d of L) { expect(d.far(81, 80)).toContain("81"); expect(d.far(81, 80)).toContain("80"); }
  });
});
