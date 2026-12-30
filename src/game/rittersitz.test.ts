// Rittersitz (docs/rittersitz.md): Platzregel, eigene Bildebene, nachweislich ohne Wirkung auf Haushalte, Bauplan und Rang.
import { readdirSync, readFileSync } from "node:fs";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { canPlaceCivic } from "./civic-site";
import { L1_AGE } from "./founding-check";
import { householdsOf } from "./households";
import { LANGS } from "./i18n";
import { SITZ_UI } from "./lang/sitz";
import { rosterOf } from "./people";
import { rankInput, townRank } from "./rank";
import { natureBlocked } from "./render";
import { canPlaceSitz, SITZ_CORE, SITZ_ERRORS, SITZ_REACH } from "./rittersitz";
import { saplingSpots } from "./saplings";
import { setSitze, sitzAt, sitzTiles, type SitzRow } from "./sitz-ebene";
import { setRealm } from "./time";
import {
  canPlant,
  inSettlementPlan,
  MAP,
  MIN_SEED_DISTANCE,
  specialSites,
  structureAt,
  villagePlan,
  type Seed,
} from "./world";

const NOW = Date.UTC(2026, 11, 29, 12);
const seeds: Seed[] = [];
let s: Seed;
const frei: [number, number][] = [];
const row = (v: Seed, x: number, y: number): SitzRow => ({
  seed_id: v.id,
  x,
  y,
  created_at: new Date(NOW).toISOString(),
});
beforeAll(() => {
  setRealm("europe");
  for (let k = 0; k < 4000 && seeds.length < 4; k++) {
    const x = 300 + ((k * 137) % 200);
    const y = 300 + ((k * 89) % 200);
    if (canPlant(x, y, seeds) === null)
      seeds.push({
        id: `v${seeds.length}`,
        name: `V${seeds.length}`,
        owner: "o",
        user_id: `u${seeds.length}`,
        x,
        y,
        hue: 1,
        realm: "europe",
        created_at: new Date(NOW - [60, 40, 25, 80][seeds.length]! * 864e5).toISOString(),
      } as unknown as Seed);
  }
  s = seeds[0]!;
  for (let y = s.y - SITZ_REACH; y <= s.y + SITZ_REACH; y++)
    for (let x = s.x - SITZ_REACH; x <= s.x + SITZ_REACH; x++)
      if (canPlaceSitz(x, y, s, seeds, NOW, [], []) === null) frei.push([x, y]);
}, 120_000);
afterEach(() => setSitze([]));

describe("Platzregel", () => {
  it("jedes Dorf findet reichlich Platz, jede Kachel höchstens SITZ_REACH vom eigenen und mindestens SITZ_CORE von jedem Dorfplatz", () => {
    expect(frei.length).toBeGreaterThan(50);
    for (const [x, y] of frei)
      for (const [a, b] of sitzTiles(x, y)) {
        expect(Math.hypot(a - s.x, b - s.y)).toBeLessThanOrEqual(SITZ_REACH);
        for (const v of seeds)
          expect(Math.hypot(a - v.x, b - v.y)).toBeGreaterThanOrEqual(SITZ_CORE);
      }
    // ein selbst platzierter Kaufbau reicht höchstens 9 Kacheln weit, ein 2×2-Bau eine mehr nach hinten: nie bis zur Burg
    expect(9 + Math.SQRT2).toBeLessThan(SITZ_CORE);
    expect(MIN_SEED_DISTANCE - SITZ_REACH).toBeGreaterThanOrEqual(SITZ_CORE);
    expect(canPlaceSitz(s.x + SITZ_REACH + 1, s.y, s, seeds, NOW, [], [])).toBe("far");
  });
  it("kein geplanter Bauplatz irgendeines Dorfs liegt bis L1_AGE unter der Burg oder auf den fünf Kacheln dahinter", () => {
    const plan = new Set<number>();
    for (const v of seeds)
      for (const k of villagePlan(v, seeds, L1_AGE, NOW)!.tab.lots.keys()) plan.add(k);
    expect(plan.size).toBeGreaterThan(100);
    for (const [x, y] of frei)
      for (let j = -2; j <= 0; j++)
        for (let i = -2; i <= 0; i++) {
          if (i === -2 && j === -2) continue;
          expect(plan.has((y + j) * MAP + x + i), `${x},${y}`).toBe(false);
        }
  }, 120_000);
  it("nie auf Häusern, Wegen, Dorfkern, Bäumen, Wasser oder krummen Zahlen", () => {
    for (const [x, y] of frei)
      for (const [a, b] of sitzTiles(x, y)) {
        const st = structureAt(a, b, seeds, NOW);
        expect(!st || ["field", "pasture", "garden"].includes(st.kind)).toBe(true);
        expect(inSettlementPlan(a, b, s, L1_AGE)).toBe(false);
      }
    const [x, y] = frei[0]!;
    expect(canPlaceSitz(s.x, s.y, s, seeds, NOW, [], [])).not.toBeNull();
    for (const [a, b] of sitzTiles(x, y)) {
      expect(canPlaceSitz(x, y, s, seeds, NOW, [{ x: a, y: b }], [])).toBe("taken");
      expect(canPlaceSitz(x, y, s, seeds, NOW, new Map([[`${a},${b}`, 1]]), [])).toBe("taken");
    }
    expect(canPlaceSitz(x + 0.5, y, s, seeds, NOW, [], [])).toBe("ground");
  });
  it("einmal je Dorf; zwei Burgen überdecken sich nie", () => {
    const [x, y] = frei[0]!;
    expect(canPlaceSitz(x, y, s, seeds, NOW, [], [row(s, 5, 5)])).toBe("placed");
    const fremd = (i: number, j: number) =>
      canPlaceSitz(x, y, s, seeds, NOW, [], [row(seeds[1]!, x + i, y + j)]);
    for (const [i, j] of [
      [0, 0],
      [1, 1],
      [-2, 2],
    ] as const)
      expect(fremd(i, j)).toBe("taken");
    expect(fremd(3, 0)).toBeNull();
  });
});

describe("eigene Bildebene", () => {
  it("vier Kacheln, sperrt andere Bauten und Pflanzungen, keine Wildnis darunter", () => {
    const [x, y] = frei.find(
      ([a, b]) => canPlaceCivic("spital", a, b, s, seeds, NOW, []) === null,
    )!;
    expect(sitzAt(x, y)).toBeUndefined();
    setSitze([row(s, x, y)]);
    expect(sitzTiles(x, y).map(([a, b]) => sitzAt(a, b)?.seed_id)).toEqual(Array(4).fill(s.id));
    expect(sitzAt(x + 1, y)).toBeUndefined();
    expect(natureBlocked(x - 1, y - 1, new Set())).toBe(true);
    expect(canPlaceCivic("spital", x, y, s, seeds, NOW, [])).toBe("taken");
    const setzling = saplingSpots(s, seeds, () => false, NOW);
    expect(setzling.some(([a, b]) => !!sitzAt(a, b))).toBe(false);
  });
  it("Haushalte, Bewohner, Posten, Bauplan, Sonderbauten und Rang sind mit und ohne Burg gleich", () => {
    // zwei gleiche Welten mit eigenen Kennungen im Speicher: kein Ergebnis kommt aus dem Zwischenspeicher der anderen
    const bild = () => {
      const w = seeds.map((v) => ({ ...v, name: `${v.name}${Math.random()}` }) as Seed);
      const v = w[0]!;
      const kern = (p: object) =>
        JSON.stringify(p, (k, x) => (k === "seed" || k === "name" ? undefined : x));
      return [
        kern(householdsOf(v, w, NOW)),
        kern(rosterOf(v, w, NOW)),
        kern([...villagePlan(v, w, L1_AGE, NOW)!.tab.lots]),
        kern([...specialSites(v)]),
        kern(rankInput(v, w, NOW)),
        townRank(v, w, NOW),
      ];
    };
    const ohne = bild();
    setSitze(seeds.map((v, i) => row(v, frei[i * 9]![0], frei[i * 9]![1])));
    expect(bild()).toEqual(ohne);
  }, 120_000);
  it("kein Rechenweg liest den Sitz: Nur Anzeige, Platzprüfung, Standortsuche und sein eigener Serverweg kennen ihn", () => {
    // Von Supabase erzeugt, nennt jede Tabelle und Funktion. Kein Nutzer des Sitzes, solange dort nur Typen stehen: unten eigens geprüft.
    const ERZEUGT = "src/integrations/supabase/types.ts";
    const wer: string[] = [];
    const lauf = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = `${dir}/${e.name}`;
        if (e.isDirectory()) lauf(p);
        else if (p !== ERZEUGT && /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name))
          if (
            /sitz-ebene"|burg-ansicht"|\/rittersitz"|ritter_sitze|sitz_bauen/.test(
              readFileSync(p, "utf8"),
            )
          )
            wer.push(p);
      }
    };
    lauf("src");
    expect(wer.sort()).toEqual([
      "src/components/Game.tsx",
      "src/game/animals.ts", // Tiere der Anzeige
      "src/game/burg-ansicht.ts", // Lageschicht: verlegt nur das Bild
      "src/game/chronicle.ts", // wohin die Kamera fliegt
      "src/game/economy-world.ts", // reicht die Burgkacheln an die Standortsuche weiter (mitBurgen), sonst nichts
      "src/game/goods.ts", // Arbeitsorte im Gebäudefenster
      "src/game/inspect.ts", // Antippen
      "src/game/lang/sitz.ts", // nur der Typ der Fehlercodes
      "src/game/people.ts", // Laufwege der gezeichneten Leute
      "src/game/relocate.ts", // Platzsperre für andere Bauten
      "src/game/render.ts",
      "src/game/rittersitz.ts",
      "src/game/saplings.ts", // Platzsperre für Setzlinge
      "src/game/supporter.ts", // Schmuck der Unterstützer
      "src/game/tile-info.ts", // Kachelauskunft
      "src/lib/civic-place.server.ts", // Platzsperre für Gemeindebauten
      "src/lib/sitz.server.ts",
    ]);
    // Die Ausnahme gilt nur für reine Typen: nichts wird geladen, zur Laufzeit gibt es nur die Aufzählungen, und die kennen den Sitz nicht.
    const erzeugt = readFileSync(ERZEUGT, "utf8");
    expect(erzeugt).not.toMatch(/\bimport\b|\brequire\b|\bexport\s*[*{]/);
    const laufzeit = [
      ...erzeugt.matchAll(
        /^(?!export type |type )(?:export |declare )*(?:const|let|var|function|async|class|enum|default)\b.*$/gm,
      ),
    ];
    expect(laufzeit.map((m) => m[0])).toEqual(["export const Constants = {"]);
    expect(erzeugt.slice(laufzeit[0]!.index)).not.toMatch(/ritter_sitze|sitz_/);
  });
});

it("Texte: acht Sprachen, jeder Fehler hat einen Satz, keiner nennt einen Vorteil als Gegenwert", () => {
  expect(Object.keys(SITZ_UI).sort()).toEqual([...LANGS].sort());
  for (const [l, u] of Object.entries(SITZ_UI)) {
    expect(Object.keys(u.err).sort(), l).toEqual([...SITZ_ERRORS, "denied"].sort());
    for (const v of [...Object.values(u.err), u.of("Birkenau"), u.status, u.ask])
      expect(v.trim().length, l).toBeGreaterThan(4);
  }
  expect(SITZ_UI.de.status).toContain("Vorteile bringt sie keine");
});
