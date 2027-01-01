/** The mayor's satchel: four things people give away on the stroll, and whom they can be passed on to.
 *  Purely atmospheric — nothing here costs or brings money, growth or goods; it lives in this browser, per account, and is shared between devices by stroll-memory.ts. */
import { strollChanged } from "./stroll-changed";

export const ITEMS = ["brot", "theriak", "rinde", "zeichen"] as const;
export type Item = (typeof ITEMS)[number];
export type Gift = "spielmann:brot" | "hirtenkind:brot" | "huette:brot" | "schaefer:theriak" | "wirt:theriak" | "moench:rinde" | "landsknecht:rinde" | "wirt:zeichen";
/** Who hands out what, and after which lines. */
const TAKE: Record<string, { item: Item; at: readonly string[] }> = {
  baecker: { item: "brot", at: ["a", "b", "c", "ra", "rb", "rc", "gast"] }, theriak: { item: "theriak", at: ["dulden", "fort", "r1a", "r2a"] },
  kraeuter: { item: "rinde", at: ["a1", "b1", "r1a"] }, pilger: { item: "zeichen", at: ["a", "a1", "r1a"] },
};
/** After which lines something can be given: never to somebody who has just walked off. */
const ROAD = ["start", "a", "b", "r1", "r1a"], INN = ["a", "b", "c", "ra", "rb", "rc", "gast"], BOWL = ["schuesseln", "r1a", "r2a"];
const GIVE: Record<Gift, readonly string[]> = {
  "spielmann:brot": ROAD, "hirtenkind:brot": ROAD, "huette:brot": BOWL, "schaefer:theriak": ROAD, "wirt:theriak": INN, "moench:rinde": ROAD, "landsknecht:rinde": ROAD, "wirt:zeichen": INN,
};
export const GIFTS = Object.keys(GIVE) as Gift[];
/** The same baker gives bread once a week; whoever got something speaks of it after a week at the earliest. */
export const SATCHEL_WAIT_D = 7;
const WAIT = SATCHEL_WAIT_D * 864e5;

type Times = Partial<Record<string, number>>;
/** Nothing but instants, each of which only ever moves forward — so the satchels of two devices merge key by key.
 *  `got`/`gone`: thing → last put in / given away; `took`: spot → last taken there; `gave`/`heard`: spot/item → given, thanked. */
export type Satchel = { got: Times; gone: Times; gave: Times; heard: Times; took: Times };
export const EMPTY_SATCHEL: Satchel = { got: {}, gone: {}, gave: {}, heard: {}, took: {} };
/** What lies in it now, in the order it came. */
export const thingsIn = (s: Satchel): Item[] => ITEMS.filter((i) => (s.got[i] ?? 0) > (s.gone[i] ?? 0)).sort((a, b) => s.got[a]! - s.got[b]!);
const holds = (s: Satchel, i: Item) => thingsIn(s).includes(i);
/** `who` is a wayside figure, the hut or a trade; `place` the single hut or village. */
export type Partner = { who: string; place?: string | undefined };
export type Offer = { kind: "take"; item: Item } | { kind: "give"; item: Item; gift: Gift } | { kind: "look"; item: Item; gift: Gift };
const spotOf = (p: Partner) => (p.place ? `${p.who}:${p.place}` : p.who);
const gaveKey = (p: Partner, item: Item) => `${spotOf(p)}/${item}`;
const giftsOf = (p: Partner) => GIFTS.filter((g) => g.startsWith(`${p.who}:`)).map((gift) => ({ gift, item: gift.slice(p.who.length + 1) as Item }));

/** The gift this partner can speak of now, or null. */
export function thanksDue(s: Satchel, p: Partner, now: number): { gift: Gift; item: Item } | null {
  return giftsOf(p).find(({ item }) => { const k = gaveKey(p, item), at = s.gave[k]; return at !== undefined && at > (s.heard[k] ?? 0) && now - at >= WAIT; }) ?? null;
}
/** Is there a reason to talk although the story is told? */
export const worthAVisit = (s: Satchel, p: Partner, now: number): boolean => !!thanksDue(s, p, now) || offersAt(s, p, "gast", now).length > 0;
/** May this one be given the thing? An innkeeper keeps it for good; everyone else may have another one once they have thanked. */
const free = (s: Satchel, p: Partner, item: Item) => { const k = gaveKey(p, item), at = s.gave[k]; return at === undefined || (p.who !== "wirt" && (s.heard[k] ?? 0) >= at); };
/** What can change hands after this line of the conversation. */
export function offersAt(s: Satchel, p: Partner, node: string, now: number): Offer[] {
  const out: Offer[] = [], t = TAKE[p.who];
  if (t?.at.includes(node) && !holds(s, t.item) && now - (s.took[spotOf(p)] ?? -Infinity) >= WAIT) out.push({ kind: "take", item: t.item });
  // nobody thanks in the hut: one has to look into the bowl
  const due = p.who === "huette" && BOWL.includes(node) ? thanksDue(s, p, now) : null;
  if (due) out.push({ kind: "look", ...due });
  for (const { gift, item } of giftsOf(p)) if (GIVE[gift].includes(node) && holds(s, item) && free(s, p, item)) out.push({ kind: "give", item, gift });
  return out;
}
export const take = (s: Satchel, p: Partner, item: Item, now: number): Satchel =>
  holds(s, item) ? s : { ...s, got: { ...s.got, [item]: now }, took: { ...s.took, [spotOf(p)]: now } };
export const give = (s: Satchel, p: Partner, item: Item, now: number): Satchel =>
  !holds(s, item) ? s : { ...s, gone: { ...s.gone, [item]: now }, gave: { ...s.gave, [gaveKey(p, item)]: now } };
/** The thanks were heard. */
export const thanked = (s: Satchel, p: Partner, item: Item, now: number): Satchel => ({ ...s, heard: { ...s.heard, [gaveKey(p, item)]: now } });

const KEY = "samenland-satchel";
const times = (v: unknown): Times => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([, t]) => typeof t === "number" && Number.isFinite(t))) : {});
/** A satchel from storage or from the account; whatever does not look like one is left out. */
export function satchelOf(v: unknown): Satchel {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const s: Satchel = { got: times(o["got"]), gone: times(o["gone"]), gave: times(o["gave"]), heard: times(o["heard"]), took: times(o["took"]) };
  // the first form (1.1.2027) kept a list of things, and 0 for a gift the innkeeper had thanked for
  if (Array.isArray(o["has"])) for (const i of ITEMS) if (o["has"].includes(i)) s.got[i] ??= 1;
  for (const [k, t] of Object.entries(s.gave)) if (t === 0) { s.gave[k] = 1; s.heard[k] = 1; }
  return s;
}
const later = (a: Times, b: Times): Times => { const out = { ...a }; for (const [k, t] of Object.entries(b)) out[k] = Math.max(t!, out[k] ?? -Infinity); return out; };
export const mergeSatchel = (a: Satchel, b: Satchel): Satchel =>
  ({ got: later(a.got, b.got), gone: later(a.gone, b.gone), gave: later(a.gave, b.gave), heard: later(a.heard, b.heard), took: later(a.took, b.took) });
export function readSatchel(uid: string | null): Satchel {
  try { return satchelOf(JSON.parse(localStorage.getItem(`${KEY}:${uid ?? ""}`) ?? "null")); } catch { return satchelOf(null); /* storage blocked */ }
}
export function keepSatchel(uid: string | null, s: Satchel): void {
  try { localStorage.setItem(`${KEY}:${uid ?? ""}`, JSON.stringify(s)); } catch { /* storage blocked */ }
  strollChanged();
}
