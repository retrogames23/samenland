// The wedding audit's driver (migration 0189) without a database: every owned village, bounded batches, a cursor, and a
// village that cannot be checked never stops the others. The audit against a real database:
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
  it("counts findings, held and deferred villages; a village that fails is reported and the others are still checked", async () => {
    const answers: Record<string, AuditVillage | Error> = {
      a: { state: "finding", finding: { source: "typescript", reason: "legacy_divergent", indices: [0], recorded: true } },
      b: new Error("receipts unavailable"),
      c: { state: "held", reason: "legacy_divergent" },
      d: { state: "deferred" },
      e: { state: "finding", finding: { source: "sql", reason: "sql_divergent", indices: [1, 2], recorded: false } },
    };
    const failed: string[] = [];
    const r = await runAudit(seeds, async (s) => { const x = answers[s.id]!; if (x instanceof Error) throw x; return x; }, { realm: "europe", apply: true }, NOW,
      async (seed, message) => { failed.push(`${seed}:${message}`); });
    expect(r.checked).toBe(4);
    expect([r.clean, r.held, r.deferred]).toEqual([0, 1, 1]);
    expect(r.findings).toEqual([
      { seed: "a", source: "typescript", reason: "legacy_divergent", indices: [0], recorded: true },
      { seed: "e", source: "sql", reason: "sql_divergent", indices: [1, 2], recorded: false },
    ]);
    expect(r.errors).toEqual([{ seed: "b", message: "receipts unavailable" }]);
    expect(failed).toEqual(["b:receipts unavailable"]);
    expect(r.next).toBeNull();
  });
  it("the batch size is bounded on both sides", async () => {
    const many = Array.from({ length: AUDIT_MAX + 30 }, (_, i) => village(String(i).padStart(4, "0")));
    const count = async (limit?: number) => (await runAudit(many, async () => ({ state: "clean" }), { realm: "europe", ...(limit !== undefined ? { limit } : {}) }, NOW)).checked;
    expect([await count(), await count(0), await count(-5), await count(10_000)]).toEqual([AUDIT_LIMIT, 1, 1, AUDIT_MAX]);
  });
});
