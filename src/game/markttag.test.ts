import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { marketBig, MARKET_KINDS } from "./markttag";
import { townTiles } from "./households";
import { structureAt, type Kind, type Seed } from "./world";
import { setRealm } from "./time";
import { DICT, LANGS } from "./i18n";

// FT2-2 Markttag Variante G (Stephans Freigabe 19.12.2026): big sale only with a finished mill, water mill or bakery of the
// village — never the old larder, never the hour of the click.
const H = 3.6e6, D = 864e5;
const c0 = Date.parse("2026-03-02T00:00:00Z");
const village = (x: number, y: number, id: string): Seed =>
  ({ x, y, id, name: "M", owner: "L", hue: 1, user_id: `00000000-0000-4000-8000-${id.padStart(12, "0")}`, created_at: new Date(c0).toISOString(), bought: [] }) as Seed;
const plain = village(532, 124, "1");
const seeds = [plain];
const isMarketKind = (k: Kind) => (MARKET_KINDS as readonly Kind[]).includes(k);

/** First full hour at which the village owns a finished market building, and its construction sites before it. */
let firstBig = 0;
beforeAll(() => {
  setRealm("europe");
  for (let h = 1; h <= 120 * 24 && !firstBig; h++) if (marketBig(plain, seeds, c0 + h * H)) firstBig = c0 + h * H;
});

describe("Markttag Variante G (markttag.ts)", () => {
  it("names exactly mill, water mill and bakery — the windmill row and the old larder do not count", () => {
    expect([...MARKET_KINDS]).toEqual(["mill", "watermill", "bakery"]);
    expect(MARKET_KINDS).not.toContain("millrow");
    const src = readFileSync(new URL("./markttag.ts", import.meta.url), "utf8");
    expect(src).not.toMatch(/from "\.\/goods"/);
  });

  it("a young village without such a building gets only the small sale", () => {
    expect(marketBig(plain, seeds, c0 + 2 * D)).toBe(false);
    const { byKind } = townTiles(plain, seeds, c0 + 2 * D);
    expect(MARKET_KINDS.some((k) => byKind.has(k))).toBe(false);
  });

  it("a finished mill, water mill or bakery opens the big sale, and it stays open", () => {
    expect(firstBig).toBeGreaterThan(0);
    const { byKind } = townTiles(plain, seeds, firstBig);
    expect(MARKET_KINDS.some((k) => (byKind.get(k)?.length ?? 0) > 0)).toBe(true);
    for (const d of [1, 7, 30]) expect(marketBig(plain, seeds, firstBig + d * D), `day +${d}`).toBe(true);
    // also under the AP3 village plan (from PLAN_DEMAND_SINCE = 2026-12-21): the building still counts
    expect(marketBig(plain, seeds, Date.parse("2027-01-10T12:00:00Z"))).toBe(true);
  });

  it("an unfinished building does not count: while the first market building is a construction site, only the small sale", () => {
    // the hour before the first finished one: the building stands as a site of this village (Structure.build), not finished
    const before = firstBig - H;
    expect(marketBig(plain, seeds, before)).toBe(false);
    const { sites } = townTiles(plain, seeds, before) as ReturnType<typeof townTiles> & { sites: [number, number][] };
    const site = sites.map(([x, y]) => structureAt(x, y, seeds, before)).find((st) => st && st.seed.id === plain.id && isMarketKind(st.kind));
    expect(site, "construction site of the first market building").toBeTruthy();
    expect(site!.build).not.toBeUndefined();
  });

  it("does not depend on the hour: 7, 13 and 23 o'clock local time (Europe/Berlin) give the same answer", () => {
    // a day well after the first market building, and a day before it (young village)
    const local = (dayStartUtc: number, hour: number) => dayStartUtc + (hour - 1) * H;   // Berlin is UTC+1 in winter
    const late = Date.parse("2026-12-14T00:00:00Z"), early = c0 + D;
    const lateSeeds = [plain];
    const lateAnswers = [7, 13, 23].map((h) => marketBig(plain, lateSeeds, local(late, h)));
    expect(lateAnswers).toEqual([true, true, true]);
    const earlyAnswers = [7, 13, 23].map((h) => marketBig(plain, seeds, local(early, h)));
    expect(earlyAnswers).toEqual([false, false, false]);
  });
});

describe("FT2-2 source guards", () => {
  const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
  it("the market server reads no larder and takes no size from the client", () => {
    const server = read("../lib/market.server.ts");
    expect(server).not.toMatch(/@\/game\/goods|larderOf|boonsOf/);
    expect(server).toMatch(/marketBig/);
    expect(server).toMatch(/small: !big/);
    expect(server).not.toMatch(/nosurplus/);
    // the server function keeps `small` in its schema for older clients, but never hands it on
    const fn = read("../lib/market.functions.ts");
    expect(fn).toMatch(/small: z\.boolean\(\)\.optional\(\)/);
    expect(fn).toMatch(/bookMarket\(own\.id, own\.realm, context\.userId\)/);
    expect(fn).not.toMatch(/data\.small/);
  });
  it("the client shows the same rule and sends no size", () => {
    const game = read("../components/Game.tsx");
    expect(game).toMatch(/const big = !!my && marketBig\(my, seeds, slow\)/);
    expect(game).not.toMatch(/holdMarket\(!boons/);
    expect(game).toMatch(/marketFn\(\{ data: \{ seed: my\.id \} \}\)/);
  });
});

describe("FT2-2 market texts name the rewards of the database rule (market_guard, migration 0114)", () => {
  // the rewards are set only in the database: small 6, big 15, big on a Saturday in the map's zone 20 (dow 6) — read
  // them from the migration so that a text can never drop the Saturday rule again without this test failing
  const guard = readFileSync(new URL("../../drizzle/migrations/0114_new_islands_overflow_chain.sql", import.meta.url), "utf8");
  const m = guard.match(/NEW\.reward := CASE WHEN NEW\.small THEN (\d+) WHEN extract\(dow FROM now\(\) AT TIME ZONE tz\) = 6 THEN (\d+) ELSE (\d+) END;/);
  const [small, saturday, big] = m ? [m[1]!, m[2]!, m[3]!] : ["", "", ""];
  const has = (text: string, n: string) => new RegExp(`(^|[^0-9])${n}([^0-9]|$)`).test(text);
  it("the rule as the database has it", () => {
    expect(m, "market_guard reward expression").toBeTruthy();
    expect([small, big, saturday]).toEqual(["6", "15", "20"]);
  });
  for (const l of LANGS) {
    it(`${l}: big sale and its hint name 15 and the Saturday 20, the small sale 6`, () => {
      const g = DICT[l].goods;
      for (const [k, text] of [["market", g.market], ["marketNeed", g.marketNeed]] as const) {
        expect(has(text, big), `${l} ${k} names ${big}`).toBe(true);
        expect(has(text, saturday), `${l} ${k} names the Saturday ${saturday}`).toBe(true);
      }
      expect(has(g.smallMarket, small), `${l} smallMarket names ${small}`).toBe(true);
      expect(has(g.smallMarket, saturday) || has(g.smallMarket, big), `${l} smallMarket names no big reward`).toBe(false);
    });
  }
});
