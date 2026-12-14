// Erzeugt seeds.json: 59 künstliche Dörfer auf gültigen Plätzen der Europa-Karte (bun scripts/perf/renderer-speicher/gen.ts).
// 59 und nicht 60, weil ein Gast bei voller Karte auf die nächste Karte geleitet wird.
import { setRealm } from "../../../src/game/time";
import { canPlant, type Seed } from "../../../src/game/world";
setRealm("europe" as never);
const NOW = Date.parse("2026-12-10T11:00:00Z"),
  D = 864e5;
let s = 12345;
const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const seeds: Seed[] = [];
const cx = 324,
  cy = 442;
const uuid = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
for (let r = 0; r < 400 && seeds.length < 59; r += 8)
  for (let a = 0; a < 6.28 && seeds.length < 59; a += Math.max(0.15, 40 / Math.max(40, r))) {
    const x = Math.round(cx + Math.cos(a) * r),
      y = Math.round(cy + Math.sin(a) * r);
    if (x < 20 || y < 20 || x > 1000 || y > 1000) continue;
    if (canPlant(x, y, seeds) !== null) continue;
    const i = seeds.length,
      age = i === 0 ? 75 : 3 + Math.floor(rnd() * 70);
    seeds.push({
      id: uuid(i + 1),
      x,
      y,
      name: i === 0 ? "Roggenfeld" : `Dorf${i}`,
      owner: `Spieler${i}`,
      realm: "europe",
      hue: Math.floor(rnd() * 360),
      user_id: uuid(1000 + i),
      created_at: new Date(NOW - age * D - Math.floor(rnd() * D)).toISOString(),
      mayor_age: 30 + Math.floor(rnd() * 30),
      mayor_gender: rnd() < 0.5 ? "m" : "f",
      mayor_traits: null,
      renamed_at: null,
    } as unknown as Seed);
  }
await Bun.write(new URL("./seeds.json", import.meta.url), JSON.stringify(seeds));
console.log(
  "seeds",
  seeds.length,
  "first",
  seeds[0]?.x,
  seeds[0]?.y,
  "span",
  Math.min(...seeds.map((s) => s.x)),
  Math.max(...seeds.map((s) => s.x)),
);
