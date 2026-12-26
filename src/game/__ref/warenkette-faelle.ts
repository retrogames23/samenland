// FT5-4: the villages and clicks for which warenkette.json holds the supply chain as the old code (goods.ts chainOf over
// larderOf, main 97d26706) gave it. warenkette.test.ts asks the present code the same questions and compares exactly.
import { townOf, type Person } from "../people";
import { structureAt, type Kind, type Seed } from "../world";
import { townTiles } from "../households";

type Tile = [number, number];
export type Step = { kind: Kind; tile: Tile | null; here: boolean };
export type Ask = (kind: Kind, tile: Tile, s: Seed, seeds: Seed[], now: number, people: Person[]) => Step[] | null;

/** Every kind that stands in a chain, and three that stand in none. */
export const KINDS: Kind[] = ["field", "mill", "watermill", "bakery", "inn", "market", "woodcamp", "sawmill", "warehouse", "fishery", "harbor", "lodge", "herbhut", "infirmary", "pasture", "dairy", "church", "granary", "well"];
const H = 36e5, DAY = 864e5;
const BUY: Record<string, string[]> = {
  nichts: [],
  einzeln: ["fisher", "herbs"],
  alles: ["fisher", "hunter", "granary", "healer", "herbs", "backhaus", "dairy", "woodcamp", "herberge", "beginen", "badestube", "bigstore", "smokehouse"],
};
/** Plain, hills, coast; a village alone and one with neighbours. */
const PLACES: [string, number, number][] = [["ebene", 532, 124], ["huegel", 364, 196], ["kueste", 436, 124]];
export const VILLAGES: { name: string; s: Seed; seeds: Seed[]; now: number }[] = PLACES.flatMap(([ort, x, y]) => [0.05, 2, 14, 60, 200, 900].flatMap((d, i) => Object.entries(BUY).map(([n, items]) => {
  const now = Date.UTC(2027, (i * 3) % 12, 15, [11, 3, 17, 12, 20, 9][i]!), born = now - d * DAY;
  const mk = (id: string, dx: number, dy: number, own: boolean): Seed => ({ id, name: id, owner: "o", hue: 1, x: x + dx, y: y + dy, user_id: own ? "u" : null, created_at: new Date(born).toISOString(),
    bought: own ? items.map((item, k) => ({ item, at: born + (k + 1) * H })) : [] }) as unknown as Seed;
  const s = mk("k1", 0, 0, true);
  return { name: `${ort} Tag ${d} ${n}`, s, seeds: i % 2 ? [s, mk("k2", 55, 10, false)] : [s], now };
})));

/** The clicked buildings: per kind up to `max` real ones (by place in the village, first and last) and one spot where none stands. */
export function clicks(s: Seed, seeds: Seed[], now: number, max = 2): [Kind, Tile][] {
  const real = new Map<Kind, Map<string, Tile>>();
  const add = (k: Kind, t: Tile) => { if (!real.has(k)) real.set(k, new Map()); real.get(k)!.set(t.join(), [t[0], t[1]]); };
  for (const [k, ts] of townTiles(s, seeds, now).byKind) for (const t of ts) add(k, t as Tile);
  for (const p of townOf(s, seeds, now).people) if (p.work) { const st = structureAt(p.work[0], p.work[1], seeds, now); if (st) add(st.kind, p.work as Tile); }
  return KINDS.flatMap((k) => {
    const all = [...(real.get(k)?.values() ?? [])].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const some = all.length <= max ? all : max === 2 ? [all[0]!, all[all.length - 1]!] : all.slice(0, max);
    return [...some, [s.x + 7, s.y - 5] as Tile].map((t): [Kind, Tile] => [k, t]);
  });
}
/** "inn@531,120" · "*mill@…" the clicked one · "-bakery" missing; null for a kind outside every chain. */
export const write = (c: Step[] | null) => (c ? c.map((l) => (l.tile ? `${l.here ? "*" : ""}${l.kind}@${l.tile.join()}` : `-${l.kind}`)).join(" ") : null);

/** The rule alone, on made-up workplaces: nobody at work, one or several candidates per step, equally near ones, workplaces known
 *  only through a trade (no such building listed) and the other way round. Drawn once from a fixed sequence. */
export type AskBare = (kind: Kind, tile: Tile, places: Map<Kind, Tile[]>, people: Person[]) => Step[] | null;
const TRADES = ["farmer", "miller", "baker", "innkeeper", "merchant", "sawyer", "woodcutter", "fisher", "hunter", "herbalist", "healer", "smith", "worker"];
export function bareCases() {
  let z = 7; const next = (n: number) => { z = (z * 48271) % 2147483647; return z % n; };
  return Array.from({ length: 60 }, (_, i) => {
    const places = new Map<Kind, Tile[]>(), people: Person[] = [], dense = i === 0 ? 0 : 1 + (i % 4), spot = (): Tile => [500 + next(9), 500 + next(9)];
    for (const k of KINDS) for (let n = next(dense + 1); n > 0; n--) { if (!places.has(k)) places.set(k, []); places.get(k)!.push(spot()); }
    for (const job of TRADES) for (let n = next(dense + 1); n > 0; n--) people.push({ job, work: next(4) ? spot() : null } as unknown as Person);
    return { name: `erdacht ${i}`, places, people, at: spot() };
  });
}

/** All answers, per village and per made-up case. */
export function answers(ask: Ask, bare: AskBare): Record<string, (string | null)[]> {
  const drawn = bareCases().map(({ name, places, people, at }) => [name, KINDS.map((k) => `${k}@${at.join()}: ${write(bare(k, at, places, people))}`)]);
  return Object.fromEntries([...drawn, ...VILLAGES.map(({ name, s, seeds, now }) => {
    const people = townOf(s, seeds, now).people;
    return [name, clicks(s, seeds, now).map(([k, t]) => `${k}@${t.join()}: ${write(ask(k, t, s, seeds, now, people))}`)];
  })]);
}
