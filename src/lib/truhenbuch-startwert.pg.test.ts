// Truhenbuch ↔ database: the balance carried into CAP_ALL_SINCE (2026-11-12) of a village founded before it. From the tax cutover
// (2026-10-31) on the database counts the stored receipts there (village_capped_tax_fast), so the book must too; it used to assess
// those days again and carried the difference along for good. BUILD_MAIL_TEST_PG=postgres://…
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CAP_ALL_SINCE, chestBook, taxOnDay, treasury } from "@/game/economy";
import type { Seed } from "@/game/world";
import { buildFullSchema, dropDatabase } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: chest DB tests must run");
const d = BASE ? describe : describe.skip, D = 864e5, iso = (t: number) => new Date(t).toISOString();

d("Truhenbuch: Startwert vom 12.11.2026", () => {
  const DB = `truhenbuch_${process.pid}_${Date.now()}`; let sql: postgres.Sql;
  beforeAll(async () => { sql = postgres(await buildFullSchema(BASE!, DB), { max: 2, onnotice: () => {} }); }, 300000);
  afterAll(async () => { await sql?.end(); await dropDatabase(BASE!, DB); });

  it("Buch und Datenbank rechnen mit denselben Steuerbelegen, auch vor dem 12.11.", async () => {
    // the id's raid plan starts on day 28 and the village is younger than ten days at the walk start: no raid before it under either
    // rule (the repository's old village_raids takes 25 Mark on day 10, production does not: produktionsabweichungen.md A1)
    const v = "00000012-0000-4000-8000-000000000001", u = "00000012-0000-4000-8000-000000000002";
    const C = Date.UTC(2026, 10, 3, 12), cut = Date.UTC(2026, 9, 31), first = Math.max(1, Math.ceil((cut - C) / D)), at = CAP_ALL_SINCE + 5 * D + 1;
    const s = { id: v, name: "T", owner: "T", hue: 0, x: 500, y: 500, realm: "europe", user_id: u, created_at: iso(C), bought: [] } as unknown as Seed;
    const receipts: Record<number, number> = {};
    for (let k = first; C + k * D <= at; k++) receipts[k] = 7 + k; // on purpose not what today's code would assess
    expect(receipts[first]).not.toBe(taxOnDay(s, first));
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`delete from public.tax_cutover`; await tx`insert into public.tax_cutover (singleton, at) values (true, ${iso(cut)})`;
      await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${v}, ${u}, 'T', 'Truhenbuch', 500, 500, 'europe', ${iso(C)})`;
      for (const [day, income] of Object.entries(receipts)) await tx`insert into public.tax_receipts (seed_id, day, population, households, income, assessed_at, version) values (${v}, ${Number(day)}, 1, 1, ${income}, ${iso(C + Number(day) * D)}, 1)`;
    });
    const db = async (t: number) => (await sql`select public.village_balance_walk(${v}, ${iso(CAP_ALL_SINCE)}, ${iso(t)}) b`)[0]!["b"] as number;
    const book = chestBook(s, [], at, [], [], undefined, [s], receipts);
    expect(book.start).toBe(await db(CAP_ALL_SINCE));
    expect(book.balance).toBe(await db(at));
    expect(treasury(s, [], at, [], [], undefined, [s], receipts)).toBe(book.balance);
    expect(chestBook(s, [], at, [], [], undefined, [s]).start).not.toBe(book.start); // without receipts it stays the estimate
  });
});
