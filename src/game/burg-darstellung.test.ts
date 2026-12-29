// Zwillingsbauten, Wahrzeichen und Dorfwege unter einer Burg (Auftrag Stephan 29.12.2026, docs/rittersitz.md): Die Berechnung kennt
// die Burg nicht, die Karte zeigt nichts auf ihr und lässt nichts Zerrissenes neben ihr stehen.
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { linksView, structureView, tileOrigin, tileView, werkPlatz } from "./burg-ansicht";
import { inspectAt } from "./inspect";
import { inauguration, poseOf, townOf } from "./people";
import { setSitze, sitzAt, sitzTiles, type SitzRow } from "./sitz-ebene";
import { setRealm } from "./time";
import {
  buildable,
  canPlant,
  FLAT,
  isTwin,
  landmarkRefuges,
  LANDMARKS,
  landmarkSpots,
  links,
  MAP,
  marketHours,
  specialSites,
  structureAt,
  terrain,
  twinSites,
  type Seed,
} from "./world";

const T0 = Date.UTC(2027, 0, 10, 12),
  TAG = 864e5;
type Tile = [number, number];
const key = ([x, y]: readonly [number, number]) => y * MAP + x;
const BAUTEN =
  "herbs hunter fisher dairy backhaus herberge woodcamp granary healer bigstore stonemason smokehouse school guildhall markethall library guard".split(
    " ",
  );
const dorf = (id: string, x: number, y: number, at: number, mehr: Partial<Seed> = {}): Seed =>
  ({
    id,
    name: id,
    owner: "o",
    user_id: `u-${id}`,
    x,
    y,
    hue: 1,
    realm: "europe",
    created_at: new Date(at).toISOString(),
    bought: BAUTEN.map((item, i) => ({ item, at: at + (20 + i * 8) * TAG })),
    ...mehr,
  }) as unknown as Seed;
const burg = ([x, y]: Tile): SitzRow => ({
  seed_id: "fremd",
  x,
  y,
  created_at: new Date(T0).toISOString(),
});
const trocken = ([x, y]: Tile) => sitzTiles(x, y).every(([a, b]) => buildable(terrain(a, b)));
/** Die vier Lagen einer Burg, die diese Kachel bedecken, soweit das Gelände sie zulässt. */
const ueber = ([x, y]: Tile): Tile[] =>
  (
    [
      [x, y],
      [x + 1, y],
      [x, y + 1],
      [x + 1, y + 1],
    ] as Tile[]
  ).filter(trocken);

const paare: Seed[][] = [],
  einzeln: Seed[] = [];
const t = T0 + 400 * TAG;
beforeAll(() => {
  setRealm("europe");
  for (let k = 0; k < 200 && paare.length < 6; k++) {
    const x = 250 + ((k * 137) % 500),
      y = 250 + ((k * 211) % 500);
    if (canPlant(x, y, []) !== null) continue;
    if (einzeln.length < 3) einzeln.push(dorf(`s${k}`, x, y, T0));
    const alt = dorf(`a${k}`, x, y, T0 - 50 * TAG);
    const nach = (
      [
        [44, 6],
        [-43, 9],
        [8, 45],
        [-6, -44],
        [33, 31],
        [-32, 33],
      ] as Tile[]
    )
      .map(([i, j]): Tile => [x + i, y + j])
      .find(([a, b]) => canPlant(a, b, [alt]) === null);
    if (!nach) continue;
    const welt = [
      alt,
      dorf(`b${k}`, ...nach, T0 + 5 * TAG, { roads: [{ target: alt.id, at: T0 + 6 * TAG }] }),
    ];
    const l = links(welt)[0];
    if (l && isTwin(l, welt, t) && !l.water[l.tiles.length >> 1]) paare.push(welt);
  }
}, 60_000);
afterEach(() => setSitze([]));
afterAll(() => setSitze([]));
const mitWerk = (welt: Seed[], work: "bridge" | "hall" | "tower") =>
  welt.map((s, i) => ({
    ...s,
    works: [{ partner: welt[1 - i]!.id, work, at: T0 + 300 * TAG }],
  })) as Seed[];

describe("Zwillingstor an der Straßenmitte", () => {
  it("steht unter der Burg als Ganzes an der Umleitung: ein Brunnen zwischen zwei Plätzen, keine Reste am alten Verlauf", () => {
    expect(paare.length).toBe(6);
    let lagen = 0,
      belegt = 0,
      reste = 0;
    for (const welt of paare) {
      const l = links(welt)[0]!,
        m = l.tiles.length >> 1,
        mitte = l.tiles[m]!;
      for (const c of ueber(mitte)) {
        setSitze([]);
        const vorher = l.tiles.map((k) => structureAt(...k, welt, t)?.kind);
        setSitze([burg(c)]);
        // die Berechnung kennt die Burg nicht
        expect(l.tiles.map((k) => structureAt(...k, welt, t)?.kind)).toEqual(vorher);
        const weg = linksView(welt)[0]!.tiles,
          z = tileView(mitte, welt, t),
          i = weg.findIndex((k) => key(k) === key(z));
        expect(i, "der Brunnen steht an der gezeichneten Straße").toBeGreaterThan(1);
        expect(structureView(...z, welt, t)?.kind).toBe("well");
        // daneben die beiden Plätze; ein Haus, das dort steht, bleibt stehen
        for (const q of [i - 1, i + 1]) {
          const haus = structureAt(...weg[q]!, welt, t),
            steht = !!haus && !FLAT.has(haus.kind) && haus.kind !== "well";
          expect(structureView(...weg[q]!, welt, t)?.kind).toBe(steht ? haus.kind : "square");
          if (steht) belegt++;
        }
        expect(tileOrigin(...z, welt, t)).toEqual(mitte);
        const da = new Set(weg.map(key));
        for (const k of l.tiles) {
          if (da.has(key(k)) || sitzAt(...k)) continue;
          reste++;
          expect(["well", "square", "market", "road"], `${k}`).not.toContain(
            structureView(...k, welt, t)?.kind,
          );
        }
        // ringsum gibt es keinen zweiten Brunnen
        const brunnen = (view: typeof structureAt) => {
          let n = 0;
          for (let j = -16; j <= 16; j++)
            for (let h = -16; h <= 16; h++)
              if (view(mitte[0] + h, mitte[1] + j, welt, t)?.kind === "well") n++;
          return n;
        };
        expect(brunnen(structureView)).toBe(brunnen(structureAt));
        lagen++;
      }
    }
    expect(lagen).toBeGreaterThan(15);
    expect(belegt).toBeLessThan(lagen / 4);
    expect(reste).toBeGreaterThan(0);
  }, 60_000);
  it("samstags stehen auch die Marktstände an der Umleitung", () => {
    let sa = t;
    while (!marketHours(sa)) sa += 36e5;
    const welt = paare[0]!,
      l = links(welt)[0]!,
      mitte = l.tiles[l.tiles.length >> 1]!;
    setSitze([burg(ueber(mitte)[0]!)]);
    const weg = linksView(welt)[0]!.tiles,
      i = weg.findIndex((k) => key(k) === key(tileView(mitte, welt, sa)));
    const vorher = [-2, 2].map(
      (d) => structureAt(...l.tiles[(l.tiles.length >> 1) + d]!, welt, sa)?.kind,
    );
    expect(vorher).toEqual(["market", "market"]);
    expect([-2, 2].map((d) => structureView(...weg[i + d]!, welt, sa)?.kind)).toEqual(vorher);
  });
  it("berührt die Burg nur die Straße, bleibt das Tor, wo es ist", () => {
    const welt = paare[0]!,
      l = links(welt)[0]!,
      m = l.tiles.length >> 1;
    for (const d of [-8, 8]) {
      const c = ueber(l.tiles[m + d]!)[0];
      if (!c) continue;
      setSitze([burg(c)]);
      if (
        [-2, -1, 0, 1, 2].some(
          (q) => !linksView(welt)[0]!.tiles.some((k) => key(k) === key(l.tiles[m + q]!)),
        )
      )
        continue;
      expect(tileView(l.tiles[m]!, welt, t)).toEqual(l.tiles[m]);
      expect(structureView(...l.tiles[m]!, welt, t)?.kind).toBe("well");
    }
  });
});

it("auch wo die Straßenmitte dicht an Häusern liegt, bleibt der Brunnen sichtbar, an Markttagen am selben Platz", () => {
  // Dorfpaar, bei dem die Straßenmitte dicht an einem Dorf liegt (gefunden unter 150 Paaren, Burg auf der Nachbarkachel)
  const alt = dorf("eng", 200, 200, T0 - 50 * TAG);
  const orte: Tile[] = [
    [44, 6],
    [-43, 9],
    [8, 45],
    [-6, -44],
    [33, 31],
    [-32, 33],
  ];
  const nach = orte
    .map(([i, j]): Tile => [200 + i, 200 + j])
    .find(([a, b]) => canPlant(a, b, [alt]) === null)!;
  const welt = [
    alt,
    dorf("eng2", ...nach, T0 + 5 * TAG, { roads: [{ target: alt.id, at: T0 + 6 * TAG }] }),
  ];
  const l = links(welt)[0]!,
    mitte = l.tiles[l.tiles.length >> 1]!;
  setSitze([burg([mitte[0] + 1, mitte[1] + 1])]);
  let sa = t;
  while (!marketHours(sa)) sa += 36e5;
  const z = tileView(mitte, welt, t);
  expect(sitzAt(...z)).toBeUndefined();
  for (const at of [t, sa]) {
    expect(tileView(mitte, welt, at)).toEqual(z);
    expect(structureView(...z, welt, at)?.kind).toBe("well");
  }
});

describe("gemeinsamer Zwillingsbau", () => {
  it("werkPlatz nennt dieselbe Kachel wie die Berechnung", () => {
    let n = 0;
    for (const paar of paare)
      for (const [work, kind] of [
        ["bridge", "gatehouse"],
        ["hall", "markethall"],
        ["tower", "church"],
      ] as const) {
        const welt = mitWerk(paar, work),
          l = links(welt)[0]!;
        const ort = [...twinSites(welt, t)].find(([, v]) => v.kind === kind)?.[0];
        if (ort === undefined) continue; // Wasser oder Fels: Dort entsteht er auch ohne Burg nicht
        expect(key(werkPlatz(l)!)).toBe(ort);
        n++;
      }
    expect(n).toBeGreaterThan(8);
  });
  it("unter der Burg steht er genau einmal daneben und lässt sich antippen; die Umleitung führt nie durch ihn", () => {
    let verlegt = 0,
      umwege = 0;
    for (const paar of paare) {
      const welt = mitWerk(paar, "tower"),
        l = links(welt)[0]!,
        w = werkPlatz(l)!;
      if (structureAt(...w, welt, t)?.kind !== "church") continue;
      for (const c of ueber(w)) {
        setSitze([burg(c)]);
        const z = tileView(w, welt, t);
        expect(sitzAt(...z)).toBeUndefined();
        expect(structureView(...z, welt, t)).toEqual(structureAt(...w, welt, t));
        expect(inspectAt(...z, welt, t)).toMatchObject({ x: z[0], y: z[1], kind: "church" });
        expect(structureView(...w, welt, t)).toBeNull();
        verlegt++;
      }
      for (const c of ueber(l.tiles[l.tiles.length >> 1]!)) {
        if (sitzTiles(...c).some((k) => key(k) === key(w))) continue;
        setSitze([burg(c)]);
        expect(linksView(welt)[0]!.tiles.map(key)).not.toContain(key(w));
        expect(structureView(...w, welt, t)?.kind).toBe("church");
        umwege++;
      }
    }
    expect(verlegt).toBeGreaterThan(5);
    expect(umwege).toBeGreaterThan(5);
  }, 60_000);
});

it("eine Umleitung führt durch keinen Kaufbau und kein Wahrzeichen, auch kein verdrängtes", () => {
  let n = 0;
  for (const welt of paare) {
    const l = links(welt)[0]!,
      alt = new Set(l.tiles.map(key));
    const fest = new Set<number>();
    for (const s of welt) {
      for (const k of specialSites(s).keys()) fest.add(k);
      for (const k of landmarkRefuges(s, welt, t).keys()) fest.add(k);
      for (const k of landmarkSpots(s).keys()) {
        const [i, j] = k.split(",").map(Number) as Tile;
        fest.add(key([s.x + i, s.y + j]));
      }
    }
    for (let i = 11; i < l.tiles.length - 11; i += 3)
      for (const c of ueber(l.tiles[i]!).slice(0, 1)) {
        setSitze([burg(c)]);
        for (const k of linksView(welt)[0]!.tiles)
          if (!alt.has(key(k))) {
            expect(fest.has(key(k)), `${k}`).toBe(false);
            n++;
          }
      }
  }
  expect(n).toBeGreaterThan(50);
}, 60_000);

describe("Wahrzeichen", () => {
  it("ein Wahrzeichen unter der Burg steht einmal daneben; Einweihung und Lastwege führen zu ihm, nicht zur Burg", () => {
    let feste = 0,
      wege = 0;
    for (const s of einzeln) {
      const welt = [s],
        i = LANDMARKS.findIndex((l) => l.kind === "sawmill");
      const [dx, dy] = [...landmarkSpots(s)]
        .find(([, l]) => l.includes(i))![0]
        .split(",")
        .map(Number) as Tile;
      const ort: Tile = [s.x + dx, s.y + dy];
      expect(Math.hypot(dx, dy)).toBeGreaterThan(11); // so weit draußen kann später eine Burg stehen
      let fertig = T0 + 200 * TAG;
      while (
        structureAt(...ort, welt, fertig)?.kind !== "sawmill" ||
        structureAt(...ort, welt, fertig)?.build !== undefined
      )
        fertig += TAG / 4;
      setSitze([burg(ort)]);
      const at = fertig + 36e5,
        z = tileView(ort, welt, at);
      expect(sitzAt(...z)).toBeUndefined();
      expect(structureView(...z, welt, at)?.kind).toBe("sawmill");
      expect(structureView(...ort, welt, at)).toBeNull();
      const stadt = townOf(s, welt, at);
      if (inauguration(s, welt, at)?.kind === "sawmill") {
        const gaeste = stadt.people.filter((p) => p.fete);
        expect(gaeste.length).toBeGreaterThan(0);
        for (const p of gaeste) expect(p.fete!.face).toEqual(z);
        feste++;
      }
      for (const p of stadt.people) {
        if (!p.haul || p.job === "farmer") continue; // ein Acker unter der Burg wird nicht verlegt
        expect(sitzAt(...p.haul.from) ?? sitzAt(...p.haul.to)).toBeUndefined();
        if (key(p.haul.from) === key(z) || key(p.haul.to) === key(z)) wege++;
      }
    }
    expect(feste).toBeGreaterThan(0);
    expect(wege).toBeGreaterThan(0);
  }, 60_000);
});

describe("Dorfwege", () => {
  it("enden an der Burg: Auf ihr ist kein Weg zu sehen, ringsum bleibt jeder, und niemand läuft über sie", () => {
    let wege = 0,
      leute = 0;
    for (const s of einzeln.slice(0, 2)) {
      const welt = [s],
        uhr = Math.floor(t / TAG) * TAG;
      const gassen: Tile[] = [];
      for (let j = -16; j <= 16; j++)
        for (let i = -16; i <= 16; i++) {
          const kind = structureAt(s.x + i, s.y + j, welt, t)?.kind;
          if (
            Math.hypot(i, j) >= 12 &&
            (kind === "path" || kind === "street") &&
            trocken([s.x + i, s.y + j])
          )
            gassen.push([s.x + i, s.y + j]);
        }
      const c = gassen[gassen.length >> 1]!;
      setSitze([burg(c)]);
      for (let y = c[1] - 12; y <= c[1] + 12; y++)
        for (let x = c[0] - 12; x <= c[0] + 12; x++) {
          const st = structureAt(x, y, welt, t);
          if (!st || !["path", "street", "avenue", "square"].includes(st.kind)) continue;
          if (sitzAt(x, y)) expect(structureView(x, y, welt, t)).toBeNull();
          else expect(structureView(x, y, welt, t)).toEqual(st);
          wege++;
        }
      for (const h of [7, 12, 17]) {
        const stadt = townOf(s, welt, uhr + h * 36e5);
        for (const p of stadt.people) {
          const e = poseOf(p, stadt, welt, uhr + h * 36e5);
          if (!e.visible) continue;
          expect(sitzAt(Math.round(e.x), Math.round(e.y))).toBeUndefined();
          leute++;
        }
      }
    }
    expect(wege).toBeGreaterThan(20);
    expect(leute).toBeGreaterThan(100);
  }, 60_000);
});
