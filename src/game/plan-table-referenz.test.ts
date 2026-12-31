// The lot tables of the demand plan decide houses, households and tax. The fingerprints were taken from the code before the
// tables were made faster (main 8add8dd7): every lot with its hour, kind, order and dwellings, and everything held from the
// cutover. They change only with a decided rule change, never with a faster computation.
import { createHash } from "node:crypto";
import { afterAll, expect, it } from "vitest";
import { setRealm } from "./time";
import { effAge, isWater, terrain, villagePlan, type Seed } from "./world";

const DAY = 864e5, NOW = Date.parse("2026-12-31T21:00:00Z");
const REFERENZ: Record<string, [lots: number, held: number, md5: string]> = {
  europe: [28083, 2726, "f072bf279b28068a9e7166f1818f1043"],
  "us-east": [27639, 4216, "113f441f1d8f05e66611b2459db1b824"],
  asia: [21729, 3210, "6670faf26e2a071de081ee7fdd579bda"],
};
afterAll(() => setRealm("europe"));

for (const [realm, soll] of Object.entries(REFERENZ))
  it(`same lots as before on ${realm}: crowded villages, old and young, coast and inland`, () => {
    setRealm(realm as "europe");
    let q = realm.length * 77 + realm.charCodeAt(0);
    const rnd = () => (q = (q * 1103515245 + 12345) % 2147483648) / 2147483648;
    const pts: [number, number][] = [];
    for (let i = 0; pts.length < 16 && i < 2e5; i++) {
      const c = pts.length ? pts[Math.floor(rnd() * pts.length)]! : [500, 500];
      const x = Math.round(c[0]! + (rnd() - 0.5) * 150), y = Math.round(c[1]! + (rnd() - 0.5) * 150);
      if (x < 2 || y < 2 || x > 1021 || y > 1021 || isWater(terrain(x, y))) continue;
      if (pts.every((p) => Math.hypot(p[0] - x, p[1] - y) > (i % 3 ? 26 : 38))) pts.push([x, y]);
    }
    const seeds = pts.map(([x, y], i) => ({
      id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, x, y, realm, name: `D${i}`, owner: "O", hue: i * 9, user_id: `u${i}`,
      created_at: new Date(NOW - (1 + rnd() * 110) * DAY).toISOString(),
      bought: i % 3 ? [] : ["fisher", "granary", "school", "mill"].map((item, k) => ({ item, at: NOW - (20 - k) * DAY, x: null, y: null })),
    })) as unknown as Seed[];
    const out: string[] = []; let lots = 0, held = 0;
    for (const at of [NOW, NOW + 400 * DAY])
      for (const s of seeds) {
        const { tab } = villagePlan(s, seeds, effAge(s, seeds, at), at)!;
        lots += tab.lots.size; held += tab.old.size;
        // frei and reich only serve the Platztausch (off); everything the plan itself reads must equal main's tables
        const lose = [...tab.lots].map(([k, { frei: _f, reich: _r, ...l }]) => [k, l]);
        out.push(JSON.stringify([lose, [...tab.old], tab.oldHomes, tab.horizon]));
      }
    expect([lots, held, createHash("md5").update(out.join()).digest("hex")]).toEqual(soll);
  }, 60_000);
