import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { CivicChain, CivicPlaceError } from "@/game/civic-site";
import { economyWorldAt } from "@/game/economy-world";
import { sitzeDerKarte } from "./sitz.server";
import { fetchPaged, loadEconomyInput, PAGE } from "./treasury.server";

/**
 * Placement certificate for a Gemeindebau chain (G0, migration 0180 civic_place_certs).
 *
 * The client names only village, chain and tile. Everything else is read here with service rights: the whole map
 * (villages, purchases, relocations, roads, the Gemeindebau tiles already claimed) and the planted trees. The tile is
 * judged by the same canPlaceCivic the browser uses for its preview, at the server's clock. Only a free tile gets a
 * certificate; a new certificate replaces the previous one of the same chain. It is bound to the caller (user id),
 * the map, the village, the chain and x/y, is valid for 15 minutes and is consumed by civic_open / civic_place in the
 * same transaction that stores the tile — the database also refuses a tile another village claimed meanwhile
 * (unique index), so two certificates for one tile can never both be redeemed.
 *
 * Not covered (accepted, as for every bought building): an ordinary building bought on that tile between certificate
 * and redemption — the purchase guard does not know geometry. The window is at most 15 minutes and both writes need
 * the same player or a neighbour aiming at the same tile.
 */
export async function certifyCivicPlace(id: string, realm: string, userId: string, chain: CivicChain, x: number, y: number): Promise<{ ok: true } | { ok: false; error: CivicPlaceError }> {
  const input = await loadEconomyInput(realm, { moves: true });
  const ids = input.seeds.map((s) => s.id);
  type Tree = { id: string; x: number; y: number };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabaseAdmin as any;
  const planted = ids.length ? await fetchPaged<Tree>("Plantings", (c) => { let q = db.from("plantings").select("id,x,y").in("seed_id", ids); if (c) q = q.gt("id", c.id); return q.order("id").limit(PAGE); }) : [];
  const seats = await sitzeDerKarte(realm);
  const { inRealm, asRealm } = await import("@/game/time");
  const { canPlaceCivic } = await import("@/game/civic-site");
  const { sitzTiles } = await import("@/game/sitz-ebene");
  // a Rittersitz blocks its four tiles like planted trees do
  const blocked = [...planted, ...seats.flatMap((r) => sitzTiles(r.x, r.y).map(([a, b]) => ({ x: a, y: b })))];
  const now = Date.now();
  // realm isolation (time.ts inRealm): one synchronous piece under the village's map; the wonder list and every other
  // terrain cache is forgotten whenever the map state switches (world.ts voidWorld)
  const judged = inRealm(asRealm(realm), () => {
    const seeds = economyWorldAt(input, now), seed = seeds.find((s) => s.id === id);
    return seed ? { error: canPlaceCivic(chain, x, y, seed, seeds, now, blocked) } : null;
  });
  if (!judged) throw new Error("Missing village");
  const { error } = judged;
  if (error) return { ok: false, error };
  const { error: we } = await db.from("civic_place_certs").upsert({ seed_id: id, chain, user_id: userId, realm, x, y, issued_at: new Date(now).toISOString() }, { onConflict: "seed_id,chain" });
  if (we) throw new Error("Placement certificate failed");
  return { ok: true };
}
