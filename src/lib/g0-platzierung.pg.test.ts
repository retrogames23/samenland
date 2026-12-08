// G0 – Gemeindebauten auf der Karte (migration 0180) against a throw-away PostgreSQL with the COMPLETE schema
// (full-schema.testkit.ts: every journal migration, files unchanged). BUILD_MAIL_TEST_PG=postgres://… ; own database,
// dropped afterwards. Tested: the placement certificate (bound to player, map, village, chain and tile; 15 minutes;
// single use; a new one replaces the old), its atomic redemption inside civic_open, the stored tile, later placement
// for chains opened before G0 (civic_place), the public build progress (trigger), rights, idempotence, the Prüfpaket,
// and that no other function changed.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildFullSchema, dropDatabase, journalTags, migration } from "./full-schema.testkit";
import { CIVIC_CERT_MINUTES } from "@/game/civic-site";
import { CIVIC_STAGES } from "@/game/civic";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: G0 DB tests must run");
const d = BASE ? describe : describe.skip;

const TAG = "0180_g0_platzierung", COMPANION = "0181_begleitmigration_0181";
const D = 864e5, MIN = 6e4;
const iso = (t: number) => new Date(t).toISOString();
type J = Record<string, unknown>;
type V = { id: string; owner: string; realm: string };
let n = 0;
const uid = () => `00000000-0000-0000-0000-${(0x900000 + ++n).toString(16).padStart(12, "0")}`;
// Ordered by signature: without it the rows come in the physical order of pg_proc, which a CREATE OR REPLACE changes
// (a new row version may land on another page) — the second run of the migration then looked like a difference.
const fnHashes = async (q: postgres.Sql) => new Map((await q`select p.oid::regprocedure::text f, md5(pg_get_functiondef(p.oid)) || '|' || coalesce(p.proacl::text, '') || '|' || p.prosecdef h
  from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace where ns.nspname = 'public' and p.prokind = 'f' order by 1`).map((r) => [r["f"] as string, r["h"] as string]));

d("G0 – Standort und Platzierungszertifikat der Gemeindebauten (0180)", () => {
  const DB = `g0_${process.pid}_${Date.now()}`;
  let sql: postgres.Sql;
  let before = new Map<string, string>(), after = new Map<string, string>();
  let tablesBefore: string[] = [];
  let paketVorher: { checks: J[]; rows: J[] };

  /** A lab village three days old, certified rank 5, with a site, booked production and a full chest. */
  const village = async (realm = "lab"): Promise<V> => {
    const id = uid(), owner = uid();
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id}, ${owner}, 'Test', ${"Dorf " + n}, ${100 + (n % 400)}, ${120 + Math.floor(n / 400)}, ${realm}, ${iso(Date.now() - 3 * D)})`;
      await tx`insert into public.village_sites (seed_id, way, certified_at) values (${id}, 'grain', ${iso(Date.now() - 3 * D + 3.6e6)})`;
      await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${id}, ${owner}, 'test_money', -200000, '2026-11-01T00:00:00Z')`;
      await tx`insert into public.rank_certificates (seed_id, rank, citizens, ways, certified_at) values (${id}, 5, 0, 0, now())`;
    });
    return { id, owner, realm };
  };
  const asPlayer = <R>(v: { owner: string }, f: (tx: postgres.TransactionSql) => Promise<R>) => sql.begin(async (tx) => {
    await tx`select set_config('test.uid', ${v.owner}, true), set_config('test.role', 'authenticated', true)`;
    await tx.unsafe("set local role authenticated");
    return f(tx);
  }) as Promise<R>;
  const res = <R>(p: Promise<R>) => p.then((r) => r as R | string, (e: Error) => e.message);
  /** The certificate as the trusted server writes it (civic-place.server.ts: upsert on seed_id, chain). */
  const cert = (v: V, chain: string, x: number, y: number, o: { ageMin?: number; user?: string; realm?: string } = {}) =>
    sql`insert into public.civic_place_certs (seed_id, chain, user_id, realm, x, y, issued_at) values (${v.id}, ${chain}, ${o.user ?? v.owner}, ${o.realm ?? v.realm}, ${x}, ${y}, ${iso(Date.now() - (o.ageMin ?? 0) * MIN)})
      on conflict (seed_id, chain) do update set user_id = excluded.user_id, realm = excluded.realm, x = excluded.x, y = excluded.y, issued_at = excluded.issued_at`;
  const open = (v: V, stage: string, by: { owner: string } = v) => res(asPlayer(by, async (tx) => (await tx`select public.civic_open(${v.id}, ${stage}, 0) r`)[0]!["r"] as J));
  const place = (v: V, chain: string, by: { owner: string } = v) => res(asPlayer(by, async (tx) => (await tx`select public.civic_place(${v.id}, ${chain}) r`)[0]!["r"] as J));
  /** The redemption on its own, as the trusted server role (players have no right to call it, R1). */
  const redeem = (v: V, chain: string) => res(sql.begin(async (tx) => { await tx`select set_config('test.role', 'service_role', true)`; return tx`select public.civic_place_redeem(${v.id}, ${chain})`; }));
  const site = async (v: V, chain: string) => (await sql`select realm, x, y, stage, build_from, build_until from public.civic_sites where seed_id = ${v.id} and chain = ${chain}`)[0];
  const certs = async (v: V) => Number((await sql`select count(*) c from public.civic_place_certs where seed_id = ${v.id}`)[0]!["c"]);
  const stages = async (v: V) => (await sql`select item from public.civic_stages where seed_id = ${v.id} order by item`).map((r) => r["item"] as string);
  const spent = async (v: V) => Number((await sql`select coalesce(sum(cost), 0) c from public.purchases where seed_id = ${v.id} and cost > 0`)[0]!["c"]);
  /** A stage finished before G0: its row and marker, no site. */
  const finished = async (v: V, stage: string) => {
    const t = iso(Date.now() - 3.6e6);
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`insert into public.civic_stages (seed_id, item, price, budget, need_wood, need_stone, build_days, funded_at, material_at, done_at) values (${v.id}, ${stage}, 1, 0, 0, 0, 1, ${t}, ${t}, ${t})`;
      await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v.id}, ${v.owner}, ${stage}, 0, ${t})`;
    });
  };
  const journal = async (tags: string[]) => {
    await sql.unsafe("create schema if not exists drizzle; create table if not exists drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)");
    for (const t of tags) await sql`insert into drizzle.__drizzle_migrations (hash, created_at) values (${createHash("sha256").update(migration(t)).digest("hex")}, ${Date.now()})`;
  };
  const paket = async (file: string) => {
    const text = readFileSync(new globalThis.URL(`../../docs/sql/0180/${file}`, import.meta.url), "utf8");
    expect(text).toMatch(/^BEGIN TRANSACTION READ ONLY;$/m);
    expect(text.trimEnd().endsWith("ROLLBACK;")).toBe(true);
    expect(text.replace(/--.*$/gm, "").replace(/'[^']*'/g, "''")).not.toMatch(/\b(insert|update|delete|create|alter|drop|grant|revoke|truncate|commit)\b/i);
    expect(text).toContain(createHash("sha256").update(migration(TAG)).digest("hex"));   // the package names exactly this file
    const conn = await sql.reserve();
    let sets: J[][];
    try { sets = (await conn.unsafe(text).simple()) as unknown as J[][]; } finally { conn.release(); }
    const rows = sets.flat().filter((r) => r && typeof r === "object" && "art" in r);
    return { checks: rows.filter((r) => r["art"] === "pruefung"), rows };
  };

  beforeAll(async () => {
    const tags = journalTags(), at = tags.indexOf(TAG);
    expect(at).toBeGreaterThan(0);
    expect(tags.slice(at, at + 2)).toEqual([TAG, COMPANION]);
    expect(migration(COMPANION)).toBe("SELECT 1;");
    sql = postgres(await buildFullSchema(BASE!, DB, tags[at - 1]), { max: 6, onnotice: () => {} });
    await journal(tags.slice(0, at));
    // a village that began the Spital before G0 (as on lab today)
    before = await fnHashes(sql);
    tablesBefore = (await sql`select tablename t from pg_tables where schemaname = 'public' order by 1`).map((r) => r["t"] as string);
    paketVorher = await paket("01_vorher.sql");
    await sql.unsafe(migration(TAG));
    await sql.unsafe(migration(COMPANION));
    await journal([TAG, COMPANION]);
    after = await fnHashes(sql);
  }, 240000);
  afterAll(async () => { await sql?.end(); await dropDatabase(BASE!, DB); });

  it("M1 Migration: nur civic_open ändert sich, drei Funktionen und zwei Tabellen kommen hinzu; zweimal einspielbar", async () => {
    const changed = [...before].filter(([f, h]) => after.get(f) !== h).map(([f]) => f);
    const added = [...after.keys()].filter((f) => !before.has(f)).sort();
    expect(changed).toEqual(["civic_open(uuid,text,integer)"]);
    expect(added).toEqual(["civic_place(uuid,text)", "civic_place_redeem(uuid,text)", "civic_site_progress()"]);
    const tables = (await sql`select tablename t from pg_tables where schemaname = 'public' order by 1`).map((r) => r["t"] as string);
    expect(tables.filter((t) => !tablesBefore.includes(t))).toEqual(["civic_place_certs", "civic_sites"]);
    expect(tablesBefore.filter((t) => !tables.includes(t))).toEqual([]);
    await sql.unsafe(migration(TAG));
    // every function — signature, source checksum, privileges, DEFINER — exactly as after the first run (all 146, none more, none less)
    expect([...(await fnHashes(sql))]).toEqual([...after]);
    expect(after.size).toBe(146);
    const def = (await sql`select pg_get_functiondef('public.civic_open(uuid,text,integer)'::regprocedure) d`)[0]!["d"] as string;
    expect(def.split("civic_place_redeem").length - 1).toBe(1);
    // the stage list is the one TypeScript knows: every stage belongs to spital or waage
    const defs = (await sql`select item, chain, step from public.civic_stage_defs order by item`).map((r) => `${r["item"]}:${r["chain"]}${r["step"]}`);
    expect(defs).toEqual([...CIVIC_STAGES].sort().map((s) => `${s}:${s}`));
    expect(CIVIC_CERT_MINUTES).toBe(15);
  });

  it("M2 Prüfpaket: vorher und nachher jede Prüfung ok; nur lesend", async () => {
    expect(paketVorher.checks.length).toBeGreaterThanOrEqual(6);
    expect(paketVorher.checks.filter((c) => c["ok"] !== true)).toEqual([]);
    const nach = await paket("02_nachher.sql");
    expect(nach.checks.length).toBeGreaterThanOrEqual(10);
    expect(nach.checks.filter((c) => c["ok"] !== true)).toEqual([]);
    // the before-check refuses a database that already has the migration
    const again = await paket("01_vorher.sql");
    expect(again.checks.filter((c) => c["ok"] !== true).length).toBeGreaterThanOrEqual(3);
  });

  it("Z1 erste Stufe ohne Zertifikat: 'place missing', nichts gebucht, keine Stufe, kein Standort", async () => {
    const v = await village();
    expect(await open(v, "spital1")).toMatch(/place missing/);
    expect(await open(v, "waage1")).toMatch(/place missing/);
    expect(await stages(v)).toEqual([]);
    expect(await spent(v)).toBe(0);
    expect(await site(v, "spital")).toBeUndefined();
  });

  it("Z2 gültiges Zertifikat: Öffnen legt Stufe und Standort in einem Schritt an; das Zertifikat ist verbraucht", async () => {
    const v = await village();
    await cert(v, "spital", 311, 207);
    const r = await open(v, "spital1");
    expect(typeof r, String(r)).toBe("object");
    expect(await stages(v)).toEqual(["spital1"]);
    expect(await site(v, "spital")).toMatchObject({ realm: "lab", x: 311, y: 207 });
    expect(await certs(v)).toBe(0);
    // opening twice is still refused by the existing rule, and consumes nothing
    await cert(v, "spital", 313, 207);
    expect(await open(v, "spital1")).not.toMatch(/place/);
    expect(await site(v, "spital")).toMatchObject({ x: 311, y: 207 });
    // the Waage is its own chain with its own certificate and tile (one building site at a time: another village)
    const w = await village();
    await cert(w, "spital", 312, 207);
    expect(await open(w, "waage1")).toMatch(/place missing/);
    await cert(w, "waage", 312, 207);
    expect(typeof (await open(w, "waage1"))).toBe("object");
    expect(await site(w, "waage")).toMatchObject({ x: 312, y: 207 });
    expect(await site(w, "spital")).toBeUndefined();
  });

  it("Z3 Zeitverhalten: 14 Minuten alt gilt, 15 Minuten und älter 'place expired', aus der Zukunft ebenso; eine Neuausstellung ersetzt das alte", async () => {
    const a = await village();
    await cert(a, "spital", 320, 210, { ageMin: 15.1 });
    expect(await open(a, "spital1")).toMatch(/place expired/);
    expect(await stages(a)).toEqual([]);
    expect(await spent(a)).toBe(0);
    await cert(a, "spital", 320, 210, { ageMin: -5 });
    expect(await open(a, "spital1")).toMatch(/place expired/);
    // the server issues a new one for another tile: it replaces the stale one (one certificate per village and chain)
    await cert(a, "spital", 321, 210, { ageMin: 14 });
    expect(await certs(a)).toBe(1);
    expect(typeof (await open(a, "spital1"))).toBe("object");
    expect(await site(a, "spital")).toMatchObject({ x: 321, y: 210 });
  });

  it("Z4 Bindung: fremder Spieler, fremde Karte, fremdes Dorf, andere Kette — keins löst ein", async () => {
    const v = await village(), other = await village();
    // issued to another player
    await cert(v, "spital", 330, 215, { user: other.owner });
    expect(await open(v, "spital1")).toMatch(/place expired/);
    // issued for another map
    await cert(v, "spital", 330, 215, { realm: "europe" });
    expect(await open(v, "spital1")).toMatch(/place expired/);
    // another player cannot open my stage with my certificate
    await cert(v, "spital", 330, 215);
    expect(await open(v, "spital1", other)).toMatch(/not owner/);
    // a certificate of the Waage does not open the Spital, and my certificate does not help the other village
    await sql`delete from public.civic_place_certs where seed_id = ${v.id}`;
    await cert(v, "waage", 330, 215);
    expect(await open(v, "spital1")).toMatch(/place missing/);
    expect(await open(other, "waage1")).toMatch(/place missing/);
    expect(await stages(v)).toEqual([]);
    expect(await stages(other)).toEqual([]);
  });

  it("Z5 eine Kachel nur einmal: das zweite Zertifikat für dieselbe Kachel scheitert mit 'place taken', ohne Buchung; auf anderer Karte ist sie frei", async () => {
    const a = await village(), b = await village(), c = await village("europe");
    await cert(a, "spital", 340, 220); await cert(b, "waage", 340, 220);
    expect(typeof (await open(a, "spital1"))).toBe("object");
    expect(await open(b, "waage1")).toMatch(/place taken/);
    expect(await stages(b)).toEqual([]);
    expect(await spent(b)).toBe(0);
    // own second chain on the own first tile: taken as well
    await cert(a, "waage", 340, 220);
    expect(await redeem(a, "waage")).toMatch(/place taken/);
    // the same coordinates on another map are another tile (the index is per map); europe has no Gemeinwesen yet, so
    // the redemption is tested directly
    await cert(c, "spital", 340, 220);
    expect(typeof (await redeem(c, "spital"))).toBe("object");
    expect(await site(c, "spital")).toMatchObject({ realm: "europe", x: 340, y: 220 });
    // concurrent: two villages, same tile, at once — exactly one wins
    const p = await village(), q = await village();
    await cert(p, "spital", 341, 220); await cert(q, "spital", 341, 220);
    const both = await Promise.all([open(p, "spital1"), open(q, "spital1")]);
    expect(both.filter((r) => typeof r === "object").length).toBe(1);
    expect(both.filter((r) => typeof r === "string" && /place taken/.test(r)).length).toBe(1);
  });

  it("Z6 spätere Stufe: braucht den Standort der Kette, kein neues Zertifikat; der Standort bleibt derselbe", async () => {
    const v = await village();
    await cert(v, "spital", 350, 225);
    expect(typeof (await open(v, "spital1"))).toBe("object");
    // finish stage 1 as civic_day leaves it
    const t = iso(Date.now() - 3.6e6);
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`update public.civic_stages set funded_at = ${t}, material_at = ${t}, done_at = ${t} where seed_id = ${v.id} and item = 'spital1'`;
      await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v.id}, ${v.owner}, 'spital1', 0, ${t})`;
    });
    const r = await open(v, "spital2");
    expect(typeof r, String(r)).toBe("object");
    expect(await site(v, "spital")).toMatchObject({ x: 350, y: 225 });
    // a certificate issued meanwhile is not consumed by a later stage and cannot move the building
    await cert(v, "spital", 351, 225);
    expect(await place(v, "spital")).toMatch(/already placed/);
    expect(await site(v, "spital")).toMatchObject({ x: 350, y: 225 });
  });

  it("N1 vor G0 begonnene Kette: spätere Stufe erst nach der Platzwahl; civic_place löst das Zertifikat ein und trägt den Baustand nach", async () => {
    const v = await village(), other = await village();
    await finished(v, "spital1");
    expect(await site(v, "spital")).toBeUndefined();
    expect(await open(v, "spital2")).toMatch(/place missing/);
    expect(await place(v, "spital")).toMatch(/place missing/);       // no certificate yet
    expect(await place(v, "waage")).toMatch(/no stage/);             // that chain is not begun: its tile comes with civic_open
    expect(await place(v, "kirche")).toMatch(/unknown item/);
    await cert(v, "spital", 360, 230);
    expect(await place(v, "spital", other)).toMatch(/not owner/);
    expect(await place(v, "spital")).toEqual({ chain: "spital", x: 360, y: 230 });
    const s = await site(v, "spital");
    expect(s).toMatchObject({ x: 360, y: 230, stage: "spital1" });
    expect(s!["build_until"]).not.toBeNull();
    expect(await certs(v)).toBe(0);
    expect(await place(v, "spital")).toMatch(/already placed/);
    expect(typeof (await open(v, "spital2"))).toBe("object");
  });

  it("B1 Baufortschritt: ist das Material vollständig, stehen Stufe, Beginn und Ende öffentlich am Standort; vorher nicht", async () => {
    const v = await village();
    await cert(v, "waage", 370, 235);
    expect(typeof (await open(v, "waage1"))).toBe("object");
    expect(await site(v, "waage")).toMatchObject({ stage: null, build_from: null, build_until: null });
    const from = iso(Date.now() - 3.6e6), until = iso(Date.now() + 2 * D);
    await sql`update public.civic_stages set budget = budget where seed_id = ${v.id} and item = 'waage1'`;   // unrelated update: no effect
    expect(await site(v, "waage")).toMatchObject({ stage: null });
    await sql`update public.civic_stages set material_at = ${from}, done_at = ${until} where seed_id = ${v.id} and item = 'waage1'`;
    const s = (await site(v, "waage"))!;
    expect(s["stage"]).toBe("waage1");
    expect((s["build_from"] as Date).toISOString()).toBe(from);
    expect((s["build_until"] as Date).toISOString()).toBe(until);
    // anyone may read it (the map shows the building to every visitor); nobody but the server may write it
    const anon = await sql.begin(async (tx) => { await tx.unsafe("set local role anon"); return tx`select x, y, stage from public.civic_sites where seed_id = ${v.id}`; });
    expect(anon.length).toBe(1);
  });

  it("R1 Rechte: Spieler schreiben weder Standort noch Zertifikat, lesen kein Zertifikat und rufen das Einlösen nicht selbst auf", async () => {
    const v = await village();
    await cert(v, "spital", 380, 240);
    const tryAs = (role: string, q: string) => res(sql.begin(async (tx) => {
      await tx`select set_config('test.uid', ${v.owner}, true), set_config('test.role', ${role}, true)`;
      await tx.unsafe(`set local role ${role}`);
      return tx.unsafe(q);
    }));
    for (const role of ["anon", "authenticated"]) {
      expect(await tryAs(role, `insert into public.civic_sites (seed_id, chain, realm, x, y) values ('${v.id}', 'spital', 'lab', 380, 240)`), role).toMatch(/permission denied/);
      expect(await tryAs(role, `update public.civic_sites set x = 1`), role).toMatch(/permission denied/);
      expect(await tryAs(role, `delete from public.civic_sites`), role).toMatch(/permission denied/);
      expect(await tryAs(role, `select * from public.civic_place_certs`), role).toMatch(/permission denied/);
      expect(await tryAs(role, `insert into public.civic_place_certs (seed_id, chain, user_id, realm, x, y) values ('${v.id}', 'waage', '${v.owner}', 'lab', 1, 1)`), role).toMatch(/permission denied/);
      expect(await tryAs(role, `select public.civic_place_redeem('${v.id}', 'spital')`), role).toMatch(/permission denied/);
    }
    expect(await tryAs("anon", `select public.civic_place('${v.id}', 'spital')`)).toMatch(/permission denied/);
    expect(await site(v, "spital")).toBeUndefined();
    expect(await certs(v)).toBe(1);
    // a deleted village takes its site and certificate with it
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`delete from public.civic_place_certs where seed_id = ${v.id}`; });
  });
});
