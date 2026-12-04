// The wedding audit's driver (migration 0189) without a database: every owned village, bounded batches, a cursor, a
// retry list for every check that did not succeed, and two runs at once. The audit against a real database:
// strassenarchiv-0189.pg.test.ts (C1–C5, H1).
import { describe, expect, it } from "vitest";
import type { Seed } from "@/game/world";
import { AUDIT_LIMIT, AUDIT_MAX, runAudit, type AuditVillage } from "./wedding-audit.server";

const village = (id: string, owned = true): Seed => ({ id, name: id, owner: "o", x: 0, y: 0, hue: 0, created_at: "2026-10-01T00:00:00Z", ...(owned ? { user_id: "u" + id } : {}) });
const seeds = ["e", "a", "d", "b", "c"].map((id) => village(id));
const NOW = Date.UTC(2026, 11, 4);

describe("0189 wedding audit driver", () => {
  it("checks every owned village in id order, whatever its owner does; ownerless villages have no receipts and are skipped", async () => {
    const seen: string[] = [];
    const r = await runAudit([...seeds, village("z", false)], async (s) => { seen.push(s.id); return { state: "clean" }; }, { realm: "europe", apply: true }, NOW);
    expect(seen).toEqual(["a", "b", "c", "d", "e"]);
    expect(r).toMatchObject({ realm: "europe", apply: true, checked: 5, clean: 5, held: 0, deferred: 0, findings: [], errors: [], halted: null, next: null });
  });
  it("bounded batches with a resume cursor reach every village exactly once", async () => {
    const seen: string[] = [];
    let after: string | null = null, calls = 0;
    do {
      const r = await runAudit(seeds, async (s) => { seen.push(s.id); return { state: "clean" }; }, { realm: "europe", after, limit: 2 }, NOW);
      after = r.next; calls++;
    } while (after !== null);
    expect(seen).toEqual(["a", "b", "c", "d", "e"]);
    expect(calls).toBe(3);
  });
  it("only a successful check counts: an error, a changed world and an unrecorded quarantine are noted for the next run", async () => {
    const answers: Record<string, AuditVillage | Error> = {
      a: { state: "finding", finding: { source: "typescript", reason: "legacy_divergent", indices: [0], recorded: true } },
      b: new Error("receipts unavailable"),
      c: { state: "held", reason: "legacy_divergent" },
      d: { state: "deferred" },
      e: { state: "finding", finding: { source: "sql", reason: "sql_divergent", indices: [1, 2], recorded: false } },
    };
    const failed: string[] = [], noted: string[] = [];
    const r = await runAudit(seeds, async (s) => { const x = answers[s.id]!; if (x instanceof Error) throw x; return x; }, { realm: "europe", apply: true }, NOW,
      { onError: async (seed, message) => { failed.push(`${seed}:${message}`); }, noteRetry: async (seed, message) => { noted.push(`${seed}:${message}`); return true; } });
    expect(r.checked).toBe(2);
    expect([r.clean, r.held, r.deferred]).toEqual([0, 1, 1]);
    expect(r.findings).toEqual([
      { seed: "a", source: "typescript", reason: "legacy_divergent", indices: [0], recorded: true },
      { seed: "e", source: "sql", reason: "sql_divergent", indices: [1, 2], recorded: false },
    ]);
    expect(r.errors).toEqual([{ seed: "b", message: "receipts unavailable" }]);
    expect(failed).toEqual(["b:receipts unavailable"]);
    expect(noted).toEqual(["b:receipts unavailable", "d:world changed during the check", "e:quarantine not recorded"]);
    expect(r.pending).toEqual(["b", "d", "e"]);
    // every failure is noted, so the cursor may pass them: the realm is worked through
    expect([r.next, r.halted]).toEqual([null, null]);
  });
  it("a dry run reports a finding as checked and notes nothing", async () => {
    const r = await runAudit(seeds.slice(0, 1), async () => ({ state: "finding", finding: { source: "sql", reason: "sql_divergent", indices: [0], recorded: false } }), { realm: "europe" }, NOW);
    expect([r.checked, r.findings.length, r.pending]).toEqual([1, 1, []]);
  });

  // a tiny stand-in for wedding_audit_retry + wedding_audit_state
  const store = () => {
    const retry = new Map<string, number>();
    const st = { after: null as string | null, rounds: 0 };
    return {
      retry, st,
      hooks: (fail?: (seed: string) => boolean) => ({
        noteRetry: async (seed: string) => { if (fail?.(seed)) return false; retry.set(seed, (retry.get(seed) ?? 0) + 1); return true; },
        clearRetry: async (seed: string) => retry.delete(seed),
      }),
      advance: (expect_: string | null, next: string | null) => { if (st.after !== expect_) return false; st.after = next; if (next === null) st.rounds++; return true; },
    };
  };
  it("temporary error: the village is checked again FIRST by the next run, the others are not repeated", async () => {
    const db = store();
    let broken = true;
    const seen: string[] = [];
    const check = async (s: Seed): Promise<AuditVillage> => { seen.push(s.id); if (s.id === "b" && broken) throw new Error("timeout"); return { state: "clean" }; };
    const run = async () => {
      const after = db.st.after;
      const r = await runAudit(seeds, check, { realm: "europe", apply: true, after, limit: 2, retries: [...db.retry.keys()] }, NOW, db.hooks());
      db.advance(after, r.next);
      return r;
    };
    const r1 = await run();                       // a ok, b fails → noted, cursor b
    expect([r1.checked, r1.pending, r1.next, [...db.retry.keys()]]).toEqual([1, ["b"], "b", ["b"]]);
    const r2 = await run();                       // still broken: b again (first), then c
    expect([seen.slice(2), r2.retried, r2.pending, r2.next, db.retry.get("b")]).toEqual([["b", "c"], ["b"], ["b"], "c", 2]);
    broken = false;
    const r3 = await run();                       // b succeeds and leaves the list, then d
    expect([seen.slice(4), r3.retried, r3.pending, r3.next, [...db.retry.keys()]]).toEqual([["b", "d"], ["b"], [], "d", []]);
    const r4 = await run();                       // e; round finished
    expect([seen.slice(6), r4.retried, r4.next, db.st.rounds]).toEqual([["e"], [], null, 1]);
    // over the whole round: a, c, d, e exactly once; b until it succeeded
    expect(seen.filter((x) => x !== "b").sort()).toEqual(["a", "c", "d", "e"]);
    expect(seen.filter((x) => x === "b").length).toBe(3);
  });
  it("a failure that cannot even be noted stops the run in front of that village; the next run resumes exactly there", async () => {
    const db = store();
    const seen: string[] = [];
    let broken = true;
    const check = async (s: Seed): Promise<AuditVillage> => { seen.push(s.id); if (s.id === "c" && broken) throw new Error("down"); return { state: "clean" }; };
    const r1 = await runAudit(seeds, check, { realm: "europe", apply: true }, NOW, db.hooks((seed) => seed === "c"));
    expect([seen, r1.next, r1.halted, r1.checked]).toEqual([["a", "b", "c"], "b", { reason: "retry_unrecorded", seed: "c" }, 2]);
    broken = false;
    const r2 = await runAudit(seeds, check, { realm: "europe", apply: true, after: r1.next }, NOW, db.hooks());
    expect([seen.slice(3), r2.next, r2.halted]).toEqual([["c", "d", "e"], null, null]);
  });
  it("a village in the retry list that lies in the current batch is checked once, and the cursor passes it", async () => {
    const seen: string[] = [];
    const r = await runAudit(seeds, async (s) => { seen.push(s.id); return { state: "clean" }; }, { realm: "europe", apply: true, after: "a", limit: 4, retries: ["c", "gone"] }, NOW, {});
    expect([seen, r.retried, r.next]).toEqual([["c", "b", "d", "e"], ["c"], null]);
  });
  it("many noted villages never starve the cursor: at most half the batch is repetition", async () => {
    const seen: string[] = [];
    const r = await runAudit(seeds, async (s) => { seen.push(s.id); throw new Error("x"); }, { realm: "europe", apply: true, after: "c", limit: 2, retries: ["a", "b", "c"] }, NOW, { noteRetry: async () => true });
    expect([seen, r.next]).toEqual([["a", "d"], "d"]);
  });
  it("two runs at once: both check, only one moves the cursor, no village is skipped and a failure of either stays noted", async () => {
    const db = store();
    const seenA: string[] = [], seenB: string[] = [];
    const after = db.st.after;                    // both start from the same cursor
    const [ra, rb] = await Promise.all([
      runAudit(seeds, async (s) => { seenA.push(s.id); if (s.id === "b") throw new Error("only A fails"); return { state: "clean" }; }, { realm: "europe", apply: true, after, limit: 3 }, NOW, db.hooks()),
      runAudit(seeds, async (s) => { seenB.push(s.id); return { state: "clean" }; }, { realm: "europe", apply: true, after, limit: 2 }, NOW, db.hooks()),
    ]);
    expect([ra.next, rb.next]).toEqual(["c", "b"]);
    expect([db.advance(after, ra.next), db.advance(after, rb.next)]).toEqual([true, false]);
    expect(db.st.after).toBe("c");
    expect([...db.retry.keys()]).toEqual(["b"]);
    const seen: string[] = [];
    const r3 = await runAudit(seeds, async (s) => { seen.push(s.id); return { state: "clean" }; }, { realm: "europe", apply: true, after: db.st.after, retries: [...db.retry.keys()] }, NOW, db.hooks());
    expect([seen, r3.next, [...db.retry.keys()]]).toEqual([["b", "d", "e"], null, []]);
  });
  it("the batch size is bounded on both sides", async () => {
    const many = Array.from({ length: AUDIT_MAX + 30 }, (_, i) => village(String(i).padStart(4, "0")));
    const count = async (limit?: number) => (await runAudit(many, async () => ({ state: "clean" }), { realm: "europe", ...(limit !== undefined ? { limit } : {}) }, NOW)).checked;
    expect([await count(), await count(0), await count(-5), await count(10_000)]).toEqual([AUDIT_LIMIT, 1, 1, AUDIT_MAX]);
  });
});
