// Test support (realm isolation): one small made-up world and one battery of the computations the trusted server
// runs (tax, rank, weddings, supply chain, ruins, placement, character, roads, clock). The battery returns plain data, so two
// runs can be compared with toEqual. It takes the game modules as an argument: a test may hand it a freshly loaded
// module graph (vi.resetModules) to get the answer of a process that has never seen another map.
import type { Seed } from "@/game/world";
import type { Realm } from "@/game/time";
import type { EconomyWorld } from "@/game/economy-world";

const DAY = 864e5, H = 3.6e6;
/** The assessed instant of the battery. */
export const NOW = Date.parse("2026-12-06T18:41:36.981Z");
/** Five villages around one hub: three finished roads from the hub, one between two neighbours. */
const SPOTS: [number, number, number, number][] = [[525, 902, 202, 26], [595, 901, 73, 34], [527, 815, 301, 30], [441, 830, 32, 27], [461, 775, 161, 36]];
const id = (i: number, tag = "a") => `0000000${i}-0000-4000-8000-00000000000${tag}`;
const iso = (t: number) => new Date(t).toISOString();

/** The economy input (as loadEconomyInput returns it) of one map; `tag` gives another map its own village ids. */
export function worldInput(realm: Realm, tag = "a"): EconomyWorld {
  const seeds = SPOTS.map(([x, y, hue, age], i) => ({ id: id(i, tag), name: `Dorf ${i}`, owner: "x", x, y, hue, realm, user_id: `u${i}${tag}`, created_at: iso(NOW - age * DAY - i * 977e3) })) as unknown as Seed[];
  const hub = seeds[0]!.id, born = Date.parse(seeds[0]!.created_at);
  const row = (seed_id: string, at: number) => ({ seed_id, created_at: iso(at) });
  return {
    seeds,
    purchases: [["herbs", 0.01], ["fisher", 2], ["hunter", 3], ["granary", 10], ["badestube", 22], ["library", 25.94]].map(([item, d], k) => ({ id: `p${k}`, ...row(hub, born + (d as number) * DAY), item: item as string, x: null, y: null }))
      .concat([["herbs", 1], ["hunter", 4], ["markethall", 15]].map(([item, d], k) => ({ id: `q${k}`, ...row(seeds[1]!.id, Date.parse(seeds[1]!.created_at) + (d as number) * DAY), item: item as string, x: null, y: null }))),
    blessings: Array.from({ length: 20 }, (_, k) => row(hub, born + k * 1.3 * DAY + 5 * H)).filter((b) => Date.parse(b.created_at) < NOW),
    charters: [{ ...row(hub, born + 15 * DAY), path: "culture" }],
    encounters: [{ ...row(hub, born + 2 * DAY), event: "wedding", choice: "feast", cost: 60 }, { ...row(hub, born + 18 * DAY), event: "ruin", choice: "shrine", cost: 60 }],
    roads: [{ ...row(hub, born + 2 * H), target_id: seeds[2]!.id }, { ...row(hub, born + 5 * DAY), target_id: seeds[1]!.id }, { ...row(hub, born + 17 * DAY), target_id: seeds[3]!.id }, { ...row(seeds[2]!.id, born + 6 * DAY), target_id: seeds[4]!.id }],
    votes: [], works: [], gifts: [],
  } as unknown as EconomyWorld;
}

export type GameMods = {
  eco: typeof import("@/game/economy-world"); tax: typeof import("@/game/resident-tax"); rank: typeof import("@/game/rank"); world: typeof import("@/game/world");
  dis: typeof import("@/game/disasters"); goods: typeof import("@/game/goods"); char: typeof import("@/game/character"); people: typeof import("@/game/people"); wed: typeof import("@/game/wedding-receipts");
  civic: typeof import("@/game/civic-site"); time: typeof import("@/game/time"); hh: typeof import("@/game/households");
};
export async function loadMods(): Promise<GameMods> {
  return { eco: await import("@/game/economy-world"), tax: await import("@/game/resident-tax"), rank: await import("@/game/rank"), world: await import("@/game/world"),
    dis: await import("@/game/disasters"), goods: await import("@/game/goods"), char: await import("@/game/character"), people: await import("@/game/people"), wed: await import("@/game/wedding-receipts"),
    civic: await import("@/game/civic-site"), time: await import("@/game/time"), hh: await import("@/game/households") };
}

/**
 * Everything the trusted server derives for the hub village of `input` at `at`, under whatever realm state is active.
 * Synchronous on purpose: it is the body of one server computation.
 */
export function battery(m: GameMods, input: EconomyWorld, at = NOW) {
  const seeds = m.eco.economyWorldAt(input, at), s = seeds[0]!;
  const tax = [at - 4 * DAY, at - DAY, at].map((t) => { const w = m.eco.economyWorldAt(input, t), me = w[0]!; return m.tax.residentTax(me, w, t); });
  const ri = m.rank.rankInput(s, seeds, at);
  const links = m.world.links(seeds).map((l) => `${l.a.id.slice(7, 8)}-${l.b.id.slice(7, 8)}:${l.tiles.length}:${Math.round(l.since)}:${Math.round(l.d * 100)}`);
  const town = m.people.townOf(s, seeds, at), places = m.goods.workplacesOf(town, seeds, at);
  return {
    tax, rank: m.rank.townRank(s, seeds, at), rankInput: ri, ways: m.world.seaWays(s, at),
    effAge: seeds.map((x) => Math.round(m.world.effAge(x, seeds, at) * 1000)),
    homes: m.hh.householdsOf(s, seeds, at).map((h) => `${h.home[0]},${h.home[1]},${h.kind},${h.size},${h.unit ?? 0}`),
    links, sites: [...m.world.specialSites(s)].map(([k, v]) => `${k}:${v.kind}`),
    ruins: m.dis.activeRuins(s, at).length, fires: m.dis.fires(s, at).map((f) => `${Math.round(f.at)}:${f.tiles.join(",")}`), floods: m.dis.floods(s, at).length, river: m.dis.nearRiver(s),
    places: [...places].map(([k, v]) => `${k}:${v.join(" ")}`), chain: m.goods.chainOf("mill", [s.x, s.y], places, town.people),
    character: m.char.townCharacter(s).main,
    weddings: m.wed.weddingReceiptRows(s, at).map((r) => `${r.wedding_index}:${r.occurred_at}:${r.dowry}`),
    plan: m.wed.planReceipts(s, [], at).rows.length,
    civic: m.civic.canPlaceCivic("spital", s.x + 4, s.y + 3, s, seeds, at, []),
    hour: Math.round(m.time.worldHour(at) * 1000), dayStart: m.time.worldDayStart(at), tz: m.time.worldTz(), lab: m.time.isLab(),
  };
}
