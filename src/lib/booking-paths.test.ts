// Migration 0189, "alle Buchungspfade": a scan of the whole source tree. Wedding receipts, completeness proofs,
// quarantines and tax days are written in exactly one file, through exactly these calls, and every one of them is either
// the checked call (carrying the world revision it was computed from) or the legacy call reachable only for a database
// before the migration (`rev === undefined`). What the database itself refuses is tested against a real PostgreSQL in
// strassenarchiv-0189.pg.test.ts (B13, B14).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..", "..");
const SKIP = /(\.test\.tsx?|\.testkit\.ts|[\\/]integrations[\\/]supabase[\\/]types\.ts|routeTree\.gen\.ts)$/;
const files = (dir: string, out: string[] = []): string[] => {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) files(p, out);
    else if (/\.(ts|tsx|js|mjs)$/.test(name) && !SKIP.test(p)) out.push(p);
  }
  return out;
};
const sources = ["src", "scripts", "supabase"].flatMap((d) => { try { return files(join(ROOT, d)); } catch { return []; } })
  .map((p) => ({ path: relative(ROOT, p).replace(/\\/g, "/"), text: readFileSync(p, "utf8") }));
const hits = (re: RegExp) => sources.flatMap((s) => [...s.text.matchAll(re)].map((m) => ({ path: s.path, name: m[1]!, index: m.index!, text: s.text })));

const HOME = "src/lib/treasury.server.ts";
const CHECKED = ["wedding_receipts_book_v2", "wedding_settle_v2", "wedding_quarantine_set_v2", "tax_receipts_book"];
const LEGACY = ["wedding_receipts_book", "wedding_settle", "wedding_quarantine_set"];

describe("0189 every booking path carries the world revision", () => {
  it("the scan sees the code base", () => {
    expect(sources.length).toBeGreaterThan(200);
    expect(sources.some((s) => s.path === HOME)).toBe(true);
  });
  it("the booking calls exist once each, in one file", () => {
    const calls = hits(/\.rpc\(\s*["'`](wedding_receipts_book(?:_v2)?|wedding_settle(?:_v2)?|wedding_quarantine_set(?:_v2)?|tax_receipts_book)["'`]/g);
    expect([...new Set(calls.map((c) => c.path))]).toEqual([HOME]);
    expect(calls.map((c) => c.name).sort()).toEqual([...CHECKED, ...LEGACY].sort());
  });
  it("every checked call passes the revision; every legacy call sits in the branch for a database before the migration", () => {
    const calls = hits(/\.rpc\(\s*["'`](wedding_receipts_book(?:_v2)?|wedding_settle(?:_v2)?|wedding_quarantine_set(?:_v2)?|tax_receipts_book)["'`]/g);
    for (const c of calls) {
      const line = c.text.slice(c.index, c.text.indexOf("\n", c.index));
      const before = c.text.slice(Math.max(0, c.index - 500), c.index);
      if (CHECKED.includes(c.name)) expect(line, c.name).toMatch(/_world_rev: rev\b/);
      else {
        expect(line, c.name).not.toMatch(/_world_rev/);
        // the nearest condition above it is the "no revision = database before 0189" test
        const cond = before.lastIndexOf("rev === undefined");
        expect(cond, c.name).toBeGreaterThan(-1);
        expect(before.slice(cond), c.name).not.toMatch(/\n\}\n/);                       // still inside the same function
      }
    }
  });
  it("no direct write to the money tables — except the tax upsert of the legacy branch", () => {
    const writes = hits(/\.from\(\s*["'`](tax_receipts|wedding_receipts|wedding_settlement|wedding_quarantine)["'`]\s*\)\s*\.(?:insert|upsert|update|delete)\(/g);
    expect(writes.map((w) => `${w.path}:${w.name}`)).toEqual([`${HOME}:tax_receipts`]);
    const w = writes[0]!, before = w.text.slice(Math.max(0, w.index - 200), w.index);
    expect(before).toMatch(/if \(rev === undefined\) \{\s*const \{ error \} = await supabaseAdmin$/);
  });
  it("the revision handed to a booking always comes from the loaded world of the same computation", () => {
    const home = sources.find((s) => s.path === HOME)!.text, audit = sources.find((s) => s.path === "src/lib/wedding-audit.server.ts")!.text;
    // wedding bookings: settleWeddings takes it from the seed the calendar was computed from
    expect(home).toMatch(/\brev = seed\.worldRev;/);
    const book = [...home.matchAll(/await bookRows\(([^)]*)\)/g)].map((m) => m[1]!.split(",").slice(0, 2).join(",").trim());
    expect(book.length).toBe(3);
    expect(new Set(book)).toEqual(new Set(["seed.id, rev"]));
    expect([...home.matchAll(/await recordQuarantine\(([^)]*)\)/g)].map((m) => m[1]!.split(",").slice(0, 2).join(",").trim())).toEqual(["seed.id, rev"]);
    expect([...audit.matchAll(/await recordQuarantine\(([^)]*)\)/g)].map((m) => m[1]!.split(",").slice(0, 2).join(",").trim())).toEqual(["seed.id, seed.worldRev"]);
    // tax days: from the input the days were assessed from
    expect([...home.matchAll(/await bookTaxDays\(([^)]*\))/g)].map((m) => m[1])).toEqual(["id, worldRevOf(input, id)"]);
    // the loader never hands out a world it could not confirm
    expect(home).toMatch(/throw new WeddingSettlementError\("world_stale", "Economy inputs kept changing while they were read"\);/);
    expect(home).not.toMatch(/attempt >= 2\) return/);
  });
});
