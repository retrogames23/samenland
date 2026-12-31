import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { CivicSiteRow } from "@/game/civic-site";
import { archivedRoad, economyWorldAt, type EconomyWorld, type RoadArchiveRow } from "@/game/economy-world";
import { residentTax } from "@/game/resident-tax";
import { platztauschSince } from "@/game/platztausch";
import { istGekoppelt } from "@/game/versorgung/kopplung";
import type { Seed } from "@/game/world";
import { inRealm, asRealm, type Realm } from "@/game/time";
import { planReceipts, type AnchorAudit, type BookedReceipt, type QuarantineReason, type WeddingClass, type WeddingReceiptRow } from "@/game/wedding-receipts";
import { weddingSwitchSince, type WeddingAnchor } from "@/game/weddings";
import { isSettlementPending } from "./settlement-pending";

/** The map a village row is derived under (realm isolation, time.ts inRealm). seeds.realm is NOT NULL in the database:
 *  a row without a realm, or with one this build does not know, is refused (asRealm throws) — never read as Europe. */
export const realmOf = (s: { realm?: string | null }): Realm => asRealm(s.realm);

const DAY = 86400000;
/** Days simulated per request; kept small so a full map stays inside the worker CPU budget. */
const BATCH = 7;
/** One bounded batch per request; old earnings remain handled by the legacy database function. */
/** Every simulation input of one realm, read with service rights; the caller supplies nothing. */
/** Rows per request; at or below the Data API cap, so a full page always means "ask again". */
export const PAGE = 1000;
type Page<T> = PromiseLike<{ data: T[] | null; error: { message?: string } | null }>;
/**
 * Keyset pagination: `page(after)` returns the rows strictly after the last row read (null = first page),
 * in a unique total order. Rows inserted meanwhile never shift pages already read. A short (or empty)
 * page ends the read; a page error or `data === null` aborts it — a partial result is never returned.
 */
export async function fetchPaged<T>(label: string, page: (after: T | null) => Page<T>, size = PAGE): Promise<T[]> {
  const out: T[] = [];
  for (let after: T | null = null; ;) {
    const { data, error } = await page(after);
    if (error) throw new Error(`${label} unavailable (after ${out.length} rows): ${error.message ?? "error"}`);
    if (data == null) throw new Error(`${label} unavailable (after ${out.length} rows): no data`);
    out.push(...data);
    if (data.length < size) return out;
    after = data[data.length - 1]!;
  }
}
type Chrono = { created_at: string; id: string };
/** Cursor filter for order (created_at, id); values quoted for PostgREST. */
export const afterChrono = (c: Chrono) => `created_at.gt."${c.created_at}",and(created_at.eq."${c.created_at}",id.gt."${c.id}")`;

/**
 * `moves: true` adds building_moves (Umsetzen). Only rank certification asks for them, so the certified rank
 * counts the same village the player sees; tax assessment never does (receipts stay as booked).
 */
export async function loadEconomyInput(realm: string, opts: { moves?: boolean } = {}): Promise<EconomyWorld> {
  // Migration 0189: the world revision is read BEFORE every other input and again after the last one. A road deletion
  // that commits in between changes it, and the inputs are read again — so one result never mixes two states. A booking
  // names the revision it was computed from; the database refuses it when a deletion has happened since (economy world
  // stale). `undefined` = a database before 0189 (no table): everything works as before it.
  // Fail closed: after WORLD_READS attempts that each saw a change, NOTHING is returned — the caller gets world_stale
  // and books, certifies or answers nothing from a state that may mix two worlds.
  for (let attempt = 0; attempt < WORLD_READS; attempt++) {
    const worldRev = await loadWorldRev();
    const input = await loadEconomyRows(realm, opts, worldRev !== undefined);
    if (worldRev === undefined) return input;
    const after = await loadWorldRev();
    if (sameRev(worldRev, after)) return { ...input, worldRev };
  }
  throw new WeddingSettlementError("world_stale", "Economy inputs kept changing while they were read");
}
/** Consistent reads of the economy inputs tried before the load fails with world_stale. */
export const WORLD_READS = 3;
const revKey = (rows: { seed_id: string; rev: number }[] | undefined) => (rows ?? []).map((r) => `${r.seed_id}:${r.rev}`).join(",");
const sameRev = (a: { seed_id: string; rev: number }[] | undefined, b: { seed_id: string; rev: number }[] | undefined) => revKey(a) === revKey(b);
/** PostgREST / PostgreSQL answers for "this table does not exist" — the only error that counts as "before migration 0189". */
const NO_TABLE = new Set(["42P01", "PGRST205"]);
/** DB village_world_rev in id order (a small table: one row per village that ever lost a road to a deletion). */
export async function loadWorldRev(): Promise<{ seed_id: string; rev: number }[] | undefined> {
  const out: { seed_id: string; rev: number }[] = [];
  for (let after: string | null = null; ; ) {
    let q = untyped.from("village_world_rev").select("seed_id, rev");
    if (after !== null) q = q.gt("seed_id", after);
    const { data, error } = await q.order("seed_id").limit(PAGE);
    if (error) {
      if (NO_TABLE.has(error.code)) return undefined;
      throw new Error("World revision unavailable");
    }
    if (!data) throw new Error("World revision unavailable");
    for (const r of data as { seed_id: string; rev: number }[]) out.push({ seed_id: r.seed_id, rev: Number(r.rev) });
    if (data.length < PAGE) return out;
    after = (data[data.length - 1] as { seed_id: string }).seed_id;
  }
}
/** DB road_archive in id order: finished roads to villages deleted since (the binding finish and the end of each). */
export async function loadRoadArchive(seed?: string): Promise<RoadArchiveRow[]> {
  const out: RoadArchiveRow[] = [];
  for (let after: number | null = null; ; ) {
    let q = untyped.from("road_archive").select("id, seed_id, done_at, ended_at");
    if (seed) q = q.eq("seed_id", seed);
    if (after !== null) q = q.gt("id", after);
    const { data, error } = await q.order("id").limit(PAGE);
    if (error) {
      if (NO_TABLE.has(error.code)) return [];
      throw new Error("Road archive unavailable");
    }
    if (!data) throw new Error("Road archive unavailable");
    for (const r of data as (RoadArchiveRow & { id: number })[]) out.push({ seed_id: r.seed_id, done_at: r.done_at, ended_at: r.ended_at });
    if (data.length < PAGE) return out;
    after = (data[data.length - 1] as { id: number }).id;
  }
}
/** The village's revision in this input (0 when it never lost a road), or undefined for a database before 0189. */
export const worldRevOf = (input: EconomyWorld, id: string): number | undefined =>
  input.worldRev ? (input.worldRev.find((r) => r.seed_id === id)?.rev ?? 0) : undefined;
async function loadEconomyRows(realm: string, opts: { moves?: boolean }, withArchive: boolean): Promise<EconomyWorld> {
  const db = supabaseAdmin;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  type Q = any;
  const chrono = (label: string, base: () => Q) => fetchPaged<Chrono>(label, (c) => { let q = base(); if (c) q = q.or(afterChrono(c)); return q.order("created_at").order("id").limit(PAGE); });
  const byId = (label: string, base: () => Q) => fetchPaged<{ id: string }>(label, (c) => { let q = base(); if (c) q = q.gt("id", c.id); return q.order("id").limit(PAGE); });
  const raw = await chrono("Seeds", () => db.from("seeds").select("*").eq("realm", realm)) as unknown as Seed[];
  const ids = raw.map(s => s.id);
  // Everything that only needs the village ids is asked at once: a purchase waits for this read (twice with a rank certificate), and
  // each further read in a row costs the player one more trip to the database (treasury-rounds.test.ts).
  const [purchases, blessings, charters, encounters, roads, votes, works, gifts, moves, civic, zuzug] = await Promise.all([
    chrono("Purchases", () => db.from("purchases").select("id,seed_id,item,created_at,x,y").in("seed_id", ids)),
    byId("Blessings", () => db.from("blessings").select("id,seed_id,created_at").in("seed_id", ids)),
    byId("Charters", () => db.from("charters").select("id,seed_id,path,created_at").in("seed_id", ids)),
    chrono("Encounters", () => db.from("encounters").select("*").in("seed_id", ids)),
    chrono("Roads", () => db.from("first_roads").select("id,seed_id,target_id,created_at").in("seed_id", ids)),
    byId("Twin votes", () => db.from("twin_votes").select("id,seed_id,partner_id,pact,created_at").in("seed_id", ids)),
    byId("Twin works", () => db.from("twin_works").select("id,seed_id,partner_id,work,cost,created_at").in("seed_id", ids)),
    byId("Gifts", () => db.from("gifts").select("id,from_seed,to_seed,kind,created_at").in("to_seed", ids)),
    opts.moves ? chrono("Moves", () => db.from("building_moves").select("id,seed_id,item,x,y,cost,created_at").in("seed_id", ids)) : undefined,
    loadCivicSites(realm),
    // FT4 E1: only a coupled map reads admissions (game/versorgung/kopplung.ts); if that fails, nothing is computed for it
    istGekoppelt(realm) ? import("./fortschreibung.server").then((m) => m.ladeZuzug(realm)) : {},
  ]);
  // a Steingrube bought without a tile (altered or old client) finds its place itself, never on a castle: only then are the castles read
  // (from the instant of the Platztausch on the joint building of two villages looks for its place as well: zwillingsplatz.ts)
  const offen = platztauschSince(realm) !== null || (purchases as unknown as { item: string; x: number | null; y: number | null }[]).some((p) => p.item === "steingrube" && (p.x == null || p.y == null));
  const sitze = offen ? await (await import("./sitz.server")).sitzeDerKarte(realm) : [];
  // the reserved places of joint buildings: only once the Platztausch has an instant (zwillingsplatz.ts)
  const zwillinge = platztauschSince(realm) !== null ? await (await import("./zwilling.server")).zwillingsplaetzeDerKarte(realm) : [];
  // read AFTER first_roads: a deletion between the two reads then shows in both (the road gone, its archive row there)
  // or is caught by the revision; never a road that is missing from both
  const own = new Set(ids);
  const roadArchive = withArchive ? (await loadRoadArchive()).filter((r) => own.has(r.seed_id)) : [];
  return { seeds: raw, purchases, blessings, charters, encounters, roads, votes, works, gifts, ...(moves ? { moves } : {}), ...(civic.length ? { civic } : {}), ...(sitze.length ? { sitze } : {}), ...(zwillinge.length ? { zwillinge } : {}),
    ...(roadArchive.length ? { roadArchive } : {}), ...zuzug } as unknown as EconomyWorld;
}

/**
 * Gemeindebau tiles of a map (G0, migration 0180 civic_sites): read for tax, rank and placement alike, so the server
 * sees the same claimed tiles as the player. Before the migration is applied the table does not exist — only that one
 * answer counts as "no sites"; every other error fails the caller, never a silently different world.
 */
export async function loadCivicSites(realm: string): Promise<CivicSiteRow[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabaseAdmin as any;
  const out: CivicSiteRow[] = [];
  // keyset pages by village (a village has at most two rows): a full page ends on a whole village, the next starts there
  for (let after: string | null = null; ; ) {
    let q = db.from("civic_sites").select("seed_id,chain,x,y,created_at,stage,build_from,build_until").eq("realm", realm);
    if (after !== null) q = q.gte("seed_id", after);
    const { data, error } = await q.order("seed_id").order("chain").limit(PAGE);
    if (error) {
      if (error.code === "42P01" || error.code === "PGRST205") return [];
      throw new Error("Civic sites unavailable");
    }
    if (!data) throw new Error("Civic sites unavailable");
    const rows = data as CivicSiteRow[];
    if (rows.length < PAGE) { out.push(...rows); return out; }
    after = rows[rows.length - 1]!.seed_id;
    out.push(...rows.filter((r) => r.seed_id !== after));
  }
}

/** Settlement rank judged on the server from real citizens, homes and roads; stored briefly for the purchase guard. */
export async function certifyRank(id: string, realm: string) {
  // (inputs that kept changing while read fail with world_stale: no certificate is written from a mixed state)
  const input = await loadEconomyInput(realm, { moves: true });
  const { townRank, rankInput } = await import("@/game/rank");
  const { seaWays } = await import("@/game/world");
  const now = Date.now();
  // realm isolation (time.ts inRealm): every module is loaded first, then the village is derived in one synchronous piece
  const cert = inRealm(asRealm(realm), () => {
    const seeds = economyWorldAt(input, now), seed = seeds.find(s => s.id === id);
    return seed ? { rank: townRank(seed, seeds, now), citizens: rankInput(seed, seeds, now).citizens, ways: seaWays(seed, now) } : null;
  });
  if (!cert) throw new Error("Missing village");
  const { rank, citizens, ways } = cert;
  const { error } = await supabaseAdmin.from("rank_certificates").upsert({ seed_id: id, rank, citizens, ways, certified_at: new Date(now).toISOString() }, { onConflict: "seed_id" });
  if (error) throw new Error("Rank certificate failed");
  return { rank };
}

/**
 * Booked tax days from `first` on. Days are booked in ascending order, so normally they form one gap-free
 * run first..max: then only count and max are read. If the run has a hole (count ≠ span), every day is
 * read as before, so no day is ever skipped or booked twice.
 */
export async function bookedDays(id: string, first: number): Promise<{ has(d: number): boolean }> {
  const [top, n] = await Promise.all([
    supabaseAdmin.from("tax_receipts").select("day").eq("seed_id", id).gte("day", first).order("day", { ascending: false }).limit(1).maybeSingle(),
    supabaseAdmin.from("tax_receipts").select("day", { count: "exact", head: true }).eq("seed_id", id).gte("day", first),
  ]);
  if (top.error || n.error) throw new Error("Treasury read failed");
  const max = top.data?.day ?? first - 1, count = n.count ?? 0;
  if (count === max - first + 1) return { has: (d) => d >= first && d <= max };
  const all = await fetchPaged<{ day: number }>("Tax receipts", (c) => supabaseAdmin.from("tax_receipts").select("day").eq("seed_id", id).gte("day", c ? c.day + 1 : first).order("day").limit(PAGE));
  return new Set(all.map(r => r.day));
}

/** Rows per booking call; far below the Data API cap. Each call is one transaction (wedding_receipts_book). */
const RECEIPT_CHUNK = 500;
/** Paket A2: a village whose booked receipts cannot be continued reliably. Recorded once in wedding_quarantine
 *  (append-only, released only by hand with a note); while it is active nothing is booked for the village. */
export type WeddingQuarantine = {
  /** sql_divergent (migration 0189, wedding audit): a booked receipt differs from the SQL calendar (wedding_receipt_diff) */
  reason: QuarantineReason | "verify_failed" | "sql_divergent";
  indices: number[];
  /** detected_at of the stored record (null when not recorded: dry run or the record failed) */
  since: string | null;
  recorded: boolean;
};
export type WeddingSettlement = {
  /** Paket A2 classification of the booked receipts (null: not read because of a switch mismatch or a quarantine) */
  kind: WeddingClass | null;
  /** the last booked unified-rule receipt the calendar continues from (null: no anchor yet) */
  anchor: WeddingAnchor | null;
  /** weddings known after this settlement: booked plus still to book */
  computed: number;
  booked: number;
  /** rows still to book (after the highest booked index) */
  missing: number;
  inserted: number;
  /** every divergent index; non-empty means stop */
  mismatches: number[];
  audit: AnchorAudit;
  quarantine: WeddingQuarantine | null;
  /** TypeScript and database disagree on the switch instant and the earlier one has passed */
  switchMismatch?: true;
  /** stored state re-read and checked after writing */
  verified: boolean;
  /** Paket B (O1): the completeness proof (wedding_settlement) was written together with this settlement */
  marked: boolean;
};
const NO_AUDIT: AnchorAudit = { missing: [], holes: [], changed: [], unexpected: [], unanchored: [], chain: [] };

const switchCache = new Map<string, { at: number; value: number }>();
/** Tests only: forget the cached database switch dates. */
export const resetWeddingSwitchCache = () => switchCache.clear();
/** DB wedding_switch_since(realm), cached for a minute per worker. Any error other than "function not there" fails. */
async function dbWeddingSwitch(realm: string): Promise<number> {
  const hit = switchCache.get(realm), now = Date.now();
  if (hit && now - hit.at < 60_000) return hit.value;
  const { data, error } = await supabaseAdmin.rpc("wedding_switch_since" as never, { _realm: realm } as never);
  // Before migration 0160 the database computes every wedding with the legacy rule: a switch at infinity.
  // Only PostgREST's "function not found" counts as that (PGRST202); every other error fails closed.
  const missingFn = !!error && ((error as { code?: string }).code === "PGRST202" || /Could not find the function/i.test(error.message ?? ""));
  if (error && !missingFn) throw new WeddingSettlementError("switch_unavailable", "Wedding switch unavailable");
  if (!missingFn && data == null) throw new WeddingSettlementError("switch_unavailable", "Wedding switch unavailable");
  const value = missingFn ? Infinity : Date.parse(data as unknown as string);
  if (Number.isNaN(value)) throw new WeddingSettlementError("switch_unavailable", "Wedding switch unavailable");
  switchCache.set(realm, { at: now, value });
  return value;
}

/**
 * The one switch check every path uses (treasury sync, wedding answer, settlement, sweep).
 * `mismatch`: TypeScript and database name different switch instants AND the earlier of the two has been reached —
 * from then on a wedding exists that one side computes with the new rule and the other with the old one. Before
 * that instant every wedding that can exist is older than both dates, both sides compute it with the legacy rule,
 * so nothing can be booked wrongly (this is also the state between publishing code and applying the migration).
 */
export type WeddingSwitchState = { ts: number; db: number; mismatch: boolean };
export async function weddingSwitchState(realm: string, now: number): Promise<WeddingSwitchState> {
  const ts = weddingSwitchSince(realm), db = await dbWeddingSwitch(realm);
  return { ts, db, mismatch: ts !== db && Math.min(ts, db) <= now };
}

/** receipt_divergence: found now and not recorded (dry run); quarantined: recorded in wedding_quarantine;
 *  booking_failed: the booking call failed for another reason (nothing half-written: each call is one transaction). */
export type WeddingProblem = "switch_mismatch" | "switch_unavailable" | "receipt_divergence" | "quarantined" | "booking_failed" | "world_stale";
/** The database's refusal of a booking computed from an outdated world (migration 0189, economy_world_check). */
export const WORLD_STALE = "economy world stale";
/** world_stale: a road deletion changed the village's world after the inputs were read — nothing was booked; read the
 *  inputs again and compute again (calculateTreasury does that once by itself). */
export const isWorldStale = (e: unknown): boolean => e instanceof WeddingSettlementError && e.reason === "world_stale";
export class WeddingSettlementError extends Error {
  constructor(readonly reason: WeddingProblem, message: string, readonly indices: number[] = []) {
    super(message);
    this.name = "WeddingSettlementError";
  }
}
/** The one verdict on a settlement, shared by every caller: null = in order, otherwise the reason to stop. */
export function weddingSettlementProblem(s: WeddingSettlement): WeddingSettlementError | null {
  if (s.switchMismatch) return new WeddingSettlementError("switch_mismatch", "Wedding switch differs between server and database");
  if (s.quarantine?.recorded) return new WeddingSettlementError("quarantined", "Wedding settlement quarantined", s.quarantine.indices);
  if (s.quarantine || s.mismatches.length) return new WeddingSettlementError("receipt_divergence", "Wedding receipts disagree with the calendar", s.mismatches);
  return null;
}
/** Fails closed for callers that must not continue (treasury sync before any write, wedding answer). */
export async function assertWeddingSwitch(realm: string, now: number) {
  const st = await weddingSwitchState(realm, now);
  if (st.mismatch) throw new WeddingSettlementError("switch_mismatch", "Wedding switch differs between server and database");
  return st;
}

/** Every stored receipt of a village with all compared fields and its anchor (index order, paged). */
export async function bookedReceipts(seedId: string): Promise<BookedReceipt[]> {
  return fetchPaged<BookedReceipt>("Wedding receipts", (c) => {
    let q = supabaseAdmin.from("wedding_receipts").select("wedding_index, occurred_at, dowry, is_grand, is_town, version, next_at").eq("seed_id", seedId);
    if (c) q = q.gt("wedding_index", c.wedding_index);
    return q.order("wedding_index").limit(PAGE);
  });
}
// wedding_quarantine and the two functions of migration 0160 are not in the generated client types yet
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const untyped = supabaseAdmin as any;
/** The active quarantine of a village (released_at IS NULL), or null. A read error fails closed. */
export async function activeQuarantine(seedId: string): Promise<WeddingQuarantine | null> {
  const { data, error } = await untyped.from("wedding_quarantine").select("reason, indices, detected_at").eq("seed_id", seedId).is("released_at", null).maybeSingle();
  if (error) throw new WeddingSettlementError("booking_failed", "Wedding quarantine unavailable");
  return data ? { reason: data.reason, indices: data.indices ?? [], since: data.detected_at ?? null, recorded: true } : null;
}
/** One line in the permanent integrity log (DB integrity_events, migration 0189; idempotent per kind, village and
 *  fingerprint). Never throws: when the log itself cannot be written, the console keeps the line. */
export async function logIntegrity(kind: "wedding_divergence" | "wedding_sql_divergence" | "quarantine_write_failed" | "audit_error" | "world_stale",
  seedId: string | null, fingerprint: string, details: Record<string, unknown>): Promise<boolean> {
  try {
    const { error } = await untyped.rpc("integrity_event", { _kind: kind, _seed: seedId, _fingerprint: fingerprint, _details: details });
    if (!error) return true;
    console.error("Integrity log not written", kind, seedId, fingerprint, error.message);
  } catch (e) {
    console.error("Integrity log not written", kind, seedId, fingerprint, e instanceof Error ? e.message : e);
  }
  return false;
}
/**
 * Records the quarantine (idempotent in the database: an active record is kept as it is). `rev` is the village's world
 * revision the finding was computed from (migration 0189): a finding from an outdated world is refused (world_stale,
 * thrown) and never recorded. A write that fails for another reason is tried once more; if it still fails the result
 * says `recorded: false` — every caller stops on that (weddingSettlementProblem: receipt_divergence), nothing is booked,
 * and the failure goes to the permanent integrity log.
 */
export async function recordQuarantine(seedId: string, rev: number | undefined, reason: WeddingQuarantine["reason"], indices: number[],
  details: Record<string, unknown>): Promise<WeddingQuarantine> {
  let message = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const { error } = rev === undefined
      ? await untyped.rpc("wedding_quarantine_set", { _seed: seedId, _reason: reason, _indices: indices, _details: details })
      : await untyped.rpc("wedding_quarantine_set_v2", { _seed: seedId, _reason: reason, _indices: indices, _details: details, _world_rev: rev });
    if (!error) {
      await logIntegrity(reason === "sql_divergent" ? "wedding_sql_divergence" : "wedding_divergence", seedId, `${reason}:${indices.join(",")}`, { reason, indices, ...details });
      return (await activeQuarantine(seedId)) ?? { reason, indices, since: null, recorded: false };
    }
    message = error.message ?? "error";
    if (message.includes(WORLD_STALE)) throw new WeddingSettlementError("world_stale", "Wedding finding from an outdated world");
  }
  console.error("Wedding quarantine not recorded", seedId, reason, message);
  await logIntegrity("quarantine_write_failed", seedId, `${reason}:${indices.join(",")}`, { reason, indices, message, ...details });
  return { reason, indices, since: null, recorded: false };
}
const auditDetails = (audit: AnchorAudit) => ({ holes: audit.holes, changed: audit.changed, unexpected: audit.unexpected, unanchored: audit.unanchored, chain: audit.chain });
/** DB wedding_receipt_diff (read-only): booked receipts against the SQL wedding calendar; no rows = agreement. */
export async function receiptDiff(seedId: string): Promise<unknown[]> {
  const { data, error } = await untyped.rpc("wedding_receipt_diff", { _seed: seedId });
  if (error || !Array.isArray(data)) throw new WeddingSettlementError("booking_failed", "Wedding receipt comparison unavailable");
  return data;
}
/** The resume cursors of the wedding audit per realm (DB wedding_audit_state, migration 0189). */
export async function auditCursor(): Promise<Map<string, { after: string | null; updated: number }>> {
  const { data, error } = await untyped.from("wedding_audit_state").select("realm, after_seed, updated_at");
  if (error || !data) throw new Error("Wedding audit state unavailable");
  return new Map((data as { realm: string; after_seed: string | null; updated_at: string }[]).map((r) => [r.realm, { after: r.after_seed, updated: Date.parse(r.updated_at) }]));
}
/** Moves the cursor only if it still stands where this run started (two runs at once never skip a village). */
export async function auditAdvance(realm: string, expect: string | null, next: string | null): Promise<boolean> {
  const { data, error } = await untyped.rpc("wedding_audit_advance", { _realm: realm, _expect: expect, _next: next });
  if (error) throw new Error("Wedding audit state not written");
  return data === true;
}
/** A run that could not check anything keeps the cursor but counts as this realm's latest attempt (realm rotation). */
export async function auditTouch(realm: string): Promise<void> {
  try { await untyped.rpc("wedding_audit_touch", { _realm: realm }); } catch { /* rotation only */ }
}
/** Villages whose audit failed and is repeated first by the next run (DB wedding_audit_retry, migration 0189). */
export async function auditRetries(): Promise<{ seed: string; realm: string; attempts: number; last: number }[]> {
  const { data, error } = await untyped.from("wedding_audit_retry").select("seed_id, realm, attempts, last_failed").order("seed_id").limit(PAGE);
  if (error || !data) throw new Error("Wedding audit retries unavailable");
  return (data as { seed_id: string; realm: string; attempts: number; last_failed: string }[]).map((r) => ({ seed: r.seed_id, realm: r.realm, attempts: r.attempts, last: Date.parse(r.last_failed) }));
}
/** Notes a failed check for the next run. false = it could not be noted (the run must then stop before this village). */
export async function auditRetrySet(seed: string, realm: string, message: string): Promise<boolean> {
  try {
    const { error } = await untyped.rpc("wedding_audit_retry_set", { _seed: seed, _realm: realm, _message: message });
    if (error) console.error("Wedding audit retry not noted", seed, error.message);
    return !error;
  } catch (e) { console.error("Wedding audit retry not noted", seed, e instanceof Error ? e.message : e); return false; }
}
/** A village checked successfully leaves the retry list. false = the entry could not be removed (it is checked again). */
export async function auditRetryClear(seed: string): Promise<boolean> {
  try {
    const { error } = await untyped.rpc("wedding_audit_retry_clear", { _seed: seed });
    return !error;
  } catch { return false; }
}
type BookOutcome = { ok: true; inserted: number; marked: boolean } | "conflict" | "quarantined";
/** One atomic booking call: receipt rows and their anchors (next_at) together or not at all. With `through` (Paket B)
 *  it is wedding_settle: the same booking plus the completeness proof up to `through`, in the same transaction. */
async function bookRows(seedId: string, rev: number | undefined, rows: WeddingReceiptRow[], through: number | null): Promise<BookOutcome> {
  const body = rows.map(({ seed_id: _s, ...r }) => r);
  // Migration 0189: with a world revision the booking goes through the checked calls (village lock, revision, then the
  // same booking as before); `rev === undefined` is a database before 0189.
  const { data, error } = rev === undefined
    ? through == null
      ? await untyped.rpc("wedding_receipts_book", { _seed: seedId, _rows: body })
      : await untyped.rpc("wedding_settle", { _seed: seedId, _rows: body, _through: new Date(through).toISOString() })
    : through == null
      ? await untyped.rpc("wedding_receipts_book_v2", { _seed: seedId, _rows: body, _world_rev: rev })
      : await untyped.rpc("wedding_settle_v2", { _seed: seedId, _rows: body, _through: new Date(through).toISOString(), _world_rev: rev });
  if (!error) return { ok: true, inserted: Number(data?.inserted ?? 0), marked: data?.marked === true };
  const m: string = error.message ?? "";
  if (m.includes(WORLD_STALE)) throw new WeddingSettlementError("world_stale", "Wedding settlement from an outdated world");
  if (m.includes("quarantined")) return "quarantined";
  // a concurrent settlement booked first: its rows differ or the chain moved on — re-read, never overwrite
  if (m.includes("wedding receipt conflict") || m.includes("anchor chain") || m.includes("index gap") || m.includes("duplicate key")) return "conflict";
  throw new WeddingSettlementError("booking_failed", "Wedding settlement failed");
}
/**
 * Paket A2 (Anker-Fortsetzung): books the village's weddings into wedding_receipts.
 *  - switch mismatch (weddingSwitchState): nothing is read or written.
 *  - an active quarantine: nothing is read or written; every caller stops (weddingSettlementProblem).
 *  - every booked receipt is read and checked (planReceipts): the stable legacy part field by field, the unified part
 *    as a chain (next_at of each receipt = instant of the next). A receipt that does not fit is never repaired:
 *    the village is quarantined (recorded only when applying) and nothing is written.
 *  - what is still to book continues from the anchor (the last booked unified-rule receipt) — or, before the first
 *    one, from the reference calendar. Booked weddings are never recomputed, so later purchases cannot move them.
 *  - booking goes through wedding_receipts_book: one transaction per call, per-village lock, identical repeats are
 *    no-ops, a differing row is refused. On a conflict (a parallel settlement was first) the receipts are re-read and
 *    planned again once; the winner's rows are kept as booked.
 *  - afterwards the stored state is read again and checked.
 * `apply: false` only reports (dry run).
 */
export async function settleWeddings(seed: Seed, now: number, opts: { apply?: boolean } = {}): Promise<WeddingSettlement> {
  const apply = opts.apply ?? true, rev = seed.worldRev;
  const empty = { kind: null, anchor: null, computed: 0, booked: 0, missing: 0, inserted: 0, audit: NO_AUDIT, verified: false, marked: false } as const;
  const sw = await weddingSwitchState(seed.realm ?? "", now);
  if (sw.mismatch) return { ...empty, mismatches: [], quarantine: null, switchMismatch: true };
  const held = await activeQuarantine(seed.id);
  if (held) return { ...empty, mismatches: held.indices, quarantine: held };
  // dates differ but neither has been reached: every row is older than both (filter kept as a second fence)
  const fence = Math.min(sw.ts, sw.db);
  const fenced = (rows: WeddingReceiptRow[]) => rows.filter((r) => sw.ts === sw.db || Date.parse(r.occurred_at) < fence);
  const before = await bookedReceipts(seed.id);
  // realm isolation (time.ts inRealm): the calendar reads the village's realm clock and terrain, and every call below
  // follows an await — each plan is derived under the village's own map, in one synchronous piece
  const planOf = (booked: BookedReceipt[]) => inRealm(realmOf(seed), () => planReceipts(seed, booked, now));
  let plan = planOf(before);
  const report = (booked: number, p: typeof plan, extra: Partial<WeddingSettlement> = {}): WeddingSettlement => {
    const rows = fenced(p.rows);
    return { kind: p.kind, anchor: p.anchor, computed: booked + rows.length, booked, missing: rows.length, inserted: 0, mismatches: p.quarantine?.indices ?? [],
      audit: { ...p.audit, missing: rows }, quarantine: null, verified: false, marked: false, ...extra };
  };
  const quarantine = async (booked: number, p: typeof plan, reason?: WeddingQuarantine["reason"]) => {
    const r = reason ?? p.quarantine!.reason, idx = p.quarantine!.indices;
    const q = apply ? await recordQuarantine(seed.id, rev, r, idx, auditDetails(p.audit)) : { reason: r, indices: idx, since: null, recorded: false };
    return report(booked, p, { quarantine: q });
  };
  if (plan.quarantine) return quarantine(before.length, plan);
  let rows = fenced(plan.rows);
  if (!apply) return report(before.length, plan);
  // Paket B (O1): the completeness proof is written with the last booking call — or alone when nothing is left to book.
  // Only when TypeScript and database agree on the switch (otherwise every possible wedding is older than both dates
  // and the database computes it itself).
  const through = sw.ts === sw.db ? now : null;
  if (!rows.length) {
    if (through == null) return report(before.length, plan);
    const o = await bookRows(seed.id, rev, [], through);
    if (o === "quarantined") { const q = await activeQuarantine(seed.id); return report(before.length, plan, { quarantine: q ?? { reason: "verify_failed", indices: [], since: null, recorded: false } }); }
    return report(before.length, plan, { marked: typeof o === "object" && o.marked });
  }
  const planned = rows.length, kind = plan.kind;
  let inserted = 0, marked = false;
  for (let attempt = 0; ; attempt++) {
    let outcome: BookOutcome = { ok: true, inserted: 0, marked: false };
    for (let i = 0; i < rows.length && typeof outcome === "object"; i += RECEIPT_CHUNK) {
      const last = i + RECEIPT_CHUNK >= rows.length;
      outcome = await bookRows(seed.id, rev, rows.slice(i, i + RECEIPT_CHUNK), last ? through : null);
      if (typeof outcome === "object") { inserted += outcome.inserted; marked = outcome.marked; } // rows this settlement stored (a parallel one may store others)
    }
    if (typeof outcome === "object") break;
    if (outcome === "quarantined") { const q = await activeQuarantine(seed.id); return report(before.length, plan, { quarantine: q ?? { reason: "verify_failed", indices: [], since: null, recorded: false } }); }
    if (attempt >= 1) throw new WeddingSettlementError("booking_failed", "Wedding settlement conflict");
    const now2 = await bookedReceipts(seed.id);
    plan = planOf(now2);
    if (plan.quarantine) return quarantine(now2.length, plan);
    rows = fenced(plan.rows);
    if (!rows.length) {
      // a parallel settlement booked everything: only the proof is left (idempotent)
      if (through != null) { const o = await bookRows(seed.id, rev, [], through); marked = typeof o === "object" && o.marked; }
      break;
    }
  }
  const after = await bookedReceipts(seed.id);
  const check = planOf(after);
  if (check.quarantine) return { ...(await quarantine(after.length, check, "verify_failed")), kind, inserted, verified: true };
  // `kind` is the classification found before booking, `anchor` the one after it; `missing` what this settlement found
  // to book (what is left afterwards is in audit.missing); `inserted` what its own booking calls stored
  return { ...report(after.length, check), kind, missing: planned, inserted, verified: true, marked };
}

/**
 * Paket B (O2): the one order every money or resource action of the trusted server follows —
 *   1. check the switch, 2. book the due weddings, 3. write the completeness proof (settleWeddings → wedding_settle),
 *   4. only then the money or resource action; 5. on a problem (switch mismatch, quarantine, divergence) the caller stops
 *   with a pending result and books nothing.
 * Before the switch the database computes every wedding itself, so nothing needs booking for the action.
 */
export async function settleBeforeSpend(seed: Seed, now: number): Promise<WeddingSettlementError | null> {
  const sw = await weddingSwitchState(seed.realm ?? "", now);
  if (sw.mismatch) return new WeddingSettlementError("switch_mismatch", "Wedding switch differs between server and database");
  if (now < Math.min(sw.ts, sw.db)) return null;
  const { moves: _moves, ...plain } = seed as Seed & { moves?: unknown };
  return weddingSettlementProblem(await settleWeddings(plain as Seed, now));
}
/**
 * settleBeforeSpend for a caller that has only the village id (Ratsbuch). Before the switch nothing is booked and the
 * realm is not loaded; from it the realm is loaded once, as in bookEncounter, and the weddings are settled first.
 */
export async function settleBeforeSpendById(id: string, now: number): Promise<WeddingSettlementError | null> {
  const { data: row, error } = await supabaseAdmin.from("seeds").select("realm").eq("id", id).maybeSingle();
  if (error || !row) throw new Error("Missing village");
  const realm = row.realm as string;
  const sw = await weddingSwitchState(realm, now);
  if (sw.mismatch) return new WeddingSettlementError("switch_mismatch", "Wedding switch differs between server and database");
  if (now < Math.min(sw.ts, sw.db)) return null;
  const input = await loadEconomyInput(realm);
  const seed = inRealm(asRealm(realm), () => economyWorldAt(input, now).find((s) => s.id === id));
  if (!seed) throw new Error("Missing village");
  return settleBeforeSpend(seed, now);
}
/** Kasse und Vollständigkeit aus einem Aufruf (DB village_balance_checked, 0162). */
export async function checkedBalance(id: string): Promise<{ balance: number; settled: boolean }> {
  const { data, error } = await untyped.rpc("village_balance_checked", { _seed: id });
  if (error || data == null || typeof data.balance !== "number") throw new Error("Balance unavailable");
  return { balance: data.balance, settled: data.settled === true };
}
/** Resource booking with an explicit result (DB resource_refresh_try, 0162); a failing call counts as not booked. */
export async function refreshResources(id: string): Promise<"current" | "booked" | "inactive" | "pending" | "failed"> {
  const { data, error } = await untyped.rpc("resource_refresh_try", { _seed: id, _today: new Date().toISOString().slice(0, 10) });
  if (error || typeof data !== "string") return "failed";
  return data as "current" | "booked" | "inactive" | "pending";
}

/**
 * The treasury sync. Migration 0189: every booking names the world revision its inputs were read with. When a road
 * deletion changed the village's world in between, the database refuses the booking (world_stale) and nothing is
 * written — the inputs are then read again and everything is computed again, once. A second refusal fails the sync
 * (the client simply syncs again a minute later).
 */
/** Answer of the sync. `fortschritt` only on a coupled map (FT4 E1): what became of its due village days. */
export type TreasuryAnswer = {
  seed: string; balance: number; daily: number; population: number; earned: number; active: boolean; settled: boolean; pending: boolean;
  receipts?: Record<number, number>; roadArchive: { at: number; until: number }[]; fortschritt?: { status: "fertig" | "weiter" | "fehler"; tage: number };
};
/** `ende` (FT4 E1, coupled maps only): no village day is begun after this instant (default: FRIST_MS from now). */
export async function calculateTreasury(id: string, realm: string, o: { ende?: number } = {}): Promise<TreasuryAnswer> {
  try { return await calculateTreasuryOnce(id, realm, o); }
  catch (e) {
    if (!isWorldStale(e)) throw e;
    await logIntegrity("world_stale", id, new Date().toISOString().slice(0, 10), { realm });
    return calculateTreasuryOnce(id, realm, o);
  }
}
/** Finished roads of the village to neighbours deleted since, as the client's own Seed.civicRoads entries. */
const ownArchive = (rows: RoadArchiveRow[] | undefined, id: string) => (rows ?? []).filter((r) => r.seed_id === id).map(archivedRoad);
/** Books the tax days: through tax_receipts_book (village lock, world revision, quarantine) from migration 0189 on, the
 *  former direct upsert before it. Booked days are never touched either way. */
/** Returns how many of the days the database deferred (assessed after its own clock: booked by the next sync). */
async function bookTaxDays(id: string, rev: number | undefined, rows: { seed_id: string; day: number; population: number; households: number; income: number; assessed_at: string; version: number }[]): Promise<number> {
  if (!rows.length) return 0;
  if (rev === undefined) {
    const { error } = await supabaseAdmin.from("tax_receipts").upsert(rows, { onConflict:"seed_id,day", ignoreDuplicates:true });
    if (error) throw new Error("Tax settlement failed");
    return 0;
  }
  const { data, error } = await untyped.rpc("tax_receipts_book", { _seed: id, _rows: rows.map(({ seed_id: _s, ...r }) => r), _world_rev: rev });
  if (!error) return Number(data?.deferred ?? 0);
  const m: string = error.message ?? "";
  if (m.includes(WORLD_STALE)) throw new WeddingSettlementError("world_stale", "Tax settlement from an outdated world");
  if (m.includes("quarantined")) throw new WeddingSettlementError("quarantined", "Wedding settlement quarantined");
  throw new Error("Tax settlement failed");
}
async function calculateTreasuryOnce(id: string, realm: string, o: { ende?: number }): Promise<TreasuryAnswer> {
  const now = Date.now();
  // Hochzeitspaket: fail closed before any read or write when server and database disagree on the wedding switch.
  await assertWeddingSwitch(realm, now);
  const cut = await supabaseAdmin.from("tax_cutover").select("at").eq("singleton", true).maybeSingle();
  if (cut.error) throw new Error("Treasury read failed");
  if (!cut.data) {
    const b = await checkedBalance(id);
    return { seed:id, balance:b.balance, daily:0, population:0, earned:0, active:false, settled:true, pending:!b.settled,
      roadArchive: (await loadRoadArchive(id)).map(archivedRoad) };
  }
  // one shared read of all simulation inputs (previously duplicated here)
  let input = await loadEconomyInput(realm);
  // Realm isolation (time.ts inRealm): the map is module state and this function awaits the database many times, while
  // other requests of the same isolate compute other maps. So the map is never "set once": every derivation below —
  // the village now, the tax days, today's tax — runs inside its own inRealm, synchronously, between two awaits.
  // Paket B (O2), steps 1–3: the weddings first — booked and proven complete (settleWeddings → wedding_settle) before any
  // resource or money booking reads the chest. Fail closed: a switch mismatch, a quarantine or a divergent receipt stops
  // the sync with an error instead of returning a balance computed under an unknown rule state (weddingSettlementProblem,
  // shared with the wedding answer, Nothilfe and the sweep). Calendar inputs are not touched by the resource booking
  // below (Gemeindebau, Kontor and Ankauf rows; O1 release review T15), so this input is the right one.
  {
    const atNow = inRealm(asRealm(realm), () => economyWorldAt(input, now).find(s => s.id === id));
    if (!atNow) throw new Error("Missing village");
    const problem = weddingSettlementProblem(await settleWeddings(atNow, now));
    if (problem) { console.error("Wedding settlement stopped", id, problem.reason, problem.indices); throw problem; }
  }
  // Step 4: the lazy material pull (Gemeindebauten P2, 0147) with an explicit result (0162). A completion marker
  // (spital1) it books must exist before taxed days after it are assessed, so the input is read again when it booked.
  const { resourcesSince } = await import("@/game/resources");
  let resources: Awaited<ReturnType<typeof refreshResources>> = "inactive";
  if (now >= resourcesSince(realm)) {
    resources = await refreshResources(id);
    if (resources === "booked") input = await loadEconomyInput(realm);
  }
  const target = input.seeds.find(s => s.id === id);
  if (!target) throw new Error("Missing village");
  const created = Date.parse(target.created_at), all = Math.max(0, Math.floor((now-created)/DAY));
  // FT4 E1 (docs/ft4-e1-hintergrundlauf.md): on a coupled map the tax of a supply day is booked only together with that day
  // (schreibeFort below). The loop here then ends before the first supply day; on every other map nothing changes.
  const fort = istGekoppelt(realm) ? await import("./fortschreibung.server") : null;
  const first = Math.max(1, Math.ceil((Date.parse(cut.data.at)-created)/DAY));
  const [stichtag, recorded] = await Promise.all([
    fort ? import("./versorgung.server").then((m) => m.versorgungStichtag(asRealm(realm))) : null,
    bookedDays(id, first),
  ]);
  // A village with booked supply days never goes back to uncoupled days, whatever the switch says (switched off, moved): its tax
  // waits with its supply and follows without a gap once the switch stands as before (docs/ft3-3-p3-kassenabgleich.md, section 5).
  const gebucht = input.gebuchtBis?.[id];
  if (gebucht !== undefined && stichtag === null) console.error("Versorgung: Schalter aus trotz gebuchter Tage, nichts gebucht", realm);
  const days = gebucht !== undefined ? Math.min(all, gebucht) : stichtag === null ? all : Math.min(all, (await import("@/game/versorgung/versorgungstag")).ersterTag(target, stichtag) - 1);
  const pending: number[] = [];
  for (let d=first; d<=days && pending.length<BATCH; d++) if (!recorded.has(d)) pending.push(d);
  const rows = inRealm(asRealm(realm), () => pending.map(d => {
    const at = created+d*DAY, seeds = economyWorldAt(input, at), seed = seeds.find(s => s.id===id);
    if (!seed) throw new Error("Missing historical village");
    const tax = residentTax(seed, seeds, at);
    return { seed_id:id, day:d, population:tax.population, households:tax.households, income:tax.income, assessed_at:new Date(at).toISOString(), version:1 };
  }));
  const deferred = await bookTaxDays(id, worldRevOf(input, id), rows);
  // a day the database deferred is not booked yet: the sync is not settled (the client simply syncs again)
  const taxed = deferred === 0 && (pending.length<BATCH || pending[pending.length-1]===days);
  const fortschritt = fort && stichtag !== null && target.user_id && taxed && resources !== "pending"
    ? await fort.schreibeFort({ id, input, stichtag, jetzt: now, ende: o.ende ?? now + fort.FRIST_MS }) : null;
  if (fortschritt) input = fortschritt.input;
  const daily = inRealm(asRealm(realm), () => {
    const currentSeeds = economyWorldAt(input, now), current = currentSeeds.find(s => s.id===id);
    return current ? residentTax(current, currentSeeds, now) : null;
  });
  // Kasse und Vollständigkeit in einem Aufruf: `pending` tells the client that the wedding settlement (or the resource
  // booking that waits for it) is still outstanding — never a lack of money.
  // The three closing reads follow every booking above and do not depend on each other: asked at once.
  const [{ balance, settled: weddingsSettled }, { data:confirmed, error:confirmationError }, rec] = await Promise.all([
    checkedBalance(id),
    supabaseAdmin.rpc("village_receipt_total", {_seed:id}),
    // every stored receipt from the cutover on (paged by day), so the client never re-assesses a booked day
    fetchPaged<{ day: number; income: number }>("Tax receipts", (c) => supabaseAdmin.from("tax_receipts").select("day, income").eq("seed_id", id).gte("day", c ? c.day + 1 : first).order("day").limit(PAGE)),
  ]);
  if (confirmationError) throw new Error("Receipt verification failed");
  const completed = Number(confirmed ?? 0);
  // Coupled: days still to come leave the sync open like a tax backlog. A failed day does not: the chest is right as far as
  // it is booked, only later income is missing, and an error of the food supply must never lock an owner out of his chest.
  const settled = taxed && fortschritt?.status !== "weiter";
  const receipts: Record<number, number> = {};
  for (const r of rec) receipts[r.day] = r.income;
  const outstanding = !weddingsSettled || resources === "pending";
  // FT3-3 P3 (docs/ft3-3-p3-kassenabgleich.md): the food supply comes last — only after weddings and every due tax day are
  // booked — and stands in its own error boundary. Everything returned below is already decided; the outcome is ignored
  // on purpose. Without a switch date for the map this is one read of versorgung_since and nothing else.
  if (settled && !outstanding && !fort) {
    try { await (await import("./versorgung.server")).versorgungAbgleich({ id, input, jetzt: now }); }
    catch (e) { console.error("Versorgung nicht gebucht", "modul", id, e instanceof Error ? e.message : e); }
  }
  return { seed:id, balance, daily:daily?.income ?? 0, population:daily?.population ?? 0, earned:completed, active:!!cut.data, settled, receipts,
    ...(fortschritt ? { fortschritt: { status: fortschritt.status, tage: fortschritt.tage } } : {}),
    pending: outstanding,
    // migration 0189: the village's own archived roads (the client has no access to road_archive)
    roadArchive: ownArchive(input.roadArchive, id) };
}
/** Books one Zimmerleute-Nothilfe after recomputing the event on the server; the DB guard checks price, rank, money and once-only. */
export async function bookNothilfe(id: string, realm: string, userId: string, kind: "f" | "w", at: number) {
  // migration 0189: inputs that kept changing while read (world_stale) book nothing — pending, the client syncs and retries
  const input = await loadEconomyInput(realm, { moves: true }).catch((e: unknown) => { if (isWorldStale(e)) return null; throw e; });
  if (!input) return { ok: false as const, code: "pending" };
  const { townRank, rankInput } = await import("@/game/rank");
  const { activeRuins } = await import("@/game/disasters");
  const { nothilfeItem } = await import("@/game/nothilfe");
  const { seaWays } = await import("@/game/world");
  // realm isolation (time.ts inRealm): the village is derived here, the ruin and the rank after the wedding settlement
  // below — each in its own synchronous piece under the village's map, never across the await between them
  const now = Date.now(), seeds = inRealm(asRealm(realm), () => economyWorldAt(input, now)), seed = seeds.find(s => s.id === id);
  if (!seed) throw new Error("Missing village");
  const item = nothilfeItem(kind, at);
  if ((seed.bought ?? []).some(b => b.item === item)) return { ok: false as const, code: "already" };
  // Paket B (O2): weddings booked and proven complete before the money action (steps 1–3). If that cannot be reached
  // (quarantine, divergence, a failed call), the database still judges the price against the booked lower bound and
  // answers 'wedding settlement pending' when it does not cover it (step 5) — nothing is booked then.
  const settleProblem = await settleBeforeSpend(seed, now).catch((e: unknown) => e);
  if (settleProblem) console.error("Nothilfe: wedding settlement not complete", id, settleProblem instanceof Error ? settleProblem.message : settleProblem);
  const found = inRealm(asRealm(realm), () => {
    const ruin = activeRuins(seed, now, seeds).find(r => r.kind === kind && Math.floor(r.at) === at);
    return ruin ? { ruin, rank: townRank(seed, seeds, now), citizens: rankInput(seed, seeds, now).citizens, ways: seaWays(seed, now) } : null;
  });
  if (!found) return { ok: false as const, code: "noRuin" };
  const { ruin, rank, citizens, ways } = found;
  const { error: ce } = await supabaseAdmin.from("rank_certificates").upsert({ seed_id: id, rank, citizens, ways, certified_at: new Date(now).toISOString() }, { onConflict: "seed_id" });
  if (ce) throw new Error("Rank certificate failed");
  const { data, error } = await supabaseAdmin.from("purchases").insert({ seed_id: id, user_id: userId, item, x: null, y: null }).select("id, seed_id, item, cost, created_at, x, y").single();
  if (error || !data) {
    const m = error?.message ?? "";
    return { ok: false as const, code: isSettlementPending(m) ? "pending" : m.includes("not enough money") ? "poor" : m.includes("rank too low") ? "rank" : m.includes("already") || m.includes("duplicate") ? "already" : "fail" };
  }
  return { ok: true as const, row: data, left: ruin.left / 2 };
}
