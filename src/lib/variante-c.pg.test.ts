// Variante C, Migration 0192 (Schattenbetrieb) against a throw-away PostgreSQL with the COMPLETE schema
// (full-schema.testkit.ts: every journal migration, files unchanged). BUILD_MAIL_TEST_PG=postgres://… ; own databases.
//
// What is proven here:
//   S  Schattenbetrieb – 0192 changes no existing function except the lock mode of eight named ones, and no existing
//      reader or guard touches the new tables; the Rücknahme restores the schema exactly.
//   D  Differential – the projected balance, the balance at any instant and civic_cash_from_v2 equal the unchanged
//      village_balance / village_balance_walk / civic_cash_from on random histories over every booking path, through the
//      triggers and through the take-over of existing rows, including backdated rows afterwards.
//   T  the cases of the Gegenprüfung (T1–T8, G1–G4): backdating, caps, equal instants, voids, raids, reservations.
//   I  idempotence, abort and restart.
//   P  the consistency probe (money_in_step): what count and sum miss and the fingerprint finds; the check interval.
//   K  keys of derived events (weddings, raids) are unique and stable; when the derived lists are read.
//   W  weddings and the road archive of 0189: history keeps the road bonus, the future loses it.
//   X  tax receipts through the checked ways of 0189 (tax_receipts_book, tax_receipts_sync_guard, economy_sync_strict).
//   C  concurrency with real parallel connections: one village, mutual gifts, foreign-key locks.
//   R  rights.
//
// The business guards (purchase_guard, gift_guard, …) are switched OFF in these databases so that instants and amounts
// can be chosen freely; the lock and booking triggers of 0192 stay on. The session time zone is UTC: the existing chest
// walk orders tax days by `created_at + make_interval(days => d)`, which depends on the session time zone across a
// clock change (finding, docs/variante-c-schattenbetrieb.md) — under UTC, as on the hosted database, old and new agree.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildFullSchema, dropDatabase, migration } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"]))
  throw new Error("BUILD_MAIL_TEST_PG missing: Variante C DB tests must run");
const d = BASE ? describe : describe.skip;

const TAG = "0192_variante_c_schattenbetrieb",
  PREV = "0191_aufgabe_sperre",
  BASE190 = "0190_apply_0188_0189_produktionsfreigabe";
const SINCE = "2026-11-12 00:00:00+00",
  SINCE_MS = Date.parse("2026-11-12T00:00:00Z");
const D = 864e5,
  H = 3.6e6;
const iso = (t: number) => new Date(t).toISOString();
const MONEY_TABLES = [
  "purchases",
  "encounters",
  "twin_works",
  "building_moves",
  "gifts",
  "quest_claims",
  "market_sales",
  "referrals",
  "village_visits",
  "wonder_finds",
  "princely_tasks",
  "tax_receipts",
];
/** The seven functions whose village lock 0192 rewrites, plus tax_spend_lock which it replaces. */
const LOCK_FUNCTIONS = [
  "civic_open(uuid,text,integer)",
  "civic_place(uuid,text)",
  "civic_raise_budget_v2(uuid,text,integer,integer)",
  "ratsbuch_refresh_at(uuid,date)",
  "resource_ledger_guard()",
  "resource_refresh_try(uuid,date)",
  "stift_enter(uuid,text,integer)",
];

type Sql = postgres.Sql;
type V = {
  id: string;
  user: string;
  created: number;
  n: number;
  chest?: number;
  guard?: boolean;
  food?: Set<string>;
};
type Row = Record<string, unknown>;

/** Deterministic random numbers (mulberry32), so a failing history can be replayed. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const uuid = (n: number, p: string) =>
  `${p.repeat(8)}-0000-4000-8000-${String(n).padStart(12, "0")}`;

d("Variante C – Schattenbetrieb (vollständiges Schema, echtes PostgreSQL)", () => {
  const stamp = `${process.pid}_${Date.now()}`;
  const dbs: string[] = [];
  const open: Sql[] = [];
  const urlOf = (name: string) => {
    const u = new globalThis.URL(BASE!);
    u.pathname = `/${name}`;
    return u.toString();
  };
  const connect = (name: string) => {
    const s = postgres(urlOf(name), {
      max: 1,
      onnotice: () => {},
      connection: { TimeZone: "UTC" },
    });
    open.push(s);
    return s;
  };
  /** A database with the full schema (optionally only up to `upTo`), business guards off. */
  const fresh = async (label: string, upTo?: string) => {
    const name = `varc_${label}_${stamp}`;
    dbs.push(name);
    await buildFullSchema(BASE!, name, upTo);
    const sql = connect(name);
    await sql.unsafe(`do $$ declare r record; begin
      for r in select c.relname, t.tgname from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
                where n.nspname = 'public' and not t.tgisinternal and t.tgname not in ('a_tax_spend_lock', 'zz_money_book', 'zz_money_flush', 'tax_receipts_sync_guard', 'first_roads_archive')
                  and c.relname = any (array['seeds','first_roads',${MONEY_TABLES.map((t) => `'${t}'`).join(",")}]) loop
        execute format('alter table public.%I disable trigger %I', r.relname, r.tgname);
      end loop; end $$;`);
    return { sql, name };
  };
  const nowOf = async (sql: Sql) =>
    Number((await sql`select extract(epoch from now()) * 1000 ms`)[0]!["ms"]);

  let vn = 0,
    ctr = 0,
    uniq = 0;
  const village = async (
    sql: Sql,
    created: number,
    pos?: readonly [number, number],
  ): Promise<V> => {
    const n = ++vn,
      id = uuid(n, "a"),
      user = uuid(n, "b");
    await sql`insert into auth.users (id, email) values (${user}, ${"u" + n + "@test"}) on conflict do nothing`;
    await sql`insert into public.seeds (id, name, owner, x, y, hue, created_at, user_id, realm) values (${id}, ${"Dorf" + n}, ${"S" + n}, ${pos ? pos[0] : 10 + ((n * 37) % 480)}, ${pos ? pos[1] : 10 + ((n * 53) % 480)}, 10, ${iso(created)}, ${user}, 'europe')`;
    return { id, user, created, n };
  };
  type Kind =
    | "purchase"
    | "encounter"
    | "twin"
    | "move"
    | "gift"
    | "quest"
    | "market"
    | "referral"
    | "visit"
    | "wonder"
    | "princely"
    | "tax";
  /** One business row with a chosen instant (may lie in the past). Returns the row id where there is one. */
  const book = async (
    sql: Sql,
    v: V,
    kind: Kind,
    at: number,
    amt: number,
    x: { item?: string; other?: V; day?: number } = {},
  ): Promise<string | undefined> => {
    const id = uuid(++ctr, "c"),
      t = iso(at),
      o = x.other;
    let r: Row[];
    switch (kind) {
      case "purchase":
        r =
          await sql`insert into public.purchases (id, seed_id, user_id, item, cost, created_at) values (${id}, ${v.id}, ${v.user}, ${x.item ?? "it" + ctr}, ${amt}, ${t}) returning id`;
        break;
      case "encounter":
        r =
          await sql`insert into public.encounters (id, seed_id, user_id, event, choice, cost, created_at) values (${id}, ${v.id}, ${v.user}, 'merchant', 'pass', ${amt}, ${t}) returning id`;
        break;
      case "twin":
        r =
          await sql`insert into public.twin_works (id, seed_id, partner_id, user_id, work, cost, created_at) values (${id}, ${v.id}, ${o!.id}, ${v.user}, 'bridge', ${amt}, ${t}) on conflict do nothing returning id`;
        break;
      case "move":
        r =
          await sql`insert into public.building_moves (id, seed_id, user_id, item, x, y, cost, created_at) values (${id}, ${v.id}, ${v.user}, 'inn', 1, 1, ${amt}, ${t}) returning id`;
        break;
      case "gift":
        r =
          await sql`insert into public.gifts (id, from_seed, to_seed, user_id, kind, amount, created_at) values (${id}, ${v.id}, ${o!.id}, ${v.user}, 'gift', ${amt}, ${t}) returning id`;
        break;
      case "quest":
        r =
          await sql`insert into public.quest_claims (id, seed_id, user_id, quest, reward, created_at) values (${id}, ${v.id}, ${v.user}, ${"q" + ctr}, ${amt}, ${t}) returning id`;
        break;
      case "market":
        r =
          await sql`insert into public.market_sales (id, seed_id, user_id, day, reward, created_at) values (${id}, ${v.id}, ${v.user}, ${iso(Date.UTC(2000, 0, 1) + ctr * D).slice(0, 10)}, ${amt}, ${t}) returning id`;
        break;
      case "referral":
        r =
          await sql`insert into public.referrals (id, referrer_seed, referee_seed, referee_user, reward, created_at) values (${id}, ${v.id}, ${o!.id}, ${uuid(ctr, "d")}, ${amt}, ${t}) returning id`;
        break;
      case "visit":
        r =
          await sql`insert into public.village_visits (id, visitor_seed, visited_seed, reward, created_at, last_at) values (${id}, ${v.id}, ${o!.id}, ${amt}, ${t}, ${t}) on conflict do nothing returning id`;
        break;
      case "wonder":
        r =
          await sql`insert into public.wonder_finds (id, seed_id, site, realm, first, reward, created_at) select ${id}, ${v.id}, w.key, 'europe', false, ${amt}, ${t} from public.wonder_sites w order by w.key offset ${ctr % 500} limit 1 on conflict do nothing returning id`;
        break;
      case "princely":
        r =
          await sql`insert into public.princely_tasks (id, seed_id, step, task, reward, accepted_at, done_at) values (${id}, ${v.id}, ${ctr}, 'court', ${amt}, ${t}, ${t}) returning id`;
        break;
      case "tax": {
        // the one permitted way since 0189: the checked booking under the village lock with the world revision
        const [b] =
          await sql`select public.tax_receipts_book(${v.id}, ${sql.json([{ day: x.day!, population: 10, households: 3, income: amt, assessed_at: "2026-11-01T00:00:00Z", version: 1 }])},
            coalesce((select w.rev from public.village_world_rev w where w.seed_id = ${v.id}), 0)) b`;
        r = (b!["b"] as { inserted: number }).inserted ? [{ id: v.id }] : [];
        break;
      }
    }
    return r[0]?.["id"] as string | undefined;
  };
  /** A random history over every booking path: chests, guard, supply buildings, backdating, many equal instants. */
  const history = async (sql: Sql, vs: V[], r: () => number, now: number, n: number) => {
    const kinds = [
      "purchase",
      "purchase",
      "purchase",
      "encounter",
      "twin",
      "move",
      "gift",
      "gift",
      "quest",
      "market",
      "referral",
      "visit",
      "princely",
      "wonder",
      "tax",
      "tax",
      "tax",
      "ankauf",
      "kontor",
    ];
    const shared = Array.from(
      { length: 6 },
      () => SINCE_MS + Math.floor(r() * (now - SINCE_MS - 6e4)),
    );
    for (let i = 0; i < n; i++) {
      const v = vs[Math.floor(r() * vs.length)]!,
        other = vs[(vs.indexOf(v) + 1 + Math.floor(r() * (vs.length - 1))) % vs.length]!;
      const lo = Math.max(v.created, SINCE_MS - 3 * D);
      let at =
        r() < 0.25
          ? shared[Math.floor(r() * shared.length)]!
          : lo + Math.floor(r() * (now - 6e4 - lo));
      if (at < v.created) at = v.created + 1000;
      const k = kinds[Math.floor(r() * kinds.length)]!;
      if (k === "tax") {
        const days = Math.floor((now - v.created) / D);
        if (days >= 1)
          await book(sql, v, "tax", 0, Math.floor(r() * 90), { day: 1 + Math.floor(r() * days) });
      } else if (k === "ankauf")
        await book(sql, v, "purchase", Math.floor(at / D) * D, -(1 + Math.floor(r() * 40)), {
          item: "ankauf:" + ++uniq,
        });
      else if (k === "kontor")
        await book(sql, v, "purchase", Math.floor(at / D) * D + 1000, 5 + Math.floor(r() * 60), {
          item: "spital1:k" + ++uniq,
        });
      else if (k === "purchase") {
        const q = r();
        if (q < 0.12 && (v.chest ?? 1) < 4) {
          v.chest = (v.chest ?? 1) + 1;
          await book(sql, v, "purchase", at, 50 + Math.floor(r() * 200), {
            item: "chest" + v.chest,
          });
        } else if (q < 0.16 && !v.guard) {
          v.guard = true;
          await book(sql, v, "purchase", at, 80, { item: "guard" });
        } else if (q < 0.3) {
          const f = ["fisher", "hunter", "granary", "dairy", "herbs", "healer"][
            Math.floor(r() * 6)
          ]!;
          v.food ??= new Set();
          const first = !v.food.has(f);
          v.food.add(f);
          await book(sql, v, "purchase", at, 20 + Math.floor(r() * 100), {
            item: first ? f : f + ++uniq,
          });
        } else await book(sql, v, "purchase", at, Math.floor(r() * 500));
      } else if (k === "encounter") await book(sql, v, "encounter", at, Math.floor(r() * 110) - 30);
      else if (k === "gift") await book(sql, v, "gift", at, r() < 0.5 ? 25 : 40, { other });
      else if (k === "twin" || k === "referral" || k === "visit")
        await book(sql, v, k, at, 20 + Math.floor(r() * 280), { other });
      else if (k === "move") await book(sql, v, "move", at, 10 + Math.floor(r() * 90));
      else await book(sql, v, k as Kind, at, 5 + Math.floor(r() * (k === "quest" ? 600 : 60)));
    }
  };
  /** New against old for one village, in ONE transaction (same now()): balance now, balance at sampled instants (random,
   *  and exactly on / 1 ms around event instants), civic_cash_from, and the self-check. Returns the differences. */
  const compare = async (
    sql: Sql,
    v: V,
    r: () => number,
    now: number,
    samples = 10,
  ): Promise<string[]> => {
    const bad: string[] = [];
    await sql.begin(async (tx) => {
      await tx`select public.money_settle(${v.id})`;
      const [b] =
        await tx`select public.village_balance(${v.id}) o, (select balance from public.village_accounts where seed_id = ${v.id}) n`;
      if (b!["o"] !== b!["n"]) bad.push(`Dorf ${v.n} jetzt: Bestand ${b!["o"]}, neu ${b!["n"]}`);
      for (const x of await tx`select * from public.money_verify(${v.id})`)
        bad.push(`Dorf ${v.n} verify ${x["problem"]}: ${x["detail"]}`);
      const evs =
        await tx`select occurred_at from public.village_money_events where seed_id = ${v.id} and voided_at is null`;
      for (let i = 0; i < samples; i++) {
        let t = SINCE_MS + Math.floor(r() * (now - SINCE_MS));
        if (evs.length && i % 2)
          t =
            (evs[Math.floor(r() * evs.length)]!["occurred_at"] as Date).getTime() +
            [-1, 0, 1][i % 3]!;
        const ts = iso(t);
        const [x] =
          await tx`select public.village_balance_walk(${v.id}, ${SINCE}, ${ts}) o, public.money_balance_at(${v.id}, ${ts}) n, public.civic_cash_from(${v.id}, ${ts}) co, public.civic_cash_from_v2(${v.id}, ${ts}) cn`;
        if (x!["o"] !== x!["n"])
          bad.push(`Dorf ${v.n} Stand bei ${ts}: Bestand ${x!["o"]}, neu ${x!["n"]}`);
        if (x!["co"] !== x!["cn"])
          bad.push(`Dorf ${v.n} civic_cash_from(${ts}): Bestand ${x!["co"]}, neu ${x!["cn"]}`);
      }
    });
    return bad;
  };
  const settle = async (sql: Sql, v: V) =>
    (await sql`select public.money_settle(${v.id}) b`)[0]!["b"] as number;
  /** Fingerprint of everything stored for a village: events with projection and voids, sequence, balance. */
  const state = async (sql: Sql, v: V) =>
    JSON.stringify(
      (
        await sql`select md5(coalesce(string_agg(event_key || ':' || occurred_at || ':' || amount || ':' || coalesce(net::text, '-') || ':' || coalesce(balance_after::text, '-') || ':' || (voided_at is null), '|' order by id), '')) h, count(*)::int n,
    (select last_seq::int from public.village_accounts where seed_id = ${v.id}) seq, (select balance from public.village_accounts where seed_id = ${v.id}) b from public.village_money_events where seed_id = ${v.id}`
      )[0],
    );
  const facts = async (sql: Sql) => ({
    fn: Object.fromEntries(
      (
        await sql`select p.oid::regprocedure::text s, pg_get_functiondef(p.oid) d, coalesce(p.proacl::text, '') a, pg_get_userbyid(p.proowner) o from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f'`
      ).map((r) => [r["s"] as string, `${r["d"]}\n-- acl ${r["a"]} owner ${r["o"]}`]),
    ) as Record<string, string>,
    trg: (
      await sql`select c.relname || '.' || t.tgname || ': ' || pg_get_triggerdef(t.oid) x from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and not t.tgisinternal order by 1`
    ).map((r) => r["x"] as string),
    rel: (
      await sql`select c.relname || ' ' || c.relkind::text || ' ' || c.relrowsecurity::text || ' ' || coalesce(c.relacl::text, '') x from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r', 'S', 'i') order by 1`
    ).map((r) => r["x"] as string),
  });

  let main: Sql, NOW: number;
  /** A village founded AFTER the fixed start: opening 160, no dowry and no raid in its first two days — exact sums. */
  const young = async () => {
    const v = await village(main, NOW - 1.5 * D);
    return Object.assign(v, { t: (h: number) => v.created + h * H });
  };

  beforeAll(async () => {
    ({ sql: main } = await fresh("main"));
    NOW = await nowOf(main);
  }, 600000);
  afterAll(async () => {
    for (const s of open) await s.end({ timeout: 5 }).catch(() => {});
    if (BASE) for (const name of dbs) await dropDatabase(BASE, name);
  }, 600000);

  // ================================================================ S – Schattenbetrieb =====================================
  it("S1 Schattenbetrieb: gegenüber dem Schema ohne 0192 ändern sich genau tax_spend_lock und die sieben benannten Funktionen, diese nur in der Sperranweisung; neu sind nur money_*, civic_cash_from_v2 und der Schutz der Ereignistabelle", async () => {
    const { sql: old } = await fresh("alt", PREV);
    const a = await facts(old),
      b = await facts(main);
    const changed = Object.keys(a.fn)
      .filter((k) => a.fn[k] !== b.fn[k])
      .sort();
    expect(changed).toEqual([...LOCK_FUNCTIONS, "tax_spend_lock()"].sort());
    for (const k of LOCK_FUNCTIONS) {
      // exactly one village lock, and the new definition is the old one with that single clause replaced
      expect((a.fn[k]!.match(/FROM public\.seeds[^;]*FOR UPDATE;/g) ?? []).length, k).toBe(1);
      expect(b.fn[k], k).toBe(
        a.fn[k]!.replace(/(FROM public\.seeds[^;]*)FOR UPDATE;/, "$1FOR NO KEY UPDATE;"),
      );
    }
    expect(Object.keys(a.fn).filter((k) => !(k in b.fn))).toEqual([]);
    const added = Object.keys(b.fn).filter((k) => !(k in a.fn));
    expect(
      added.every((k) =>
        /^(money_[a-z_0-9]+|civic_cash_from_v2|village_money_events_keep)\(/.test(k),
      ),
      added.join(", "),
    ).toBe(true);
    // triggers: every trigger of the schema without 0192 is still there unchanged, except the lock trigger (now on twelve
    // tables, for INSERT, UPDATE and DELETE); added are only the triggers of 0192
    const gone = a.trg.filter((t) => !b.trg.includes(t)),
      came = b.trg.filter((t) => !a.trg.includes(t));
    expect(
      gone.every((t) => /\.a_tax_spend_lock: /.test(t)),
      gone.join("\n"),
    ).toBe(true);
    expect(gone).toHaveLength(5);
    expect(
      came.every((t) =>
        /\.(a_tax_spend_lock|zz_money_book|zz_money_flush|village_money_events_keep): /.test(t),
      ),
      came.join("\n"),
    ).toBe(true);
    expect(came).toHaveLength(12 * 3 + 1);
    for (const t of [
      "tax_receipts.tax_receipts_sync_guard",
      "first_roads.first_roads_archive",
      "road_archive.road_archive_guard",
      "wedding_receipts.wedding_receipts_guard",
    ])
      expect(
        b.trg.some((x) => x.startsWith(t + ": ")),
        t,
      ).toBe(true);
    // no function in public locks the village row with FOR UPDATE any more
    expect(
      (
        await main`select p.oid::regprocedure::text s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosrc ~* 'seeds[^;]*FOR UPDATE'`
      ).map((r) => r["s"]),
    ).toEqual([]);
  });

  it("S2 Schattenbetrieb: keine bestehende Funktion liest oder schreibt die neuen Tabellen oder ruft die neuen Funktionen auf – Wächter und Lesefunktionen rechnen wie zuvor", async () => {
    const users = (
      await main`select p.oid::regprocedure::text s from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.prosrc ~ '(village_accounts|village_money_events|\\mmoney_[a-z_]+\\(|civic_cash_from_v2)'`
    ).map((r) => r["s"] as string);
    expect(
      users.every((s) =>
        /^(money_[a-z_0-9]+|civic_cash_from_v2|tax_spend_lock|village_money_events_keep)\(/.test(s),
      ),
      users.join(", "),
    ).toBe(true);
    // the money readers of the guards are byte-identical to the schema without 0192 (S1 already proved it for all functions)
    for (const f of [
      "village_balance(uuid)",
      "village_balance_walk(uuid,timestamp with time zone,timestamp with time zone)",
      "civic_cash_from(uuid,timestamp with time zone)",
      "wedding_money_check(uuid,integer)",
    ])
      expect(
        (await main`select to_regprocedure(${"public." + f}) is not null ok`)[0]!["ok"],
        f,
      ).toBe(true);
  });

  it("S3 Schattenbetrieb: die Trigger – a_tax_spend_lock und zz_money_book auf genau den zwölf Geldtabellen, der Sperr-Trigger feuert als erster", async () => {
    const t =
      await main`select c.relname r, t.tgname n, (t.tgtype & 2) = 2 before, t.tgtype from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace ns on ns.oid = c.relnamespace
      where ns.nspname = 'public' and not t.tgisinternal and t.tgname in ('a_tax_spend_lock', 'zz_money_book') order by 1, 2`;
    expect(
      t
        .filter((x) => x["n"] === "a_tax_spend_lock")
        .map((x) => x["r"])
        .sort(),
    ).toEqual([...MONEY_TABLES].sort());
    expect(
      t
        .filter((x) => x["n"] === "zz_money_book")
        .map((x) => x["r"])
        .sort(),
    ).toEqual([...MONEY_TABLES].sort());
    expect(t.every((x) => (x["n"] === "a_tax_spend_lock") === x["before"])).toBe(true);
    for (const table of MONEY_TABLES) {
      const first = (
        await main`select t.tgname n from pg_trigger t where t.tgrelid = ${"public." + table}::regclass and not t.tgisinternal and (t.tgtype & 2) = 2 and (t.tgtype & 1) = 1 order by t.tgname limit 1`
      )[0]!["n"];
      expect(first, table).toBe("a_tax_spend_lock");
    }
    // for INSERT, UPDATE and DELETE separately, on each of the twelve tables: the lock trigger is the first BEFORE ROW
    // trigger and the booking trigger the last AFTER ROW trigger (PostgreSQL fires same-kind triggers in name order)
    const order = await main`
      select c.relname r, ev.name ev, (t.tgtype & 2) = 2 before, array_agg(t.tgname::text order by t.tgname) names
        from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace ns on ns.oid = c.relnamespace,
             (values ('INSERT', 4), ('DELETE', 8), ('UPDATE', 16)) ev(name, bit)
       where ns.nspname = 'public' and not t.tgisinternal and c.relname = any (${MONEY_TABLES}) and (t.tgtype & ev.bit) = ev.bit and (t.tgtype & 1) = 1
       group by 1, 2, 3`;
    expect(order).toHaveLength(MONEY_TABLES.length * 3 * 2);
    for (const o of order) {
      const names = o["names"] as string[];
      if (o["before"]) expect(names[0], `${o["r"]} BEFORE ${o["ev"]}`).toBe("a_tax_spend_lock");
      else expect(names[names.length - 1], `${o["r"]} AFTER ${o["ev"]}`).toBe("zz_money_book");
      // for UPDATE and DELETE the only other BEFORE trigger of the stock is the tax guard of 0189 (UPDATE on tax_receipts):
      // it refuses or passes the row unchanged, it never alters it — nothing changes a row after the lock was taken
      if (o["before"] && o["ev"] !== "INSERT")
        expect(names, `${o["r"]} BEFORE ${o["ev"]}`).toEqual(
          o["r"] === "tax_receipts" && o["ev"] === "UPDATE"
            ? ["a_tax_spend_lock", "tax_receipts_sync_guard"]
            : ["a_tax_spend_lock"],
        );
    }
    // statement level: exactly zz_money_flush (AFTER, once per statement) on each table; no INSTEAD OF or TRUNCATE trigger
    const stmt =
      await main`select c.relname r, t.tgname n, (t.tgtype & 2) = 2 before, t.tgtype & 28 ev from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace ns on ns.oid = c.relnamespace
          where ns.nspname = 'public' and not t.tgisinternal and c.relname = any (${MONEY_TABLES}) and ((t.tgtype & 1) = 0 or (t.tgtype & 64) = 64 or (t.tgtype & 32) = 32) order by 1`;
    expect(stmt.map((x) => x["r"])).toEqual([...MONEY_TABLES].sort());
    expect(stmt.every((x) => x["n"] === "zz_money_flush" && !x["before"] && x["ev"] === 28)).toBe(
      true,
    );
  });
  /** The state check a migration carries (text between its $…_pruef$ marks), run as the migration runs it. */
  /** Body fingerprints of the two functions migration 0191 (Aufgabe-Sperre) changed; 0192 requires and never touches them. */
  const LOCK_0191 = {
    abandon: "df878dbca9ff93e52005e56470666bc6",
    purge: "8789098f0e18d424a78c782b6d6707da",
  };
  const lock0191 = async (sql: Sql) =>
    (
      await sql`select (select md5(prosrc) from pg_proc where oid = 'public.abandon_village(uuid)'::regprocedure) abandon,
                       (select md5(prosrc) from pg_proc where oid = 'public.purge_user_data(uuid)'::regprocedure) purge`
    )[0] as Row;
  const stateCheck = async (sql: Sql, tag: string, mark: string) => {
    const text = migration(tag),
      i = text.indexOf(mark) + mark.length,
      q = text.slice(i, text.indexOf(mark, i));
    return (
      await sql.begin(async (tx) => {
        await tx.unsafe("set local search_path = ''");
        return await tx.unsafe(q);
      })
    )[0] as Row;
  };
  const undoText = () =>
    readFileSync(
      new globalThis.URL("../../docs/sql/0192/03_ruecknahme.sql", import.meta.url),
      "utf8",
    );

  it("S4 Rücknahme: docs/sql/0192/03_ruecknahme.sql stellt jede Funktion (Definition, Rechte, Eigentümer), jeden Trigger und jede Tabelle des Schemas ohne 0192 wieder her; Fachtabellen und alles aus 0189 bleiben unberührt – Straßenarchiv, Weltstand-Marke, Schalter der geprüften Buchungswege, Quarantäne, Steuerwächter; die Zustandsprüfung von 0189 meldet vorher wie nachher 32 von 32", async () => {
    const { sql } = await fresh("rueck", PREV);
    const before = await facts(sql),
      now = await nowOf(sql);
    await sql.unsafe(migration(TAG));
    const v = await village(sql, now - 30 * D, [200, 200]),
      w = await village(sql, now - 30 * D, [210, 200]),
      q = await village(sql, now - 30 * D);
    for (let i = 0; i < 12; i++)
      await book(sql, v, i % 3 ? "purchase" : "quest", now - (10 - i / 2) * D, 20 + i);
    await book(sql, v, "gift", now - D, 25, { other: q });
    await book(sql, v, "tax", 0, 33, { day: 2 }); // the checked way: sets strict_since
    await sql`insert into public.wedding_quarantine (seed_id, reason) values (${q.id}, 'legacy_divergent')`;
    await sql`insert into public.first_roads (seed_id, user_id, target_id, created_at) values (${v.id}, ${v.user}, ${w.id}, ${iso(now - 20 * D)}), (${w.id}, ${w.user}, ${v.id}, ${iso(now - 20 * D)})`;
    await sql.begin(async (tx) => {
      await tx`delete from public.first_roads where seed_id = ${w.id} or target_id = ${w.id}`;
      await tx`delete from public.seeds where id = ${w.id}`;
    });
    const kept = async () =>
      JSON.stringify(
        await sql`select (select count(*)::int from public.purchases) p, (select count(*)::int from public.quest_claims) q, (select count(*)::int from public.gifts) g, public.village_balance(${v.id}) b, public.village_balance(${q.id}) bq,
          (select md5(string_agg(t::text, '|' order by t.seed_id, t.day)) from public.tax_receipts t) tax,
          (select md5(string_agg(r::text, '|' order by r.id)) from public.road_archive r) archive,
          (select md5(string_agg(r::text, '|' order by r.seed_id)) from public.village_world_rev r) rev,
          (select strict_since from public.economy_sync_state) strict,
          (select md5(string_agg(r::text, '|' order by r.id)) from public.wedding_quarantine r) quarantine,
          (select count(*)::int from public.integrity_events) integrity`,
      );
    const data = await kept();
    expect(JSON.parse(data)[0]).toMatchObject({ p: 8, q: 4, g: 1 });
    expect(JSON.parse(data)[0].archive).not.toBeNull();
    expect(JSON.parse(data)[0].strict).not.toBeNull();
    expect(JSON.parse(data)[0].quarantine).not.toBeNull();
    expect(
      await stateCheck(sql, "0189_strassenarchiv_wirtschaftsintegritaet", "$samenland_0189_pruef$"),
    ).toMatchObject({ passt: 32, erwartet: 32 });
    expect(
      (await sql`select count(*)::int n from public.village_money_events`)[0]!["n"],
    ).toBeGreaterThan(10);

    await sql.unsafe(undoText());

    expect(await facts(sql)).toEqual(before);
    expect(await kept()).toBe(data);
    expect(
      await stateCheck(sql, "0189_strassenarchiv_wirtschaftsintegritaet", "$samenland_0189_pruef$"),
    ).toMatchObject({ passt: 32, erwartet: 32 });
    expect(await stateCheck(sql, TAG, "$samenland_0192_pruef$")).toMatchObject({
      passt: 0,
      fehlt: 34,
      weicht_ab: 0,
    });
    // the guards of 0189 work as before: the direct tax receipt is refused, the checked way books
    await expect(
      sql`insert into public.tax_receipts (seed_id, day, population, households, income, assessed_at) values (${v.id}, 3, 10, 3, 5, now())`,
    ).rejects.toThrow(/server outdated/);
    expect(await book(sql, v, "tax", 0, 34, { day: 3 })).toBe(v.id);
    await book(sql, v, "gift", now - H, 25, { other: q });
    expect((await sql`select count(*)::int n from public.gifts`)[0]!["n"]).toBe(2);
  });

  it("S6 Rücknahme ist EINE Anweisung, wiederholbar und unverändert als Folgemigration tauglich: ein Lauf in einer Datenbank ohne 0192 und ein zweiter Lauf ändern nichts; das Journal wird nie angefasst; danach lässt sich 0192 erneut einspielen und rechnet wie der Bestand", async () => {
    const undo = undoText();
    const code = undo
      .split("\n")
      .filter((l) => !l.startsWith("--"))
      .join("\n")
      .trim();
    expect(code.startsWith("DO $samenland_0192_ruecknahme$")).toBe(true);
    expect(code.endsWith("END $samenland_0192_ruecknahme$;")).toBe(true); // one DO statement, nothing after it
    expect(code).not.toMatch(/__drizzle_migrations/);
    expect(code).not.toMatch(
      /road_archive|village_world_rev|economy_sync|tax_receipts_sync_guard|tax_receipts_book|wedding_|integrity_events/,
    );
    const { sql } = await fresh("rueck2", PREV);
    const before = await facts(sql),
      now = await nowOf(sql);
    await sql.unsafe(undo); // never applied: no change
    expect(await facts(sql)).toEqual(before);
    await sql.unsafe(migration(TAG));
    const v = await village(sql, now - 20 * D);
    for (let i = 0; i < 8; i++)
      await book(sql, v, i % 2 ? "purchase" : "quest", now - (10 - i) * D, 30 + i);
    await sql.unsafe(undo);
    expect(await facts(sql)).toEqual(before);
    await sql.unsafe(undo); // second run
    expect(await facts(sql)).toEqual(before);
    await sql.unsafe(migration(TAG)); // re-entry
    expect(await stateCheck(sql, TAG, "$samenland_0192_pruef$")).toMatchObject({
      passt: 34,
      fehlt: 0,
      weicht_ab: 0,
    });
    expect(await compare(sql, v, rng(41), now)).toEqual([]);
  });

  it("S7 Prüfpakete passen zur Migrationsdatei: der Journal-Hash (sha256 der Datei) steht in 01 und 02, die Rumpf-Hashes der acht Funktionen in 02 sind die der eingespielten Datenbank, die in 01 die des Schemas ohne 0192", async () => {
    const read = (f: string) =>
      readFileSync(new globalThis.URL("../../" + f, import.meta.url), "utf8");
    const sha = createHash("sha256")
      .update(read(`drizzle/migrations/${TAG}.sql`))
      .digest("hex");
    const pre = read("docs/sql/0192/01_vorher.sql"),
      post = read("docs/sql/0192/02_nachher.sql");
    expect(pre).toContain(sha);
    expect(post).toContain(sha);
    // the read-only state check carries the same query as the migration, word for word
    const text = read(`drizzle/migrations/${TAG}.sql`),
      mark = "$samenland_0192_pruef$",
      i = text.indexOf(mark) + mark.length;
    expect(read("docs/sql/0192/04_zustand.sql")).toContain(
      text.slice(i, text.indexOf(mark, i)).trim(),
    );
    const { sql: old } = await fresh("alt2", PREV);
    for (const [db, file] of [
      [old, pre],
      [main, post],
    ] as const)
      for (const f of [...LOCK_FUNCTIONS, "tax_spend_lock()"]) {
        const md5 = (
          await db`select md5(p.prosrc) m from pg_proc p where p.oid = to_regprocedure(${"public." + f})`
        )[0]!["m"] as string;
        expect(file, f).toContain(`'${md5}'`);
      }
  });

  it("S8 der installierte drizzle-Migrator (derselbe wie in migration-atomar-0188-0189) spielt aus dem Stand von 0190 die Journalfolge 0191 (Aufgabe-Sperre) → 0192 in dieser Reihenfolge ein und registriert Hash und Journal-Zeitpunkt beider Dateien; die Sperre aus 0191 liegt danach unverändert vor; alle 34 Stellen liegen vor, die Schattentabellen sind leer, 0189 meldet weiter 32 von 32; ein zweiter Lauf findet nichts zu tun", async () => {
    const { sql, name } = await fresh("mig", BASE190);
    const dir = new globalThis.URL("../../drizzle/migrations", import.meta.url).pathname;
    const journal = (
      JSON.parse(readFileSync(join(dir, "meta", "_journal.json"), "utf8")) as {
        entries: { tag: string; when: number }[];
      }
    ).entries;
    const whenOf = (tag: string) => journal.find((e) => e.tag === tag)!.when;
    const sha = (tag: string) => createHash("sha256").update(migration(tag)).digest("hex");
    expect(journal.slice(-3).map((e) => e.tag)).toEqual([BASE190, PREV, TAG]);
    expect(whenOf(PREV)).toBeGreaterThan(whenOf(BASE190));
    expect(whenOf(TAG)).toBeGreaterThan(whenOf(PREV));
    for (let i = 1; i < journal.length; i++)
      expect(journal[i]!.when, journal[i]!.tag).toBeGreaterThan(journal[i - 1]!.when);
    await sql.unsafe(
      "create schema drizzle; create table drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)",
    );
    await sql`insert into drizzle.__drizzle_migrations (hash, created_at) values (${sha(BASE190)}, ${whenOf(BASE190)})`;
    const registry = async () =>
      (await sql`select hash, created_at from drizzle.__drizzle_migrations order by id`).map(
        (r) => `${r["hash"]}/${r["created_at"]}`,
      );
    const run = postgres(urlOf(name), { max: 1, onnotice: () => {} });
    open.push(run);
    await migrate(drizzle(run), { migrationsFolder: dir });
    expect(await registry()).toEqual([
      `${sha(BASE190)}/${whenOf(BASE190)}`,
      `${sha(PREV)}/${whenOf(PREV)}`,
      `${sha(TAG)}/${whenOf(TAG)}`,
    ]);
    expect(await stateCheck(sql, TAG, "$samenland_0192_pruef$")).toMatchObject({
      passt: 34,
      fehlt: 0,
      weicht_ab: 0,
      erwartet: 34,
    });
    expect(
      await stateCheck(sql, "0189_strassenarchiv_wirtschaftsintegritaet", "$samenland_0189_pruef$"),
    ).toMatchObject({ passt: 32, erwartet: 32 });
    expect(
      (
        await sql`select (select count(*) from public.village_accounts)::int a, (select count(*) from public.village_money_events)::int e`
      )[0],
    ).toEqual({ a: 0, e: 0 });
    expect(await lock0191(sql)).toEqual(LOCK_0191);
    const after = await facts(sql);
    await migrate(drizzle(run), { migrationsFolder: dir });
    expect(await registry()).toHaveLength(3);
    expect(await facts(sql)).toEqual(after);
  });

  it("S9 Voraussetzung 0191 (Aufgabe-Sperre): ohne 0191 bricht 0192 ab; weicht eine der beiden Funktionen ab, bricht 0192 ab; gibt es das Migrationsregister und 0191 steht nicht darin, bricht 0192 ab – jedes Mal ohne jede Änderung; mit Eintrag läuft sie", async () => {
    const text = migration(TAG);
    const sha0191 = createHash("sha256").update(migration(PREV)).digest("hex");
    expect(text).toContain(`sperre_abandon CONSTANT text := '${LOCK_0191.abandon}'`);
    expect(text).toContain(`sperre_purge   CONSTANT text := '${LOCK_0191.purge}'`);
    expect(text).toContain(`sperre_datei   CONSTANT text := '${sha0191}'`);
    // (a) a database at 0190: the lock of 0191 is missing
    const { sql: ohne } = await fresh("s9a", BASE190);
    const before = await facts(ohne);
    await expect(ohne.unsafe(text)).rejects.toThrow(
      /0192: Migration 0191 \(Aufgabe-Sperre\) liegt nicht in der erwarteten Fassung vor/,
    );
    expect(await facts(ohne)).toEqual(before);
    // (b) a database at 0191 in which one of the two functions differs
    const { sql } = await fresh("s9b", PREV);
    expect(await lock0191(sql)).toEqual(LOCK_0191);
    const def = (
      await sql`select pg_get_functiondef('public.purge_user_data(uuid)'::regprocedure) d`
    )[0]!["d"] as string;
    const start = await facts(sql);
    await sql.unsafe(def.replace("BEGIN\n", "BEGIN\n  -- abweichend\n"));
    const changed = await facts(sql);
    expect(changed).not.toEqual(start);
    await expect(sql.unsafe(text)).rejects.toThrow(
      /0192: Migration 0191 \(Aufgabe-Sperre\) liegt nicht in der erwarteten Fassung vor/,
    );
    expect(await facts(sql)).toEqual(changed);
    await sql.unsafe(def);
    expect(await facts(sql)).toEqual(start);
    // (c) the registry exists, 0191 is not in it
    await sql.unsafe(
      "create schema drizzle; create table drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)",
    );
    await sql`insert into drizzle.__drizzle_migrations (hash, created_at) values ('anderer-hash', 1)`;
    await expect(sql.unsafe(text)).rejects.toThrow(
      /0192: Migration 0191 \(Aufgabe-Sperre\) ist im Migrationsregister nicht eingetragen/,
    );
    expect(await facts(sql)).toEqual(start);
    // with the entry it runs; the lock of 0191 is untouched
    await sql`insert into drizzle.__drizzle_migrations (hash, created_at) values (${sha0191}, 2)`;
    await sql.unsafe(text);
    expect(await stateCheck(sql, TAG, "$samenland_0192_pruef$")).toMatchObject({
      passt: 34,
      erwartet: 34,
    });
    expect(await lock0191(sql)).toEqual(LOCK_0191);
    // the rollback leaves 0191 alone
    await sql.unsafe(undoText());
    expect(await lock0191(sql)).toEqual(LOCK_0191);
    expect(await facts(sql)).toEqual(start);
  }, 300000);

  it("S5 Wiederholungsschutz (wie 0188/0189): die Migration ist EINE Anweisung; ein zweiter Lauf erkennt alle 34 Stellen in der erwarteten Fassung und tut nichts; in einem Teilzustand (eine Funktion fehlt, eine weicht ab, ein Trigger fehlt) bricht sie mit Befund ab und ändert nichts", async () => {
    const text = migration(TAG);
    const code = text
      .split("\n")
      .filter((l) => !l.startsWith("--"))
      .join("\n")
      .trim();
    expect(code.startsWith("DO $samenland_0192_atomar$")).toBe(true);
    expect(code.endsWith("END $samenland_0192_atomar$;")).toBe(true);
    expect(text).not.toMatch(/statement-breakpoint/);
    const inner = text.slice(
      text.indexOf("EXECUTE $samenland_0192_text$") + 29,
      text.lastIndexOf("$samenland_0192_text$;"),
    );
    expect(text).toContain(
      "SHA-256 des eingebetteten Textes: " + createHash("sha256").update(inner).digest("hex"),
    );
    const before = await facts(main);
    expect(await stateCheck(main, TAG, "$samenland_0192_pruef$")).toMatchObject({
      passt: 34,
      fehlt: 0,
      weicht_ab: 0,
      erwartet: 34,
    });
    await main.unsafe(text);
    expect(await facts(main)).toEqual(before);
    const { sql } = await fresh("teil");
    const whole = await facts(sql);
    for (const damage of [
      "drop function public.money_check_interval()",
      "create or replace function public.money_check_interval() returns interval language sql immutable set search_path to 'public' as $$ select interval '2 days' $$",
      "drop trigger zz_money_flush on public.gifts",
      "alter table public.village_accounts add column extra integer",
    ]) {
      await expect(
        sql.begin(async (tx) => {
          await tx.unsafe(damage);
          await tx.unsafe(text);
        }),
      ).rejects.toThrow(/0192: TEILZUSTAND ODER ABWEICHUNG/);
      expect(await facts(sql), damage).toEqual(whole);
    }
  });

  // ================================================================ D – Differential ========================================
  it("D1 Differential über die Trigger: zufällige Historien über alle zwölf Buchungswege mit Truhen, Wache, Steuertagen, Mitgiften, Überfällen, gleichen Zeitpunkten und Rückdatierung – Kontostand, Stand zu Stichzeiten und civic_cash_from wie der Bestand", async () => {
    let bad: string[] = [],
      checks = 0,
      events = 0;
    for (const run of [1, 2, 3]) {
      const { sql } = await fresh("d1_" + run);
      const now = await nowOf(sql),
        r = rng(run * 1000);
      const vs: V[] = [];
      for (let i = 0; i < 5; i++)
        vs.push(await village(sql, now - (12 + Math.floor(r() * 75)) * D - Math.floor(r() * D)));
      await history(sql, vs, r, now, 220);
      for (const v of vs) {
        bad = bad.concat((await compare(sql, v, r, now, 12)).map((x) => `[Lauf ${run}] ${x}`));
        checks += 25;
      }
      await history(sql, vs, r, now, 50); // further, mostly backdated rows on the projected stock
      for (const v of vs) {
        bad = bad.concat(
          (await compare(sql, v, r, now, 8)).map((x) => `[Lauf ${run} +rückdatiert] ${x}`),
        );
        checks += 17;
      }
      const k = (
        await sql`select count(*)::int n, count(distinct kind)::int k from public.village_money_events where voided_at is null`
      )[0]!;
      events += k["n"] as number;
      expect(k["k"]).toBeGreaterThanOrEqual(14); // every booking path and all three derived kinds occur
    }
    expect(bad, `${checks} Vergleiche, ${events} Ereignisse`).toEqual([]);
  }, 900000);

  it("D2 Differential über die Übernahme: Altbestand ohne 0192 angelegt, dann 0192 eingespielt – erste Berührung übernimmt das Dorf; danach rückdatierte Buchungen (K1) – alles wie der Bestand", async () => {
    let bad: string[] = [];
    for (const run of [1, 2]) {
      const { sql } = await fresh("d2_" + run, PREV);
      const now = await nowOf(sql),
        r = rng(run * 1000 + 7);
      const vs: V[] = [];
      for (let i = 0; i < 5; i++)
        vs.push(await village(sql, now - (12 + Math.floor(r() * 75)) * D - Math.floor(r() * D)));
      await history(sql, vs, r, now, 220);
      await sql.unsafe(migration(TAG));
      expect((await sql`select count(*)::int n from public.village_accounts`)[0]!["n"]).toBe(0); // nothing is taken over by the migration itself
      for (const v of vs)
        bad = bad.concat((await compare(sql, v, r, now, 12)).map((x) => `[Lauf ${run}] ${x}`));
      await history(sql, vs, r, now, 60);
      for (const v of vs)
        bad = bad.concat(
          (await compare(sql, v, r, now, 8)).map((x) => `[Lauf ${run} +rückdatiert] ${x}`),
        );
    }
    expect(bad).toEqual([]);
  }, 900000);

  // ================================================================ T – Fälle der Gegenprüfung ==============================
  it("T1/G1 rückdatierte Einnahme unter dem Deckel: 160+990+100 = 1.200; +30 davor nachgebucht bleibt 1.200 (naiv 1.230)", async () => {
    const v = await young();
    await book(main, v, "quest", v.t(1), 990);
    await book(main, v, "quest", v.t(3), 100);
    expect(await settle(main, v)).toBe(1200);
    await book(main, v, "quest", v.t(2), 30);
    expect(await settle(main, v)).toBe(1200);
    expect(await compare(main, v, rng(1), NOW)).toEqual([]);
  });
  it("G2 rückdatierte Ausgabe unter dem Deckel: −40 davor nachgebucht bleibt 1.200 (naiv 1.160)", async () => {
    const v = await young();
    await book(main, v, "quest", v.t(1), 990);
    await book(main, v, "quest", v.t(3), 100);
    await book(main, v, "purchase", v.t(2), 40);
    expect(await settle(main, v)).toBe(1200);
    expect(await compare(main, v, rng(2), NOW)).toEqual([]);
  });
  it("T4 Truhenstufen: mit Truhe 2 gilt 4.000; eine Einnahme VOR dem Truhenkauf wird mit 1.200 gedeckelt, danach mit 4.000", async () => {
    const v = await young();
    await book(main, v, "purchase", v.t(0.5), 0, { item: "chest2" });
    await book(main, v, "quest", v.t(1), 2840);
    await book(main, v, "quest", v.t(2), 200);
    expect(await settle(main, v)).toBe(3200);
    await book(main, v, "quest", v.t(0.25), 1500);
    expect(await settle(main, v)).toBe(4000);
    const [e] =
      await main`select net, balance_after from public.village_money_events where seed_id = ${v.id} and occurred_at = ${iso(v.t(0.25))}`;
    expect(e).toMatchObject({ net: 1040, balance_after: 1200 });
    expect(await compare(main, v, rng(3), NOW)).toEqual([]);
  });
  it("T5 gleiche Zeitpunkte: vier Ereignisse in einem Augenblick – Einnahmen vor Ausgaben; genau im Zeitpunkt 195, 1 ms davor 160; eine Nachbuchung auf denselben Zeitpunkt zählt genau einmal", async () => {
    const v = await young(),
      t = v.t(5);
    await book(main, v, "purchase", t, 150);
    await book(main, v, "quest", t, 200);
    await book(main, v, "encounter", t, 30);
    await book(main, v, "market", t, 15);
    expect(await settle(main, v)).toBe(195);
    const [x] =
      await main`select public.money_balance_at(${v.id}, ${iso(t)}) at, public.money_balance_at(${v.id}, ${iso(t - 1)}) vor`;
    expect(x).toMatchObject({ at: 195, vor: 160 });
    await book(main, v, "purchase", t, 20);
    expect(await settle(main, v)).toBe(175);
    expect(await compare(main, v, rng(5), NOW)).toEqual([]);
  });
  it("T6/K1 Rückdatierung nach der Übernahme: zehn Steuerbelege längst vergangener Tage und ein Beleg VOR dem festen Beginn (Eröffnungswert) – wie der Bestand", async () => {
    const v = await village(main, SINCE_MS - 20 * D);
    await book(main, v, "quest", SINCE_MS + 2 * D, 700);
    await book(main, v, "purchase", SINCE_MS + 9 * D, 600);
    await settle(main, v);
    expect(
      (
        await main`select imported_at is not null i from public.village_accounts where seed_id = ${v.id}`
      )[0]!["i"],
    ).toBe(true);
    const taxEvents = async () =>
      (
        await main`select count(*)::int n from public.village_money_events where seed_id = ${v.id} and kind = 'tax' and voided_at is null`
      )[0]!["n"] as number;
    expect(await taxEvents()).toBe(0);
    for (let day = 21; day <= 30; day++) await book(main, v, "tax", 0, 60, { day }); // days 21–30 of a village founded 20 days before the start
    expect(await taxEvents()).toBe(10);
    expect(await compare(main, v, rng(6), NOW)).toEqual([]);
    await book(main, v, "tax", 0, 45, { day: 3 }); // day 3 lies before the fixed start: no event of its own, it belongs to the opening value
    expect(await taxEvents()).toBe(10);
    const [o] =
      await main`select (select amount from public.village_money_events where seed_id = ${v.id} and event_key = 'opening' and voided_at is null) have, public.village_balance_legacy(${v.id}, ${SINCE}) want`;
    expect(o!["have"]).toBe(o!["want"]);
    expect(await compare(main, v, rng(7), NOW)).toEqual([]);
  });
  it("T7 Storno: eine gedeckelte Einnahme und eine Ausgabe werden storniert – 1.180, kein Tiefpunkt bleibt zurück, Wiederholung wirkungslos, stornierte Ereignisse bleiben als Beleg", async () => {
    const v = await young();
    await book(main, v, "quest", v.t(1), 990);
    const e2 = await book(main, v, "quest", v.t(3), 100);
    await book(main, v, "quest", v.t(2), 30);
    await main`delete from public.quest_claims where id = ${e2!}`;
    expect(await settle(main, v)).toBe(1180);
    const p = await book(main, v, "purchase", v.t(4), 450);
    expect(await settle(main, v)).toBe(730);
    await main`delete from public.purchases where id = ${p!}`;
    expect(
      (await main`select public.civic_cash_from_v2(${v.id}, ${iso(v.t(3.5))}) c`)[0]!["c"],
    ).toBe(1180);
    const s1 = await state(main, v);
    await main`select public.money_void(${v.id}, ${"q" + e2}, 'again')`;
    expect(await state(main, v)).toBe(s1);
    expect(
      (
        await main`select count(*)::int n from public.village_money_events where seed_id = ${v.id} and voided_at is not null`
      )[0]!["n"],
    ).toBe(2);
    await expect(
      main`update public.village_money_events set amount = 5 where seed_id = ${v.id}`,
    ).rejects.toThrow(/immutable/);
    expect(await compare(main, v, rng(8), NOW)).toEqual([]);
  });
  it("G4 Suffix-Minimum: 500 → −450 → +400 ergibt bei t0 frei 50, nach dem Tiefpunkt 450 – wie civic_cash_from; die Lesefunktionen des Bestands bleiben unberührt", async () => {
    const v = await young();
    await book(main, v, "quest", v.t(1), 340);
    await book(main, v, "purchase", v.t(3), 450);
    await book(main, v, "quest", v.t(5), 400);
    await settle(main, v);
    const at = async (h: number) =>
      (
        await main`select public.civic_cash_from_v2(${v.id}, ${iso(v.t(h))}) c, public.civic_cash_from(${v.id}, ${iso(v.t(h))}) o`
      )[0]!;
    expect(await at(2)).toMatchObject({ c: 50, o: 50 });
    expect(await at(6)).toMatchObject({ c: 450, o: 450 });
    expect(await main`select * from public.money_verify(${v.id})`).toEqual([]);
    expect((await main`select public.village_balance(${v.id}) b`)[0]!["b"]).toBe(450);
  });
  it("G3 Überfall-Untergrenze (unverändert wie im Bestand: bis null, nie darunter): bei 5 Mark in der Kasse ist der wirksame Verlust 5; nach einer rückdatierten Einnahme davor der volle", async () => {
    const v = await village(main, SINCE_MS - 30 * D);
    await settle(main, v);
    const raid = (
      await main`select occurred_at, amount from public.village_money_events where seed_id = ${v.id} and kind = 'raid' and voided_at is null order by occurred_at limit 1`
    )[0]!;
    const rt = (raid["occurred_at"] as Date).getTime(),
      loss = raid["amount"] as number;
    const before = (await main`select public.money_balance_at(${v.id}, ${iso(rt - 1)}) b`)[0]![
      "b"
    ] as number;
    await book(main, v, "purchase", rt - H, before - 5);
    const net = async () =>
      (
        await main`select net, balance_after from public.village_money_events where seed_id = ${v.id} and kind = 'raid' and occurred_at = ${iso(rt)} and voided_at is null`
      )[0]!;
    expect(await net()).toMatchObject({ net: -5, balance_after: 0 });
    await book(main, v, "quest", rt - H / 2, 40);
    expect(await net()).toMatchObject({ net: -loss, balance_after: 45 - loss });
    expect(await compare(main, v, rng(9), NOW)).toEqual([]);
    await book(main, v, "purchase", NOW - 6e4, 10, { item: "guard" });
    expect(await compare(main, v, rng(10), NOW)).toEqual([]);
  });
  it("Zwei Dörfer: eine Gabe bucht für beide; gibt der Absender sein Dorf auf, behält der Empfänger die Buchung und die Ereignisse des Absenders entfallen", async () => {
    const a = await young(),
      b = await young();
    await book(main, a, "gift", a.t(3), 40, { other: b });
    expect([await settle(main, a), await settle(main, b)]).toEqual([120, 200]);
    await main`delete from public.seeds where id = ${a.id}`;
    expect(await settle(main, b)).toBe(200);
    expect(
      (
        await main`select count(*)::int n from public.village_money_events where seed_id = ${a.id}`
      )[0]!["n"],
    ).toBe(0);
    expect(await compare(main, b, rng(11), NOW)).toEqual([]);
  });

  // ================================================================ U – UPDATE und DELETE ===================================
  // Every money table, and above all the two-village tables gifts and referrals: a changed amount, instant or village and
  // a deleted row. Proven each time: (1) which village rows the statement holds (asked from a second connection with
  // NOWAIT while the transaction is open), (2) the old event is voided and the new one is the only live one,
  // (3) balance, balance at sampled instants and civic_cash_from of every village involved equal the existing walk.
  let u: Sql, uName: string, uNow: number, uHold: Sql, uProbe: Sql;
  const uVillage = async (ageDays = 1.5) => {
    const v = await village(u, uNow - ageDays * D);
    return Object.assign(v, { t: (h: number) => v.created + h * H });
  };
  type Ev = { amount: number; at: number; live: boolean };
  const hist = async (seed: string, key: string): Promise<Ev[]> =>
    (
      await u`select amount, occurred_at, voided_at is null live from public.village_money_events where seed_id = ${seed} and event_key = ${key} order by id`
    ).map((r) => ({
      amount: r["amount"] as number,
      at: (r["occurred_at"] as Date).getTime(),
      live: r["live"] as boolean,
    }));
  const liveOf = async (seed: string, key: string) => (await hist(seed, key)).filter((e) => e.live);
  /** Runs one statement in an open transaction and reports which of the villages it holds locked, then commits. */
  const holding = async (stmt: (c: Sql) => Promise<unknown>, vs: V[]): Promise<number[]> => {
    const held: number[] = [];
    await uHold.unsafe("begin");
    try {
      await stmt(uHold);
      for (const v of vs) {
        try {
          await uProbe.begin(async (tx) => {
            await tx`select 1 from public.seeds where id = ${v.id} for no key update nowait`;
          });
        } catch (e) {
          if ((e as { code?: string }).code === "55P03") held.push(v.n);
          else throw e;
        }
      }
      await uHold.unsafe("commit");
    } catch (e) {
      await uHold.unsafe("rollback").catch(() => {});
      throw e;
    }
    return held;
  };
  const agree = async (vs: V[], label: string) => {
    let bad: string[] = [];
    for (const v of vs)
      bad = bad.concat(await compare(u, v, rng(v.n * 31 + label.length), uNow, 6));
    expect(bad, label).toEqual([]);
  };
  const balances = async (vs: V[]) => {
    const out: number[] = [];
    for (const v of vs) out.push(await settle(u, v));
    return out;
  };
  const ns = (...vs: V[]) => vs.map((v) => v.n).sort((x, y) => x - y);

  describe("U UPDATE und DELETE auf den Geldtabellen", () => {
    beforeAll(async () => {
      ({ sql: u, name: uName } = await fresh("u"));
      uNow = Math.floor(await nowOf(u));
      uHold = connect(uName);
      uProbe = connect(uName);
      // the two clean-up triggers of 0159 stay ON here: they are part of what an UPDATE on gifts and referrals fires
      await u.unsafe(
        "alter table public.gifts enable trigger gifts_orphan_cleanup; alter table public.referrals enable trigger referrals_orphan_cleanup",
      );
    }, 600000);

    it("U1 gifts: Betrag, Zeitpunkt, Empfänger, Absender, alles zugleich, zurück auf den Ausgangsstand, Absender NULL, Löschen – OLD- und NEW-Dörfer gesperrt, alte Ereignisse storniert, alle Projektionen wie der Bestand", async () => {
      const a = await uVillage(),
        b = await uVillage(),
        c = await uVillage(),
        e = await uVillage();
      const all = [a, b, c, e];
      const id = (await book(u, a, "gift", a.t(3), 40, { other: b }))!,
        key = "g" + id;
      expect(await balances(all)).toEqual([120, 200, 160, 160]);
      await agree(all, "Ausgang");

      // amount: both villages of the row are held; the old event of each is voided, the new one is the only live one
      expect(
        await holding((x) => x`update public.gifts set amount = 25 where id = ${id}`, all),
      ).toEqual(ns(a, b));
      expect(await balances(all)).toEqual([135, 185, 160, 160]);
      expect(await hist(a.id, key)).toEqual([
        { amount: -40, at: a.t(3), live: false },
        { amount: -25, at: a.t(3), live: true },
      ]);
      expect(await hist(b.id, key)).toEqual([
        { amount: 40, at: a.t(3), live: false },
        { amount: 25, at: a.t(3), live: true },
      ]);
      await agree(all, "Betrag");

      // instant
      expect(
        await holding(
          (x) => x`update public.gifts set created_at = ${iso(a.t(1))} where id = ${id}`,
          all,
        ),
      ).toEqual(ns(a, b));
      expect(await liveOf(a.id, key)).toEqual([{ amount: -25, at: a.t(1), live: true }]);
      expect(await liveOf(b.id, key)).toEqual([{ amount: 25, at: a.t(1), live: true }]);
      expect((await hist(b.id, key)).filter((x) => !x.live)).toHaveLength(2);
      await agree(all, "Zeitpunkt");

      // receiver B → C: sender, old receiver and new receiver are held; B loses the booking, C gets it
      expect(
        await holding((x) => x`update public.gifts set to_seed = ${c.id} where id = ${id}`, all),
      ).toEqual(ns(a, b, c));
      expect(await balances(all)).toEqual([135, 160, 185, 160]);
      expect(await liveOf(b.id, key)).toEqual([]);
      expect(await liveOf(c.id, key)).toEqual([{ amount: 25, at: a.t(1), live: true }]);
      await agree(all, "Empfänger");

      // sender A → E
      expect(
        await holding((x) => x`update public.gifts set from_seed = ${e.id} where id = ${id}`, all),
      ).toEqual(ns(a, c, e));
      expect(await balances(all)).toEqual([160, 160, 185, 135]);
      expect(await liveOf(a.id, key)).toEqual([]);
      expect(await liveOf(e.id, key)).toEqual([{ amount: -25, at: a.t(1), live: true }]);
      await agree(all, "Absender");

      // everything in one statement: both villages, amount and instant — all four villages are held
      expect(
        await holding(
          (x) =>
            x`update public.gifts set from_seed = ${b.id}, to_seed = ${a.id}, amount = 40, created_at = ${iso(a.t(5))} where id = ${id}`,
          all,
        ),
      ).toEqual(ns(a, b, c, e));
      expect(await balances(all)).toEqual([200, 120, 160, 160]);
      expect(await liveOf(c.id, key)).toEqual([]);
      expect(await liveOf(e.id, key)).toEqual([]);
      await agree(all, "alles zugleich");

      // back to the very first state: a key that was voided before becomes live again, exactly once per village
      await u`update public.gifts set from_seed = ${a.id}, to_seed = ${b.id}, created_at = ${iso(a.t(3))} where id = ${id}`;
      expect(await balances(all)).toEqual([120, 200, 160, 160]);
      expect(await liveOf(a.id, key)).toEqual([{ amount: -40, at: a.t(3), live: true }]);
      expect(await liveOf(b.id, key)).toEqual([{ amount: 40, at: a.t(3), live: true }]);
      await agree(all, "zurück");

      // an UPDATE that moves no money (the note) takes no lock and books nothing
      const before = JSON.stringify([await hist(a.id, key), await hist(b.id, key)]);
      expect(
        await holding((x) => x`update public.gifts set kind = 'aid' where id = ${id}`, all),
      ).toEqual([]);
      expect(JSON.stringify([await hist(a.id, key), await hist(b.id, key)])).toBe(before);

      // sender set to NULL while the village still exists: the sender's booking goes, the receiver keeps it
      expect(
        await holding((x) => x`update public.gifts set from_seed = null where id = ${id}`, all),
      ).toEqual(ns(a, b));
      expect(await balances(all)).toEqual([160, 200, 160, 160]);
      await agree(all, "Absender NULL");

      // delete
      expect(await holding((x) => x`delete from public.gifts where id = ${id}`, all)).toEqual(
        ns(b),
      );
      expect(await balances(all)).toEqual([160, 160, 160, 160]);
      for (const v of all) expect(await liveOf(v.id, key), "Dorf " + v.n).toEqual([]);
      await agree(all, "gelöscht");
    });

    it("U2 referrals: Betrag, Zeitpunkt, Werber, Geworbener, Geworbener NULL, Löschen – beide Seiten erhalten die Prämie; OLD- und NEW-Dörfer gesperrt, alte Ereignisse storniert, Projektionen wie der Bestand", async () => {
      const a = await uVillage(),
        b = await uVillage(),
        c = await uVillage(),
        e = await uVillage();
      const all = [a, b, c, e];
      const id = (await book(u, a, "referral", a.t(2), 50, { other: b }))!,
        key = "f" + id;
      expect(await balances(all)).toEqual([210, 210, 160, 160]);
      await agree(all, "Ausgang");

      expect(
        await holding((x) => x`update public.referrals set reward = 30 where id = ${id}`, all),
      ).toEqual(ns(a, b));
      expect(await balances(all)).toEqual([190, 190, 160, 160]);
      for (const v of [a, b])
        expect(await hist(v.id, key)).toEqual([
          { amount: 50, at: a.t(2), live: false },
          { amount: 30, at: a.t(2), live: true },
        ]);
      await agree(all, "Betrag");

      expect(
        await holding(
          (x) => x`update public.referrals set created_at = ${iso(a.t(4))} where id = ${id}`,
          all,
        ),
      ).toEqual(ns(a, b));
      for (const v of [a, b])
        expect(await liveOf(v.id, key)).toEqual([{ amount: 30, at: a.t(4), live: true }]);
      await agree(all, "Zeitpunkt");

      expect(
        await holding(
          (x) => x`update public.referrals set referrer_seed = ${c.id} where id = ${id}`,
          all,
        ),
      ).toEqual(ns(a, b, c));
      expect(await balances(all)).toEqual([160, 190, 190, 160]);
      expect(await liveOf(a.id, key)).toEqual([]);
      await agree(all, "Werber");

      expect(
        await holding(
          (x) => x`update public.referrals set referee_seed = ${e.id} where id = ${id}`,
          all,
        ),
      ).toEqual(ns(b, c, e));
      expect(await balances(all)).toEqual([160, 160, 190, 190]);
      expect(await liveOf(b.id, key)).toEqual([]);
      await agree(all, "Geworbener");

      expect(
        await holding(
          (x) =>
            x`update public.referrals set referrer_seed = ${a.id}, referee_seed = ${b.id}, reward = 45, created_at = ${iso(a.t(6))} where id = ${id}`,
          all,
        ),
      ).toEqual(ns(a, b, c, e));
      expect(await balances(all)).toEqual([205, 205, 160, 160]);
      await agree(all, "alles zugleich");

      expect(
        await holding(
          (x) => x`update public.referrals set referee_seed = null where id = ${id}`,
          all,
        ),
      ).toEqual(ns(a, b));
      expect(await balances(all)).toEqual([205, 160, 160, 160]);
      await agree(all, "Geworbener NULL");

      expect(await holding((x) => x`delete from public.referrals where id = ${id}`, all)).toEqual(
        ns(a),
      );
      expect(await balances(all)).toEqual([160, 160, 160, 160]);
      for (const v of all) expect(await liveOf(v.id, key), "Dorf " + v.n).toEqual([]);
      await agree(all, "gelöscht");
    });

    type Case = {
      kind: Kind;
      table: string;
      prefix: string;
      amount: string;
      sign: 1 | -1;
      time: string;
      seed: string;
    };
    const CASES: Case[] = [
      {
        kind: "purchase",
        table: "purchases",
        prefix: "p",
        amount: "cost",
        sign: -1,
        time: "created_at",
        seed: "seed_id",
      },
      {
        kind: "encounter",
        table: "encounters",
        prefix: "e",
        amount: "cost",
        sign: -1,
        time: "created_at",
        seed: "seed_id",
      },
      {
        kind: "twin",
        table: "twin_works",
        prefix: "t",
        amount: "cost",
        sign: -1,
        time: "created_at",
        seed: "seed_id",
      },
      {
        kind: "move",
        table: "building_moves",
        prefix: "b",
        amount: "cost",
        sign: -1,
        time: "created_at",
        seed: "seed_id",
      },
      {
        kind: "quest",
        table: "quest_claims",
        prefix: "q",
        amount: "reward",
        sign: 1,
        time: "created_at",
        seed: "seed_id",
      },
      {
        kind: "market",
        table: "market_sales",
        prefix: "m",
        amount: "reward",
        sign: 1,
        time: "created_at",
        seed: "seed_id",
      },
      {
        kind: "visit",
        table: "village_visits",
        prefix: "v",
        amount: "reward",
        sign: 1,
        time: "created_at",
        seed: "visitor_seed",
      },
      {
        kind: "wonder",
        table: "wonder_finds",
        prefix: "o",
        amount: "reward",
        sign: 1,
        time: "created_at",
        seed: "seed_id",
      },
      {
        kind: "princely",
        table: "princely_tasks",
        prefix: "z",
        amount: "reward",
        sign: 1,
        time: "done_at",
        seed: "seed_id",
      },
    ];
    for (const k of CASES)
      it(`U3 ${k.table}: Betrag, Zeitpunkt und Dorf geändert, Zeile gelöscht – Sperren, Storno und Projektion`, async () => {
        const v = await uVillage(6.5),
          w = await uVillage(6.5),
          other = await uVillage(6.5);
        const all = [v, w, other];
        const t0 = v.t(30),
          id = (await book(u, v, k.kind, t0, 40, { other }))!,
          key = k.prefix + id;
        expect(await liveOf(v.id, key)).toEqual([{ amount: k.sign * 40, at: t0, live: true }]);
        await agree(all, "angelegt");

        expect(
          await holding(
            (x) => x.unsafe(`update public.${k.table} set ${k.amount} = 47 where id = '${id}'`),
            all,
          ),
        ).toEqual(ns(v));
        expect(await hist(v.id, key)).toEqual([
          { amount: k.sign * 40, at: t0, live: false },
          { amount: k.sign * 47, at: t0, live: true },
        ]);
        await agree(all, "Betrag");

        const t1 = v.t(50);
        expect(
          await holding(
            (x) =>
              x.unsafe(`update public.${k.table} set ${k.time} = '${iso(t1)}' where id = '${id}'`),
            all,
          ),
        ).toEqual(ns(v));
        expect(await liveOf(v.id, key)).toEqual([{ amount: k.sign * 47, at: t1, live: true }]);
        await agree(all, "Zeitpunkt");

        expect(
          await holding(
            (x) =>
              x.unsafe(`update public.${k.table} set ${k.seed} = '${w.id}' where id = '${id}'`),
            all,
          ),
        ).toEqual(ns(v, w));
        expect(await liveOf(v.id, key)).toEqual([]);
        expect(await liveOf(w.id, key)).toEqual([{ amount: k.sign * 47, at: t1, live: true }]);
        await agree(all, "Dorf");

        expect(
          await holding((x) => x.unsafe(`delete from public.${k.table} where id = '${id}'`), all),
        ).toEqual(ns(w));
        expect(await liveOf(w.id, key)).toEqual([]);
        expect((await hist(w.id, key)).filter((x) => !x.live)).toHaveLength(1);
        await agree(all, "gelöscht");
      });

    it("U4 Gebäudekäufe wirken über ihren Preis hinaus: eine Truhe (auch mit Preis 0, also ohne Geldereignis) rückdatiert, umdatiert, einem anderen Dorf zugeordnet, gelöscht – der Deckel beider Dörfer folgt; ebenso eine Wache (Überfälle)", async () => {
      const v = await uVillage(),
        w = await uVillage();
      await book(u, v, "quest", v.t(2), 2000);
      await book(u, w, "quest", w.t(4), 3000);
      expect(await balances([v, w])).toEqual([1200, 1200]);
      const chest = (await book(u, v, "purchase", v.t(1), 0, { item: "chest2" }))!;
      expect(await balances([v, w])).toEqual([2160, 1200]);
      await agree([v, w], "Truhe rückdatiert");
      expect(
        await holding(
          (x) => x`update public.purchases set created_at = ${iso(v.t(3))} where id = ${chest}`,
          [v, w],
        ),
      ).toEqual(ns(v));
      expect(await balances([v, w])).toEqual([1200, 1200]);
      await agree([v, w], "Truhe umdatiert");
      expect(
        await holding(
          (x) =>
            x`update public.purchases set seed_id = ${w.id}, user_id = ${w.user} where id = ${chest}`,
          [v, w],
        ),
      ).toEqual(ns(v, w));
      expect(await balances([v, w])).toEqual([1200, 3160]);
      await agree([v, w], "Truhe anderes Dorf");
      expect(
        await holding((x) => x`delete from public.purchases where id = ${chest}`, [v, w]),
      ).toEqual(ns(w));
      expect(await balances([v, w])).toEqual([1200, 1200]);
      await agree([v, w], "Truhe gelöscht");

      // a guard halves raid losses from its purchase on: moving it to another village changes the raids of BOTH
      const g = await village(u, SINCE_MS - 30 * D),
        h = await village(u, SINCE_MS - 30 * D);
      await settle(u, g);
      await settle(u, h);
      const raids = async (x: V) =>
        (
          await u`select coalesce(sum(amount), 0)::int s from public.village_money_events where seed_id = ${x.id} and kind = 'raid' and voided_at is null`
        )[0]!["s"] as number;
      const [g0, h0] = [await raids(g), await raids(h)];
      expect(g0).toBeGreaterThan(0);
      expect(h0).toBeGreaterThan(0);
      const guard = (await book(u, g, "purchase", SINCE_MS + H, 80, { item: "guard" }))!;
      expect(await raids(g)).toBeLessThan(g0);
      await agree([g, h], "Wache rückdatiert");
      await u`update public.purchases set seed_id = ${h.id}, user_id = ${h.user} where id = ${guard}`;
      expect(await raids(g)).toBe(g0);
      expect(await raids(h)).toBeLessThan(h0);
      await agree([g, h], "Wache anderes Dorf");
      await u`delete from public.purchases where id = ${guard}`;
      expect([await raids(g), await raids(h)]).toEqual([g0, h0]);
      await agree([g, h], "Wache gelöscht");
    });

    it("U5 Dorf aufgegeben (Fremdschlüssel-Folgen von 0159: Absender, Werber, besuchtes Dorf, Partner werden NULL): die Buchungen des anderen Dorfes bleiben, und das Aufgeben wartet NICHT auf dessen Sperre; sind beide Seiten fort, räumt 0159 die Zeile ab", async () => {
      const a = await uVillage(),
        b = await uVillage();
      const g1 = (await book(u, a, "gift", a.t(3), 40, { other: b }))!;
      const g2 = (await book(u, b, "gift", a.t(4), 25, { other: a }))!;
      await book(u, a, "referral", a.t(5), 50, { other: b });
      await book(u, b, "visit", a.t(6), 12, { other: a });
      await book(u, b, "twin", a.t(7), 30, { other: a });
      expect(await balances([a, b])).toEqual([160 - 40 + 25 + 50, 160 + 40 - 25 + 50 + 12 - 30]);
      await agree([a, b], "vorher");
      // another transaction holds B's village lock for the whole time
      await uHold.unsafe("begin");
      await uHold`select public.money_lock(${b.id})`;
      try {
        await uProbe.begin(async (tx) => {
          await tx.unsafe("set local lock_timeout = '3s'");
          await tx`delete from public.seeds where id = ${a.id}`;
        });
      } finally {
        await uHold.unsafe("rollback");
      }
      expect((await u`select count(*)::int n from public.seeds where id = ${a.id}`)[0]!["n"]).toBe(
        0,
      );
      expect(await balances([b])).toEqual([207]);
      expect(
        (
          await u`select count(*)::int n from public.village_money_events where seed_id = ${a.id}`
        )[0]!["n"],
      ).toBe(0);
      expect(
        (await u`select count(*)::int n from public.gifts where id in (${g1}, ${g2})`)[0]!["n"],
      ).toBe(2);
      await agree([b], "nach dem Aufgeben");
      await u`delete from public.seeds where id = ${b.id}`;
      expect(
        (await u`select count(*)::int n from public.gifts where id in (${g1}, ${g2})`)[0]!["n"],
      ).toBe(0);
    });
  });

  // ================================================================ I – Idempotenz, Abbruch ==================================
  it("I1 Idempotenz: vier weitere Projektionen ändern null Zeilen; eine erneute Übernahme bucht nichts und verbraucht keine Sequenz; der Zustand bleibt bitgleich", async () => {
    const v = await young();
    await book(main, v, "quest", v.t(1), 990);
    await book(main, v, "quest", v.t(3), 100);
    await book(main, v, "quest", v.t(2), 30);
    await book(main, v, "purchase", v.t(2.5), 70);
    await settle(main, v);
    const s0 = await state(main, v);
    for (let i = 0; i < 4; i++)
      expect((await main`select public.money_project(${v.id}, ${SINCE}) c`)[0]!["c"]).toBe(0);
    await main`select public.money_import(${v.id})`;
    await main`select public.money_import(${v.id})`;
    for (let i = 0; i < 3; i++) await settle(main, v);
    expect(await state(main, v)).toBe(s0);
  });
  it("I2 Abbruch und Wiederanlauf: ein Fehler mitten in rückdatierten Buchungen hinterlässt den Zustand bitgleich; dieselben Buchungen danach erneut ergeben den Stand des Bestands", async () => {
    const v = await young();
    await book(main, v, "quest", v.t(1), 900);
    await book(main, v, "quest", v.t(6), 300);
    await settle(main, v);
    const s0 = await state(main, v);
    await expect(
      main.begin(async (tx) => {
        await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v.id}, ${v.user}, 'abbruch1', 400, ${iso(v.t(2))})`;
        await tx`insert into public.quest_claims (seed_id, user_id, quest, reward, created_at) values (${v.id}, ${v.user}, 'abbruch2', 70, ${iso(v.t(3))})`;
        expect(
          (await tx`select balance from public.village_accounts where seed_id = ${v.id}`)[0]![
            "balance"
          ],
        ).not.toBe(JSON.parse(s0).b); // visible inside
        await tx`select 1/0`;
      }),
    ).rejects.toThrow(/division by zero/);
    expect(await state(main, v)).toBe(s0);
    await book(main, v, "purchase", v.t(2), 400, { item: "abbruch1" });
    await book(main, v, "quest", v.t(3), 70);
    expect(await compare(main, v, rng(12), NOW)).toEqual([]);
  });

  // ================================================================ P – Abgleichsprobe ======================================
  /** Write around the triggers, as a maintenance session with session_replication_role = replica would. */
  const bypass = (f: (tx: postgres.TransactionSql) => Promise<unknown>) =>
    main.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await f(tx);
    });
  const probe = async (v: V) => {
    const [x] =
      await main`select (select row(f.n, f.total)::text from public.money_fingerprint(${v.id}, false) f) = (select row(f.n, f.total)::text from public.money_fingerprint(${v.id}, true) f) countsum, public.money_in_step(${v.id}) step`;
    return { countsum: x!["countsum"] as boolean, step: x!["step"] as boolean };
  };
  const due = (v: V) =>
    main`update public.village_accounts set checked_at = now() - interval '2 days' where seed_id = ${v.id}`;
  const base = async () => {
    const v = await young();
    const ids: string[] = [];
    for (const [h, a] of [
      [1, 100],
      [2, 60],
      [3, 100],
      [4, 35],
    ] as const)
      ids.push((await book(main, v, "purchase", v.t(h), a))!);
    await book(main, v, "quest", v.t(1.5), 500);
    await settle(main, v);
    expect(await probe(v)).toEqual({ countsum: true, step: true });
    return { v, ids };
  };
  it("P1 was Anzahl und Summe übersehen und der Fingerabdruck findet – eine Zeile gelöscht und eine gleich große eingefügt", async () => {
    const { v, ids } = await base();
    await bypass(async (tx) => {
      await tx`delete from public.purchases where id = ${ids[0]!}`;
      await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v.id}, ${v.user}, 'heimlich', 100, ${iso(v.t(6))})`;
    });
    expect(await probe(v)).toEqual({ countsum: true, step: false });
  });
  it("P2 … ein verschobenes Datum (Betrag und Anzahl gleich, der Kassenverlauf ein anderer)", async () => {
    const { v, ids } = await base();
    await bypass(
      (tx) => tx`update public.purchases set created_at = ${iso(v.t(0.5))} where id = ${ids[2]!}`,
    );
    expect(await probe(v)).toEqual({ countsum: true, step: false });
  });
  it("P3 … zwei sich aufhebende Betragsänderungen", async () => {
    const { v, ids } = await base();
    await bypass(async (tx) => {
      await tx`update public.purchases set cost = cost + 25 where id = ${ids[1]!}`;
      await tx`update public.purchases set cost = cost - 25 where id = ${ids[3]!}`;
    });
    expect(await probe(v)).toEqual({ countsum: true, step: false });
  });
  it("P4 … zwei vertauschte Beträge", async () => {
    const { v, ids } = await base();
    await bypass(async (tx) => {
      await tx`update public.purchases set cost = 35 where id = ${ids[0]!}`;
      await tx`update public.purchases set cost = 100 where id = ${ids[3]!}`;
    });
    expect(await probe(v)).toEqual({ countsum: true, step: false });
  });
  it("P5 Prüffrequenz: innerhalb von money_check_interval() läuft die Probe nicht (eine Umgehung bleibt stehen, money_verify meldet sie); ist die Probe fällig, übernimmt der nächste Abgleich das Dorf neu und der Stand stimmt wieder mit dem Bestand", async () => {
    const { v, ids } = await base();
    expect((await main`select public.money_check_interval()::text i`)[0]!["i"]).toBe("1 day");
    const c0 = (
      await main`select checked_at from public.village_accounts where seed_id = ${v.id}`
    )[0]!["checked_at"] as Date;
    await bypass((tx) => tx`update public.purchases set cost = 300 where id = ${ids[0]!}`);
    await settle(main, v); // not due: no probe
    expect(
      (await main`select checked_at from public.village_accounts where seed_id = ${v.id}`)[0]![
        "checked_at"
      ],
    ).toEqual(c0);
    expect(
      (await main`select problem from public.money_verify(${v.id})`).map((r) => r["problem"]),
    ).toContain("sources");
    await due(v);
    await settle(main, v); // due: probe fails, village taken over again
    expect(await probe(v)).toEqual({ countsum: true, step: true });
    expect(await compare(main, v, rng(13), NOW)).toEqual([]);
    expect(
      (
        (await main`select checked_at from public.village_accounts where seed_id = ${v.id}`)[0]![
          "checked_at"
        ] as Date
      ).getTime(),
    ).toBeGreaterThan(c0.getTime());
  });
  it("P6 fällige Probe ohne Befund: nichts wird neu gebucht, nur der Eröffnungswert wird gegen den Altbestand neu gelesen", async () => {
    const { v } = await base();
    const s0 = await state(main, v);
    await due(v);
    await settle(main, v);
    expect(await state(main, v)).toBe(s0);
  });

  // ================================================================ K – abgeleitete Ereignisse ==============================
  it("K1 Schlüssel von Mitgiften und Überfällen: laufende Nummer aus der Liste des Bestands – eindeutig, auch je Zeitpunkt, und identisch mit der Zählung von village_wedding_list / village_raid_list seit der Gründung", async () => {
    const { sql } = await fresh("k1");
    const now = await nowOf(sql);
    for (let i = 0; i < 12; i++) {
      const v = await village(sql, now - (30 + i * 9) * D - i * 1234567);
      await settle(sql, v);
    }
    const dup =
      await sql`select seed_id, kind, count(*)::int n, count(distinct event_key)::int k, count(distinct occurred_at)::int t from public.village_money_events where kind in ('wedding', 'raid') and voided_at is null group by 1, 2`;
    expect(dup.length).toBeGreaterThan(12);
    expect(dup.every((x) => x["n"] === x["k"] && x["n"] === x["t"])).toBe(true);
    const bad = await sql`
      with w as (select s.id, 'w' || lpad(l.n::text, 6, '0') k, l.t, l.dowry a from public.seeds s, public.village_wedding_list(s.id, now(), array['fisher','hunter','granary','dairy']) with ordinality l(t, dowry, n) where s.user_id is not null and l.t > ${SINCE}),
           r as (select s.id, 'r' || lpad(x.n::text, 6, '0') k, x.t, x.loss a from public.seeds s, public.village_raid_list(s.id, '-infinity', now()) with ordinality x(t, loss, n) where s.user_id is not null and x.t > ${SINCE}),
           want as (select * from w union all select * from r),
           have as (select seed_id id, event_key k, occurred_at t, amount a from public.village_money_events where kind in ('wedding', 'raid') and voided_at is null)
      (select 'fehlt' x, * from want except select 'fehlt', * from have) union all (select 'zuviel', * from have except select 'zuviel', * from want)`;
    expect(bad).toEqual([]);
  }, 300000);
  it("K2 wann die Listen des Bestands gelesen werden: derived_next ist der früheste künftige Überfall bzw. die früheste künftige Mitgift; bis dahin liest eine gewöhnliche Buchung sie nicht; Vergangenes ändert sich mit dem Blick in die Zukunft nicht", async () => {
    const v = await village(main, SINCE_MS - 33 * D);
    await settle(main, v);
    const [x] = await main`select a.derived_next, a.derived_through,
      least((select min(l.t) from public.village_wedding_list(${v.id}, now() + interval '21 days', array['fisher','hunter','granary','dairy']) l where l.t > now()),
            (select min(r.t) from public.village_raid_list(${v.id}, now(), now() + interval '40 days') r)) want,
      (select count(*)::int from public.village_wedding_list(${v.id}, now() + interval '21 days', array['fisher','hunter','granary','dairy']) l where l.t <= now()) w_future,
      (select count(*)::int from public.village_wedding_list(${v.id}, now(), array['fisher','hunter','granary','dairy']) l) w_now
      from public.village_accounts a where a.seed_id = ${v.id}`;
    expect(x!["derived_next"]).toEqual(x!["want"]);
    expect((x!["derived_next"] as Date).getTime()).toBeGreaterThan(NOW);
    expect(x!["w_future"]).toBe(x!["w_now"]);
    await book(main, v, "purchase", (await nowOf(main)) - 1000, 5, { item: "ankauf:k2" }); // an ordinary money row: no sync
    expect(
      (await main`select derived_through from public.village_accounts where seed_id = ${v.id}`)[0]![
        "derived_through"
      ],
    ).toEqual(x!["derived_through"]);
    await main`update public.village_accounts set derived_next = now() - interval '1 second' where seed_id = ${v.id}`; // "the next one is due"
    await settle(main, v);
    expect(
      (
        (
          await main`select derived_through from public.village_accounts where seed_id = ${v.id}`
        )[0]!["derived_through"] as Date
      ).getTime(),
    ).toBeGreaterThan((x!["derived_through"] as Date).getTime());
    expect(await compare(main, v, rng(14), NOW)).toEqual([]);
  });
  // ================================================================ W – Hochzeiten und Straßenarchiv (0189) ================
  // Since 0189 a finished road keeps counting for the surviving village until the instant its partner was deleted
  // (road_archive [done_at, ended_at)). The shadow derives its weddings from village_wedding_list, so it must agree with
  // the stock at every instant: history keeps the road bonus, the future loses it.
  const road = async (sql: Sql, a: V, b: V, at: number) => {
    for (const [x, y] of [
      [a, b],
      [b, a],
    ] as const)
      await sql`insert into public.first_roads (seed_id, user_id, target_id, created_at) values (${x.id}, ${x.user}, ${y.id}, ${iso(at)})`;
  };
  /** What abandon_village does to the map: the roads as whole pairs first, then the village — one transaction. */
  /** The real abandon_village of the game, called as the owner (auth.uid() of the test platform reads test.uid). */
  const abandon = (sql: Sql, v: V) =>
    sql.begin(async (tx) => {
      await tx.unsafe(`set local test.uid = '${v.user}'`);
      await tx`select public.abandon_village(${v.id})`;
    });
  const FOOD = ["fisher", "hunter", "granary", "dairy"];
  const weddingEvents = async (sql: Sql, v: V) =>
    (
      await sql`select event_key k, occurred_at t, amount a, voided_at is null live from public.village_money_events where seed_id = ${v.id} and kind = 'wedding' order by id`
    ).map((r) => ({
      k: r["k"] as string,
      t: (r["t"] as Date).getTime(),
      a: r["a"] as number,
      live: r["live"] as boolean,
    }));

  it("W1 Nachbardorf aufgegeben (Straßenarchiv): die bereits entstandenen Hochzeitsereignisse behalten Zeitpunkt, Schlüssel und Mitgift samt Straßenbonus, nichts wird storniert, der Kontostand bleibt; ab der Löschgrenze zählt die Straße nicht mehr – die nächste Mitgift ist sechs Mark niedriger; Schatten und Bestand stimmen vorher und nachher überein", async () => {
    const { sql } = await fresh("w1");
    const now = await nowOf(sql);
    const a = await village(sql, SINCE_MS - 40 * D, [100, 100]),
      b = await village(sql, SINCE_MS - 40 * D, [112, 100]);
    await road(sql, a, b, SINCE_MS - 30 * D);
    const c = await village(sql, SINCE_MS - 40 * D);
    await history(sql, [a, c], rng(77), now, 60);
    expect(await compare(sql, a, rng(78), now)).toEqual([]);
    const before = await weddingEvents(sql, a),
      bal = await settle(sql, a);
    expect(before.length).toBeGreaterThan(1);
    const look = async () =>
      (
        await sql`select t, dowry from public.village_wedding_list(${a.id}, now() + interval '60 days', ${FOOD}) order by t`
      ).map((r) => ({ t: (r["t"] as Date).getTime(), dowry: r["dowry"] as number }));
    const plan = await look();

    await abandon(sql, b);

    const arch =
      await sql`select done_at, ended_at from public.road_archive where seed_id = ${a.id}`;
    expect(arch).toHaveLength(1);
    const done = (arch[0]!["done_at"] as Date).getTime(),
      ended = (arch[0]!["ended_at"] as Date).getTime();
    expect(done).toBeLessThan(SINCE_MS);
    expect(ended).toBeGreaterThan(now);
    // history is untouched: same events, none voided, same balance, and the stock agrees at every sampled instant
    expect(await settle(sql, a)).toBe(bal);
    expect(await weddingEvents(sql, a)).toEqual(before);
    expect(before.every((e) => e.live)).toBe(true);
    expect(await compare(sql, a, rng(79), now, 14)).toEqual([]);
    // the archived road counts exactly on [done_at, ended_at)
    const [w] =
      await sql`select public.village_civic_wealth(${a.id}, ${iso(done - 1)}) davor, public.village_civic_wealth(${a.id}, ${iso(done)}) ab,
        public.village_civic_wealth(${a.id}, ${iso(ended - 1)}) bis, public.village_civic_wealth(${a.id}, ${iso(ended)}) danach`;
    expect([
      (w!["ab"] as number) - (w!["davor"] as number),
      (w!["bis"] as number) - (w!["danach"] as number),
    ]).toEqual([10, 10]);
    // the future: every past wedding as planned; the next one at the planned instant, six Mark lower (0.6 × 10 points)
    const after = await look();
    const past = plan.filter((p) => p.t <= ended);
    expect(after.slice(0, past.length)).toEqual(past);
    expect(after[past.length]).toEqual({
      t: plan[past.length]!.t,
      dowry: plan[past.length]!.dowry - 6,
    });
    // the shadow has read the new world: road mark current, next due instant = the earliest future wedding or raid
    const [acc] =
      await sql`select a.roads_seen = public.money_roads_mark(a.seed_id) mark, a.derived_next,
        least((select min(l.t) from public.village_wedding_list(a.seed_id, now() + interval '21 days', ${FOOD}) l where l.t > now()),
              (select min(r.t) from public.village_raid_list(a.seed_id, now(), now() + interval '40 days') r)) want,
        (select v.rev from public.village_world_rev v where v.seed_id = a.seed_id) rev
        from public.village_accounts a where a.seed_id = ${a.id}`;
    expect(acc!["mark"]).toBe(true);
    expect(acc!["derived_next"]).toEqual(acc!["want"]);
    expect(Number(acc!["rev"])).toBe(1);
    // and bookings after the deletion, backdated across the whole history, still agree
    await history(sql, [a, c], rng(80), now, 60);
    expect(await compare(sql, a, rng(81), now, 14)).toEqual([]);
    expect(
      (await weddingEvents(sql, a)).filter((e) => e.live && e.t <= now).map((e) => [e.k, e.t]),
    ).toEqual(before.map((e) => [e.k, e.t]));
  }, 300000);

  it("W2 nach der Löschgrenze (als wäre der Nachbar vor zwölf Tagen gegangen): Mitgiften im Zeitraum der archivierten Straße tragen den Bonus, spätere nicht; jede Mitgift des Schattens ist floor(20 + 0,6 × Wohlstand zum Zeitpunkt); Übernahme und spätere rückdatierte Buchungen wie der Bestand", async () => {
    const { sql } = await fresh("w2");
    const now = await nowOf(sql);
    const a = await village(sql, SINCE_MS - 60 * D),
      twin = await village(sql, SINCE_MS - 60 * D);
    const done = SINCE_MS - 40 * D,
      ended = Math.floor(now - 12 * D);
    // the archive has no direct write path in the game; the row is what first_roads_archive would have written then
    await sql`insert into public.road_archive (seed_id, done_at, ended_at) values (${a.id}, ${iso(done)}, ${iso(ended)})`;
    await history(sql, [a, twin], rng(90), now, 50);
    expect(await compare(sql, a, rng(91), now, 14)).toEqual([]);
    expect(await compare(sql, twin, rng(92), now)).toEqual([]);
    const ev = (await weddingEvents(sql, a)).filter((e) => e.live);
    const inside = ev.filter((e) => e.t < ended),
      later = ev.filter((e) => e.t >= ended);
    expect(inside.length).toBeGreaterThan(0);
    expect(later.length).toBeGreaterThan(0);
    for (const e of ev) {
      const [x] =
        await sql`select floor(20 + public.village_civic_wealth(${a.id}, ${iso(e.t)}) * 0.6)::int dowry,
          public.village_civic_wealth(${a.id}, ${iso(e.t)}) - public.village_civic_wealth(${twin.id}, ${iso(e.t)}) bonus`;
      expect(e.a, e.k).toBe(x!["dowry"]);
      expect(x!["bonus"], e.k).toBe(e.t < ended ? 10 : 0); // the twin village has the same age and no road at all
    }
    // identical list and keys as the stock
    const list =
      await sql`select 'w' || lpad(l.n::text, 6, '0') k, l.t, l.dowry from public.village_wedding_list(${a.id}, now(), ${FOOD}) with ordinality l(t, dowry, n) where l.t > ${SINCE}`;
    expect(ev.map((e) => [e.k, e.t, e.a])).toEqual(
      list.map((r) => [r["k"], (r["t"] as Date).getTime(), r["dowry"]]),
    );
    await history(sql, [a, twin], rng(93), now, 60);
    expect(await compare(sql, a, rng(94), now, 14)).toEqual([]);
  }, 300000);

  it("D3 Differential mit Straßen und aufgegebenen Dörfern: Zufallshistorien über fünf Dörfer mit fertigen und unfertigen Straßen; mittendrin wird ein Dorf aufgegeben (Archiv, Weltstand-Marke, Fremdschlüssel-Folgen), danach neue Straßenentscheidungen und weitere, auch rückdatierte Buchungen – Kontostand, Stichzeiten und civic_cash_from aller verbleibenden Dörfer wie der Bestand", async () => {
    let bad: string[] = [],
      archived = 0;
    for (const run of [1, 2]) {
      const { sql } = await fresh("d3_" + run);
      const now = await nowOf(sql),
        r = rng(run * 4711);
      let vs: V[] = [];
      for (let i = 0; i < 5; i++)
        vs.push(
          await village(sql, now - (14 + Math.floor(r() * 70)) * D - Math.floor(r() * D), [
            100 + i * 14,
            100 + ((i * 9) % 20),
          ]),
        );
      for (let i = 0; i < 4; i++) {
        const young = Math.max(vs[i]!.created, vs[i + 1]!.created);
        await road(
          sql,
          vs[i]!,
          vs[i + 1]!,
          i === 3 ? now - 2 * H : young + D + Math.floor(r() * 5 * D),
        ); // the last one is still being built
      }
      await history(sql, vs, r, now, 160);
      for (const v of vs)
        bad = bad.concat(
          (await compare(sql, v, r, now, 10)).map((x) => `[Lauf ${run} vorher] ${x}`),
        );
      const gone = vs[2]!;
      await abandon(sql, gone);
      vs = vs.filter((v) => v !== gone);
      archived += (await sql`select count(*)::int n from public.road_archive`)[0]!["n"] as number;
      for (const v of vs)
        bad = bad.concat(
          (await compare(sql, v, r, now, 10)).map((x) => `[Lauf ${run} aufgegeben] ${x}`),
        );
      await road(sql, vs[0]!, vs[3]!, now - 1000); // a new decision after the deletion
      await history(sql, vs, r, now, 70);
      for (const v of vs)
        bad = bad.concat(
          (await compare(sql, v, r, now, 10)).map((x) => `[Lauf ${run} danach] ${x}`),
        );
    }
    expect(archived).toBe(4); // per run: the two neighbours of the abandoned village each keep one archived road
    expect(bad).toEqual([]);
  }, 900000);

  // ================================================================ X – Steuerbuchungen (0189) ==============================
  describe("X Steuerquittungen über die geprüften Wege von 0189", () => {
    let x: Sql, xNow: number;
    const dayRow = (day: number, income: number, at = "2026-11-01T00:00:00Z") => ({
      day,
      population: 10,
      households: 3,
      income,
      assessed_at: at,
      version: 1,
    });
    const taxBook = async (v: V, rows: unknown[], rev: number) =>
      (await x`select public.tax_receipts_book(${v.id}, ${x.json(rows as never)}, ${rev}) r`)[0]![
        "r"
      ] as Row;
    const key = (day: number) => "d" + String(day).padStart(6, "0");
    const live = async (v: V, day: number) =>
      (
        await x`select amount, occurred_at from public.village_money_events where seed_id = ${v.id} and event_key = ${key(day)} and voided_at is null`
      ).map((r) => [r["amount"], (r["occurred_at"] as Date).getTime()]);
    const strict = async () => (await x`select public.economy_sync_strict() s`)[0]!["s"] as boolean;
    beforeAll(async () => {
      ({ sql: x } = await fresh("x"));
      xNow = Math.floor(await nowOf(x));
    }, 600000);

    it("X1 Triggerreihenfolge auf tax_receipts: a_tax_spend_lock vor tax_receipts_sync_guard (BEFORE INSERT/UPDATE), zz_money_book danach, zz_money_flush je Anweisung; der Wächter aus 0189 ist unverändert eingeschaltet", async () => {
      const t =
        await x`select t.tgname n, (t.tgtype & 2) = 2 before, (t.tgtype & 1) = 1 row, (t.tgtype & 4) = 4 i, (t.tgtype & 16) = 16 u, (t.tgtype & 8) = 8 d, t.tgenabled e, pg_get_triggerdef(t.oid) def
        from pg_trigger t where t.tgrelid = 'public.tax_receipts'::regclass and not t.tgisinternal order by t.tgname`;
      const names = (f: (r: Row) => unknown) => t.filter(f).map((r) => r["n"]);
      expect(names((r) => r["before"] && r["row"] && r["i"])).toEqual([
        "a_tax_spend_lock",
        "tax_receipts_sync_guard",
      ]);
      expect(names((r) => r["before"] && r["row"] && r["u"])).toEqual([
        "a_tax_spend_lock",
        "tax_receipts_sync_guard",
      ]);
      expect(names((r) => r["before"] && r["row"] && r["d"])).toEqual(["a_tax_spend_lock"]);
      expect(names((r) => !r["before"] && r["row"])).toEqual(["zz_money_book"]);
      expect(names((r) => !r["row"])).toEqual(["zz_money_flush"]);
      expect(t.every((r) => r["e"] === "O")).toBe(true);
      expect(t.find((r) => r["n"] === "tax_receipts_sync_guard")!["def"]).toBe(
        "CREATE TRIGGER tax_receipts_sync_guard BEFORE INSERT OR UPDATE ON public.tax_receipts FOR EACH ROW EXECUTE FUNCTION tax_receipts_sync_guard()",
      );
    });

    it("X2 der zulässige Weg tax_receipts_book: bucht mehrere Tage in einer Anweisung, der Schatten führt jeden Tag als Ereignis; Wiederholung, veralteter Weltstand, künftiger Bemessungszeitpunkt und Quarantäne ändern am Schatten nichts; nach der ersten geprüften Buchung sind direkte INSERT und UPDATE verweigert (server outdated) – Schatten unverändert; Löschen bleibt möglich", async () => {
      const v = await village(x, xNow - 10.5 * D),
        q = await village(x, xNow - 10.5 * D);
      // before the first checked booking the old server's direct insert is still accepted, and the shadow books it
      expect(await strict()).toBe(false);
      await x`insert into public.tax_receipts (seed_id, day, population, households, income, assessed_at) values (${v.id}, 1, 10, 3, 31, now())`;
      expect(await live(v, 1)).toEqual([[31, v.created + D]]);
      expect(await compare(x, v, rng(201), xNow)).toEqual([]);

      expect(
        await taxBook(
          v,
          [2, 3, 4, 5, 6].map((d) => dayRow(d, 40 + d)),
          0,
        ),
      ).toEqual({ inserted: 5, already: 0, deferred: 0 });
      expect(await strict()).toBe(true);
      for (const d of [2, 3, 4, 5, 6])
        expect(await live(v, d), "Tag " + d).toEqual([[40 + d, v.created + d * D]]);
      expect(await compare(x, v, rng(202), xNow)).toEqual([]);
      const s1 = await state(x, v);
      // repeat: nothing booked, nothing changed
      expect(
        await taxBook(
          v,
          [2, 3, 4, 5, 6].map((d) => dayRow(d, 99)),
          0,
        ),
      ).toEqual({ inserted: 0, already: 5, deferred: 0 });
      // the server computed with a stale world
      await expect(taxBook(v, [dayRow(7, 50)], 3)).rejects.toThrow(/economy world stale/);
      // assessed in the future: deferred
      expect(await taxBook(v, [dayRow(8, 50, iso(xNow + 2 * H))], 0)).toEqual({
        inserted: 0,
        already: 0,
        deferred: 1,
      });
      // a village in wedding quarantine books nothing
      await settle(x, q);
      const sq = await state(x, q);
      await x`insert into public.wedding_quarantine (seed_id, reason) values (${q.id}, 'legacy_divergent')`;
      await expect(taxBook(q, [dayRow(1, 50)], 0)).rejects.toThrow(
        /wedding settlement quarantined/,
      );
      // the old direct ways are refused from now on; the lock trigger of 0192 runs first and changes nothing about that
      await expect(
        x`insert into public.tax_receipts (seed_id, day, population, households, income, assessed_at) values (${v.id}, 9, 10, 3, 60, now())`,
      ).rejects.toThrow(/server outdated/);
      await expect(
        x`update public.tax_receipts set income = 99 where seed_id = ${v.id} and day = 2`,
      ).rejects.toThrow(/server outdated/);
      await expect(
        x`update public.tax_receipts set day = 9 where seed_id = ${v.id} and day = 2`,
      ).rejects.toThrow(/server outdated/);
      expect(await state(x, v)).toBe(s1);
      expect(await state(x, q)).toBe(sq);
      expect(
        (
          await x`select count(*)::int n from public.tax_receipts where seed_id in (${v.id}, ${q.id})`
        )[0]!["n"],
      ).toBe(6);
      expect(await compare(x, v, rng(203), xNow)).toEqual([]);
      // deleting is as it was (0189 leaves DELETE alone: it happens with the village); the shadow voids the event
      await x`delete from public.tax_receipts where seed_id = ${v.id} and day = 4`;
      expect(await live(v, 4)).toEqual([]);
      expect(await compare(x, v, rng(204), xNow)).toEqual([]);
    });

    it("X3 Weltstand: nach einer Straßenlöschung verlangt tax_receipts_book die neue Marke; mit ihr gebucht stimmt der Schatten mit dem Bestand; dreißig Tage in einem Aufruf werden als eine Anweisung gebucht und einmal projiziert", async () => {
      const v = await village(x, xNow - 40.5 * D, [300, 300]),
        n = await village(x, xNow - 40.5 * D, [310, 300]);
      await road(x, v, n, xNow - 30 * D);
      await settle(x, v);
      await abandon(x, n);
      const days = Array.from({ length: 30 }, (_, i) => dayRow(i + 1, 20 + i));
      await expect(taxBook(v, days, 0)).rejects.toThrow(/economy world stale/);
      expect(
        (
          await x`select count(*)::int n from public.village_money_events where seed_id = ${v.id} and kind = 'tax'`
        )[0]!["n"],
      ).toBe(0);
      expect(await taxBook(v, days, 1)).toEqual({ inserted: 30, already: 0, deferred: 0 });
      // days whose instant lies before the fixed start are part of the opening value, the others are events
      const late = days.filter((d) => v.created + d.day * D > SINCE_MS).length;
      expect(late).toBeGreaterThan(5);
      expect(late).toBeLessThan(30);
      expect(
        (
          await x`select count(*)::int n from public.village_money_events where seed_id = ${v.id} and kind = 'tax' and voided_at is null`
        )[0]!["n"],
      ).toBe(late);
      expect(
        (
          await x`select dirty_from is null and not derive_dirty ok from public.village_accounts where seed_id = ${v.id}`
        )[0]!["ok"],
      ).toBe(true);
      expect(await compare(x, v, rng(205), xNow, 14)).toEqual([]);
    });

    it("X4 Handeingriff unter der Marke des geprüften Wegs (samenland.sync_v2, wie sie economy_world_check setzt): Betrag, Steuertag und Dorf einer Quittung geändert – der Schatten storniert und bucht neu, beide Dörfer wie der Bestand", async () => {
      const v = await village(x, xNow - 8.5 * D),
        w = await village(x, xNow - 8.5 * D);
      expect(await taxBook(v, [dayRow(2, 40)], 0)).toMatchObject({ inserted: 1 });
      const hand = (f: (tx: postgres.TransactionSql) => Promise<unknown>) =>
        x.begin(async (tx) => {
          await tx`select set_config('samenland.sync_v2', '1', true)`;
          await f(tx);
        });
      await hand(
        (tx) => tx`update public.tax_receipts set income = 47 where seed_id = ${v.id} and day = 2`,
      );
      expect(await live(v, 2)).toEqual([[47, v.created + 2 * D]]);
      await hand(
        (tx) => tx`update public.tax_receipts set day = 4 where seed_id = ${v.id} and day = 2`,
      );
      expect([await live(v, 2), await live(v, 4)]).toEqual([[], [[47, v.created + 4 * D]]]);
      await hand(
        (tx) =>
          tx`update public.tax_receipts set seed_id = ${w.id} where seed_id = ${v.id} and day = 4`,
      );
      expect([await live(v, 4), await live(w, 4)]).toEqual([[], [[47, w.created + 4 * D]]]);
      expect([
        ...(await compare(x, v, rng(206), xNow)),
        ...(await compare(x, w, rng(207), xNow)),
      ]).toEqual([]);
    });
  });

  it("B1 große Anweisungen rechnen je Dorf einmal: 400 rückdatierte Käufe in einer Anweisung, dann alle in einer Anweisung gelöscht – jeweils wie der Bestand, nichts bleibt vorgemerkt", async () => {
    const v = await village(main, NOW - 20 * D);
    await book(main, v, "quest", NOW - 19 * D, 900);
    await settle(main, v);
    await main`insert into public.purchases (seed_id, user_id, item, cost, created_at)
      select ${v.id}, ${v.user}, 'b1x' || g, 1 + g % 3, ${iso(NOW - 18 * D)}::timestamptz + g * interval '50 minutes' from generate_series(1, 400) g`;
    expect(
      (
        await main`select count(*)::int n from public.village_money_events where seed_id = ${v.id} and event_key like 'p%' and voided_at is null`
      )[0]!["n"],
    ).toBe(400);
    expect(
      (
        await main`select dirty_from is null and not derive_dirty ok from public.village_accounts where seed_id = ${v.id}`
      )[0]!["ok"],
    ).toBe(true);
    expect(await compare(main, v, rng(301), NOW)).toEqual([]);
    await main`delete from public.purchases where seed_id = ${v.id}`;
    expect(
      (
        await main`select count(*)::int n from public.village_money_events where seed_id = ${v.id} and event_key like 'p%' and voided_at is null`
      )[0]!["n"],
    ).toBe(0);
    expect(await compare(main, v, rng(302), NOW)).toEqual([]);
  }, 120000);

  // ================================================================ C – Konkurrenz ==========================================
  const settled = async (ps: Promise<unknown>[]) => {
    const m: Record<string, number> = {};
    for (const r of await Promise.allSettled(ps))
      if (r.status === "rejected") {
        const c =
          (r.reason as { code?: string; message: string }).code ?? (r.reason as Error).message;
        m[c] = (m[c] ?? 0) + 1;
      }
    return m;
  };
  it("C1 vier Verbindungen buchen gleichzeitig auf dasselbe Dorf (Ausgaben gegen Einnahmen, rückdatiert): keine Fehler, Sequenz lückenlos und eindeutig, Stand wie der Bestand", async () => {
    const { sql, name } = await fresh("c1");
    const now = await nowOf(sql);
    const v = await village(sql, now - 2 * D);
    await settle(sql, v);
    const cs = [connect(name), connect(name), connect(name), connect(name)];
    const work = cs.flatMap((c, w) =>
      Array.from({ length: 30 }, (_, i) => {
        const at = iso(v.created + H + (((w * 30 + i) * 7919) % (now - v.created - 2 * H)));
        return w === 0
          ? c`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v.id}, ${v.user}, ${"c1p" + i}, ${5 + i}, ${at})`
          : w === 1
            ? c`insert into public.quest_claims (seed_id, user_id, quest, reward, created_at) values (${v.id}, ${v.user}, ${"c1q" + i}, ${7 + i}, ${at})`
            : w === 2
              ? c`insert into public.market_sales (seed_id, user_id, day, reward, created_at) values (${v.id}, ${v.user}, ${iso(Date.UTC(2001, 0, 1) + i * D).slice(0, 10)}, 15, ${at})`
              : c`insert into public.encounters (seed_id, user_id, event, choice, cost, created_at) values (${v.id}, ${v.user}, 'merchant', 'pass', ${i % 2 ? 20 : -15}, ${at})`;
      }),
    );
    expect(await settled(work)).toEqual({});
    const [s] =
      await sql`select count(*)::int n, count(distinct seq)::int d, min(seq)::int lo, max(seq)::int hi, (select last_seq::int from public.village_accounts where seed_id = ${v.id}) last from public.village_money_events where seed_id = ${v.id}`;
    expect(s!["n"]).toBeGreaterThanOrEqual(121); // 120 bookings + opening (+ a dowry that fell due)
    expect(s!["d"]).toBe(s!["n"]);
    expect(s!["hi"]).toBe(s!["last"]);
    expect((s!["hi"] as number) - (s!["lo"] as number) + 1).toBe(s!["n"]);
    expect(await compare(sql, v, rng(17), now)).toEqual([]);
  }, 300000);
  it("C2 Gaben A→B gegen B→A, gleichzeitig, 150 Runden: kein Deadlock, Stände wie der Bestand", async () => {
    const { sql, name } = await fresh("c2");
    const now = await nowOf(sql);
    const a = await village(sql, now - 2 * D),
      b = await village(sql, now - 2 * D);
    const c1 = connect(name),
      c2 = connect(name);
    let errs: Record<string, number> = {};
    for (let i = 0; i < 150; i++) {
      const at = iso(now - 6e4);
      const e = await settled([
        c1`insert into public.gifts (from_seed, to_seed, user_id, kind, amount, created_at) values (${a.id}, ${b.id}, ${a.user}, 'gift', 1, ${at})`,
        c2`insert into public.gifts (from_seed, to_seed, user_id, kind, amount, created_at) values (${b.id}, ${a.id}, ${b.user}, 'gift', 1, ${at})`,
      ]);
      errs = { ...errs, ...e };
    }
    expect(errs).toEqual({});
    expect([
      ...(await compare(sql, a, rng(18), now)),
      ...(await compare(sql, b, rng(19), now)),
    ]).toEqual([]);
  }, 300000);
  it("C3 Fremdschlüssel-Sperre, Schritt für Schritt erzwungen: eine Zwei-Dorf-Sperre und eine Straßenentscheidung zwischen denselben Dörfern laufen beide durch (FOR NO KEY UPDATE); mit FOR UPDATE verklemmen sie sich", async () => {
    const { sql, name } = await fresh("c3");
    const now = await nowOf(sql);
    const a = await village(sql, now - 2 * D),
      b = await village(sql, now - 2 * D),
      lo = a.id < b.id ? a : b,
      hi = lo === a ? b : a;
    const run = async (first: string, second: string) => {
      const c1 = connect(name),
        c2 = connect(name);
      await c1.unsafe("begin");
      await c2.unsafe("begin");
      await c1.unsafe(first); // T1 holds the smaller village
      const road = c2
        .unsafe(
          `insert into public.first_roads (seed_id, user_id, target_id) values ('${hi.id}', '${hi.user}', '${lo.id}')`,
        )
        .then(
          () => "ok",
          (e: { code: string }) => e.code,
        );
      await new Promise((r) => setTimeout(r, 400)); // T2 is (or is not) waiting on the foreign-key check
      const two = c1.unsafe(second).then(
        () => "ok",
        (e: { code: string }) => e.code,
      );
      const res = await Promise.all([road, two]);
      await c1.unsafe("rollback").catch(() => {});
      await c2.unsafe("rollback").catch(() => {});
      return res;
    };
    expect(
      await run(
        `select public.money_lock('${lo.id}')`,
        `select public.money_lock('${lo.id}', '${hi.id}')`,
      ),
    ).toEqual(["ok", "ok"]);
    const old = await run(
      `select 1 from public.seeds where id = '${lo.id}' for update`,
      `select 1 from public.seeds where id = '${hi.id}' for update`,
    );
    expect(old).toContain("40P01");
  }, 300000);
  it("C4 gemischter Betrieb über drei Dörfer, vier Verbindungen (Gaben in beide Richtungen, Besuche, Einladungen, Straßen, Käufe): kein Fehler, Stände wie der Bestand", async () => {
    const { sql, name } = await fresh("c4");
    const now = await nowOf(sql);
    const vs = [
      await village(sql, now - 2 * D),
      await village(sql, now - 2 * D),
      await village(sql, now - 2 * D),
    ];
    const cs = [connect(name), connect(name), connect(name), connect(name)];
    const work = cs.flatMap((c, w) =>
      Array.from({ length: 45 }, (_, i) => {
        const x = vs[(w + i) % 3]!,
          y = vs[(w + i + 1 + (i % 2)) % 3]!,
          at = iso(x.created + H + (((w * 45 + i) * 104729) % (now - x.created - 2 * H))),
          k = (w + i) % 5;
        return k === 0
          ? c`insert into public.gifts (from_seed, to_seed, user_id, kind, amount, created_at) values (${x.id}, ${y.id}, ${x.user}, 'gift', 25, ${at})`
          : k === 1
            ? c`insert into public.village_visits (visitor_seed, visited_seed, reward, created_at, last_at) values (${x.id}, ${y.id}, 12, ${at}, ${at}) on conflict do nothing`
            : k === 2
              ? c`insert into public.referrals (referrer_seed, referee_seed, referee_user, reward, created_at) values (${x.id}, ${y.id}, gen_random_uuid(), 50, ${at})`
              : k === 3
                ? c`insert into public.first_roads (seed_id, user_id, target_id) values (${x.id}, ${x.user}, ${y.id})`
                : c`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${x.id}, ${x.user}, ${"c4-" + w + "-" + i}, 30, ${at})`;
      }),
    );
    expect(await settled(work)).toEqual({});
    let bad: string[] = [];
    for (const v of vs) bad = bad.concat(await compare(sql, v, rng(20 + v.n), now));
    expect(bad).toEqual([]);
  }, 300000);
  it("C5 Altbestand unter Last: zwei Verbindungen berühren dasselbe noch nicht übernommene Dorf gleichzeitig (Übernahme und rückdatierte Buchung) – ein Konto, Stand wie der Bestand", async () => {
    const { sql, name } = await fresh("c5", PREV);
    const now = await nowOf(sql);
    const v = await village(sql, now - 2 * D);
    for (let i = 0; i < 30; i++)
      await book(sql, v, i % 3 ? "purchase" : "quest", v.created + H + i * 600e3, 10 + i);
    await sql.unsafe(migration(TAG));
    const c1 = connect(name),
      c2 = connect(name);
    expect(
      await settled([
        c1`select public.money_settle(${v.id})`,
        c2`insert into public.quest_claims (seed_id, user_id, quest, reward, created_at) values (${v.id}, ${v.user}, 'c5', 33, ${iso(v.created + H / 2)})`,
        c1`select public.money_import(${v.id})`,
      ]),
    ).toEqual({});
    expect(
      (await sql`select count(*)::int n from public.village_accounts where seed_id = ${v.id}`)[0]![
        "n"
      ],
    ).toBe(1);
    expect(await compare(sql, v, rng(30), now)).toEqual([]);
  }, 300000);

  // ---- Dorfaufgabe und Steuerbuchung: eine Sperrreihenfolge (Hochzeitssperre vor Dorfzeile) ------------------------------
  const taxRows = (day: number) => [
    {
      day,
      population: 10,
      households: 3,
      income: 40,
      assessed_at: "2026-11-01T00:00:00Z",
      version: 1,
    },
  ];
  const taxCall = (c: Sql, v: V, day = 2) =>
    c`select public.tax_receipts_book(${v.id}, ${c.json(taxRows(day))}, coalesce((select w.rev from public.village_world_rev w where w.seed_id = ${v.id}), 0))`;
  const outcome = (p: Promise<unknown>) =>
    p.then(
      () => "ok",
      (e: { code?: string; message: string }) => e.code ?? e.message,
    );
  /** The block of the lock trigger that takes the wedding locks first on DELETE; removing it gives the previous version. */
  const OLD_LOCK = /\n {2}IF TG_OP = 'DELETE' THEN\n {4}FOR s IN[\s\S]*?\n {2}END IF;/;
  const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
  let spot = 0;
  /** Three neighbouring villages a–b–c with finished roads a–b and b–c and a few money rows between them, all taken over. */
  const neighbours = async (sql: Sql, now: number, shadow = true) => {
    const k = spot++,
      x = 5 + (k % 60) * 8,
      y = 5 + Math.floor(k / 60) * 4;
    const a = await village(sql, now - 10.5 * D, [x, y]),
      b = await village(sql, now - 10.5 * D, [x + 2, y]),
      c = await village(sql, now - 10.5 * D, [x + 4, y]);
    await road(sql, a, b, now - 8 * D);
    await road(sql, b, c, now - 8 * D);
    await book(sql, a, "market", now - 5 * D, 15);
    await book(sql, a, "purchase", now - 4 * D, 20);
    await book(sql, b, "quest", now - 5 * D, 30);
    await book(sql, a, "gift", now - 3 * D, 25, { other: b });
    await book(sql, b, "visit", now - 2 * D, 12, { other: a });
    await book(sql, c, "gift", now - 3 * D, 25, { other: b });
    if (shadow) for (const v of [a, b, c]) await settle(sql, v);
    return { a, b, c };
  };
  const waitsOn = async (sql: Sql, pid: number) =>
    (
      await sql`select wait_event_type || ':' || wait_event w from pg_stat_activity where pid = ${pid}`
    )[0]?.["w"] as string | undefined;
  const pidOf = async (c: Sql) => (await c`select pg_backend_pid() p`)[0]!["p"] as number;

  it("C6 Dorfaufgabe gegen Steuerbuchung DESSELBEN Dorfs, mit den echten Funktionen abandon_village und tax_receipts_book, beide Reihenfolgen Schritt für Schritt erzwungen: keine Verklemmung. Hält die Steuerbuchung ihre Sperren, wartet die Dorfaufgabe an der Hochzeitssperre und hält dabei nichts, was die Steuerbuchung braucht; hat die Dorfaufgabe begonnen, wartet die Steuerbuchung an der Hochzeitssperre und scheitert danach wie im Bestand am fehlenden Dorf. Der Nachbar behält seine archivierte Straße und stimmt mit dem Bestand überein", async () => {
    const { sql, name } = await fresh("c6");
    const now = await nowOf(sql);
    const c1 = connect(name),
      c2 = connect(name);
    // (1) the tax booking holds wedding lock and village row; the abandon arrives
    {
      const { a, b } = await neighbours(sql, now);
      await c2.unsafe("begin");
      await taxCall(c2, a);
      const pid = await pidOf(c1);
      const gone = outcome(abandon(c1, a));
      await pause(400);
      expect(await waitsOn(sql, pid)).toBe("Lock:advisory"); // at the wedding lock, before any village row
      await c2.unsafe("commit");
      expect(await gone).toBe("ok");
      expect(
        (await sql`select count(*)::int n from public.seeds where id = ${a.id}`)[0]!["n"],
      ).toBe(0);
      expect(
        (await sql`select count(*)::int n from public.road_archive where seed_id = ${b.id}`)[0]![
          "n"
        ],
      ).toBe(1);
      expect(await compare(sql, b, rng(61), now)).toEqual([]);
    }
    // (2) the abandon has deleted its first money row; the tax booking arrives; the abandon goes on to the roads
    {
      const { a, b } = await neighbours(sql, now);
      await c1.unsafe("begin");
      await c1.unsafe(`set local test.uid = '${a.user}'`);
      await c1`delete from public.market_sales where seed_id = ${a.id}`;
      const pid = await pidOf(c2);
      const tax = outcome(taxCall(c2, a));
      await pause(400);
      expect(await waitsOn(sql, pid)).toBe("Lock:advisory");
      expect(await outcome(c1`select public.abandon_village(${a.id})`)).toBe("ok");
      await c1.unsafe("commit");
      expect(await tax).toBe("23503"); // the village is gone: foreign key, exactly as without 0192
      expect(
        (await sql`select count(*)::int n from public.tax_receipts where seed_id = ${a.id}`)[0]![
          "n"
        ],
      ).toBe(0);
      expect(
        (await sql`select count(*)::int n from public.road_archive where seed_id = ${b.id}`)[0]![
          "n"
        ],
      ).toBe(1);
      expect(await compare(sql, b, rng(62), now)).toEqual([]);
    }
    // Gegenprobe: without the wedding locks taken first on DELETE (the previous version of the lock trigger), the very
    // same steps of (2) deadlock — the order is what removes it, not the timing
    {
      const def = (
        await sql`select pg_get_functiondef('public.tax_spend_lock()'::regprocedure) d`
      )[0]!["d"] as string;
      const old = def.replace(OLD_LOCK, "");
      expect(old).not.toBe(def);
      expect(old).not.toMatch(/pg_advisory_xact_lock/);
      await sql.unsafe(old);
      const { a } = await neighbours(sql, now);
      await c1.unsafe("begin");
      await c1.unsafe(`set local test.uid = '${a.user}'`);
      await c1`delete from public.market_sales where seed_id = ${a.id}`;
      const tax = outcome(taxCall(c2, a));
      await pause(400);
      const rest = await outcome(c1`select public.abandon_village(${a.id})`);
      await c1.unsafe(rest === "ok" ? "commit" : "rollback");
      expect([rest, await tax]).toContain("40P01");
      await sql.unsafe(def);
    }
  }, 120000);

  it("C7 Gegenproben, frei laufend mit echten parallelen Verbindungen: die Dorfaufgabe gegen jeden anderen Buchungsweg – Steuerbuchung desselben Dorfs, Steuerbuchung des Nachbarn, Gaben in beide Richtungen, Kauf und Einnahme, neue Straßenentscheidung, Hochzeitsabgleich des Nachbarn, die Aufgabe des Nachbardorfs und zwei Aufgaben um ein Dorf herum mit dessen Steuerbuchung. Keine einzige Verklemmung; jede Dorfaufgabe läuft durch; die verbleibenden Dörfer stimmen mit dem Bestand überein", async () => {
    const { sql, name } = await fresh("c7");
    const now = await nowOf(sql);
    await sql.unsafe(
      "alter table public.gifts enable trigger gifts_orphan_cleanup; alter table public.referrals enable trigger referrals_orphan_cleanup",
    );
    const [c1, c2, c3] = [connect(name), connect(name), connect(name)];
    const gift = (c: Sql, from: V, to: V) =>
      c`insert into public.gifts (from_seed, to_seed, user_id, kind, amount, created_at) values (${from.id}, ${to.id}, ${from.user}, 'gift', 5, now())`;
    const buy = (c: Sql, v: V) =>
      c`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v.id}, ${v.user}, ${"c7:" + ++uniq}, 3, now())`;
    const earn = (c: Sql, v: V) =>
      c`insert into public.quest_claims (seed_id, user_id, quest, reward, created_at) values (${v.id}, ${v.user}, ${"c7q" + ++uniq}, 4, now())`;
    const decide = (c: Sql, from: V, to: V) =>
      c`insert into public.first_roads (seed_id, user_id, target_id) values (${from.id}, ${from.user}, ${to.id})`;
    const wedding = (c: Sql, v: V) =>
      c.begin(async (tx) => {
        await tx`select pg_advisory_xact_lock(public.wedding_lock_key(${v.id}))`; // what wedding_settle_v2 takes first
        await tx`insert into public.quest_claims (seed_id, user_id, quest, reward, created_at) values (${v.id}, ${v.user}, ${"c7w" + ++uniq}, 4, now())`;
      });
    type T = { a: V; b: V; c: V };
    const PAIRS: [string, (t: T) => Promise<unknown>[], (t: T) => V[]][] = [
      [
        "Aufgabe × Steuerbuchung desselben Dorfs",
        (t) => [abandon(c1, t.a), taxCall(c2, t.a)],
        (t) => [t.b, t.c],
      ],
      [
        "Aufgabe × Steuerbuchung des Nachbarn",
        (t) => [abandon(c1, t.a), taxCall(c2, t.b)],
        (t) => [t.b, t.c],
      ],
      [
        "Aufgabe × Gaben in beide Richtungen",
        (t) => [abandon(c1, t.a), gift(c2, t.b, t.a), gift(c3, t.a, t.b)],
        (t) => [t.b, t.c],
      ],
      [
        "Aufgabe × Kauf im selben Dorf und Einnahme beim Nachbarn",
        (t) => [abandon(c1, t.a), buy(c2, t.a), earn(c3, t.b)],
        (t) => [t.b, t.c],
      ],
      [
        "Aufgabe × neue Straßenentscheidung zum aufgegebenen Dorf",
        (t) => [abandon(c1, t.a), decide(c2, t.c, t.a)],
        (t) => [t.b, t.c],
      ],
      [
        "Aufgabe × Hochzeitsabgleich des Nachbarn (Hochzeitssperre, dann Buchung)",
        (t) => [abandon(c1, t.a), wedding(c2, t.b)],
        (t) => [t.b, t.c],
      ],
      [
        "Aufgabe × Aufgabe des Nachbardorfs",
        (t) => [abandon(c1, t.a), abandon(c2, t.b)],
        (t) => [t.c],
      ],
      [
        "zwei Aufgaben um ein Dorf × dessen Steuerbuchung",
        (t) => [abandon(c1, t.a), abandon(c2, t.c), taxCall(c3, t.b)],
        (t) => [t.b],
      ],
    ];
    const seen: Record<string, Record<string, number>> = {};
    let bad: string[] = [],
      abandons = 0,
      abandoned = 0;
    for (let round = 0; round < 20; round++)
      for (const [label, ops, left] of PAIRS) {
        const t = await neighbours(sql, now);
        const res = await Promise.all(ops(t).map(outcome));
        for (const r of res) (seen[label] ??= {})[r] = (seen[label]![r] ?? 0) + 1;
        for (const v of [t.a, t.b, t.c]) {
          const exists =
            (await sql`select count(*)::int n from public.seeds where id = ${v.id}`)[0]!["n"] === 1;
          const wanted = (
            label.includes("Aufgabe des Nachbardorfs")
              ? [t.a, t.b]
              : label.startsWith("zwei")
                ? [t.a, t.c]
                : [t.a]
          ).includes(v);
          if (wanted) {
            abandons++;
            if (!exists) abandoned++;
          }
          if (exists && left(t).includes(v))
            bad = bad.concat(
              (await compare(sql, v, rng(round * 97 + v.n), now, 4)).map((x) => `[${label}] ${x}`),
            );
        }
      }
    // No pair deadlocks. The simultaneous abandon of two NEIGHBOURING villages used to (each abandon held rows the
    // other's foreign-key clean-up needs); since migration 0191 the two abandons run one after the other (shared
    // transaction lock), with 0192 as well.
    const NEIGH = "Aufgabe × Aufgabe des Nachbardorfs";
    const deadlocks = Object.entries(seen).filter(([, r]) => r["40P01"]);
    expect(deadlocks, JSON.stringify(seen)).toEqual([]);
    expect(seen[NEIGH]).toEqual({ ok: 40 });
    expect(bad).toEqual([]);
    // the same pair on the schema WITHOUT 0192
    const { sql: alt, name: altName } = await fresh("c7alt", PREV);
    const [a1, a2] = [connect(altName), connect(altName)];
    const stock: Record<string, number> = {};
    for (let round = 0; round < 20; round++) {
      const t = await neighbours(alt, now, false);
      for (const r of await Promise.all([abandon(a1, t.a), abandon(a2, t.b)].map(outcome)))
        stock[r] = (stock[r] ?? 0) + 1;
    }
    expect(stock).toEqual({ ok: 40 }); // 0191 alone
    // and with 0192 but the previous lock trigger (village row first)
    const def = (
      await sql`select pg_get_functiondef('public.tax_spend_lock()'::regprocedure) d`
    )[0]!["d"] as string;
    await sql.unsafe(def.replace(OLD_LOCK, ""));
    const former: Record<string, number> = {};
    for (let round = 0; round < 20; round++) {
      const t = await neighbours(sql, now);
      for (const r of await Promise.all([abandon(c1, t.a), abandon(c2, t.b)].map(outcome)))
        former[r] = (former[r] ?? 0) + 1;
    }
    expect(former).toEqual({ ok: 40 });
    await sql.unsafe(def);
    // the counts of this run, for the test report (vitest hides console output of passing tests)
    writeFileSync(
      join(tmpdir(), "variante-c-c7.json"),
      JSON.stringify({
        mit0192: seen,
        nachbarAufgabeOhne0192: stock,
        nachbarAufgabeAlteSperre: former,
        version: (await sql`show server_version`)[0]!["server_version"],
      }) + "\n",
      { flag: "a" },
    );
    expect(abandons).toBeGreaterThan(0);
    void abandoned;
  }, 600000);

  it("C8 nicht gelöst (dokumentiert, kein heutiger Aufrufpfad): hält eine Transaktion schon Zeilen, BEVOR sie abandon_village aufruft, verklemmen sich zwei Aufgaben benachbarter Dörfer weiter – ohne und mit 0192. Seit 0191 nimmt die zuerst gestartete Aufgabe die gemeinsame Sperre und wartet auf die Zeile; die zweite wartet an der gemeinsamen Sperre. Echte Aufrufe halten vorher nichts (frei laufend: C7 und aufgabe-sperre-0191 P2, ohne Deadlock)", async () => {
    const steps = async (label: string, upTo?: string) => {
      const { sql, name } = await fresh(label, upTo);
      const now = await nowOf(sql);
      const { a, b } = await neighbours(sql, now, !upTo);
      const c1 = connect(name),
        c2 = connect(name);
      await c2.unsafe("begin");
      await c2.unsafe(`set local test.uid = '${b.user}'`);
      await c2`delete from public.village_visits where visitor_seed = ${b.id}`; // B's abandon, first statement: holds the visit row b→a
      const first = outcome(abandon(c1, a)); // A's abandon: its foreign-key clean-up needs that row (stock) / waits at the wedding lock (0192)
      await pause(400);
      const second = await outcome(c2`select public.abandon_village(${b.id})`);
      await c2.unsafe(second === "ok" ? "commit" : "rollback");
      return [await first, second].sort();
    };
    expect(await steps("c8alt", PREV)).toEqual(["40P01", "ok"]);
    expect(await steps("c8")).toEqual(["40P01", "ok"]);
  }, 300000);

  // ================================================================ R – Rechte ===============================================
  it("R1 Rechte: Spieler und Gast können nichts schreiben und keine der neuen Funktionen aufrufen; der Spieler liest nur sein eigenes Konto; Zeilenregeln sind aktiv; alle neuen Funktionen haben einen festen search_path und einen Eigentümer", async () => {
    const v = await young(),
      w = await young();
    await settle(main, v);
    await settle(main, w);
    const as = async (role: string, uid: string, q: string) => {
      try {
        return await main.begin(async (tx) => {
          await tx.unsafe(`set local role ${role}; set local test.uid = '${uid}'`);
          return await tx.unsafe(q);
        });
      } catch (e) {
        return "DENIED " + (e as Error).message;
      }
    };
    const own = await as("authenticated", v.user, "select seed_id from public.village_accounts");
    expect(own).toHaveLength(1);
    expect((own as Row[])[0]!["seed_id"]).toBe(v.id);
    expect(
      await as(
        "authenticated",
        v.user,
        "select count(*)::int n from public.village_money_events where seed_id <> '" + v.id + "'",
      ),
    ).toMatchObject([{ n: 0 }]);
    for (const [role, q] of [
      [
        "authenticated",
        `insert into public.village_money_events (seed_id, seq, occurred_at, rank, event_key, kind, amount) values ('${v.id}', 999, now(), 2, 'x', 'x', 5000)`,
      ],
      ["authenticated", `select public.money_put('${v.id}', 'x', 'x', now(), 2, 5000)`],
      ["authenticated", `select public.civic_cash_from_v2('${w.id}', now())`],
      ["authenticated", `select public.money_project('${v.id}', now())`],
      ["authenticated", `select public.money_import('${w.id}')`],
      ["authenticated", `select public.money_settle('${v.id}')`],
      ["authenticated", `select public.money_fingerprint('${w.id}', true)`],
      ["anon", "select * from public.village_accounts"],
      ["anon", `select public.money_balance_at('${v.id}', now())`],
      ["anon", "select * from public.village_money_events"],
    ] as const)
      expect(await as(role, v.user, q), q).toMatch(/^DENIED .*permission denied/);
    // an UPDATE by the player matches no row (no UPDATE privilege at all)
    expect(
      await as("authenticated", v.user, "update public.village_accounts set balance = 99999"),
    ).toMatch(/^DENIED .*permission denied/);
    expect(
      (await main`select balance from public.village_accounts where seed_id = ${v.id}`)[0]![
        "balance"
      ],
    ).toBe(160);
    const fns =
      await main`select p.proname, coalesce(p.proconfig::text, '') cfg, pg_get_userbyid(p.proowner) owner, has_function_privilege('anon', p.oid, 'execute') anon, has_function_privilege('authenticated', p.oid, 'execute') auth
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and (p.proname like 'money\\_%' or p.proname in ('civic_cash_from_v2', 'tax_spend_lock', 'village_money_events_keep'))`;
    expect(fns.length).toBe(21); // 20 new functions + tax_spend_lock
    // the reservation mechanic belongs to the later market package and is not part of this migration
    expect(
      (
        await main`select (to_regclass('public.village_reservations') is null and not exists (select 1 from pg_proc where proname in ('money_reserve', 'money_release', 'money_available'))
          and not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'village_accounts' and column_name = 'reserved')) ok`
      )[0]!["ok"],
    ).toBe(true);
    expect(
      fns
        .filter(
          (f) => !(f["cfg"] as string).includes("search_path=public") || f["anon"] || f["auth"],
        )
        .map((f) => f["proname"]),
    ).toEqual([]);
    expect(new Set(fns.map((f) => f["owner"])).size).toBe(1);
    expect(
      (
        await main`select relname from pg_class where relname in ('village_accounts', 'village_money_events') and relrowsecurity`
      ).length,
    ).toBe(2);
  });
});
