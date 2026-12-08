// The map load of a guest (Game.tsx loadRealm without a signed-in user) against a throw-away PostgreSQL with the
// complete schema. BUILD_MAIL_TEST_PG=postgres://… ; own database. Never point this at a shared or production database.
//
// Every table the map load reads without asking for a signed-in user must be readable by anon — with exactly the
// columns the client names. A read that anon may not make rejects the whole load (fetch-all throws), so it must sit
// behind `meId ?` / `uid ?` or go through a helper that asks only for a signed-in player (readErrands).
// Background: docs/produktionsabweichungen.md (A6) — the repository schema gives anon no right on princely_errands.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildFullSchema, dropDatabase } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"]))
  throw new Error("BUILD_MAIL_TEST_PG missing: the guest map load test must run");
const d = BASE ? describe : describe.skip;

type Read = { table: string; cols: string; guarded: boolean };
/** The reads of loadRealm, from its start to the point where the claims are set: table, column list, and whether the line asks for a signed-in user first. */
function mapLoadReads(): { reads: Read[]; all: number } {
  const src = readFileSync(join(__dirname, "..", "components", "Game.tsx"), "utf8");
  const a = src.indexOf("const loadRealm = async (r: Realm) => {"),
    b = src.indexOf("setClaimsReady(true);", a);
  if (a < 0 || b < 0) throw new Error("loadRealm not found in Game.tsx");
  const block = src.slice(a, b),
    reads: Read[] = [];
  for (const line of block.split("\n"))
    for (const m of line.matchAll(/supabase\.from\("(\w+)"\)\.select\("([^"]*)"\)/g))
      reads.push({
        table: m[1]!,
        cols: m[2]!,
        guarded: /\b(meId|uid) \? /.test(line.slice(0, m.index)),
      });
  return { reads, all: (block.match(/supabase\s*\.from\(/g) ?? []).length };
}

d(
  "Kartenladen als Gast: jede ungeschützte Abfrage ist für anon lesbar (vollständiges Schema, echtes PostgreSQL)",
  () => {
    const name = `gast_${process.pid}_${Date.now()}`;
    let sql: postgres.Sql;
    beforeAll(async () => {
      await buildFullSchema(BASE!, name);
      const u = new globalThis.URL(BASE!);
      u.pathname = `/${name}`;
      sql = postgres(u.toString(), { max: 1, onnotice: () => {} });
    }, 600_000);
    afterAll(async () => {
      await sql?.end({ timeout: 5 }).catch(() => {});
      if (BASE) await dropDatabase(BASE, name);
    });

    /** The read as the data API makes it: the role of the request, the named columns, RLS in force. */
    const as = (role: "anon" | "authenticated", table: string, cols: string) =>
      sql
        .begin(async (tx) => {
          await tx.unsafe(`set local role ${role}`);
          if (role === "authenticated")
            await tx.unsafe("set local test.uid = 'aaaaaaaa-0000-4000-8000-000000000001'");
          await tx.unsafe(`select ${cols} from public.${table} limit 0`);
        })
        .then(
          () => "ok",
          (e: Error) => e.message,
        );

    const { reads, all } = mapLoadReads();
    const open = reads.filter((r) => !r.guarded),
      guarded = reads.filter((r) => r.guarded);

    it("G1 the scan sees every read of the map load", () => {
      expect(reads.length).toBe(all); // a read written in another form must be added to the scan
      expect(reads.length).toBeGreaterThanOrEqual(19);
      for (const t of [
        "seeds",
        "plantings",
        "purchases",
        "encounters",
        "first_roads",
        "gifts",
        "princely_tasks",
        "wonder_finds",
      ])
        expect(
          open.map((r) => r.table),
          t,
        ).toContain(t);
      // private rows are asked only for the own village
      expect(guarded.map((r) => r.table).sort()).toEqual([
        "letter_bodies",
        "market_sales",
        "quest_claims",
        "referrals",
        "village_visits",
      ]);
    });
    it("G2 a guest can make every read the map load makes without asking for a signed-in user", async () => {
      const failed: string[] = [];
      for (const r of open) {
        const e = await as("anon", r.table, r.cols);
        if (e !== "ok") failed.push(`${r.table} (${r.cols}): ${e}`);
      }
      expect(failed).toEqual([]);
    });
    it("G3 a signed-in player can make every read of the map load, the private ones included", async () => {
      const failed: string[] = [];
      for (const r of reads) {
        const e = await as("authenticated", r.table, r.cols);
        if (e !== "ok") failed.push(`${r.table} (${r.cols}): ${e}`);
      }
      expect(failed).toEqual([]);
    });
    it("G4 the Hofdienst rows are outside the guest's reads: anon has no right on princely_errands here, a signed-in player reads them", async () => {
      expect(reads.map((r) => r.table)).not.toContain("princely_errands");
      expect(await as("anon", "princely_errands", "id, task_id, errand")).toMatch(
        /permission denied for table princely_errands/,
      );
      expect(await as("authenticated", "princely_errands", "id, task_id, errand")).toBe("ok");
    });
    it("G5 the private reads a guest skips would fail for anon — the guard is what keeps the load whole", async () => {
      const denied: string[] = [];
      for (const r of guarded)
        if ((await as("anon", r.table, r.cols)) !== "ok") denied.push(r.table);
      expect(denied.sort()).toEqual(["referrals", "village_visits"]);
    });
  },
);
