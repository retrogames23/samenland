/**
 * Hochzeitsintegrität (migration 0189): the regular, read-mostly check of EVERY owned village's booked wedding receipts —
 * independent of whether its owner ever opens the game (a divergence used to be noticed only by the owner's own
 * treasury sync or by the manual sweep).
 *
 * Per village, in this order:
 *   1. an active quarantine: already held, nothing to do;
 *   2. the booked receipts against the TypeScript calendar (planReceipts — the same full comparison as every
 *      settlement: field by field for the stable legacy part, the anchor chain for the unified part);
 *   3. the booked receipts against the SQL calendar (DB wedding_receipt_diff): a receipt the database computes
 *      differently, or does not know, is a divergence even when TypeScript confirms it (reason sql_divergent).
 * A finding quarantines the village (with `apply`; recorded through the checked call, so a finding computed from an
 * outdated world is refused) and goes to the permanent integrity log. A quarantine blocks the village's further
 * settlement (receipts, tax days, completeness) exactly as before.
 *
 * What it never does: book a receipt, a dowry or a tax day, repair or rewrite a receipt, release a quarantine. Running
 * it again changes nothing (a quarantined village is skipped, a log line is counted, not repeated).
 * One realm and one bounded batch per call; the resume cursor is kept in the database (wedding_audit_state), so a
 * scheduled call needs no arguments and works through every village over time, however many there are.
 *
 * A village counts as handled only when its check SUCCEEDED (clean, already held, or a finding whose quarantine stands).
 * Everything else — an error, a world that changed under the check, a quarantine that could not be written — is noted
 * in the database (wedding_audit_retry) and checked again FIRST by every following run until it succeeds; the cursor
 * may pass such a village only because it is noted. If even the note cannot be written, the run stops in front of
 * that village and the cursor stays there. Successfully checked villages are not repeated before the next round.
 * Two runs at once: the cursor moves only if it still stands where the run started (compare-and-set), so the slower
 * run moves nothing; the retry list is shared, a village it names is never lost.
 */
import type { Seed } from "@/game/world";
import { planReceipts, anchorDivergent, type QuarantineReason } from "@/game/wedding-receipts";
import type { WeddingProblem } from "./treasury.server";

export type AuditOptions = { realm?: string | null; apply?: boolean; after?: string | null; limit?: number };
export type AuditFinding = {
  seed: string;
  source: "typescript" | "sql";
  reason: QuarantineReason | "sql_divergent";
  indices: number[];
  /** true: the quarantine stands in the database; false: dry run, or the record could not be written (logged) */
  recorded: boolean;
};
export type AuditVillage =
  | { state: "clean" }
  | { state: "held"; reason: string }
  | { state: "finding"; finding: Omit<AuditFinding, "seed"> }
  | { state: "deferred" };
export type AuditReport = {
  realm: string;
  apply: boolean;
  at: string;
  /** villages whose check succeeded (clean + held + findings that are recorded, or reported in a dry run) */
  checked: number;
  clean: number;
  /** already quarantined before this run */
  held: number;
  /** not checked because the village's world changed during the run (a road deletion): repeated by the next run */
  deferred: number;
  findings: AuditFinding[];
  errors: { seed: string; message: string }[];
  /** villages of the retry list that were checked again in this run (successful or not) */
  retried: string[];
  /** villages whose check did not succeed and that the next run checks first (noted in the database when applying) */
  pending: string[];
  halted: { reason: WeddingProblem | "retry_unrecorded"; seed?: string } | null;
  /** resume cursor (last handled village id); null when the realm has been worked through */
  next: string | null;
};
export const AUDIT_LIMIT = 50, AUDIT_MAX = 200;
export type AuditHooks = {
  /** called for a thrown error (logging) */
  onError?: (seed: string, message: string) => Promise<void>;
  /** notes a village for the next run; false = could not be noted. Absent (dry run): nothing is noted. */
  noteRetry?: (seed: string, message: string) => Promise<boolean>;
  /** a noted village was checked successfully */
  clearRetry?: (seed: string) => Promise<boolean>;
};

/** Pure driver (unit-tested). First the noted villages (`retries`, at most half the batch, in the given order), then
 *  the owned villages after the cursor in id order. One village's error never stops the others — unless it cannot
 *  even be noted for the next run: then the run stops in front of it. */
export async function runAudit(
  seeds: Seed[],
  check: (s: Seed) => Promise<AuditVillage>,
  opts: { realm: string; apply?: boolean; after?: string | null; limit?: number; retries?: string[] },
  now: number,
  hooks: AuditHooks = {},
): Promise<AuditReport> {
  const limit = Math.max(1, Math.min(AUDIT_MAX, Math.floor(opts.limit ?? AUDIT_LIMIT)));
  const apply = opts.apply === true;
  const byId = (a: Seed, b: Seed) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const all = new Map(seeds.filter((s) => !!s.user_id).map((s) => [s.id, s]));
  const noted = new Set(opts.retries ?? []);
  const again = (opts.retries ?? []).map((id) => all.get(id)).filter((s): s is Seed => !!s).slice(0, Math.max(1, Math.ceil(limit / 2)));
  const out: AuditReport = { realm: opts.realm, apply, at: new Date(now).toISOString(), checked: 0, clean: 0, held: 0, deferred: 0,
    findings: [], errors: [], retried: [], pending: [], halted: null, next: opts.after ?? null };
  const done = new Set<string>();
  /** true = handled (successfully, or noted for the next run); false = the run must stop in front of this village */
  const one = async (s: Seed): Promise<boolean> => {
    let failed: string | null = null;
    try {
      const r = await check(s);
      if (r.state === "deferred") { out.deferred++; failed = "world changed during the check"; }
      else if (r.state === "finding" && apply && !r.finding.recorded) { out.findings.push({ seed: s.id, ...r.finding }); failed = "quarantine not recorded"; }
      else {
        out.checked++;
        if (r.state === "clean") out.clean++;
        else if (r.state === "held") out.held++;
        else out.findings.push({ seed: s.id, ...r.finding });
      }
    } catch (e) {
      failed = e instanceof Error ? e.message : String(e);
      out.errors.push({ seed: s.id, message: failed });
      await hooks.onError?.(s.id, failed).catch(() => {});
    }
    done.add(s.id);
    if (failed === null) {
      // an entry that cannot be removed only costs one more (successful) check next run
      if (noted.has(s.id)) await hooks.clearRetry?.(s.id).catch(() => false);
      return true;
    }
    out.pending.push(s.id);
    if (!hooks.noteRetry) return true;
    const ok = await hooks.noteRetry(s.id, failed).catch(() => false);
    if (!ok) out.halted = { reason: "retry_unrecorded", seed: s.id };
    return ok;
  };
  for (const s of again) {
    out.retried.push(s.id);
    // a noted village stays noted when its repetition fails and the note cannot be refreshed: go on
    if (!(await one(s)) && out.halted) out.halted = null;
  }
  const owned = [...all.values()].filter((s) => !opts.after || s.id > opts.after).sort(byId);
  const room = Math.max(1, limit - again.length);
  let last: string | null = opts.after ?? null, taken = 0, stopped = false;
  for (const s of owned) {
    if (taken >= room) break;
    // already handled as a repetition in this run: the cursor passes it (successful, or still noted)
    if (!done.has(s.id)) {
      taken++;
      if (!(await one(s))) { stopped = true; break; }
    }
    last = s.id;
  }
  // stopped in front of a village, or villages left for the next batch: resume after the last handled one
  const cursor = last;
  out.next = stopped || owned.some((s) => cursor === null || s.id > cursor) ? cursor : null;
  return out;
}

type DiffRow = { idx: number; receipt_at: string | null; sql_at: string | null; receipt_dowry: number | null; sql_dowry: number | null };

/** The check of one village (trusted server). `apply: false` only reports. */
export async function auditVillage(seed: Seed, now: number, apply: boolean): Promise<AuditVillage> {
  const { activeQuarantine, bookedReceipts, recordQuarantine, receiptDiff, isWorldStale } = await import("./treasury.server");
  const held = await activeQuarantine(seed.id);
  if (held) return { state: "held", reason: held.reason };
  const booked = await bookedReceipts(seed.id);
  if (!booked.length) return { state: "clean" };
  const record = async (source: "typescript" | "sql", reason: QuarantineReason | "sql_divergent", indices: number[], details: Record<string, unknown>): Promise<AuditVillage> => {
    if (!apply) return { state: "finding", finding: { source, reason, indices, recorded: false } };
    try {
      const q = await recordQuarantine(seed.id, seed.worldRev, reason, indices, { audit: true, ...details });
      return { state: "finding", finding: { source, reason, indices, recorded: q.recorded } };
    } catch (e) {
      if (isWorldStale(e)) return { state: "deferred" };
      throw e;
    }
  };
  const { inRealm } = await import("@/game/time");
  const { realmOf } = await import("./treasury.server");
  // realm isolation: planned under the village's own map, after the awaits above (time.ts inRealm)
  const plan = inRealm(realmOf(seed), () => planReceipts(seed, booked, now));
  if (plan.quarantine) {
    const a = plan.audit;
    return record("typescript", plan.quarantine.reason, anchorDivergent(a), { holes: a.holes, changed: a.changed, unexpected: a.unexpected, unanchored: a.unanchored, chain: a.chain });
  }
  // receipt_at IS NULL = a wedding without a receipt yet (to be booked by a settlement, never by this check)
  const diff = (await receiptDiff(seed.id) as DiffRow[]).filter((d) => d.receipt_at !== null);
  if (diff.length) return record("sql", "sql_divergent", diff.map((d) => d.idx), { sql: diff });
  return { state: "clean" };
}

/** The trusted run: one realm (given, or the one whose run is the longest ago), one batch, cursor and retry list from
 *  the database. Only the regular applying run (no explicit `after`) uses and changes cursor and retry list. */
export async function auditWeddings(opts: AuditOptions = {}): Promise<AuditReport> {
  const { loadEconomyInput, weddingSwitchState, logIntegrity, auditCursor, auditAdvance, auditTouch, auditRetries, auditRetrySet, auditRetryClear, isWorldStale } = await import("./treasury.server");
  const { economyWorldAt } = await import("@/game/economy-world");
  const { inRealm, REALMS } = await import("@/game/time");
  const apply = opts.apply === true;
  const realms = [...(REALMS as string[]), "lab"];
  const state = await auditCursor();
  const realm = opts.realm ?? [...realms].sort((a, b) => (state.get(a)?.updated ?? 0) - (state.get(b)?.updated ?? 0))[0]!;
  if (!realms.includes(realm)) throw new Error("Unknown realm");
  const now = Date.now();
  const stored = opts.after === undefined && apply;
  const after = opts.after !== undefined ? opts.after : apply ? state.get(realm)?.after ?? null : null;
  const halt = async (reason: WeddingProblem): Promise<AuditReport> => {
    if (stored) await auditTouch(realm);
    return { realm, apply, at: new Date(now).toISOString(), checked: 0, clean: 0, held: 0, deferred: 0, findings: [], errors: [], retried: [], pending: [], halted: { reason }, next: after };
  };
  const sw = await weddingSwitchState(realm, now);
  if (sw.mismatch) return halt("switch_mismatch");
  // oldest failure first, so a village that keeps failing cannot starve the others of the retry half
  const retries = stored ? (await auditRetries()).filter((r) => r.realm === realm).sort((a, b) => a.last - b.last).map((r) => r.seed) : [];
  let input: Awaited<ReturnType<typeof loadEconomyInput>>;
  try { input = await loadEconomyInput(realm); }
  catch (e) {
    // the inputs kept changing while they were read: nothing is judged from a mixed state, the cursor stays
    if (!isWorldStale(e)) throw e;
    await logIntegrity("world_stale", null, `audit:${realm}`, { realm, at: "audit load" });
    return halt("world_stale");
  }
  // realm isolation (time.ts inRealm): the run below awaits the database per village; the map is held only while the
  // villages are built here and while one village's calendar is planned (auditVillage)
  const seeds = inRealm(realm as import("@/game/time").Realm, () => economyWorldAt(input, now));
  // A noted village without an owner is not audited (as every ownerless village) and its note is KEPT: nothing of the
  // check history is deleted here. Should the village get an owner again, the next run repeats it first.
  const report = await runAudit(seeds, (s) => auditVillage(s, now, apply), { realm, apply, after, retries, ...(opts.limit !== undefined ? { limit: opts.limit } : {}) }, now, {
    onError: async (seed, message) => { await logIntegrity("audit_error", seed, message.slice(0, 120), { realm, message }); },
    ...(stored ? { noteRetry: (seed: string, message: string) => auditRetrySet(seed, realm, message), clearRetry: auditRetryClear } : {}),
  });
  // compare-and-set: a second run that started from the same cursor moves nothing
  if (stored) {
    // a run stopped in front of its first village moved nothing (and is no finished round)
    if (report.halted && report.next === after) await auditTouch(realm);
    else await auditAdvance(realm, after, report.next);
  }
  return report;
}
