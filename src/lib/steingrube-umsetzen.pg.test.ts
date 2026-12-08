// Steingrube umsetzen (migration 0188): move_price knows 'steingrube' at 50 Mark; nothing else changes.
// BUILD_MAIL_TEST_PG=postgres://… ; full schema from the journal, own database, dropped afterwards.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { moveCost } from "../game/relocate";
import { SPECIAL_KIND } from "../game/world";
import { buildFullSchema, dropDatabase, journalTags, migration } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"]))
  throw new Error("BUILD_MAIL_TEST_PG missing: Steingrube move DB tests must run");
const d = BASE ? describe : describe.skip;
const TAG = "0188_steingrube_umsetzen";
type J = Record<string, unknown>;
const err = (p: PromiseLike<unknown>) =>
  Promise.resolve(p).then(
    () => "ok",
    (e: Error) => e.message,
  );
const fns = async (q: postgres.Sql) =>
  new Map(
    (
      await q`select p.oid::regprocedure::text f, md5(pg_get_functiondef(p.oid)) h, coalesce(p.proacl::text, '') || '|' || p.provolatile::text || '|' || p.prosecdef::text || '|' || pg_get_userbyid(p.proowner)::text || '|' || coalesce(p.proconfig::text, '') a
  from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace where ns.nspname = 'public' and p.prokind = 'f'`
    ).map((r) => [r["f"] as string, { h: r["h"] as string, a: r["a"] as string }]),
  );

d("Steingrube umsetzen (0188)", () => {
  const DB = `sgu_${process.pid}_${Date.now()}`;
  let sql: postgres.Sql, before: Awaited<ReturnType<typeof fns>>, village: string;
  const OWNER = "00000000-0000-0000-0000-00000005a001";
  const price = async (item: string) =>
    (await sql`select public.move_price(${item}) p`)[0]!["p"] as number | null;
  const paket = async (file: string) => {
    const text = readFileSync(
      new globalThis.URL(`../../docs/sql/0188/${file}`, import.meta.url),
      "utf8",
    );
    expect(text).toMatch(/^BEGIN TRANSACTION READ ONLY;$/m);
    expect(text.trimEnd().endsWith("ROLLBACK;")).toBe(true);
    expect(text.replace(/--.*$/gm, "").replace(/'[^']*'/g, "''")).not.toMatch(
      /\b(insert|update|delete|create|alter|drop|grant|revoke|truncate|commit)\b/i,
    );
    expect(text).toContain(createHash("sha256").update(migration(TAG)).digest("hex"));
    const conn = await sql.reserve();
    let sets: J[][];
    try {
      sets = (await conn.unsafe(text).simple()) as unknown as J[][];
    } finally {
      conn.release();
    }
    return sets.flat().filter((r) => r && typeof r === "object" && r["art"] === "pruefung");
  };
  const journal = async (tag: string) =>
    sql`insert into drizzle.__drizzle_migrations (hash, created_at) values (${createHash("sha256").update(migration(tag)).digest("hex")}, ${Date.now()})`;
  /** a move as the client sends it: every trigger of building_moves fires */
  const move = (item: string, x: number, y: number) =>
    err(
      sql`insert into public.building_moves (seed_id, user_id, item, x, y) values (${village}, ${OWNER}, ${item}, ${x}, ${y})`,
    );

  beforeAll(async () => {
    const tags = journalTags();
    expect(tags).toContain(TAG); // the schema is built up to the migration before it; later migrations (0189 …) follow in the journal
    sql = postgres(await buildFullSchema(BASE!, DB, tags[tags.indexOf(TAG) - 1]), {
      max: 2,
      onnotice: () => {},
    });
    await sql.unsafe(
      "create schema if not exists drizzle; create table if not exists drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)",
    );
    village = "00000000-0000-0000-0000-00000005a002";
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${village}, ${OWNER}, 'T', 'Grubendorf', 300, 300, 'lab', now() - interval '40 days')`;
      await tx`insert into public.purchases (seed_id, user_id, item, cost, x, y, created_at) values (${village}, ${OWNER}, 'steingrube', 150, 305, 300, now() - interval '10 days')`;
    });
    before = await fns(sql);
  }, 240000);
  afterAll(async () => {
    await sql?.end();
    await dropDatabase(BASE!, DB);
  });

  it("vorher: die Steingrube hat keinen Preis, der Wächter lehnt das Umsetzen mit „unknown item“ ab; Vorprüfung grün", async () => {
    expect(await price("steingrube")).toBeNull();
    expect(await move("steingrube", 306, 301)).toMatch(/unknown item/);
    expect(
      (await paket("01_vorher.sql")).filter((c) => c["ok"] !== true).map((c) => c["pruefung"]),
    ).toEqual([]);
  });

  it("Migration: nur move_price ändert ihre Definition; Rechte, Eigentümer, Eigenschaften und alle anderen Funktionen bleiben; zweimal einspielbar", async () => {
    await sql.unsafe(migration(TAG));
    await journal(TAG);
    const after = await fns(sql);
    expect([...before].filter(([f, v]) => after.get(f)!.h !== v.h).map(([f]) => f)).toEqual([
      "move_price(text)",
    ]);
    expect([...before].filter(([f, v]) => after.get(f)!.a !== v.a).map(([f]) => f)).toEqual([]);
    expect([...after.keys()].filter((f) => !before.has(f))).toEqual([]);
    await sql.unsafe(migration(TAG));
    expect([...(await fns(sql))].map(([f, v]) => f + v.h + v.a).sort()).toEqual(
      [...after].map(([f, v]) => f + v.h + v.a).sort(),
    );
    expect(
      (await paket("02_nachher.sql")).filter((c) => c["ok"] !== true).map((c) => c["pruefung"]),
    ).toEqual([]);
  });

  it("Preise: Steingrube 50 Mark; jeder Preis des Clients stimmt mit der Datenbank überein", async () => {
    expect(await price("steingrube")).toBe(50);
    for (const item of [
      ...Object.keys(SPECIAL_KIND),
      "belfry2",
      "cathedral5",
      "rank2",
      "spital1",
      "waage1",
      "ankauf:20261205",
      "stift:spital:1",
      "",
    ])
      expect(await price(item), item).toBe(moveCost(item));
    expect([
      await price("herbs"),
      await price("backhaus"),
      await price("school"),
      await price("belfry1"),
    ]).toEqual([20, 50, 100, 150]);
  });

  it("der Wächter prüft die Steingrube jetzt wie jedes Gebäude: Reichweite, Kasse, Preis 50, Sperrfristen", async () => {
    // too far from the village
    expect(await move("steingrube", 400, 300)).toMatch(/too far/);
    // a village without the building
    expect(
      await err(
        sql`insert into public.building_moves (seed_id, user_id, item, x, y) select id, ${OWNER}, 'steingrube', x + 3, y from public.seeds where name = 'Moosbach'`,
      ),
    ).toMatch(/not built/);
    // the move itself: accepted, and the guard writes the price
    expect(await move("steingrube", 306, 301)).toBe("ok");
    expect(
      (
        await sql`select item, cost, x, y from public.building_moves where seed_id = ${village}`
      ).map((r) => ({ ...r })),
    ).toEqual([{ item: "steingrube", cost: 50, x: 306, y: 301 }]);
    // once a week per building, one move at a time per village
    expect(await move("steingrube", 307, 301)).toMatch(/move cooldown/);
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`insert into public.purchases (seed_id, user_id, item, cost, x, y, created_at) values (${village}, ${OWNER}, 'backhaus', 0, 302, 300, now() - interval '10 days')`;
    });
    expect(await move("backhaus", 303, 302)).toMatch(/move busy/);
    // the purchase row of the Steingrube is untouched: production keeps counting from the purchase
    expect(
      (
        await sql`select x, y, cost from public.purchases where seed_id = ${village} and item = 'steingrube'`
      ).map((r) => ({ ...r })),
    ).toEqual([{ x: 305, y: 300, cost: 150 }]);
  });
});
