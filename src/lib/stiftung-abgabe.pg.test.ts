// Stiftung mit dauerhafter Abgabe (docs/sql/stiftung-abgabe, a template outside the journal) against a throw-away PostgreSQL with the complete
// schema: price, limit of five per village, and the change of begun stages for many states of payment. BUILD_MAIL_TEST_PG=postgres://…
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GELDPAKET_TEST } from "@/game/geldpaket";
import { HANDELSABGABE_TEST } from "@/game/handelsabgabe-ab";
import { stiftOpenLock, stiftPrice, stiftTeuer, stiftWirksam, type StiftBau, type StiftRow } from "@/game/stiftung";
import { walkChest } from "@/game/economy";
import { CLIENT_PROTOCOL as C } from "./client-protocol";
import { buildFullSchema, dropDatabase } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: Stiftung DB tests must run");
const d = BASE ? describe : describe.skip, D = 864e5, H = 3.6e6, iso = (t: number) => new Date(t).toISOString();
const skript = (n: string) => readFileSync(new globalThis.URL(`../../docs/sql/stiftung-abgabe/${n}.sql`, import.meta.url), "utf8");
const id = (n: number) => `00000000-0000-0000-0000-${(0xab0000 + n).toString(16).padStart(12, "0")}`;
type J = Record<string, unknown>; type V = { v: string; o: string };
/** one stage as the fixture writes it: times in days before now; `zu` = closed */
type Stufe = { bau: StiftBau; nr: number; price: number; paid: number; auf: number; zu?: number };

d("Vorlage Stiftung mit Abgabe", () => {
  const DB = `stiftab_${process.pid}_${Date.now()}`, NOW = Date.now(), AB = NOW - 2 * D, NEU = NOW - 30 * D, STEUER = 500; let sql: postgres.Sql, n = 0;
  const zustand = async () => { const c = await sql.reserve(); try { return ((await c.unsafe(skript("zustand")).simple()) as unknown as J[][]).flat().find((r) => r && "zustand" in r)!; } finally { c.release(); } };
  const abdruck = async () => (await sql`select md5(string_agg(p.oid::regprocedure::text || md5(pg_get_functiondef(p.oid)) || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text)) h from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'`)[0]!["h"];
  const replika = (f: (tx: postgres.TransactionSql) => Promise<unknown>) => sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await f(tx); });
  const schalter = (name: string, wann: number | null) => sql.unsafe(`create or replace function public.${name}(_realm text) returns timestamptz language sql immutable set search_path to 'public' as $$ SELECT CASE WHEN _realm = 'europe' THEN ${wann === null ? "NULL::timestamptz" : `timestamptz '${iso(wann)}'`} END $$`);
  /** a village with Spital and Waage standing, 20.000 Mark taken in `geld` days ago (the chest is then full) */
  const dorf = async (stufen: Stufe[], geld = 1): Promise<V> => { const v = id(++n), o = id(5000 + n);
    await replika(async (tx) => { await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${v}, ${o}, 'Test', ${"Dorf " + n}, ${20 + n * 9}, 140, 'europe', ${iso(NOW - 90 * D)})`;
      await tx`insert into public.village_sites (seed_id, way, certified_at) values (${v}, 'grain', ${iso(NOW - 89 * D)})`; await tx`insert into public.resource_state (seed_id, through_day) values (${v}, ${iso(NOW - D).slice(0, 10)}::date)`;
      await tx`insert into public.resource_ledger (seed_id, resource, amount, kind, ref, at) values (${v}, 'wood', 200, 'prod', 't-w', ${iso(NOW - 80 * D)}), (${v}, 'stone', 200, 'prod', 't-s', ${iso(NOW - 80 * D)})`;
      await tx`insert into public.tax_receipts (seed_id, day, population, households, income, assessed_at, version) values (${v}, 88, 50, 10, ${STEUER}, ${iso(NOW - 2 * D)}, 1)`;
      for (const [item, cost, t] of [["spital1", 0, 85], ["waage1", 0, 85], ["test_money", -20000, 84], ["test_money2", -20000, geld]] as const) await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v}, ${o}, ${item}, ${cost}, ${iso(NOW - t * D)})`;
      for (const s of stufen) { const voll = s.paid >= s.price;
        await tx`insert into public.stift_stages (seed_id, bau, nr, price, paid, opened_at, funded_at, done_at, until_at, kontor) values (${v}, ${s.bau}, ${s.nr}, ${s.price}, ${s.paid}, ${iso(NOW - s.auf * D)}, ${voll ? iso(NOW - s.auf * D + H) : null}, ${s.zu === undefined ? null : iso(NOW - s.zu * D)}, ${s.zu === undefined ? null : iso(NOW - s.zu * D + 14 * D)}, ${s.zu === undefined ? null : 0})`;
        // paid in two deposits where possible
        const teile = s.paid > 1 ? [1, s.paid - 1] : s.paid ? [1] : []; for (const [i, t] of teile.entries()) await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v}, ${o}, ${`stift:${s.bau}:${s.nr}:r${i + 1}`}, ${t}, ${iso(NOW - s.auf * D + H)})`;
        if (s.zu !== undefined) await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v}, ${o}, ${`stift:${s.bau}:${s.nr}`}, 0, ${iso(NOW - s.zu * D)})`; } });
    return { v, o }; };
  const spieler = (v: V, q: string) => sql.begin(async (tx) => { await tx`select set_config('test.uid', ${v.o}, true), set_config('test.role', 'authenticated', true)`; await tx.unsafe("set local role authenticated"); return (await tx.unsafe(`select ${q} r`))[0]!["r"]; }).catch((e: Error) => e.message) as Promise<J | string>;
  const tag = (v: V) => sql`select public.resource_refresh_try(${v.v}, ${iso(NOW).slice(0, 10)}::date)`, kasse = async (v: V) => Number((await sql`select public.village_balance(${v.v}) b`)[0]!["b"]);
  const stufe = async (v: V, bau: StiftBau, nr = 1) => (await sql`select price, paid, price_alt, funded_at is not null voll from public.stift_stages where seed_id = ${v.v} and bau = ${bau} and nr = ${nr}`)[0]!;
  const einzahlungen = async (v: V, bau: StiftBau, nr = 1) => (await sql`select cost from public.purchases where seed_id = ${v.v} and item ~ ${`^stift:${bau}:${nr}:r`} order by created_at, item`).map((r) => Number(r["cost"]));
  const an = async () => { await schalter("stift_abgabe_since", AB); HANDELSABGABE_TEST["europe"] = AB; GELDPAKET_TEST["europe"] = NEU; };

  beforeAll(async () => {
    sql = postgres(await buildFullSchema(BASE!, DB), { max: 4, onnotice: () => {} }); const davor = await abdruck(); expect((await zustand())["zustand"]).toBe("davor");
    await sql.unsafe(skript("vorlage")); const danach = await abdruck(); await sql.unsafe(skript("vorlage")); expect(await abdruck()).toBe(danach); expect(await zustand()).toMatchObject({ zustand: "danach", fremde_rechte: "0" });
    await sql.unsafe(skript("ruecknahme")); expect(await abdruck()).toBe(davor); expect((await zustand())["zustand"]).toBe("davor"); await sql.unsafe(skript("vorlage"));
    await schalter("stift_neu_since", NEU); await schalter("stift_since", NOW - 200 * D); await schalter("resources_since", NOW - 89 * D);
  }, 240000);
  afterAll(async () => { for (const t of [HANDELSABGABE_TEST, GELDPAKET_TEST]) for (const k of Object.keys(t)) delete t[k]; await sql?.end(); await dropDatabase(BASE!, DB); });

  it("applied without a date: price seven daily taxes, no limit, begun stages untouched, whatever is called", async () => {
    GELDPAKET_TEST["europe"] = NEU; const a = await dorf([{ bau: "waage", nr: 1, price: 3500, paid: 3000, auf: 10 }]), vor = await kasse(a); await tag(a);
    expect(await stufe(a, "waage")).toEqual({ price: 3500, paid: 3000, price_alt: null, voll: false }); expect(await kasse(a)).toBe(vor);
    expect(await spieler(a, `public.stift_overview('${a.v}', ${C})`)).toMatchObject({ abgabe: false, price: 3500, wirksam: 0, spital: { lock: null } }); expect(await spieler(a, `public.stift_open('${a.v}', 'spital', ${C})`)).toMatchObject({ price: 3500 });
  });

  it("begun stages in every state of payment: new price, everything beyond it credited in full, also into a full chest; once only; nothing else moves", async () => {
    await an(); const neu = 2000;
    for (const paid of [0, 1, 700, 1999, 2000, 2001, 2600, 3499, 3500]) {
      const voll = await dorf([{ bau: "spital", nr: 1, price: 3500, paid, auf: 10 }], 1), leer = await dorf([{ bau: "spital", nr: 1, price: 3500, paid, auf: 10 }], 50);
      for (const v of [voll, leer]) {
        const vor = await kasse(v), zuviel = Math.max(0, paid - neu); await tag(v);
        expect(await stufe(v, "spital"), `${paid}`).toEqual({ price: neu, paid: Math.min(paid, neu), price_alt: 3500, voll: paid >= neu });
        expect(await kasse(v), `${paid}: the chest receives every Mark`).toBe(vor + zuviel); const e = await einzahlungen(v, "spital"); expect(e.reduce((a, b) => a + b, 0)).toBe(Math.min(paid, neu)); expect(e.filter((x) => x < 0)).toEqual(zuviel ? [-zuviel] : []);
        // again, by every path: nothing more happens
        await sql`select public.stift_umstellen(${v.v})`; await spieler(v, `public.stift_deposit('${v.v}', 'spital', 99, 1, ${C})`); await tag(v); expect(await kasse(v)).toBe(vor + zuviel); expect((await einzahlungen(v, "spital")).length).toBe(e.length);
      }
      // the chest was full before, so an ordinary income would have been lost; the browser computes the same
      if (paid === 3500) { const cap = 1200; expect(walkChest(cap, [{ t: 1, r: 2, v: 1500, k: "a", voll: true }], () => cap)).toBe(cap + 1500); expect(walkChest(cap, [{ t: 1, r: 2, v: 1500, k: "a" }], () => cap)).toBe(cap); expect(await kasse(voll)).toBeGreaterThan(cap); }
    }
  }, 120000);

  it("both Bauten at once; a fully paid stage can be closed right away; older, newer and closed stages keep their price", async () => {
    await an(); const a = await dorf([{ bau: "spital", nr: 1, price: 3500, paid: 3500, auf: 9 }, { bau: "waage", nr: 1, price: 3500, paid: 2100, auf: 20 }]), vor = await kasse(a);
    // the first deliberate step converts as well, without a day being booked before
    expect(await spieler(a, `public.stift_close('${a.v}', 'spital', 0, ${C})`)).toMatchObject({ bau: "spital", nr: 1 }); expect(await kasse(a)).toBe(vor + 1500 + 100); expect(await stufe(a, "waage")).toMatchObject({ price: 2000, paid: 2000, voll: true });
    const b = await dorf([{ bau: "spital", nr: 1, price: 2000, paid: 600, auf: 40 }, { bau: "waage", nr: 1, price: 3500, paid: 3500, auf: 25, zu: 20 }, { bau: "waage", nr: 2, price: 2000, paid: 900, auf: 1 }]), vorher = await kasse(b); await tag(b);
    expect(await stufe(b, "spital")).toMatchObject({ price: 2000, paid: 600, price_alt: null }); expect(await stufe(b, "waage")).toMatchObject({ price: 3500, paid: 3500, price_alt: null }); expect(await stufe(b, "waage", 2)).toMatchObject({ price: 2000, paid: 900, price_alt: null }); expect(await kasse(b)).toBe(vorher);
  });

  it("nobody but the server can credit: a negative deposit by the player or for an unchanged stage is refused", async () => {
    await an(); const a = await dorf([{ bau: "waage", nr: 1, price: 2000, paid: 900, auf: 1 }]);
    expect(await spieler(a, `public.stift_deposit('${a.v}', 'waage', 3, -100, ${C})`)).toBe("bad amount");
    const b = await dorf([{ bau: "waage", nr: 1, price: 3500, paid: 3000, auf: 10 }]); await tag(b); expect(await spieler(b, `public.stift_deposit('${b.v}', 'waage', 4, -100, ${C})`)).toBe("bad amount");
    expect(await spieler(b, `public.stift_umstellen('${b.v}')`)).toMatch(/permission denied/);
    await expect(sql`update public.stift_stages set price = 1, price_alt = 2000 where seed_id = ${b.v}`).rejects.toThrow(/fixed/); await expect(sql`update public.stift_stages set price_alt = null where seed_id = ${b.v}`).rejects.toThrow(/fixed/);
  });

  it("price four daily taxes and at most five per village, Spital and Waage together; open ones count, earlier ones do not; code and database agree", async () => {
    await an(); const zu = (k: number, bau: StiftBau, nr: number, vorher = false): Stufe => ({ bau, nr, price: 2000, paid: 2000, auf: 20 + k, zu: vorher ? 16 + k : 1 });
    const offen: Stufe = { bau: "spital", nr: 9, price: 2000, paid: 10, auf: 8 };
    const faelle: [Stufe[], string | null][] = [[[], null], [[1, 2, 3, 4].map((k) => zu(k, "spital", k)), null], [[1, 2, 3, 4, 5].map((k) => zu(k, "spital", k)), "max"], [[...[1, 2].map((k) => zu(k, "spital", k)), ...[1, 2, 3].map((k) => zu(k, "waage", k))], "max"],
      [[...[1, 2, 3, 4].map((k) => zu(k, "spital", k)), offen], "max"], [[...[1, 2, 3].map((k) => zu(k, "spital", k)), offen], null], [[1, 2, 3, 4, 5, 6].map((k) => zu(k, "spital", k, true)), null]];
    for (const [stufen, soll] of faelle) {
      const v = await dorf(stufen), z = (await spieler(v, `public.stift_overview('${v.v}', ${C})`)) as J & { waage: J }, rows = (await sql`select bau, nr, price, paid, opened_at, funded_at, done_at, until_at, kontor from public.stift_stages where seed_id = ${v.v}`).map((r) => ({ ...r, opened_at: iso(+(r["opened_at"] as Date)), done_at: r["done_at"] && iso(+(r["done_at"] as Date)) })) as unknown as StiftRow[];
      const bought = (await sql`select item, created_at from public.purchases where seed_id = ${v.v}`).map((r) => ({ item: r["item"] as string, at: +(r["created_at"] as Date) })), seed = { realm: "europe" as const, bought };
      const name = JSON.stringify(stufen.map((s) => [s.bau, s.zu])), code = stiftOpenLock({ realm: "europe", seed, bau: "waage", rows, civic: [], civicPaid: 0, lastTax: STEUER, now: NOW })?.why ?? null;
      if (soll === "max") { expect(z.waage["lock"], name).toBe("max"); expect(code, name).toBe("max"); expect(await spieler(v, `public.stift_open('${v.v}', 'waage', ${C})`)).toBe("stage limit"); }
      else { expect(z.waage["lock"], name).toBe(code); expect(code, name).toBeNull(); expect(await spieler(v, `public.stift_open('${v.v}', 'waage', ${C})`), name).toMatchObject({ price: 2000 }); }
      expect(z["wirksam"], name).toBe(stiftWirksam(seed, NOW)); expect(z).toMatchObject({ abgabe: true, price: 2000 }); expect(stiftPrice(STEUER, stiftTeuer("europe", NOW))).toBe(2000);
    }
  }, 60000);

  it("the rollback is refused after the instant", async () => { await an(); await expect(sql.unsafe(skript("ruecknahme"))).rejects.toThrow(/Stichtag ist erreicht/); });
});
