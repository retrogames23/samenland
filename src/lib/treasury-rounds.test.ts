// How many trips to the database a paid click waits for. Requests that are open at the same time count as one round:
// every further round is one more network round trip between the click and the answer.
import { beforeEach, describe, expect, it, vi } from "vitest";

const V = "00000000-0000-4000-8000-000000000001";
const net = { rounds: 0, open: false, asked: [] as string[] };
/** Answers in the next macrotask, together with everything else asked until then. */
const trip = <T>(name: string, value: T) => {
  net.asked.push(name);
  if (!net.open) { net.open = true; net.rounds++; setTimeout(() => { net.open = false; }, 0); }
  return new Promise<T>((done) => setTimeout(() => done(value), 0));
};
const created = new Date(Date.now() - 12 * 3600e3).toISOString();
const ROWS: Record<string, object[]> = { seeds: [{ id: V, x: 500, y: 500, realm: "europe", name: "T", owner: "T", hue: 0, user_id: V, created_at: created }] };
const ONE: Record<string, object> = { tax_cutover: { at: "2026-10-31T00:00:00Z" } };
const RPC: Record<string, unknown> = {
  wedding_switch_since: "2100-01-04T00:00:00+00:00", zuzug_staende: [], versorgung_since: null, resource_refresh_try: "current", village_receipt_total: 0,
  village_balance_checked: { balance: 5, settled: true }, wedding_settle_v2: { inserted: 0, already: 0, marked: false },
};
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    rpc: (fn: string) => trip(fn, { data: RPC[fn] ?? null, error: null }),
    from: (table: string) => {
      const q: Record<string, unknown> = {};
      for (const k of ["select", "eq", "in", "is", "gt", "gte", "or", "order", "limit", "upsert"]) q[k] = () => q;
      q["maybeSingle"] = () => trip(table, { data: ONE[table] ?? null, error: null });
      q["then"] = (ok: (v: unknown) => void, no: (e: unknown) => void) => trip(table, { data: ROWS[table] ?? [], count: 0, error: null }).then(ok, no);
      return q;
    },
  },
}));

const { calculateTreasury, certifyRank, loadEconomyInput } = await import("./treasury.server");
// modules loaded on first use would otherwise split a round of the first test
await Promise.all([import("./fortschreibung.server"), import("./versorgung.server"), import("@/game/rank"), import("@/game/world"), import("@/game/resources")]);
beforeEach(() => { net.rounds = 0; net.asked = []; });

describe("database rounds a paid click waits for", () => {
  it("the map is read in five rounds, with or without relocations", async () => {
    // revision · villages · everything of the villages · road archive (after the roads) · revision again
    await loadEconomyInput("europe"); expect(net.rounds).toBe(5);
    net.rounds = 0; net.asked = [];
    await loadEconomyInput("europe", { moves: true }); expect(net.rounds).toBe(5);
    const at = (t: string) => net.asked.indexOf(t);
    expect(at("village_world_rev")).toBe(0); expect(net.asked.at(-1)).toBe("village_world_rev");
    expect(at("road_archive")).toBeGreaterThan(at("first_roads"));
  });
  it("the treasury sync asks its closing reads at once, after every booking", async () => {
    const r = await calculateTreasury(V, "europe");
    expect(r).toMatchObject({ balance: 5, settled: true, pending: false });
    expect(net.rounds).toBe(13);
    expect(net.asked.indexOf("village_balance_checked")).toBeGreaterThan(net.asked.indexOf("resource_refresh_try"));
  });
  it("the rank certificate needs the map and one write", async () => {
    await certifyRank(V, "europe"); expect(net.rounds).toBe(6);
  });
});
