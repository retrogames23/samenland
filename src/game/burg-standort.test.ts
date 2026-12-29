// Was sich selbst einen Platz sucht, findet nie eine Burgkachel (docs/rittersitz.md, „Selbst errechnete Standorte“). Geprüft wird
// der errechnete Standort (specialSites, pondTiles, structureAt), nicht das Bild.
import { beforeAll, describe, expect, it } from "vitest";
import { economyWorldAt, type EconomyWorld } from "./economy-world";
import { householdsOf } from "./households";
import { townRank } from "./rank";
import { residentTax } from "./resident-tax";
import { canPlaceSitz, SITZ_CORE, SITZ_REACH } from "./rittersitz";
import { mitBurgen, sitzTiles, type SitzRow } from "./sitz-ebene";
import { setRealm } from "./time";
import {
  canPlant,
  MAP,
  pondTiles,
  SPECIAL_KIND,
  specialSites,
  structureAt,
  type Seed,
} from "./world";

const TAG = 864e5;
const T0 = Date.UTC(2026, 11, 1, 9);
type Kauf = { item: string; at: number; x?: number | null; y?: number | null };
const dorf = (id: string, x: number, y: number, bought: Kauf[] = []): Seed =>
  ({
    id,
    name: id,
    owner: "o",
    user_id: `u-${id}`,
    x,
    y,
    hue: 1,
    realm: "europe",
    created_at: new Date(T0).toISOString(),
    bought,
  }) as unknown as Seed;
const GRUBE: Kauf = { item: "steingrube", at: T0 + 20 * TAG, x: null, y: null };
const burg = (seed_id: string, x: number, y: number): SitzRow => ({
  seed_id,
  x,
  y,
  created_at: new Date(T0 + 10 * TAG).toISOString(),
});
const kachel = (k: number): [number, number] => [k % MAP, Math.floor(k / MAP)];
const grube = (s: Seed) => [...specialSites(s)].find(([, v]) => v.kind === "quarry")![0];
const unter = (rows: readonly SitzRow[]) =>
  new Set(rows.flatMap((r) => sitzTiles(r.x, r.y).map(([x, y]) => y * MAP + x)));
/** Jede Lage einer Burg, die diese Kachel bedeckt: vorn, links, rechts und hinten. */
const ueber = (id: string, k: number) => {
  const [x, y] = kachel(k);
  return (
    [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ] as const
  ).map(([i, j]) => burg(id, x + i, y + j));
};

const REFERENZ = [
  [188, 206],
  [325, 295],
  [468, 366],
  [758, 547],
  [295, 636],
];
const orte: [number, number][] = [];
beforeAll(() => {
  setRealm("europe");
  for (let k = 0; k < 4000 && orte.length < 5; k++) {
    const x = 200 + ((k * 137) % 600),
      y = 200 + ((k * 89) % 600);
    if (
      canPlant(
        x,
        y,
        orte.map(([a, b], i) => dorf(`${i}`, a, b)),
      ) === null
    )
      orte.push([x, y]);
  }
  expect(orte).toHaveLength(5);
});

describe("Steingrube ohne gewählten Platz", () => {
  it("ohne Burg bleibt es dieselbe Liste und derselbe Standort wie vor der Änderung", () => {
    const seeds = orte.map(([x, y], i) => dorf(`v${i}`, x, y, [GRUBE]));
    expect(mitBurgen(seeds, [])).toBe(seeds);
    // aufgezeichnet mit dem Stand vor der Änderung (b34fa071)
    expect(seeds.map((s) => kachel(grube(s)))).toEqual(REFERENZ);
    // Burgen weit weg oder in Dörfern ohne solchen Bau ändern nichts
    expect(mitBurgen(seeds, [burg("fern", 1000, 1000)])).toBe(seeds);
    const ohne = orte.map(([x, y], i) => dorf(`w${i}`, x, y, [{ ...GRUBE, x: x + 12, y }]));
    expect(mitBurgen(ohne, [burg("w0", orte[0]![0] + 14, orte[0]![1])])).toBe(ohne);
  });

  it("alle vier Kacheln fallen aus, bei der eigenen wie bei einer fremden Burg; gebaut wird daneben", () => {
    for (const [i, [x, y]] of orte.entries())
      for (const wem of [`v${i}`, "fremd"]) {
        const welt = [dorf(`v${i}`, x, y, [GRUBE])],
          k0 = grube(welt[0]!),
          jetzt = GRUBE.at + 5 * TAG;
        expect(structureAt(...kachel(k0), welt, jetzt)?.kind).toBe("quarry");
        for (const r of ueber(wem, k0)) {
          const w = mitBurgen(welt, [r]),
            k = grube(w[0]!);
          expect(unter([r]).has(k0)).toBe(true);
          expect(unter([r]).has(k)).toBe(false);
          for (const b of unter([r]))
            expect(structureAt(...kachel(b), w, jetzt)?.kind).not.toBe("quarry");
          expect(structureAt(...kachel(k), w, jetzt)?.kind).toBe("quarry");
        }
      }
  });

  it("viele Burgen: auf jedem Ausweichplatz steht wieder eine, die Grube findet trotzdem eine freie Kachel", () => {
    const [x, y] = orte[0]!,
      s = dorf("v0", x, y, [GRUBE]);
    const rows: SitzRow[] = [];
    const war = new Set<number>();
    for (let n = 0; n < 25; n++) {
      const k = grube(mitBurgen([s], rows)[0]!);
      expect(unter(rows).has(k)).toBe(false);
      expect(war.has(k)).toBe(false);
      war.add(k);
      rows.push(ueber(`b${n}`, k)[n % 4]!);
    }
  });

  it("eine stehende Grube bewegt sich nie: Keine Burg darf auf sie, und jede erlaubte Burg lässt sie, wo sie ist", () => {
    let nah = 0;
    for (const [i, [x, y]] of orte.slice(0, 3).entries()) {
      const s = dorf(`v${i}`, x, y, [GRUBE]),
        jetzt = GRUBE.at + 5 * TAG;
      const k0 = grube(s);
      // der Bauherr ist ein anderes Dorf in Reichweite: die Grube des Nachbarn zählt ebenso
      const [qx, qy] = kachel(k0);
      const herr = dorf("herr", qx + Math.sign(qx - x || 1) * 20, qy);
      const welt = [s, herr];
      for (const v of welt)
        for (const r of ueber(v.id, k0))
          expect(canPlaceSitz(r.x, r.y, v, welt, jetzt, [], [])).not.toBeNull();
      for (let b = y - SITZ_REACH; b <= y + SITZ_REACH; b++)
        for (let a = x - SITZ_REACH; a <= x + SITZ_REACH; a++) {
          if (canPlaceSitz(a, b, s, [s], jetzt, [], []) !== null) continue;
          expect(grube(mitBurgen([s], [burg(s.id, a, b)])[0]!)).toBe(k0);
          nah++;
        }
    }
    expect(nah).toBeGreaterThan(100);
  }, 60_000);

  it("Server: gleiche Welt an jedem Stichtag, Haushalte, Steuer und Rang bleiben gleich", () => {
    const [x, y] = orte[1]!,
      s = dorf("v1", x, y),
      k0 = grube({ ...s, bought: [GRUBE] });
    const eingabe = (sitze?: SitzRow[]) =>
      ({
        seeds: [s],
        purchases: [
          { seed_id: s.id, item: "steingrube", created_at: new Date(GRUBE.at).toISOString() },
        ],
        blessings: [],
        charters: [],
        encounters: [],
        roads: [],
        votes: [],
        works: [],
        gifts: [],
        ...(sitze ? { sitze } : {}),
      }) as unknown as EconomyWorld;
    const r = ueber("fremd", k0)[0]!;
    for (const t of [21, 60, 300]) {
      const at = T0 + t * TAG;
      const [ohne, mit] = [economyWorldAt(eingabe(), at), economyWorldAt(eingabe([r]), at)];
      expect(grube(ohne[0]!)).toBe(k0);
      expect(unter([r]).has(grube(mit[0]!))).toBe(false);
      // Server und Browser nennen denselben Platz
      expect(grube(mit[0]!)).toBe(grube(mitBurgen([{ ...s, bought: [GRUBE] }], [r])[0]!));
      expect(residentTax(mit[0]!, mit, at)).toEqual(residentTax(ohne[0]!, ohne, at));
      expect(householdsOf(mit[0]!, mit, at)).toEqual(householdsOf(ohne[0]!, ohne, at));
      expect(townRank(mit[0]!, mit, at)).toEqual(townRank(ohne[0]!, ohne, at));
    }
  });
});

describe("Karpfenteich einer Fischerhütte ohne Wasser", () => {
  it("wird nie auf einer Burgkachel gegraben, und keine Burg wird auf einen Teich gebaut", () => {
    let geprueft = 0;
    for (const [i, [x, y]] of orte.entries())
      for (let d = 13; d <= 22; d++) {
        const s = dorf(`v${i}`, x, y, [{ item: "fisher", at: GRUBE.at, x: x + d, y }]);
        const [k0] = pondTiles([s]);
        if (k0 === undefined) continue;
        for (const wem of [s.id, "fremd"])
          for (const r of ueber(wem, k0)) {
            if (unter([r]).has(y * MAP + x + d)) continue; // die Hütte selbst sperrt der Datenbankwächter
            for (const k of pondTiles(mitBurgen([s], [r]))) expect(unter([r]).has(k)).toBe(false);
          }
        for (const r of ueber(s.id, k0))
          expect(canPlaceSitz(r.x, r.y, s, [s], GRUBE.at + TAG, [], [])).not.toBeNull();
        geprueft++;
      }
    expect(geprueft).toBeGreaterThan(10);
  });
});

it("jeder andere Kaufbau ohne Platz, auch auf einer schon belegten Kachel, bleibt innerhalb des Schutzabstands", () => {
  const items = Object.keys(SPECIAL_KIND).filter((i) => i !== "steingrube");
  expect(items.length).toBeGreaterThan(20);
  for (const [i, [x, y]] of orte.entries()) {
    const welten = [
      ...items.map((item) => [{ item, at: T0 + TAG }]),
      items.map((item, n) => ({ item, at: T0 + n * 1000 })), // alle zugleich: kaum noch Platz im Kern
      // zweimal dieselbe Kachel: Der spätere Bau weicht auf die Suche aus, auch eine Steingrube
      ["herbs", "steingrube"].map((item, n) => ({ item, at: T0 + n * TAG, x: x + 5, y: y + 5 })),
    ];
    for (const [n, b] of welten.entries())
      for (const k of specialSites(dorf(`k${i}-${n}`, x, y, b)).keys()) {
        const [a, c] = kachel(k);
        expect(Math.hypot(a - x, c - y), JSON.stringify(b[0])).toBeLessThan(SITZ_CORE);
      }
  }
});
