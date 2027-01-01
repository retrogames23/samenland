/** The mayor's satchel: four things people give away on the stroll, and whom they can be passed on to.
 *  Purely atmospheric — nothing here costs or brings money, growth or goods; it lives only in this browser, per account. */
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

/** `gave`: spot/item → when (0: thanked, and not to be given there again); `took`: spot → when. */
export type Satchel = { has: Item[]; gave: Partial<Record<string, number>>; took: Partial<Record<string, number>> };
/** `who` is a wayside figure, the hut or a trade; `place` the single hut or village. */
export type Partner = { who: string; place?: string | undefined };
export type Offer = { kind: "take"; item: Item } | { kind: "give"; item: Item; gift: Gift } | { kind: "look"; item: Item; gift: Gift };
const spotOf = (p: Partner) => (p.place ? `${p.who}:${p.place}` : p.who);
const gaveKey = (p: Partner, item: Item) => `${spotOf(p)}/${item}`;
const giftsOf = (p: Partner) => GIFTS.filter((g) => g.startsWith(`${p.who}:`)).map((gift) => ({ gift, item: gift.slice(p.who.length + 1) as Item }));

/** The gift this partner can speak of now, or null. */
export function thanksDue(s: Satchel, p: Partner, now: number): { gift: Gift; item: Item } | null {
  return giftsOf(p).find(({ item }) => { const at = s.gave[gaveKey(p, item)]; return !!at && now - at >= WAIT; }) ?? null;
}
/** Is there a reason to talk although the story is told? */
export const worthAVisit = (s: Satchel, p: Partner, now: number): boolean => !!thanksDue(s, p, now) || offersAt(s, p, "gast", now).length > 0;
/** What can change hands after this line of the conversation. */
export function offersAt(s: Satchel, p: Partner, node: string, now: number): Offer[] {
  const out: Offer[] = [], t = TAKE[p.who];
  if (t?.at.includes(node) && !s.has.includes(t.item) && now - (s.took[spotOf(p)] ?? -Infinity) >= WAIT) out.push({ kind: "take", item: t.item });
  // nobody thanks in the hut: one has to look into the bowl
  const due = p.who === "huette" && BOWL.includes(node) ? thanksDue(s, p, now) : null;
  if (due) out.push({ kind: "look", ...due });
  for (const { gift, item } of giftsOf(p)) if (GIVE[gift].includes(node) && s.has.includes(item) && s.gave[gaveKey(p, item)] === undefined) out.push({ kind: "give", item, gift });
  return out;
}
export const take = (s: Satchel, p: Partner, item: Item, now: number): Satchel =>
  s.has.includes(item) ? s : { ...s, has: [...s.has, item], took: { ...s.took, [spotOf(p)]: now } };
export const give = (s: Satchel, p: Partner, item: Item, now: number): Satchel =>
  !s.has.includes(item) ? s : { ...s, has: s.has.filter((i) => i !== item), gave: { ...s.gave, [gaveKey(p, item)]: now } };
/** The thanks were heard: an innkeeper keeps the thing for good, everyone else may be given another one. */
export function thanked(s: Satchel, p: Partner, item: Item): Satchel {
  const gave = { ...s.gave }; if (p.who === "wirt") gave[gaveKey(p, item)] = 0; else delete gave[gaveKey(p, item)];
  return { ...s, gave };
}

const KEY = "samenland-satchel";
const table = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Partial<Record<string, number>>) : {});
export function readSatchel(uid: string | null): Satchel {
  try { const v = JSON.parse(localStorage.getItem(`${KEY}:${uid ?? ""}`) ?? "null"); if (v && Array.isArray(v.has)) return { has: ITEMS.filter((i) => v.has.includes(i)), gave: table(v.gave), took: table(v.took) }; } catch { /* storage blocked */ }
  return { has: [], gave: {}, took: {} };
}
export function keepSatchel(uid: string | null, s: Satchel): void {
  try { localStorage.setItem(`${KEY}:${uid ?? ""}`, JSON.stringify(s)); } catch { /* storage blocked */ }
}
