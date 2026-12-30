// Dauerhafter Burgschutz (burg-ansicht.ts, Beschluss Stephan 29.12.2026): Auf den vier Kacheln steht nie etwas anderes, und kein
// Dorf wächst mit Burg schlechter. Burgen stehen hier absichtlich dort, wo später Häuser und Straßen hinkommen.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  lageStand,
  linksView,
  rawLink,
  structureView,
  tileOrigin,
  tileView,
  verlegtAuf,
} from "./burg-ansicht";
import { checkFounding } from "./founding-check";
import { householdsOf } from "./households";
import { inspectAt } from "./inspect";
import { rosterOf, townOf } from "./people";
import { rankInput, townRank } from "./rank";
import { residentTax } from "./resident-tax";
import { canPlaceSitz, SITZ_REACH } from "./rittersitz";
import { treeGuard } from "./relocate";
import { mitBurgen, setSitze, sitzAt, sitze, sitzTiles, type SitzRow } from "./sitz-ebene";
import { setRealm } from "./time";
import {
  buildable,
  canPlant,
  FLAT,
  isWater,
  links,
  MAP,
  roadHours,
  specialSites,
  structureAt,
  terrain,
  type Seed,
} from "./world";

const T0 = Date.UTC(2027, 0, 10, 12),
  TAG = 864e5;
/** Ohne diese Bauten bleibt ein Dorf bei 64 Haushalten und 9 Kacheln: Es erreichte nie eine Burg. */
const VERSORGUNG =
  "herbs hunter fisher dairy backhaus herberge woodcamp granary healer bigstore stonemason smokehouse school guildhall markethall library guard".split(
    " ",
  );
const dorf = (id: string, x: number, y: number, at: number, roads: Seed["roads"] = []): Seed =>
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
    roads,
    bought: VERSORGUNG.map((item, i) => ({ item, at: at + (20 + i * 8) * TAG })),
  }) as unknown as Seed;
const row = (id: string, [x, y]: readonly [number, number]): SitzRow => ({
  seed_id: id,
  x,
  y,
  created_at: new Date(T0).toISOString(),
});
/** Zeitpunkte nach dem Bau der Burg: Tage, Monate, Jahre. */
const TAGE = [20, 150, 400, 760, 1100];

type Fall = { name: string; welt: Seed[]; sitze: SitzRow[] };
const faelle: Fall[] = [];
beforeAll(() => {
  setRealm("europe");
  for (let k = 0; faelle.length < 3 && k < 400; k++) {
    const x = 250 + ((k * 137) % 500),
      y = 250 + ((k * 211) % 500);
    if (canPlant(x, y, []) !== null) continue;
    const alt = dorf(`alt${k}`, x, y, T0 - 50 * TAG);
    const plaetze: [number, number][] = [];
    for (let j = -SITZ_REACH; j <= SITZ_REACH; j++)
      for (let i = -SITZ_REACH; i <= SITZ_REACH; i++)
        if (canPlaceSitz(x + i, y + j, alt, [alt], T0, [], []) === null)
          plaetze.push([x + i, y + j]);
    if (plaetze.length < 40) continue;
    // ein später gegründetes Nachbardorf, das zugleich eine Straße herüber baut
    const nach = [
      [44, 6],
      [-43, 9],
      [8, 45],
      [-6, -44],
      [33, 31],
      [-32, 33],
    ]
      .map(([i, j]) => [x + i!, y + j!] as const)
      .find(([a, b]) => canPlant(a, b, [alt]) === null);
    if (!nach) continue;
    const neu = dorf(`neu${k}`, nach[0], nach[1], T0 + 5 * TAG, [
      { target: alt.id, at: T0 + 6 * TAG },
    ] as Seed["roads"]);
    const welt = [alt, neu];
    const weg = new Set(links(welt)[0]?.tiles.map(([a, b]) => b * MAP + a));
    if (!weg.size) continue;
    const spaet = T0 + 1100 * TAG;
    const wohnt = new Set(
      welt.flatMap((v) => householdsOf(v, welt, spaet).map((h) => h.home[1] * MAP + h.home[0])),
    );
    const last = (p: [number, number]) =>
      sitzTiles(...p).filter(([a, b]) => wohnt.has(b * MAP + a)).length;
    // die Burg des alten Dorfs auf dem Platz mit den meisten später bewohnten Häusern, eine zweite mitten auf der künftigen Straße
    const haus = plaetze.map((p) => [last(p), p] as const).sort((p, q) => q[0] - p[0])[0]!;
    const strasse = plaetze.find(
      (p) =>
        sitzTiles(...p).some(([a, b]) => weg.has(b * MAP + a)) &&
        (Math.abs(p[0] - haus[1][0]) > 2 || Math.abs(p[1] - haus[1][1]) > 2),
    );
    if (haus[0] < 1 || !strasse) continue;
    faelle.push({
      name: `${k}`,
      welt,
      sitze: [row(alt.id, haus[1]), row("dritter", strasse)],
    });
  }
}, 120_000);
afterAll(() => setSitze([]));
const jeder = (f: (c: Fall) => void) => {
  expect(faelle.length).toBe(3);
  for (const c of faelle) f(c);
};

describe("kein Nachteil", () => {
  it("Häuser, Haushalte, Bewohner, Posten, Steuer, Rang und Straßen sind an jedem Tag gleich, auch im später gegründeten Dorf", () => {
    // eigene Kennungen im Speicher: kein Ergebnis der einen Welt beantwortet die andere
    const bild = (welt: Seed[]) => {
      const w = mitBurgen(
        welt.map((v) => ({ ...v, name: `${v.name}${Math.random()}` }) as Seed),
        sitze(), // wie im Spiel: Fischerhütte und Steingrube kennen die Burgkacheln
      );
      const kern = (p: unknown) =>
        JSON.stringify(p, (k, v) => (["seed", "name", "a", "b"].includes(k) ? undefined : v));
      return TAGE.flatMap((d) => {
        const t = T0 + d * TAG;
        return w
          .filter((v) => Date.parse(v.created_at) < t - TAG)
          .map((v) => [
            d,
            v.id,
            kern(householdsOf(v, w, t)),
            kern(rosterOf(v, w, t)),
            kern(residentTax(v, w, t)),
            kern(rankInput(v, w, t)),
            townRank(v, w, t),
            kern(links(w)),
          ]);
      });
    };
    jeder((c) => {
      setSitze([]);
      const ohne = bild(c.welt);
      setSitze(c.sitze);
      expect(lageStand(c.welt, T0 + 1100 * TAG)).not.toBe("");
      expect(bild(c.welt)).toEqual(ohne);
    });
  }, 240_000);
  it("eine Gründung wird mit Burg genauso beurteilt wie ohne", () => {
    jeder((c) => {
      const [alt, neu] = c.welt;
      setSitze([]);
      const ohne = checkFounding({ ...neu!, roads: [] }, [{ ...alt! }], T0 + 5 * TAG);
      setSitze(c.sitze);
      expect(checkFounding({ ...neu!, roads: [] }, [{ ...alt! }], T0 + 5 * TAG)).toEqual(ohne);
    });
  }, 120_000);
});

describe("nichts steht auf der Burg", () => {
  it("jedes verdrängte Haus steht genau einmal auf freiem oder offenem, trockenem Land daneben; alles andere bleibt, wo es ist", () => {
    let verlegt = 0;
    jeder((c) => {
      setSitze(c.sitze);
      for (const d of TAGE) {
        const t = T0 + d * TAG,
          ziele = new Set<number>();
        for (const r of c.sitze)
          for (const [x, y] of sitzTiles(r.x, r.y)) {
            expect(structureView(x, y, c.welt, t)).toBeNull();
            const st = structureAt(x, y, c.welt, t);
            if (!st || FLAT.has(st.kind) || st.kind === "hay" || st.kind === "fence") continue;
            const [a, b] = tileView([x, y], c.welt, t);
            expect([a, b], `Tag ${d}`).not.toEqual([x, y]);
            expect(buildable(terrain(a, b)) && !sitzAt(a, b)).toBe(true);
            const vorher = structureAt(a, b, c.welt, t)?.kind;
            expect([undefined, "field", "pasture", "garden", "hay", "fence"]).toContain(vorher);
            expect(structureView(a, b, c.welt, t)).toEqual(st);
            expect(tileOrigin(a, b, c.welt, t)).toEqual([x, y]);
            expect(ziele.has(b * MAP + a)).toBe(false);
            ziele.add(b * MAP + a);
            verlegt++;
          }
        const r = c.sitze[0]!;
        for (let y = r.y - 20; y <= r.y + 20; y++)
          for (let x = r.x - 20; x <= r.x + 20; x++) {
            const st = structureAt(x, y, c.welt, t);
            if (!sitzAt(x, y) && st && !FLAT.has(st.kind))
              expect(structureView(x, y, c.welt, t)).toEqual(st);
          }
      }
    });
    expect(verlegt).toBeGreaterThan(5);
  }, 120_000);
  it("die Bewohner ziehen mit: gleich viele Leute, gleiche Namen, Haus am neuen Platz anzutippen", () => {
    let mit = 0;
    jeder((c) => {
      const t = T0 + 400 * TAG;
      for (const v of c.welt) {
        setSitze([]);
        const ohne = townOf(v, c.welt, t).people.map((p) => [p.id, p.first, p.last, p.job]);
        setSitze(c.sitze);
        const leute = townOf(v, c.welt, t).people;
        expect(leute.map((p) => [p.id, p.first, p.last, p.job])).toEqual(ohne);
        // erst sammeln, dann einmal vergleichen: Es sind mehrere Tausend Leute
        expect(leute.filter((p) => sitzAt(p.home[0], p.home[1]))).toEqual([]);
        const umgezogen = leute.filter((p) =>
          sitzAt(...tileOrigin(p.home[0], p.home[1], c.welt, t)),
        );
        mit += umgezogen.length;
        for (const p of umgezogen) {
          const i = inspectAt(p.home[0], p.home[1], c.welt, t)!;
          expect([i.x, i.y, i.seed.id]).toEqual([p.home[0], p.home[1], v.id]);
          expect(i.residents.some((q) => q.id === p.id)).toBe(true);
        }
      }
    });
    expect(mit).toBeGreaterThan(0);
  }, 120_000);
  it("ein ausgewichenes Haus bleibt über drei Jahre an seinem Platz", () => {
    let gesehen = 0;
    jeder((c) => {
      setSitze(c.sitze);
      const platz = new Map<string, string>();
      for (let d = 20; d <= 1100; d += 30)
        for (const r of c.sitze)
          for (const k of sitzTiles(r.x, r.y)) {
            const z = tileView([...k], c.welt, T0 + d * TAG);
            if (z[0] === k[0] && z[1] === k[1]) continue;
            expect(`${z}`, `Tag ${d}`).toBe(platz.get(`${k}`) ?? `${z}`);
            platz.set(`${k}`, `${z}`);
            gesehen++;
          }
    });
    expect(gesehen).toBeGreaterThan(50);
  }, 60_000);
  it("dort, wohin ein Haus ausgewichen ist, baut der Browser nichts anderes", () => {
    jeder((c) => {
      setSitze(c.sitze);
      const t = T0 + 1100 * TAG;
      const ziel = lageStand(c.welt, t).split(":")[1]!.split(",")[0]!;
      const [x, y] = [Number(ziel) % MAP, Math.floor(Number(ziel) / MAP)];
      expect(verlegtAuf(x, y, c.welt, t)).toBe("taken");
      expect(treeGuard(() => null, [])("bakery", x, y, c.welt[0]!, c.welt, t)).toBe("taken");
      setSitze([]);
      expect(treeGuard(() => null, [])("bakery", x, y, c.welt[0]!, c.welt, t)).toBeNull();
    });
  });
});

describe("Steingrube ohne gewählten Platz", () => {
  it("weicht schon in der Berechnung aus: Standort, Karte und Antippen nennen dieselbe Kachel, kein Haus wird darauf verlegt", () => {
    let geprueft = 0;
    jeder((c) => {
      const at = T0 + 20 * TAG;
      const v = {
        ...c.welt[0]!,
        bought: [...c.welt[0]!.bought!, { item: "steingrube", at, x: null, y: null }],
      };
      const ort = (s: Seed) => {
        const k = [...specialSites(s)].find(([, q]) => q.kind === "quarry")![0];
        return [k % MAP, Math.floor(k / MAP)] as [number, number];
      };
      const k0 = ort(v);
      const rows = [...c.sitze, row("fremd", k0)];
      setSitze(rows);
      const welt = mitBurgen([v, ...c.welt.slice(1)], rows);
      const k = ort(welt[0]!);
      expect(sitzAt(...k0)).toBeDefined();
      expect(sitzAt(...k)).toBeUndefined();
      for (const d of [21, 60, 400]) {
        const t = T0 + d * TAG;
        // auf keiner Burgkachel steht rechnerisch eine Grube, die nur das Bild versteckte
        for (const r of rows)
          for (const [a, b] of sitzTiles(r.x, r.y))
            expect(structureAt(a, b, welt, t)?.kind).not.toBe("quarry");
        expect(tileView(k, welt, t)).toEqual(k);
        expect(tileOrigin(...k, welt, t)).toEqual(k);
        const st = structureAt(...k, welt, t);
        expect(structureView(...k, welt, t)).toBe(st);
        if (st?.kind !== "quarry") continue; // später darf das Dorf darüber wachsen, wie bisher
        expect(inspectAt(...k, welt, t)).toMatchObject({ x: k[0], y: k[1], kind: "quarry" });
        geprueft++;
      }
    });
    expect(geprueft).toBeGreaterThan(2);
  });
});

describe("Straßen", () => {
  it("führen lückenlos um die Burg herum, mit gleichen Enden und gleicher Bauzeit", () => {
    jeder((c) => {
      setSitze(c.sitze);
      const [l] = linksView(c.welt),
        r = rawLink(l!);
      expect(r).toBe(links(c.welt)[0]);
      expect(r).not.toBe(l);
      expect(r.tiles.some(([x, y]) => sitzAt(x, y))).toBe(true);
      expect([l!.tiles[0], l!.tiles.at(-1)]).toEqual([r.tiles[0], r.tiles.at(-1)]);
      expect([l!.since, l!.doneAt]).toEqual([r.since, r.doneAt]);
      expect(r.doneAt - r.since).toBe(roadHours(r.a, r.b) * 36e5);
      l!.tiles.forEach(([x, y], i) => {
        expect(sitzAt(x, y)).toBeUndefined();
        expect(l!.water[i]).toBe(isWater(terrain(x, y)));
        if (i) {
          const [a, b] = l!.tiles[i - 1]!;
          expect(Math.abs(a - x) + Math.abs(b - y)).toBe(1);
        }
      });
      expect(new Set(l!.tiles.map(([x, y]) => y * MAP + x)).size).toBe(l!.tiles.length);
      // fertig gebaut: Jede neue Kachel trägt Weg oder Bau; vor dem ersten Spatenstich keine
      const alt = new Set(r.tiles.map(([x, y]) => y * MAP + x));
      const neu = l!.tiles.filter(([x, y]) => !alt.has(y * MAP + x));
      expect(neu.length).toBeGreaterThan(0);
      for (const [x, y] of neu) {
        const st = structureView(x, y, c.welt, r.doneAt + 6e4);
        expect(
          st && (!FLAT.has(st.kind) || !["field", "garden", "pasture"].includes(st.kind)),
        ).toBe(true);
        expect(structureView(x, y, c.welt, r.since - 12e4)?.kind).not.toBe("road");
      }
    });
  });
});

it("ohne Burg ist die Lageschicht genau die Berechnung", () => {
  jeder((c) => {
    setSitze([]);
    const t = T0 + 400 * TAG,
      s = c.welt[0]!;
    expect(linksView(c.welt)).toBe(links(c.welt));
    for (let y = s.y - 25; y <= s.y + 25; y += 1)
      for (let x = s.x - 25; x <= s.x + 25; x += 1)
        expect(structureView(x, y, c.welt, t)).toBe(structureAt(x, y, c.welt, t));
    expect(lageStand(c.welt, t)).toBe("");
  });
});
