// Migration 0239 (stroll_memory, stroll_memory_keep) against a throw-away PostgreSQL with the complete schema.
// BUILD_MAIL_TEST_PG=postgres://… ; own database. Never point this at a shared or production database.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildFullSchema, dropDatabase, migration } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: stroll memory DB tests must run");
const d = BASE ? describe : describe.skip;
const TAG = "0239_ausgang_gedaechtnis", sqlFile = (n: string) => readFileSync(new globalThis.URL(`../../docs/sql/0239/${n}.sql`, import.meta.url), "utf8");
const err = (p: PromiseLike<unknown>) => Promise.resolve(p).then(() => "ok", (e: Error) => e.message);

it("0239 is one DO statement that changes nothing that exists", () => {
  const bare = migration(TAG).replace(/--.*$/gm, "").trim();
  expect(bare.startsWith("DO $samenland_0239$")).toBe(true); expect(bare.endsWith("END\n$samenland_0239$;")).toBe(true);
  expect(migration(TAG)).not.toMatch(/statement-breakpoint|\bCOMMIT\b|\bROLLBACK\b|CONCURRENTLY/);
  expect(bare).not.toMatch(/ALTER TABLE public\.(?!stroll_memory)|DROP |CREATE OR REPLACE|PUBLICATION/);
});

d("0239 (vollständiges Schema, echtes PostgreSQL)", () => {
  const DB = `stroll_${process.pid}_${Date.now()}`;
  let sql: postgres.Sql;
  beforeAll(async () => { sql = postgres(await buildFullSchema(BASE!, DB), { max: 4, onnotice: () => {} }); }, 120_000);
  afterAll(async () => { await sql?.end(); await dropDatabase(BASE!, DB); });
  const user = async () => { const id = randomUUID(); await sql`insert into auth.users (id) values (${id})`; return id; };
  const as = <T,>(role: string, id: string | null, f: (tx: postgres.TransactionSql) => Promise<T>) => sql.begin(async (tx) => {
    await tx`select set_config('request.jwt.claims', ${id ? JSON.stringify({ sub: id, role }) : ""}, true), set_config('test.uid', ${id ?? ""}, true)`;
    await tx.unsafe(`set local role ${role}`); return f(tx);
  }) as Promise<T>;
  const keep = (id: string, data: unknown, rev: number) => as("authenticated", id, async (tx) => (await tx`select public.stroll_memory_keep(${tx.json(data as never)}, ${rev}) as r`)[0]!["r"] as number | null);
  const read = (id: string) => as("authenticated", id, async (tx) => (await tx`select user_id, data, rev from public.stroll_memory`).map((r) => ({ ...r })));

  it("everyone keeps and reads only the own row, and only on the state they have read", async () => {
    const a = await user(), b = await user();
    expect(await keep(a, { talk: { x: 1 } }, 0)).toBe(1); expect(await keep(b, { talk: {} }, 0)).toBe(1);
    expect(await keep(a, { talk: { y: 1 } }, 0)).toBeNull(); expect(await keep(a, { talk: { y: 1 } }, 7)).toBeNull();
    expect(await read(a)).toEqual([{ user_id: a, data: { talk: { x: 1 } }, rev: 1 }]);
    expect(await keep(a, { talk: { y: 1 } }, 1)).toBe(2); expect((await read(b))[0]).toMatchObject({ user_id: b, rev: 1 });
  });
  it("two devices at once: exactly one is taken, the other is told to read again", async () => {
    const a = await user(); await keep(a, {}, 0);
    expect((await Promise.all([keep(a, { d: 1 }, 1), keep(a, { d: 2 }, 1)])).sort()).toEqual([2, null]);
    const b = await user(); expect((await Promise.all([keep(b, { d: 1 }, 0), keep(b, { d: 2 }, 0)])).sort()).toEqual([1, null]);
  });
  it("nobody writes the table directly, strangers reach nothing, and what is no document is refused", async () => {
    const a = await user(); await keep(a, {}, 0);
    for (const role of ["anon", "authenticated", "service_role"])
      for (const q of [`insert into public.stroll_memory values ('${randomUUID()}', '{}', 1, now())`, "update public.stroll_memory set rev = 9", "delete from public.stroll_memory", "truncate public.stroll_memory"])
        expect(await err(as(role, a, (tx) => tx.unsafe(q))), `${role}: ${q}`).toMatch(/permission denied/);
    expect(await err(as("anon", null, (tx) => tx`select 1 from public.stroll_memory`))).toMatch(/permission denied/);
    expect(await err(as("anon", null, (tx) => tx`select public.stroll_memory_keep('{}', 0)`))).toMatch(/permission denied/);
    expect(await err(as("authenticated", null, (tx) => tx`select public.stroll_memory_keep('{}', 0)`))).toBe("not signed in");
    expect(await err(keep(a, [1], 1))).toBe("stroll memory refused"); expect(await err(keep(a, { x: "y".repeat(262_144) }, 1))).toBe("stroll memory refused");
  });
  it("goes with the account", async () => {
    const a = await user(); await keep(a, {}, 0); await sql`delete from auth.users where id = ${a}`;
    expect(await sql`select 1 from public.stroll_memory where user_id = ${a}`).toHaveLength(0);
  });
  it("a second run does nothing, the state script knows before and after, the way back leaves nothing", async () => {
    const state = async () => { const c = await sql.reserve(); const r = (await c.unsafe(sqlFile("zustand")).simple().finally(() => c.release())) as unknown as Record<string, unknown>[][]; return r.find((x) => x.length)!; };
    await sql.unsafe(migration(TAG));
    const after = await state(); expect(after.length).toBe(5); expect(after.filter((r) => !r["vorhanden"] || !r["passt"])).toEqual([]);
    await sql.unsafe("grant insert on public.stroll_memory to authenticated"); expect((await state()).some((r) => !r["passt"])).toBe(true);
    await sql.unsafe("revoke insert on public.stroll_memory from authenticated");
    await sql.unsafe(sqlFile("ruecknahme"));
    expect((await state()).every((r) => r["vorhanden"] === false)).toBe(true);
    await sql.unsafe("create table public.stroll_memory (fremd integer)"); expect(await err(sql.unsafe(migration(TAG)))).toMatch(/unerwartetem Stand/);
    await sql.unsafe("drop table public.stroll_memory"); await sql.unsafe(migration(TAG)); expect((await state()).every((r) => r["passt"])).toBe(true);
  });
});
