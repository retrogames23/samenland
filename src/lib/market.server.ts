import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { economyWorldAt } from "@/game/economy-world";
import type { Realm } from "@/game/time";
import { isWorldStale, loadEconomyInput } from "./treasury.server";

export type MarketRow = { id: string; seed_id: string; day: string; reward: number; created_at: string };
export type MarketResult = { ok: true; row: MarketRow } | { ok: false; code: "nosurplus" | "fail" };

/** Market sale: the big sale needs a real surplus, recomputed here from the same pure larder the client shows. */
export async function bookMarket(id: string, realm: string, userId: string, small: boolean): Promise<MarketResult> {
  if (!small) {
    // migration 0189: inputs that kept changing while read (world_stale) sell nothing — the client may simply try again
    const input = await loadEconomyInput(realm, { moves: true }).catch((e: unknown) => { if (isWorldStale(e)) return null; throw e; });
    if (!input) return { ok: false, code: "fail" };
    const { setRealm } = await import("@/game/time");
    setRealm(realm as Realm);
    const now = Date.now(), seeds = economyWorldAt(input, now), seed = seeds.find((s) => s.id === id);
    if (!seed) throw new Error("Missing village");
    const { larderOf, boonsOf } = await import("@/game/goods");
    if (!boonsOf(larderOf(seed, seeds, now)).surplus) return { ok: false, code: "nosurplus" };
  }
  const { data, error } = await supabaseAdmin.from("market_sales")
    .insert({ seed_id: id, user_id: userId, small }).select("id, seed_id, day, reward, created_at").single();
  if (error || !data) return { ok: false, code: "fail" };
  return { ok: true, row: data };
}
