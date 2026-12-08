// Realm isolation in the Baumail run (/api/public/build-mail): one cron request handles villages of every map, one
// after another. Each village must be derived under its OWN map — building sites read the terrain (specialSites), the
// finish reads the builders' work hours on the village's realm clock (buildMailDoneAt) — inside one synchronous
// inRealm computation, and nothing of one village's map may be left for the next.
//
// The real route handler runs. Mocked: the database reads (fixed rows), the cron secret, the outbox (it only records
// the due entries) and the e-mail sender (never reached). No database, no e-mail.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Due } from "./build-mail-outbox";

const NOW = Date.parse("2026-12-06T12:00:00Z"), H = 3.6e6, D = 864e5;
const iso = (t: number) => new Date(t).toISOString();
type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({ rows: {} as Record<string, Record<string, unknown>[]>, due: [] as unknown[], calls: [] as { fn: string; seed: string; depth: number; tz: string; lab: boolean; biome: string; sites: string }[], mails: 0 }));

// database reads: fetch-all hands the query builder to these two; the builder only has to name its table
vi.mock("@/integrations/supabase/client.server", () => {
  const q = (table: string) => { const b: Record<string, unknown> = { table }; for (const k of ["select", "eq", "neq", "in", "order", "limit", "gt"]) b[k] = () => b; return b; };
  return { supabaseAdmin: { from: q, rpc: async () => ({ data: null, error: null }) } };
});
vi.mock("@/lib/fetch-all", () => ({
  allPages: async (q: () => { table: string }) => db.rows[q().table] ?? [],
  allIn: async (ids: string[], q: (c: string[]) => { table: string }) => db.rows[q(ids).table] ?? [],
}));
vi.mock("@/integrations/supabase/cron-auth", () => ({ authenticateCronRequest: async () => null }));
vi.mock("@/lib/build-mail-outbox", () => ({ rpcStore: () => ({}), runOutbox: async (_s: unknown, due: unknown[]) => { db.due.push(...due); return { enqueued: due.length, sent: 0, failed: 0 }; } }));
vi.mock("@/lib/email-templates/send-email", () => ({ sendTemplateEmail: async () => { db.mails++; return { sent: true }; } }));
// buildMailDue and buildMailDoneAt are recorded with the map state they ran under (they pass through unchanged). world.ts
// is not mocked (it sits in import cycles); what the handler's specialSites call derived is read back here instead: the
// same call inside the same computation returns the handler's result from the site cache — its tiles show the terrain.
vi.mock("@/game/build-mail", async (orig) => {
  const real = await orig<typeof import("@/game/build-mail")>(), time = await import("@/game/time"), biome = await import("@/game/biome"), world = await import("@/game/world");
  const note = (fn: string, s: Parameters<typeof real.buildMailDue>[0]) => db.calls.push({ fn, seed: s.id, depth: time.realmDepth(), tz: time.realmDepth() ? time.worldTz() : "-", lab: time.realmDepth() ? time.isLab() : false, biome: time.realmDepth() ? biome.biomeKey() : "-",
    sites: time.realmDepth() ? [...world.specialSites(s)].map(([k, v]) => `${k}:${v.kind}`).join(",") : "-" });
  return { ...real,
    buildMailDue: (...a: Parameters<typeof real.buildMailDue>) => { note("buildMailDue", a[0]); return real.buildMailDue(...a); },
    buildMailDoneAt: (...a: Parameters<typeof real.buildMailDoneAt>) => { note("buildMailDoneAt", a[0]); return real.buildMailDoneAt(...a); } };
});

/** Three villages with the same place, founding instant and purchases — on different maps: Europe, US-East (another
 *  island AND another clock) and Europe III (another island on the Europe clock). */
const VILLAGES = [
  { id: "00000000-0000-4000-8000-0000000000e1", user_id: "00000000-0000-4000-8000-0000000000a1", realm: "europe" },
  { id: "00000000-0000-4000-8000-0000000000e2", user_id: "00000000-0000-4000-8000-0000000000a2", realm: "us-east" },
  { id: "00000000-0000-4000-8000-0000000000e3", user_id: "00000000-0000-4000-8000-0000000000a3", realm: "europe-3" },
] as const;
const BOUGHT: [string, number][] = [["herbs", NOW - 40 * H], ["hunter", NOW - 33 * H], ["granary", NOW - 21 * H - 17 * 6e4]];
const seedRow = (v: (typeof VILLAGES)[number]): Row => ({ id: v.id, user_id: v.user_id, owner: "Test", name: `Ort ${v.realm}`, x: 525, y: 902, hue: 100, realm: v.realm, created_at: iso(NOW - 30 * D) });
const purchaseRows = (v: (typeof VILLAGES)[number]): Row[] => BOUGHT.map(([item, at], k) => ({ id: `${v.realm}-p${k}`, seed_id: v.id, item, created_at: iso(at), x: null, y: null }));
function fill(order: readonly (typeof VILLAGES)[number][]) {
  db.rows = {
    build_mail: order.map((v) => ({ user_id: v.user_id, lang: "de", created_at: iso(NOW - 20 * D) })),
    seeds: order.map(seedRow),
    purchases: order.flatMap(purchaseRows),
    charters: [],
  };
  db.due = []; db.calls = []; db.mails = 0;
}
const post = async () => {
  const { Route } = await import("@/routes/api/public/build-mail");
  type Handler = (ctx: { request: Request }) => Promise<Response>;
  const POST = (Route.options as unknown as { server: { handlers: { POST: Handler } } }).server.handlers.POST;
  return POST({ request: new Request("https://x/api/public/build-mail", { method: "POST" }) });
};
/**
 * Reference values, each derived ALONE: one operating-system process per map that computed nothing but this one village
 * under inRealm, with exactly the village rows of this test (the unwrapped specialSites / buildMailDue / buildMailDoneAt,
 * the handler's own steps; 2026-12-08, Node 22).
 * `done` = finish instant per purchase, `sites` = tile:kind of the building sites. Same place and same purchases on
 * every map — the finishes differ with the realm clock (builders rest at night), the sites with the island.
 */
const ALONE: Record<string, { done: Record<string, string>; sites: string }> = {
  europe: { done: { herbs: "2026-12-05T08:30:00.000Z", hunter: "2026-12-05T08:30:00.000Z", granary: "2026-12-05T18:13:00.000Z" }, sites: "924176:herbhut,923152:lodge,929291:granary" },
  "us-east": { done: { herbs: "2026-12-04T23:30:00.000Z", hunter: "2026-12-05T14:30:00.000Z", granary: "2026-12-05T18:13:00.000Z" }, sites: "921100:herbhut,923146:lodge,928267:granary" },
  "europe-3": { done: { herbs: "2026-12-05T08:30:00.000Z", hunter: "2026-12-05T08:30:00.000Z", granary: "2026-12-05T18:13:00.000Z" }, sites: "919050:herbhut,920072:lodge,920073:granary" },
};
const reference = (v: (typeof VILLAGES)[number]): { due: Due[]; sites: string } => ({
  due: purchaseRows(v).map((b) => ({ purchaseId: b["id"] as string, seedId: v.id, userId: v.user_id, item: b["item"] as string, doneAt: Date.parse(ALONE[v.realm]!.done[b["item"] as string]!) })),
  sites: ALONE[v.realm]!.sites,
});
/** The same derivation for one village in this test's module graph, with the unwrapped functions (cross-check of ALONE). */
async function direct(v: (typeof VILLAGES)[number]): Promise<{ due: Due[]; sites: string }> {
  const time = await import("@/game/time"), world = await import("@/game/world");
  const bm = await vi.importActual<typeof import("@/game/build-mail")>("@/game/build-mail");
  const rows = purchaseRows(v), s = { ...seedRow(v), bought: rows.map((b) => ({ item: b["item"], at: Date.parse(b["created_at"] as string), x: null, y: null })) } as never;
  return time.inRealm(v.realm, () => {
    const placed = new Set([...world.specialSites(s).values()].map((x) => x.at)), out: Due[] = [];
    for (const b of rows) { const at = Date.parse(b["created_at"] as string), item = b["item"] as string;
      if (bm.buildMailDue(s, item, at, placed, NOW, bm.enqueueWindow(NOW), NOW - 20 * D)) out.push({ purchaseId: b["id"] as string, seedId: v.id, userId: v.user_id, item, doneAt: bm.buildMailDoneAt(s, item, at, placed)! }); }
    return { due: out, sites: [...world.specialSites(s)].map(([k, x]) => `${k}:${x.kind}`).join(",") };
  });
}
const byVillage = (due: Due[], v: (typeof VILLAGES)[number]) => due.filter((d) => d.seedId === v.id);
const TZ = { europe: "Europe/Berlin", "us-east": "America/New_York", "europe-3": "Europe/Berlin" } as const;
const BIOME = { europe: "heartland", "us-east": "westwood", "europe-3": "marsh" } as const;

describe("Baumail run: every village under its own map", () => {
  beforeEach(() => { vi.spyOn(Date, "now").mockReturnValue(NOW); });
  afterEach(() => { vi.restoreAllMocks(); });

  it("the references differ between the maps (same place, same purchases) and match a direct derivation — in any order", async () => {
    const refs = VILLAGES.map(reference);
    for (const r of refs) expect(r.due).toHaveLength(BOUGHT.length);
    const finish = (r: { due: Due[] }) => r.due.map((d) => `${d.item}:${d.doneAt}`).join("|");
    expect(finish(refs[0]!)).not.toBe(finish(refs[1]!));                     // the builders' night rest follows each map's clock (Europe ≠ US-East)
    expect(new Set(refs.map((r) => r.sites)).size).toBe(VILLAGES.length);    // and the building sites follow each map's terrain
    for (const i of [0, 1, 2, 1, 0, 2, 2, 0]) expect(await direct(VILLAGES[i]!), VILLAGES[i]!.realm).toEqual(refs[i]);
  });

  for (const order of [[0, 1, 2], [2, 1, 0], [1, 0, 2]]) it(`villages in order ${order.map((i) => VILLAGES[i]!.realm).join(" → ")}: due entries equal the isolated references, every derivation inside its village's inRealm`, async () => {
    const refs = new Map<string, { due: Due[]; sites: string }>();
    for (const v of VILLAGES) refs.set(v.id, reference(v));
    fill(order.map((i) => VILLAGES[i]!));
    const time = await import("@/game/time"), world = await import("@/game/world");
    time.realmGuard.strict = true;                                           // any map state read outside a computation would throw
    let res: Response;
    try { res = await post(); } finally { time.realmGuard.strict = false; }
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ enqueued: db.due.length });
    expect(db.mails).toBe(0);
    // 1. the due entries: per village exactly the reference derived alone
    for (const v of VILLAGES) expect(byVillage(db.due as Due[], v), v.realm).toEqual(refs.get(v.id)!.due);
    // 2. each of the three derivations ran, for every village, inside a computation (depth 1) under that village's map
    const realmOf = new Map(VILLAGES.map((v) => [v.id as string, v.realm]));
    for (const fn of ["buildMailDue", "buildMailDoneAt"]) for (const v of VILLAGES) expect(db.calls.some((c) => c.fn === fn && c.seed === v.id), `${fn} ${v.realm}`).toBe(true);
    for (const c of db.calls) {
      const r = realmOf.get(c.seed)!;
      // … and the building sites the handler derived with specialSites in that computation are those of that map's terrain
      expect(c, `${c.fn} ${r}`).toMatchObject({ depth: 1, tz: TZ[r], lab: false, biome: BIOME[r], sites: refs.get(c.seed)!.sites });
    }
    // specialSites itself stands inside the handler's inRealm call (it reads terrain: under the strict guard armed above it
    // would have thrown outside one), together with the two other derivations
    const src = (await import("node:fs")).readFileSync(new URL("../routes/api/public/build-mail.ts", import.meta.url), "utf8");
    const at = src.indexOf("inRealm(asRealm(s0.realm)");
    let depth = 0, end = at + "inRealm".length;
    for (; end < src.length; end++) { const ch = src[end]; if (ch === "(") depth++; else if (ch === ")" && --depth === 0) break; }
    const call = src.slice(at, end + 1);
    for (const fn of ["specialSites(", "buildMailDue(", "buildMailDoneAt("]) { expect(call, fn).toContain(fn); expect(src.split(fn).length - 1, fn).toBe(1); }
    // 3. the villages were handled one after another, in the given order, never interleaved
    const seq = db.calls.map((c) => c.seed).filter((s, i, a) => i === 0 || a[i - 1] !== s);
    expect(seq).toEqual(order.map((i) => VILLAGES[i]!.id));
    // 4. nothing is left behind: no computation open, and outside the process shows its start state
    expect(time.realmDepth()).toBe(0);
    expect(time.worldTz()).toBe("Europe/Berlin");
    expect(time.isLab()).toBe(false);
    expect(world.terrain(304, 405)).toBe(time.inRealm("europe", () => world.terrain(304, 405)));
  });

  it("a village row with an unknown map stops the run before anything is enqueued (never derived as Europe)", async () => {
    fill([VILLAGES[0]]);
    db.rows["seeds"]![0]!["realm"] = "atlantis";
    await expect(post()).rejects.toThrow(/Unknown realm/);
    expect(db.due).toEqual([]);
    const time = await import("@/game/time");
    expect(time.realmDepth()).toBe(0);
  });
});
