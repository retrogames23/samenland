/**
 * What the treasury sync of the own village reacts to (M2): a readable signature of the village's OWN money rows.
 *
 * The six lists Game.tsx holds cover the whole map, so every purchase, gift or answer of any player used to start a
 * treasury sync — a full read of the map on the server — for every owner who was online. Only rows of the own village
 * move its chest: DB village_balance_walk sums purchases, encounters, twin_works and building_moves by seed_id, gifts by
 * to_seed / from_seed and the rewards (quest_claims, market_sales, referrals, village_visits, wonder_finds, done
 * princely_tasks — in the client all of them `claims` entries carrying the receiving village) by their village.
 *
 * Per source: the number of own rows and the sum of their amounts, e.g. `p3:450|g2:-20|e1:15|w0:0|m1:50|c5:310`.
 *  - No order and no ids: a reload that returns the same rows in another order, or replaces a locally added row
 *    (`local-…` id) by the stored one, gives the same text.
 *  - Under the write rules of migration 0195 an own money row can neither vanish nor change its amount while the
 *    village exists, so every change of the chest is a new row: the count alone rises with each one. The sum is a
 *    second, independent fence (and catches a locally guessed amount that the stored row corrects).
 *  - Amounts are database integers (integer NOT NULL); they are added exactly, in any order. A negative amount counts
 *    as stored (an Ankauf row is income: negative cost); a missing amount of a locally built row counts as 0 — the row
 *    still raises the count.
 *
 * A change the signature does not see can only delay the DISPLAY by one minute tick: every spend syncs first
 * (prepareSpend), and booked days, weddings and resources are time-driven on the server, never event-driven.
 */
type Village = string | null | undefined;
type Mark = number | null | undefined;
export type TreasuryRows = {
  purchases: readonly { seed_id?: Village; cost?: Mark }[];
  gifts: readonly { from_seed?: Village; to_seed?: Village; amount?: Mark }[];
  encounters: readonly { seed_id?: Village; cost?: Mark }[];
  /** twin_works: each village pays its own row (policy "Owners pay their half"); the partner's row is not this village's money */
  works: readonly { seed_id?: Village; cost?: Mark }[];
  /** building_moves */
  moves: readonly { seed_id?: Village; cost?: Mark }[];
  /** quest, market, referral, visit, wonder and decree rewards as Game.tsx merges them: one entry per receiving village */
  claims: readonly { seed_id?: Village; reward?: Mark }[];
};

const amount = (v: Mark): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

function part<T>(tag: string, rows: readonly T[], signed: (row: T) => number | null): string {
  let count = 0,
    sum = 0;
  for (const r of rows) {
    const v = signed(r);
    if (v === null) continue;
    count++;
    sum += v;
  }
  // `sum + 0` turns a negative zero into 0, so "-0" never appears
  return `${tag}${count}:${sum + 0}`;
}

/** The signature of `village`'s own money rows; "" without a village (nothing to sync). */
export function treasurySignature(village: string | null | undefined, rows: TreasuryRows): string {
  if (!village) return "";
  const own =
    <T extends { seed_id?: Village }>(value: (r: T) => Mark) =>
    (r: T) =>
      r.seed_id === village ? amount(value(r)) : null;
  return [
    part(
      "p",
      rows.purchases,
      own((r) => r.cost),
    ),
    // as village_balance_walk: a gift TO the village is income, one FROM it an expense (a gift to oneself is refused by the database)
    part("g", rows.gifts, (g) =>
      g.to_seed === village ? amount(g.amount) : g.from_seed === village ? -amount(g.amount) : null,
    ),
    part(
      "e",
      rows.encounters,
      own((r) => r.cost),
    ),
    part(
      "w",
      rows.works,
      own((r) => r.cost),
    ),
    part(
      "m",
      rows.moves,
      own((r) => r.cost),
    ),
    part(
      "c",
      rows.claims,
      own((r) => r.reward),
    ),
  ].join("|");
}

/** Gifts, relocations and rewards arrive after the village is on screen: per source the map whose rows have arrived. */
export type LateLoaded = { g: string | null; m: string | null; c: string | null };
export const NOTHING_LATE: LateLoaded = { g: null, m: null, c: null };

/**
 * The signature as a trigger for the sync, without the first arrival of those rows: they were booked before the page was
 * opened, so the first sync — the server reads every row itself — already counts them. Without this every map load
 * syncs twice. After its first arrival a source triggers with every change like the others, also when the same map is
 * read again and brings a gift that came in between.
 *
 * A row booked in the moment between the first sync and the arrival of its list is taken for an old one: the display
 * then follows with the next minute tick (see above: a change nobody sees never costs more than that).
 */
export class SyncTrigger {
  private village: string | null = null;
  private readonly first = new Map<string, string>();

  key(village: string | null | undefined, map: string | null | undefined, signature: string, loaded: LateLoaded): string {
    if (this.village !== (village ?? null)) this.first.clear();
    this.village = village ?? null;
    if (!village || !signature) return "";
    const arrived: Record<string, string | null> = loaded;
    return signature
      .split("|")
      .map((part) => {
        const source = part[0]!;
        if (!(source in arrived)) return part;
        if (!this.first.has(source)) {
          // an own row before its list has arrived is a new booking (or the list never came): it triggers
          if (arrived[source] !== map) return part === `${source}0:0` ? `${source}-` : part;
          this.first.set(source, part);
        }
        return this.first.get(source) === part ? `${source}-` : part;
      })
      .join("|");
  }
}
