// Realm isolation, parts B (concurrency) and C (economy integrity) on the REAL server paths against a throw-away
// PostgreSQL with the complete schema (full-schema.testkit.ts). BUILD_MAIL_TEST_PG=postgres://… ; own database.
// Never point this at a shared or production database.
//
// The fault this guards (found 2026-12-07, Kranichfeld forensics): the active map is module state (time.ts), a server
// isolate serves every map, and its requests interleave at every await. The treasury sync set the map, awaited the
// database several times and derived the tax days afterwards — under whatever map another request had set meanwhile.
//
// How the interleaving is made deterministic (no timers, no chance): every database call of the server goes through the
// stand-in of pg-supabase.testkit.ts, which awaits `pg.before` first. While request A (a Europe village) runs, that hook
// runs a complete request B for a village of ANOTHER map — at every distinct database call of A, i.e. at each of A's
// awaits. Then A continues. A's booked money records must equal those of A running alone.
import postgres from "postgres";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { buildFullSchema, dropDatabase } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: realm isolation DB tests must run");
const d = BASE ? describe : describe.skip;

const pg = vi.hoisted(() => ({ sql: null as unknown as import("postgres").Sql, before: null as import("./pg-supabase.testkit").PgBefore | null }));
vi.mock("@/integrations/supabase/client.server", async () => (await import("./pg-supabase.testkit")).pgSupabase(pg));

const { loadEconomyInput, calculateTreasury, certifyRank, bookNothilfe, settleBeforeSpendById, resetWeddingSwitchCache } = await import("./treasury.server");
const { economyWorldAt } = await import("@/game/economy-world");
const { bookEncounter } = await import("./encounter.server");
const { bookMarket } = await import("./market.server");
const { certifyCivicPlace } = await import("./civic-place.server");
const { buildSitz } = await import("./sitz.server");
const { certifyFounding } = await import("./founding.server");
const { certifySite } = await import("./resources.server");
const { sweepWeddings } = await import("./wedding-sweep.server");
const { auditWeddings } = await import("./wedding-audit.server");
const { realmGuard, realmDepth, worldTz, inRealm } = await import("@/game/time");
const { activeRuins } = await import("@/game/disasters");
const { householdsOf } = await import("@/game/households");

const DB = "samenland_realm_isolation", D = 864e5, H = 3.6e6;
const iso = (t: number) => new Date(t).toISOString();
const url = (name: string) => { const u = new globalThis.URL(BASE!); u.pathname = `/${name}`; return u.toString(); };
let n = 0;
const uid = () => `00000000-0000-0000-0000-${(0x7ea100 + ++n).toString(16).padStart(12, "0")}`;
type V = { id: string; owner: string; realm: string; x: number; y: number; created: number };
/** The same five places on every map: a hub, three road neighbours, one neighbour's neighbour. */
const SPOTS: [number, number, number][] = [[525, 902, 30], [595, 901, 38], [527, 815, 34], [441, 830, 31], [461, 775, 40]];
const MAPS = ["europe", "us-east", "europe-3"] as const;

d("realm isolation on the trusted server (complete schema, real PostgreSQL)", () => {
  let sql: postgres.Sql;
  /** the frozen "now" of every server call: results of two runs are comparable row by row */
  let T0 = 0;
  const hub: Record<string, V> = {};
  /** a Europe village with a house being rebuilt after a fire at T0 (found in beforeAll), and that fire's instant */
  let burnt: V, fireAt = 0;

  /** Server calls run with the strict guard: any map state read outside inRealm throws (time.ts realmGuard). */
  const strictly = async <T,>(f: () => Promise<T>): Promise<T> => { const was = realmGuard.strict; realmGuard.strict = true; try { return await f(); } finally { realmGuard.strict = was; } };
  const wipe = (tables: string[]) => sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; for (const t of tables) await tx.unsafe(`delete from public.${t}`); });
  const snapshot = async (v: V) => ({
    tax: (await sql`select day, population, households, income, assessed_at from public.tax_receipts where seed_id = ${v.id} order by day`).map((r) => `${r["day"]}:${r["population"]}/${r["households"]}/${r["income"]}@${(r["assessed_at"] as Date).toISOString()}`),
    weddings: (await sql`select wedding_index, occurred_at, dowry from public.wedding_receipts where seed_id = ${v.id} order by wedding_index`).map((r) => `${r["wedding_index"]}:${(r["occurred_at"] as Date).toISOString()}:${r["dowry"]}`),
    rank: (await sql`select rank, citizens, ways from public.rank_certificates where seed_id = ${v.id}`).map((r) => `${r["rank"]}/${r["citizens"]}/${r["ways"]}`),
    site: (await sql`select way from public.village_sites where seed_id = ${v.id}`).map((r) => r["way"] as string),
    quarantine: (await sql`select reason from public.wedding_quarantine where seed_id = ${v.id}`).map((r) => r["reason"] as string),
  });
  /** One player's requests for his village — every trusted path that derives the village from its map. */
  const session = async (v: V) => {
    const treasury = await calculateTreasury(v.id, v.realm);
    const rank = await certifyRank(v.id, v.realm);
    const site = await certifySite(v.id);
    const market = await bookMarket(v.id, v.realm, v.owner);
    const encounter = await bookEncounter(v.id, v.realm, v.owner, "beggar", "give");
    const nothilfe = await bookNothilfe(v.id, v.realm, v.owner, "f", T0);
    const place = await certifyCivicPlace(v.id, v.realm, v.owner, "spital", v.x + 4, v.y + 3);
    // Rittersitz: the verdict on the own square needs the village of its own map; nothing is booked for a refused place
    const sitz = await buildSitz(v.owner, v.id, v.x + 4, v.y + 3);
    // AP3-14 (L1): founding certificate for a spot beside the village (the id is new on every call: only the verdict counts)
    const founding = await certifyFounding(v.realm, v.owner, v.x + 45, v.y);
    const spend = await settleBeforeSpendById(v.id, T0);
    // (booked rows carry their own id and database time: only what was decided is compared)
    const decided = (r: { ok: boolean; code?: string; row?: { reward?: number; event?: string; choice?: string; cost?: number } }) => (r.ok ? { ok: true, reward: r.row?.reward, event: r.row?.event, cost: r.row?.cost } : r);
    return { daily: treasury.daily, population: treasury.population, receipts: treasury.receipts, rank, site, market: decided(market), encounter: decided(encounter), nothilfe: nothilfe.ok ? { ok: true } : nothilfe, place, sitz, spend: spend?.reason ?? null, founding: founding.ok ? "ok" : founding.error };
  };

  beforeAll(async () => {
    await buildFullSchema(BASE!, DB);
    sql = postgres(url(DB), { max: 6, onnotice: () => {} });
    pg.sql = sql;
    T0 = Math.floor(Date.now() / 1000) * 1000;
    // the receipt taxation starts six days back (the migrations leave the cut-over at their own run time)
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx.unsafe("insert into public.tax_cutover (singleton, at) values (true, now() - interval '6 days') on conflict (singleton) do update set at = excluded.at");
    });
    for (const realm of MAPS) {
      const vs: V[] = [];
      for (const [x, y, age] of SPOTS) {
        const v: V = { id: uid(), owner: uid(), realm, x, y, created: T0 - age * D - 7 * H };
        vs.push(v);
        await sql.begin(async (tx) => {
          await tx`set local session_replication_role = replica`;
          await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${v.id}, ${v.owner}, 'Test', ${`Ort ${vs.length}`}, ${x}, ${y}, ${realm}, ${iso(v.created)})`;
        });
      }
      const h = vs[0]!; hub[realm] = h;
      await sql.begin(async (tx) => {
        await tx`set local session_replication_role = replica`;
        for (const [a, b, day] of [[0, 2, 0.1], [0, 1, 5], [0, 3, 14], [2, 4, 6]] as const)
          await tx`insert into public.first_roads (seed_id, target_id, user_id, created_at) values (${vs[a]!.id}, ${vs[b]!.id}, ${vs[a]!.owner}, ${iso(h.created + day * D)})`;
        for (const [item, day] of [["herbs", 0.01], ["fisher", 2], ["hunter", 3], ["granary", 10], ["library", 26]] as const)
          await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${h.id}, ${h.owner}, ${item}, 0, ${iso(h.created + day * D)})`;
        // knighted, story finished: the Rittersitz may be built, so buildSitz judges the tile
        await tx`insert into public.knighthoods (seed_id) values (${h.id})`;
        await tx`insert into public.story_state (seed_id, story, access, story_version, step, facts, events, rev, applied_actions, started_at, updated_at, done_at) values (${h.id}, 'ritter', 'knight', 1, 'end', '{}', '[]', 74, array[gen_random_uuid()], now(), now(), now())`;
      });
    }
    // A village whose fire calendar has a ruin under repair at T0. Fires are a pure calendar of village id and founding
    // instant (disasters.ts), so village id and founding instant are searched until the calendar has one — deterministic
    // for the T0 of this run. It stands far from the other test villages and has a neighbour with a finished road.
    // … on a spot where the Europe and the US-East island really differ for a village of that age (so a rank derived
    // under the wrong map would show), away from the other test villages — and where the fire struck a house: carpenters
    // are only for hire where one is being rebuilt. That is asked of the stored village, read the way the server reads it.
    const rowner = uid(), ITEMS = [["herbs", 0.01], ["hunter", 2], ["granary", 9]] as const;
    const draft = (id: string, x: number, y: number, c: number) => ({ id, x, y, realm: "europe", user_id: rowner, created_at: iso(c), bought: ITEMS.map(([item, day]) => ({ item, at: c + day * D })) }) as never;
    const differs = (x: number, y: number, c: number) => {
      const count = (realm: "europe" | "us-east") => inRealm(realm, () => { const v = draft("00000000-0000-0000-0000-000000000001", x, y, c); return householdsOf(v, [v], T0).length; });
      const eu = count("europe"); return eu > 30 && Math.abs(eu - count("us-east")) >= 8;
    };
    const spots: [number, number][] = [];
    for (let y = 150; y <= 900 && spots.length < 8; y += 75) for (let x = 150; x <= 900 && spots.length < 8; x += 75)
      if (!SPOTS.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < 140) && differs(x, y, T0 - 45 * D)) spots.push([x, y]);
    let found = false;
    for (let k = 0; k < 40 && !found; k++) {
      const rid = uid();
      for (let h = 35 * 24; h < 60 * 24 && !found; h += 6) for (const [x, y] of spots) {
        if (found) break;
        const created = T0 - h * H;
        const ruin = inRealm("europe", () => { const v = draft(rid, x, y, created); return activeRuins(v, T0).some((r) => r.kind === "f") ? activeRuins(v, T0, [v]).find((r) => r.kind === "f") : undefined; });
        if (!ruin || !differs(x, y, created)) continue;
        burnt = { id: rid, owner: rowner, realm: "europe", x, y, created }; fireAt = Math.floor(ruin.at);
        const mate: V = { id: uid(), owner: uid(), realm: "europe", x: x + 60, y: y + 10, created: created - 3 * D };
        await sql.begin(async (tx) => {
          await tx`set local session_replication_role = replica`;
          for (const v of [burnt, mate]) await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${v.id}, ${v.owner}, 'Test', 'Brandort', ${v.x}, ${v.y}, 'europe', ${iso(v.created)})`;
          await tx`insert into public.first_roads (seed_id, target_id, user_id, created_at) values (${burnt.id}, ${mate.id}, ${burnt.owner}, ${iso(created + 2 * H)})`;
          for (const [item, day] of ITEMS)
            await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${burnt.id}, ${burnt.owner}, ${item}, 0, ${iso(created + day * D)})`;
        });
        const input = await loadEconomyInput("europe", { moves: true });
        found = inRealm("europe", () => { const all = economyWorldAt(input, T0), v = all.find((q) => q.id === rid)!; return activeRuins(v, T0, all).some((r) => r.kind === "f" && Math.floor(r.at) === fireAt); });
        if (!found) await sql.begin(async (tx) => {
          await tx`set local session_replication_role = replica`;
          await tx`delete from public.purchases where seed_id = ${rid}`; await tx`delete from public.first_roads where seed_id = ${rid}`;
          await tx`delete from public.seeds where id in (${rid}, ${mate.id})`;
        });
      }
    }
    if (!found) throw new Error("no village with a house under repair found where the two maps differ");
    resetWeddingSwitchCache();
    vi.spyOn(Date, "now").mockReturnValue(T0);
  }, 300000);
  afterAll(async () => { vi.restoreAllMocks(); await sql?.end(); await dropDatabase(BASE!, DB); });
  afterEach(() => { pg.before = null; realmGuard.strict = false; });

  const BOOKED = ["tax_receipts", "wedding_receipts", "wedding_settlement", "wedding_quarantine", "rank_certificates", "village_sites", "civic_place_certs", "market_sales", "encounters"];
  /** What each hub's session books and answers when it runs alone in a clean database state. */
  const alone: Record<string, { answer: Awaited<ReturnType<typeof session>>; books: Awaited<ReturnType<typeof snapshot>> }> = {};

  it("B0 reference: each map's session alone — strict guard armed, so every server path names its map", async () => {
    for (const realm of MAPS) {
      await wipe(BOOKED);
      const answer = await strictly(() => session(hub[realm]!));
      alone[realm] = { answer, books: await snapshot(hub[realm]!) };
      expect(realmDepth()).toBe(0);
    }
    const eu = alone["europe"]!;
    expect(eu.books.tax.length).toBeGreaterThanOrEqual(5);        // the days since the cut-over
    expect(eu.answer.population).toBeGreaterThan(60);
    expect(eu.books.quarantine).toEqual([]);
    // the maps really differ here, otherwise the cases below prove nothing
    expect(alone["us-east"]!.books.tax).not.toEqual(eu.books.tax.map((t) => t.replace(/@.*/, "")));
    expect(JSON.stringify(alone["us-east"]!.answer)).not.toBe(JSON.stringify(eu.answer));
    // outside a computation the process is back in its start state, not in the last request's map
    expect(worldTz()).toBe("Europe/Berlin");
  }, 300000);

  for (const other of ["us-east", "europe-3"] as const) it(`B1 a ${other} request runs to completion at every await of the Europe session: the Europe books are those of the session alone`, async () => {
    await wipe(BOOKED);
    const seen = new Set<string>(); let inside = false, runs = 0;
    pg.before = async (op) => {
      const key = `${op.kind}:${op.name}`;
      if (inside || seen.has(key)) return;
      seen.add(key); inside = true;
      try { runs++; await session(hub[other]!); } finally { inside = false; }
    };
    const answer = await strictly(() => session(hub["europe"]!));
    pg.before = null;
    expect(runs).toBeGreaterThan(15);                              // B really ran at the awaits of A (one per distinct database call)
    expect(seen.has("rpc:resource_refresh_try")).toBe(true);       // … among them the ones between the old setRealm and the tax days
    expect(answer).toEqual(alone["europe"]!.answer);
    expect(await snapshot(hub["europe"]!)).toEqual(alone["europe"]!.books);
    // and the interleaved request itself: its own books are those of its session alone
    expect(await snapshot(hub[other]!)).toEqual(alone[other]!.books);
    expect(realmDepth()).toBe(0);
  }, 600000);

  it("B2 the reverse: Europe requests at every await of a US-East session", async () => {
    await wipe(BOOKED);
    const seen = new Set<string>(); let inside = false;
    pg.before = async (op) => { const key = `${op.kind}:${op.name}`; if (inside || seen.has(key)) return; seen.add(key); inside = true; try { await session(hub["europe"]!); } finally { inside = false; } };
    const answer = await strictly(() => session(hub["us-east"]!));
    pg.before = null;
    expect(answer).toEqual(alone["us-east"]!.answer);
    expect(await snapshot(hub["us-east"]!)).toEqual(alone["us-east"]!.books);
    expect(await snapshot(hub["europe"]!)).toEqual(alone["europe"]!.books);
  }, 600000);

  it("B3 truly parallel sessions of three maps (Promise.all): every map books what it books alone", async () => {
    await wipe(BOOKED);
    const answers = await strictly(() => Promise.all(MAPS.map((r) => session(hub[r]!))));
    MAPS.forEach((r, i) => expect(answers[i], r).toEqual(alone[r]!.answer));
    for (const r of MAPS) expect(await snapshot(hub[r]!), r).toEqual(alone[r]!.books);
  }, 600000);

  it("B4 Nothilfe with an active ruin — the whole branch: ruin found, weddings settled (awaits), ruin and rank derived afterwards, certificate written — with another map's requests at every await", async () => {
    const nothilfeRows = () => sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`delete from public.purchases where seed_id = ${burnt.id} and item like 'nothilfe-%'`; await tx`delete from public.rank_certificates where seed_id = ${burnt.id}`; });
    const state = async () => ({
      cert: (await sql`select rank, citizens, ways from public.rank_certificates where seed_id = ${burnt.id}`).map((r) => `${r["rank"]}/${r["citizens"]}/${r["ways"]}`),
      bought: (await sql`select item, cost from public.purchases where seed_id = ${burnt.id} and item like 'nothilfe-%'`).map((r) => `${r["item"]}:${r["cost"]}`),
    });
    // alone
    await wipe(BOOKED);
    await strictly(() => calculateTreasury(burnt.id, "europe"));           // the chest of the village (tax days since the cut-over)
    await nothilfeRows();
    const alone1 = await strictly(() => bookNothilfe(burnt.id, "europe", burnt.owner, "f", fireAt));
    const books1 = await state();
    // the branch really ran to its end: not refused for a missing ruin, a certificate written from real citizens, the help booked
    expect(alone1).toMatchObject({ ok: true });
    expect(books1.cert).toHaveLength(1);
    expect(Number(books1.cert[0]!.split("/")[1])).toBeGreaterThan(30);
    expect(books1.bought).toEqual([`nothilfe-f${fireAt}:80`]);
    // the same call with a US-East session at every await of it
    await nothilfeRows();
    const seen = new Set<string>(); let inside = false, runs = 0;
    pg.before = async (op) => { const key = `${op.kind}:${op.name}`; if (inside || seen.has(key)) return; seen.add(key); inside = true; try { runs++; await session(hub["us-east"]!); } finally { inside = false; } };
    // the wedding switch is read from the database again (not from the server's cache): that read is the await between
    // "village and ruin item derived" and "ruin and rank derived" — exactly where the old code kept a map set
    resetWeddingSwitchCache();
    const mixed = await strictly(() => bookNothilfe(burnt.id, "europe", burnt.owner, "f", fireAt));
    pg.before = null;
    expect(runs).toBeGreaterThan(5);
    expect(seen.has("rpc:wedding_switch_since")).toBe(true);               // B ran at that await
    expect(mixed.ok).toBe(true);
    expect(await state()).toEqual(books1);
    // a ruin of another instant, and a second help for the same ruin, end where they should
    expect(await strictly(() => bookNothilfe(burnt.id, "europe", burnt.owner, "f", fireAt + 1))).toEqual({ ok: false, code: "noRuin" });
    expect(await strictly(() => bookNothilfe(burnt.id, "europe", burnt.owner, "f", fireAt))).toEqual({ ok: false, code: "already" });
    // (the hubs of the session have no ruin: there the call ends at noRuin)
    expect(alone["europe"]!.answer.nothilfe).toEqual({ ok: false, code: "noRuin" });
  }, 600000);

  it("B5 an unknown or missing map is refused before anything is derived or booked — never read as Europe", async () => {
    await wipe(BOOKED);
    const h = hub["europe"]!;
    for (const bad of ["mars", "", "Europe"]) {
      await expect(calculateTreasury(h.id, bad), bad).rejects.toThrow();
      await expect(certifyRank(h.id, bad), bad).rejects.toThrow();
      await expect(bookEncounter(h.id, bad, h.owner, "beggar", "give"), bad).rejects.toThrow();
      await expect(bookMarket(h.id, bad, h.owner), bad).rejects.toThrow();
      await expect(bookNothilfe(h.id, bad, h.owner, "f", fireAt), bad).rejects.toThrow();
      await expect(certifyCivicPlace(h.id, bad, h.owner, "spital", h.x + 4, h.y + 3), bad).rejects.toThrow();
      await expect(certifyFounding(bad, h.owner, h.x + 45, h.y), bad).rejects.toThrow();
    }
    // a village row with a map this build does not know cannot even be stored: the database refuses it (seeds_realm_check,
    // and the column is NOT NULL) — so a trusted row always names a known map, and asRealm is the second fence behind it
    const odd = uid();
    const stored = await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${odd}, ${uid()}, 'Test', 'Fremd', 700, 120, 'atlantis', ${iso(T0 - 20 * D)})`; }).then(() => "stored", (e: Error) => e.message);
    expect(stored).toMatch(/seeds_realm_check/);
    // nothing was derived or booked for the village under a wrong name
    for (const t of ["tax_receipts", "rank_certificates", "wedding_receipts", "market_sales", "encounters"])
      expect((await sql.unsafe(`select count(*)::int c from public.${t} where seed_id = '${h.id}'`))[0]!["c"], t).toBe(0);
    expect(realmDepth()).toBe(0);
  }, 600000);

  it("C1 the batch runs (wedding sweep, wedding audit) of one map interleaved with sessions of another find nothing to quarantine", async () => {
    await wipe(BOOKED);
    for (const r of MAPS) await session(hub[r]!);
    const seen = new Set<string>(); let inside = false, runs = 0;
    pg.before = async (op) => { const key = `${op.kind}:${op.name}:${op.eq["seed_id"] ?? op.args["_seed"] ?? ""}`; if (inside || seen.has(key)) return; seen.add(key); inside = true; try { runs++; await calculateTreasury(hub["us-east"]!.id, "us-east"); await certifyRank(hub["europe-3"]!.id, "europe-3"); } finally { inside = false; } };
    const sweep = await strictly(() => sweepWeddings({ realm: "europe", apply: true, after: null }));
    const audit = await strictly(() => auditWeddings({ realm: "europe", apply: true, limit: 50 }));
    pg.before = null;
    expect(runs).toBeGreaterThan(10);
    expect(sweep.quarantined).toEqual([]); expect(sweep.halted ?? null).toBeNull(); expect(sweep.errors).toEqual([]);
    expect(audit.findings).toEqual([]); expect(audit.errors).toEqual([]);
    expect((await sql`select count(*)::int c from public.wedding_quarantine`)[0]!["c"]).toBe(0);
    for (const r of MAPS) expect((await snapshot(hub[r]!)).tax, r).toEqual(alone[r]!.books.tax);
  }, 600000);
});
