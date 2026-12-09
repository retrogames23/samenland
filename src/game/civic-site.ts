/**
 * Gemeindebauten on the map (G0, Stephan 27.11.2026): the player picks the tile when opening the first stage of a
 * chain — a real, stored 1×1 claim (DB civic_sites, migration 0180), one tile per chain (Modell A: Spital and Waage
 * each grow on their own tile). No automatic placement, no overlay, no 2×2 fallback, existing houses are never displaced.
 *
 * The tile is checked on the trusted server with exactly this code (civic-place.server.ts → placement certificate →
 * civic_open redeems it in the same transaction). The world reads the claim through Seed.civic: specialSites adds it as a
 * site, structureAt shows the stage that stands or rises (world.ts civicView). Rules, prices and effects of the stages
 * are untouched (civic.ts): every effect keeps reading the completion marker.
 */
import { canPlaceSpecial, MAP, type CivicSite, type Seed } from "./world";
import { treeGuard } from "./relocate";
import { wonders } from "./wonders";
import { CIVIC_STAGES, type CivicStage } from "./civic";

export const CIVIC_CHAINS = ["spital", "waage"] as const;
export type CivicChain = (typeof CIVIC_CHAINS)[number];
export const isCivicChain = (c: string): c is CivicChain => (CIVIC_CHAINS as readonly string[]).includes(c);
export const civicChainOf = (stage: CivicStage): CivicChain => (stage.startsWith("spital") ? "spital" : "waage");
/** Stages of a chain in building order. */
export const civicStagesOf = (chain: CivicChain): CivicStage[] => CIVIC_STAGES.filter((s) => civicChainOf(s) === chain);
/** The first stage of its chain: opening it places the chain on the map. */
export const opensChain = (stage: CivicStage) => civicStagesOf(civicChainOf(stage))[0] === stage;
/** Minutes a placement certificate stays valid (DB civic_place_redeem uses the same span). */
export const CIVIC_CERT_MINUTES = 15;

export const civicSiteOf = (s: Pick<Seed, "civic">, chain: CivicChain): CivicSite | undefined => (s.civic ?? []).find((c) => c.chain === chain);

/** A natural wonder and the eight tiles around it stay free of Gemeindebauten (for now only for them). */
export function nearWonder(x: number, y: number): boolean {
  for (const w of wonders()) if (Math.abs(w.x - x) <= 1 && Math.abs(w.y - y) <= 1) return true;
  return false;
}

export type CivicPlaceError = "far" | "ground" | "taken" | "road" | "ring" | "shore" | "placed";
type Planted = { x: number; y: number }[] | Map<string, unknown>;
/**
 * May this village claim the tile for the chain? null = yes. The rules of every bought 1×1 building (canPlaceSpecial:
 * reach, buildable ground, no trade-road course, nothing standing but field, meadow or garden, one free ring to 2×2
 * ensembles), no planted tree (treeGuard), no natural wonder on or beside the tile, and one tile per chain ("placed").
 * Same function in the browser (preview) and on the server (certificate).
 */
export function canPlaceCivic(chain: CivicChain, x: number, y: number, s: Seed, seeds: Seed[], now: number, planted: Planted = []): CivicPlaceError | null {
  if (civicSiteOf(s, chain)) return "placed";
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= MAP || y >= MAP) return "ground";
  if (nearWonder(x, y)) return "taken";
  return treeGuard(canPlaceSpecial, planted)(chain, x, y, s, seeds, now) as CivicPlaceError | null;
}

/** Row of DB civic_sites as the client and the server read it. */
export type CivicSiteRow = { seed_id: string; chain: string; x: number; y: number; created_at: string; stage: string | null; build_from: string | null; build_until: string | null };
/** Seed.civic of one village from its rows, as of `at` (a claim made later is not there yet). */
export function civicSitesAt(rows: CivicSiteRow[], at = Infinity): CivicSite[] {
  return rows.filter((r) => isCivicChain(r.chain) && Date.parse(r.created_at) <= at)
    .map((r) => ({ chain: r.chain as CivicChain, x: r.x, y: r.y, at: Date.parse(r.created_at), stage: r.stage, from: r.build_from ? Date.parse(r.build_from) : null, until: r.build_until ? Date.parse(r.build_until) : null }))
    .sort((a, b) => a.at - b.at || a.chain.localeCompare(b.chain));
}
