/**
 * Markttag Variante G (FT2-2, Stephans Entscheidung; Dossier 15.12.2026, Abschnitt 2.3): the big market sale is open as soon
 * as the village owns a FINISHED mill, water mill or bakery. Nothing else counts — no surplus of the old larder (goods.ts),
 * no workers, no time of day; the windmill row (`millrow`) is not a mill in this sense. A building under construction or
 * being rebuilt after a fire or flood does not count (townTiles lists finished structures only; sites stay apart).
 *
 * Booked only by the trusted server (src/lib/market.server.ts), which decides the size of the sale itself; the size a client
 * sends is ignored. The client uses the same function for the button and its hint. Rewards (6 / 15 / Saturday 20) and the
 * age rule stay in the database guard market_guard (migrations 0114, 0217); the booking day is the map's (ft2-3.ts). Sells nothing from any stock.
 */
import { townTiles } from "./households";
import type { Kind, Seed } from "./world";

/** The building kinds that open the big market sale. */
export const MARKET_KINDS: readonly Kind[] = ["mill", "watermill", "bakery"];

/** True when the village owns at least one finished mill, water mill or bakery at `now`. */
export function marketBig(s: Seed, seeds: Seed[], now: number): boolean {
  const { byKind } = townTiles(s, seeds, now);
  return MARKET_KINDS.some((k) => (byKind.get(k)?.length ?? 0) > 0);
}
