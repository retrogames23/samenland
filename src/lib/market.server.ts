import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { economyWorldAt } from "@/game/economy-world";
import { isWorldStale, loadEconomyInput } from "./treasury.server";

export type MarketRow = { id: string; seed_id: string; day: string; reward: number; created_at: string };
export type MarketResult = { ok: true; row: MarketRow } | { ok: false; code: "fail" | "today" };

/**
 * Market sale (FT2-2, Markttag Variante G, src/game/markttag.ts): the server alone decides the size — big when the village
 * owns a finished mill, water mill or bakery, otherwise the small sale to peddlers. A size sent by a client is not taken in
 * (market.functions.ts keeps the field only so that older clients still get through). The old larder (goods.ts) is not read.
 * The day is never sent: market_guard books it by the database clock (FT2-3: the map's calendar day, src/game/ft2-3.ts), and
 * UNIQUE (seed_id, day) refuses a second sale — answered as "today", also for two clicks at once.
 */
export async function bookMarket(id: string, realm: string, userId: string): Promise<MarketResult> {
  // migration 0189: inputs that kept changing while read (world_stale) sell nothing — the client may simply try again
  const input = await loadEconomyInput(realm, { moves: true }).catch((e: unknown) => { if (isWorldStale(e)) return null; throw e; });
  if (!input) return { ok: false, code: "fail" };
  const { inRealm, asRealm } = await import("@/game/time");
  const { marketBig } = await import("@/game/markttag");
  const now = Date.now();
  // realm isolation (time.ts inRealm): modules first, then the world in one synchronous piece under the village's map
  const big = inRealm(asRealm(realm), () => {
    const seeds = economyWorldAt(input, now), seed = seeds.find((s) => s.id === id);
    return seed ? marketBig(seed, seeds, now) : null;
  });
  if (big === null) throw new Error("Missing village");
  const { data, error } = await supabaseAdmin.from("market_sales")
    .insert({ seed_id: id, user_id: userId, small: !big }).select("id, seed_id, day, reward, created_at").single();
  if (error?.code === "23505") return { ok: false, code: "today" };
  if (error || !data) return { ok: false, code: "fail" };
  return { ok: true, row: data };
}
