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
  checked: number;
  clean: number;
  /** already quarantined before this run */
  held: number;
  /** skipped because the village's world changed during the run (a road deletion): checked again next round */
  deferred: number;
  findings: AuditFinding[];
  errors: { seed: string; message: string }[];
  halted: { reason: WeddingProblem } | null;
  /** resume cursor (last handled village id); null when the realm has been worked through */
  next: string | null;
};
export const AUDIT_LIMIT = 50, AUDIT_MAX = 200;

/** Pure driver (unit-tested): owned villages after the cursor, id order, at most `limit`; one village's error never
 *  stops the others. */
export async function runAudit(
  seeds: Seed[],
  check: (s: Seed) => Promise<AuditVillage>,
  opts: { realm: string; apply?: boolean; after?: string | null; limit?: number },
  now: number,
  onError: (seed: string, message: string) => Promise<void> = async () => {},
): Promise<AuditReport> {
  const limit = Math.max(1, Math.min(AUDIT_MAX, Math.floor(opts.limit ?? AUDIT_LIMIT)));
  const owned = seeds.filter((s) => !!s.user_id && (!opts.after || s.id > opts.after)).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const batch = owned.slice(0, limit);
  const out: AuditReport = { realm: opts.realm, apply: opts.apply === true, at: new Date(now).toISOString(), checked: 0, clean: 0, held: 0, deferred: 0,
    findings: [], errors: [], halted: null, next: null };
  let last: string | null = opts.after ?? null;
  for (const s of batch) {
    try {
      const r = await check(s);
      out.checked++;
      if (r.state === "clean") out.clean++;
      else if (r.state === "held") out.held++;
      else if (r.state === "deferred") out.deferred++;
      else out.findings.push({ seed: s.id, ...r.finding });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      out.errors.push({ seed: s.id, message });
      await onError(s.id, message);
    }
    last = s.id;
  }
  out.next = owned.length > batch.length ? last : null;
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
  const plan = planReceipts(seed, booked, now);
  if (plan.quarantine) {
    const a = plan.audit;
    return record("typescript", plan.quarantine.reason, anchorDivergent(a), { holes: a.holes, changed: a.changed, unexpected: a.unexpected, unanchored: a.unanchored, chain: a.chain });
  }
  // receipt_at IS NULL = a wedding without a receipt yet (to be booked by a settlement, never by this check)
  const diff = (await receiptDiff(seed.id) as DiffRow[]).filter((d) => d.receipt_at !== null);
  if (diff.length) return record("sql", "sql_divergent", diff.map((d) => d.idx), { sql: diff });
  return { state: "clean" };
}

/** The trusted run: one realm (given, or the one whose check is the longest ago), one batch, cursor from the database. */
export async function auditWeddings(opts: AuditOptions = {}): Promise<AuditReport> {
  const { loadEconomyInput, weddingSwitchState, logIntegrity, auditCursor, auditAdvance } = await import("./treasury.server");
  const { economyWorldAt } = await import("@/game/economy-world");
  const { setRealm, REALMS } = await import("@/game/time");
  const apply = opts.apply === true;
  const realms = [...(REALMS as string[]), "lab"];
  const state = await auditCursor();
  const realm = opts.realm ?? [...realms].sort((a, b) => (state.get(a)?.updated ?? 0) - (state.get(b)?.updated ?? 0))[0]!;
  if (!realms.includes(realm)) throw new Error("Unknown realm");
  const now = Date.now();
  // the stored cursor is used (and moved) only by the regular applying run; a dry run or an explicit `after` is manual
  const stored = opts.after === undefined && apply;
  const after = opts.after !== undefined ? opts.after : apply ? state.get(realm)?.after ?? null : null;
  const sw = await weddingSwitchState(realm, now);
  if (sw.mismatch) {
    return { realm, apply, at: new Date(now).toISOString(), checked: 0, clean: 0, held: 0, deferred: 0, findings: [], errors: [], halted: { reason: "switch_mismatch" }, next: after };
  }
  const input = await loadEconomyInput(realm);
  setRealm(realm as import("@/game/time").Realm);
  const seeds = economyWorldAt(input, now);
  const report = await runAudit(seeds, (s) => auditVillage(s, now, apply), { realm, apply, after, ...(opts.limit !== undefined ? { limit: opts.limit } : {}) }, now,
    async (seed, message) => { await logIntegrity("audit_error", seed, message.slice(0, 120), { realm, message }); });
  if (stored) await auditAdvance(realm, after, report.next);
  return report;
}
