// Migration 0235 (größere Truhe ab dem Geldpaket, docs/geldpaket.md) against a throw-away PostgreSQL with the complete schema. BUILD_MAIL_TEST_PG=postgres://…
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chestCap, treasury, type Purchase } from "@/game/economy";
import { GELDPAKET_SINCE, TRUHE_FAKTOR } from "@/game/geldpaket";
import type { Seed } from "@/game/world";
import { buildFullSchema, dropDatabase, journalTags, migration } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: chest DB tests must run");
const d = BASE ? describe : describe.skip, D = 864e5, T = GELDPAKET_SINCE!, iso = (t: number) => new Date(t).toISOString();
const TAG = "0235_truhe_groesser", M = migration(TAG), skript = (n: string) => readFileSync(new globalThis.URL(`../../docs/sql/0235/${n}.sql`, import.meta.url), "utf8"), RUECK = skript("ruecknahme");
type J = Record<string, unknown>;

d("Migration 0235", () => {
  const DB = `truhe_${process.pid}_${Date.now()}`; let sql: postgres.Sql, eins: postgres.Sql;
  const probe = async (...s: string[]) => { let m = "ok"; await sql.begin(async (tx) => { try { for (const x of s) await tx.savepoint((sp) => sp.unsafe(x)); } catch (e) { m = (e as Error).message; } throw new Error("zurück"); }).catch((e: Error) => { if (e.message !== "zurück") throw e; }); return m; };
  const zustand = async () => ((await eins.unsafe(skript("zustand"))) as unknown as J[][]).flat().find((r) => "zustand" in r)!;
  beforeAll(async () => { const url = await buildFullSchema(BASE!, DB, "0234_stiftung_wachstum"); sql = postgres(url, { max: 4, onnotice: () => {} }); eins = postgres(url, { max: 1, onnotice: () => {} }); }, 300000);
  afterAll(async () => { await sql?.end(); await eins?.end(); await dropDatabase(BASE!, DB); });

  it("eine Anweisung; ändert nur village_balance_walk, wiederholbar und rücknehmbar; Fristen und fremde Fassungen brechen ab", async () => {
    expect(journalTags()).toContain(TAG); expect(M).not.toContain("statement-breakpoint"); expect(M.replace(/--.*$/gm, "").trim()).toMatch(/^DO \$samenland_0235_truhe\$[\s\S]*END \$samenland_0235_truhe\$;$/);
    const vor = await zustand(); expect(vor["zustand"]).toBe("davor");
    expect(await probe("alter function public.village_balance_walk(uuid, timestamptz, timestamptz) rename to x_walk", M)).toMatch(/fehlt oder weicht ab/);
    expect(await probe("create or replace function public.village_balance_walk(_seed uuid, _since timestamptz, _at timestamptz) returns integer language sql stable security definer set search_path to 'public' as 'select 1'", M)).toMatch(/weicht ab/);
    expect(await probe(M, M, RUECK, RUECK, M)).toBe("ok");
    const besitz = "set local session_replication_role = replica; insert into public.seeds (id, user_id, owner, name, x, y, realm) values ('00000000-0000-0000-0000-000000f59fff', '00000000-0000-0000-0000-000000f59ffe', 'T', 'Frist', 500, 500, 'europe')";
    const alt = (s: string) => s.replace("t CONSTANT timestamptz := timestamptz '2027-01-09 00:00:00+00'", "t CONSTANT timestamptz := timestamptz '2026-01-09 00:00:00+00'");
    expect(await probe(besitz, alt(M))).toMatch(/mindestens 6 Stunden/); expect(await probe(alt(M))).toBe("ok"); expect(await probe(M, besitz, alt(RUECK))).toMatch(/gilt schon/);
    await sql.unsafe(M); expect(await zustand()).toMatchObject({ zustand: "danach", katalog: vor["katalog"] });
    const recht = await sql`select r.rolname r from pg_roles r where r.rolname in ('anon', 'authenticated') and has_function_privilege(r.oid, 'public.village_balance_walk(uuid, timestamptz, timestamptz)', 'EXECUTE')`; expect(recht).toHaveLength(0);
  });

  it("Datenbank und Code buchen gleich: vor dem Zeitpunkt die alte Grenze, ab ihm das Dreifache, in jeder Truhenstufe; frühere Kassenstände bleiben", async () => {
    const C = Date.UTC(2026, 11, 1), stufen = ["chest2", "chest3", "chest4"], preis = [250, 800, 2000]; let n = 0;
    for (const stufe of [0, 1, 2, 3]) {
      const v = `00000000-0000-0000-0000-000000f5a0${(++n).toString(16).padStart(2, "0")}`, u = v.replace("f5a", "f5b");
      const kauf = stufen.slice(0, stufe).map((item, i) => ({ item, cost: preis[i]!, at: C + (2 + i) * D })), gewinn = [C + D, T - 1, T, T + D].map((at, i) => ({ id: `00000000-0000-0000-0000-0000f5c0${n}00${i}`, at, reward: i ? 90000 : 5000 })), aus = { item: "granary", cost: 700, at: T + 2 * D };
      await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${v}, ${u}, 'T', ${"Truhe " + n}, ${200 + n * 60}, 500, 'europe', ${iso(C)})`;
        for (const k of [...kauf, aus]) await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v}, ${u}, ${k.item}, ${k.cost}, ${iso(k.at)})`;
        for (const g of gewinn) await tx`insert into public.quest_claims (id, seed_id, user_id, quest, reward, created_at) values (${g.id}, ${v}, ${u}, ${"q" + g.at}, ${g.reward}, ${iso(g.at)})`; });
      const db = async (at: number) => (await sql`select public.village_balance_walk(${v}, '2026-11-12 00:00:00+00', ${iso(at)}) b`)[0]!["b"] as number;
      const rows = [...kauf, aus].map((k, i) => ({ id: `${v}${i}`, seed_id: v, item: k.item, cost: k.cost, created_at: iso(k.at) })) as Purchase[], grenze = [1200, 4000, 10000, 25000][stufe]!;
      expect([await db(T - 1), await db(T), await db(T + D), await db(T + 2 * D)]).toEqual([grenze, TRUHE_FAKTOR * grenze, TRUHE_FAKTOR * grenze, TRUHE_FAKTOR * grenze - 700]); expect([chestCap(v, rows, T - 1), chestCap(v, rows, T)]).toEqual([grenze, TRUHE_FAKTOR * grenze]);
      const seed = { id: v, name: "T", owner: "T", hue: 0, x: 200 + n * 60, y: 500, realm: "europe", user_id: u, created_at: iso(C), bought: [], receipts: [] } as unknown as Seed, claims = gewinn.map((g) => ({ id: g.id, seed_id: v, quest: "q" + g.at, reward: g.reward, created_at: iso(g.at) }));
      for (const at of [T - 1, T, T + D]) expect(treasury(seed, rows.filter((r) => Date.parse(r.created_at) <= at), at, [], claims.filter((c) => Date.parse(c.created_at) <= at)), `Stufe ${stufe}`).toBe(await db(at));
    }
  }, 60000);
});
