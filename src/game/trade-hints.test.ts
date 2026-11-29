import { describe, it, expect } from "vitest";
import { tradeHints, characterOf, type Seed } from "./world";

// Find real map spots by character so the trade table applies.
function spot(c: string, near?: [number, number], min = 0, max = 1e9): [number, number] {
  for (let y = 100; y < 900; y += 3) for (let x = 100; x < 900; x += 3) {
    if (characterOf(x, y) !== c) continue;
    if (near) { const d = Math.hypot(x - near[0], y - near[1]); if (d < min || d > max) continue; }
    return [x, y];
  }
  throw new Error("no spot " + c);
}
const T0 = Date.UTC(2026, 0, 1), H = 3.6e6;
const mk = (id: string, [x, y]: [number, number], roads: { target: string; at: number }[] = []): Seed =>
  ({ id, name: id, x, y, hue: 0, created_at: new Date(T0).toISOString(), user_id: "u-" + id, roads } as unknown as Seed);

describe("Handelshinweise im Baumenü", () => {
  it("nennt keinen Ort außerhalb der Straßenreichweite", () => {
    const p = spot("plains"), f = spot("forest", p, 300, 400);
    const me = mk("me", p), far = mk("far", f);
    const h = tradeHints(me, [me, far], T0 + 500 * H).find((x) => x.good === "wood");
    expect(h?.from).toBeNull();
  });
  it("nennt einen erreichbaren Lieferanten", () => {
    const p = spot("plains"), f = spot("forest", p, 20, 60);
    const me = mk("me", p), near = mk("near", f);
    const h = tradeHints(me, [me, near], T0 + 500 * H).find((x) => x.good === "wood");
    expect(h?.from?.id).toBe("near");
  });
});
