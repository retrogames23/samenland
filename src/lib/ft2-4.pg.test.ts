// FT2-4 (migration 0211): Speicher 3 (granary3) +150 Lagerplatz für Holz und Stein hinter dem Schalter ft2_4_since —
// against a throw-away PostgreSQL with the COMPLETE schema (full-schema.testkit.ts). BUILD_MAIL_TEST_PG=postgres://… .
// The delivered switch (ft2_4_since = NULL on every map) is tested as delivered; for the rule from a set instant the test
// replaces ft2_4_since only (the clock cannot be moved), exactly as a later activation migration would.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { buildFullSchema, dropDatabase, migration } from "./full-schema.testkit";
import { FT2_4_SINCE, FT2_4_TEST, GRANARY3_STORE, ft24Active, ft24Since } from "@/game/ft2-4";
import { REALMS } from "@/game/time";
import { resourceRates } from "@/game/resources";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: FT2-4 DB tests must run");
const d = BASE ? describe : describe.skip;
const DB = `ft24_${process.pid}_${Date.now()}`;
const M0211 = migration("0211_ft2_4_speicher3");
const UPTO_0210 = "0210_apply_0209_ft2_1_stichtag";
const M0213 = migration("0213_ft2_4_stichtag");
/** the body 0213 gives ft2_4_since: T on every map with a name */
const DELIVERED_T = "SELECT CASE WHEN _realm IS NULL OR _realm = '' THEN NULL::timestamptz ELSE timestamptz '2026-12-22 00:00:00+00' END";
const T4 = Date.parse("2026-12-22T00:00:00Z");
const UPTO_0212 = "0212_ft2_4_kaufsperre";
const err = (p: PromiseLike<unknown>) => Promise.resolve(p).then(() => "ok", (e: Error) => e.message);
/** The read-only state script docs/sql/0211/zustand.sql: its verdict ('davor' / 'danach' / 'abweichend'). */
const zustand = async (q: postgres.Sql) => {
  const text = readFileSync(new globalThis.URL("../../docs/sql/0211/zustand.sql", import.meta.url), "utf8");
  expect(text).toMatch(/^BEGIN TRANSACTION READ ONLY;$/m);
  expect(text.trimEnd().endsWith("ROLLBACK;")).toBe(true);
  const sets = (await q.unsafe(text)) as unknown as Record<string, unknown>[][];
  return sets.flat().find((r) => "zustand" in r)!["zustand"] as string;
};
const capBody = async (q: postgres.Sql) =>
  (await q`select p.prosrc b, p.proacl::text a, p.proowner::int o from pg_proc p where p.oid = 'public.resource_cap(uuid, text, timestamptz)'::regprocedure`)[0]!;

let n = 0;
const uid = () => `00000000-0000-0000-0000-${(0xf24000 + ++n).toString(16).padStart(12, "0")}`;
const H = 3600e3;
const BUY0 = Date.parse("2026-11-02T00:00:00Z");
/** Village on `realm` with the purchase rows `items` (one per hour from BUY0, cost 0) — inserted past the guards. */
const village = async (q: postgres.Sql, items: string[], realm = "lab") => {
  const id = uid(), owner = uid();
  await q.begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id}, ${owner}, 'Test', ${"Speicher " + n}, ${100 + (n % 150) * 5}, ${200 + Math.floor(n / 150) * 5}, ${realm}, '2026-11-01T00:00:00Z')`;
    for (const [i, item] of items.entries())
      await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${id}, ${owner}, ${item}, 0, ${new Date(BUY0 + i * H).toISOString()})`;
  });
  return id;
};
/** both caps as the database computes them at `at` */
const caps = async (q: postgres.Sql, id: string, at: number) => {
  const [r] = await q`select public.resource_cap(${id}, 'wood', ${new Date(at).toISOString()}::timestamptz) w, public.resource_cap(${id}, 'stone', ${new Date(at).toISOString()}::timestamptz) s`;
  return { wood: r!["w"] as number, stone: r!["s"] as number };
};
/** the same caps from TypeScript: items bought before `at`, FT2-4 by the realm's switch */
const tsCaps = (items: string[], at: number, realm = "lab") => {
  const owned = new Set(items.filter((_, i) => BUY0 + i * H < at));
  const r = resourceRates(owned, null, ft24Active(realm, at));
  return { wood: r.wood.cap, stone: r.stone.cap };
};
const AFTER = BUY0 + 30 * H; // every test row bought before

d("FT2-4 (0211, complete schema)", () => {
  let sql: postgres.Sql;
  beforeAll(async () => { sql = postgres(await buildFullSchema(BASE!, DB), { max: 4, onnotice: () => {} }); }, 180000);
  afterAll(async () => { await sql.end(); await dropDatabase(BASE!, DB); });
  afterEach(() => { for (const k of Object.keys(FT2_4_TEST)) delete FT2_4_TEST[k]; });
  /** Sets the instant for `lab` only (every other map NULL); null = the delivered state (0213: T on every map). */
  const setSince = (ts: number | null) => sql.unsafe(`CREATE OR REPLACE FUNCTION public.ft2_4_since(_realm text) RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO 'public'
    AS $$ ${ts == null ? DELIVERED_T : `SELECT CASE WHEN _realm = 'lab' THEN timestamptz '${new Date(ts).toISOString()}' ELSE NULL END`} $$`);

  it("F0 ausgeliefert (0211–0213): ft2_4_since = FT2_4_SINCE = 2026-12-22 00:00 UTC für jede Karte, ohne Karte und leer NULL; Rechenregel für anon/authenticated/service_role", async () => {
    // ein Wert für Code und Datenbank: was das Journal liefert, trägt auch src/game/ft2-4.ts
    for (const r of [...REALMS, "lab"]) {
      const t = (await sql`select public.ft2_4_since(${r}) t`)[0]!["t"] as Date | null;
      expect(t == null ? null : t.getTime(), r).toBe(ft24Since(r));
    }
    expect(FT2_4_SINCE).toBe(Date.parse("2026-12-22T00:00:00Z"));
    expect(await sql`select public.ft2_4_since(null) a, public.ft2_4_since('') b`).toEqual([{ a: null, b: null }]);
    expect(await sql`select has_function_privilege('anon', 'public.ft2_4_since(text)', 'EXECUTE') a, has_function_privilege('authenticated', 'public.ft2_4_since(text)', 'EXECUTE') u,
      has_function_privilege('service_role', 'public.ft2_4_since(text)', 'EXECUTE') s, p.provolatile v, p.prosecdef def from pg_proc p where p.oid = 'public.ft2_4_since(text)'::regprocedure`)
      .toEqual([{ a: true, u: true, s: true, v: "s", def: false }]);
    // das Zustandsskript von 0211 erwartet den Schalter ohne Stichtag – nach 0213 meldet es (wie dokumentiert) 'abweichend'
    const r = await sql.reserve();
    try { expect(await zustand(r)).toBe("abweichend"); } finally { r.release(); }
  });

  it("F1 vor dem Stichtag: Speicher 3 erhöht nichts; Kornspeicher und Speicher 2 je +150 wie bisher; TS = DB", async () => {
    const all = ["granary", "granary2", "granary3"];
    const id = await village(sql, all);
    expect(await caps(sql, id, AFTER)).toEqual({ wood: 400, stone: 400 });
    expect(await caps(sql, id, AFTER)).toEqual(tsCaps(all, AFTER));
    for (const items of [[], ["granary"], ["granary", "granary2"], ["granary3"], ["woodcamp", "granary", "granary2", "granary3", "waage2"]]) {
      const v = await village(sql, items);
      for (const at of [BUY0, BUY0 + 1.5 * H, AFTER]) expect(await caps(sql, v, at)).toEqual(tsCaps(items, at));
    }
  });

  it("F2 mit Stichtag (nur lab): +150 für Holz und Stein genau ab dem Stichtag und nur mit gekauftem Speicher 3; Speicher 2 unverändert; nichts doppelt; TS = DB", async () => {
    const T = BUY0 + 10 * H;
    await setSince(T);
    FT2_4_TEST["lab"] = T;
    try {
      const all = ["granary", "granary2", "granary3"];
      const id = await village(sql, all);
      expect(await caps(sql, id, T - 1)).toEqual({ wood: 400, stone: 400 });                 // vor dem Stichtag: wie bisher
      expect(await caps(sql, id, T)).toEqual({ wood: 400 + GRANARY3_STORE, stone: 400 + GRANARY3_STORE });
      expect(GRANARY3_STORE).toBe(150);
      // Speicher 3 erst nach dem Zeitpunkt gekauft: zählt erst ab seinem Kauf
      const late = ["granary", "granary2", ...Array.from({ length: 12 }, (_, i) => `x${i}`), "granary3"];
      const lv = await village(sql, late);
      expect(await caps(sql, lv, BUY0 + 14 * H)).toEqual({ wood: 400, stone: 400 });
      expect(await caps(sql, lv, BUY0 + 14 * H + 1)).toEqual({ wood: 550, stone: 550 });
      // ohne Speicher 3 ändert der Stichtag nichts; Speicher 2 bleibt +150 (nicht +300)
      expect(await caps(sql, await village(sql, ["granary", "granary2"]), AFTER)).toEqual({ wood: 400, stone: 400 });
      expect(await caps(sql, await village(sql, ["granary"]), AFTER)).toEqual({ wood: 250, stone: 250 });
      // ein Speicher 3 ohne die Vorstufen (nur Testdaten; der Kaufwächter verlangt sie): genau +150, nicht mehr
      expect(await caps(sql, await village(sql, ["granary3"]), AFTER)).toEqual({ wood: 250, stone: 250 });
      // eine andere Karte ohne Stichtag bleibt aus
      expect(await caps(sql, await village(sql, all, "europe"), AFTER)).toEqual({ wood: 400, stone: 400 });
      // TS = DB über Kombinationen, Zeitpunkte und Karten
      for (const [items, realm] of [[all, "lab"], [late, "lab"], [["woodcamp", "granary", "granary2", "granary3", "waage2"], "lab"], [all, "europe"], [["granary3"], "lab"]] as [string[], string][]) {
        const v = await village(sql, items, realm);
        for (const at of [BUY0, T - 1, T, BUY0 + 14 * H, BUY0 + 14 * H + 1, AFTER]) expect(await caps(sql, v, at)).toEqual(tsCaps(items, at, realm));
      }
    } finally {
      await setSince(null);
    }
  });

  it("F3 Bestand und Buchungen: das Setzen des Stichtags und das Buchen danach ändern keine bestehende Zeile (Lagerbuch, Käufe)", async () => {
    const id = await village(sql, ["granary", "granary2", "granary3"]);
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      for (const r of ["wood", "stone"]) await tx`insert into public.resource_ledger (seed_id, resource, amount, kind, ref, at) values (${id}, ${r}, 380, 'prod', ${"ft24-" + r}, '2026-11-03T00:00:00Z')`;
    });
    const rows = async () => ({
      ledger: await sql`select id, resource, amount, kind, ref, at from public.resource_ledger where seed_id = ${id} order by id`,
      purchases: await sql`select id, item, cost, created_at, material from public.purchases where seed_id = ${id} order by id`,
    });
    const before = await rows();
    await setSince(Date.now() - 864e5);
    try {
      await sql`select public.resource_refresh_try(${id}, (now() at time zone 'utc')::date)`;
      const after = await rows();
      expect(after.purchases).toEqual(before.purchases);
      for (const r of before.ledger) expect(after.ledger).toContainEqual(r);           // nur angehängt, nichts geändert
      expect(after.ledger.length).toBeGreaterThanOrEqual(before.ledger.length);
      expect(await caps(sql, id, Date.now())).toEqual({ wood: 550, stone: 550 });
    } finally {
      await setSince(null);
    }
  });

  it("Z0 Migration 0213 ist die Aktivierungsvorlage mit T an beiden Stellen, sonst Zeichen für Zeichen gleich (alle Prüfungen erhalten)", () => {
    const tpl = readFileSync(new globalThis.URL("../../docs/sql/ft2-4-aktivierung/aktivierung_vorlage.sql", import.meta.url), "utf8");
    const body = (t: string) => t.slice(t.indexOf("DO $samenland_ft24_stichtag$"));
    expect(body(M0213)).toBe(body(tpl).replaceAll("__FT2_4_T__", "2026-12-22 00:00:00+00"));
    expect(M0213).not.toContain("__FT2_4_T__");
    for (const check of ["Kaufsperre aus 0212 fehlt", "nicht die Fassung aus 0211", "kein UTC-Tagesbeginn", "nicht mindestens 6 Stunden", "unerwarteter Rumpf", "bereits gesetzt", "Rechte an ft2_4_since haben sich verändert"])
      expect(M0213, check).toContain(check);
  });

  it("Z1 Zustandsskript 0213: Stichtag 2026-12-22 00:00 UTC, Mechanik 0211, Kaufsperre 0212; code_muss = code_soll = FT2_4_SINCE, passt", async () => {
    const r = await sql.reserve();
    try {
      const text = readFileSync(new globalThis.URL("../../docs/sql/0213/zustand.sql", import.meta.url), "utf8");
      expect(text).toMatch(/^BEGIN TRANSACTION READ ONLY;$/m);
      expect(text.trimEnd().endsWith("ROLLBACK;")).toBe(true);
      const row = ((await r.unsafe(text)) as unknown as Record<string, unknown>[][]).flat().find((x) => "zustand" in x)!;
      expect(row["zustand"]).toBe("Stichtag 2026-12-22 00:00 UTC");
      expect([row["mechanik_0211"], row["kaufsperre_0212"], row["passt"]]).toEqual([true, true, true]);
      expect([Number(row["code_muss"]), Number(row["code_soll"])]).toEqual([FT2_4_SINCE, FT2_4_SINCE]);
    } finally { r.release(); }
  });

  it("Z2 Wiederholung von 0213 ändert nichts (Hinweis 'bereits gesetzt'); Rechte bleiben", async () => {
    const r = await sql.reserve();
    try {
      const fn = async () => (await r`select p.prosrc b, coalesce(p.proacl::text, '') a from pg_proc p where p.oid = 'public.ft2_4_since(text)'::regprocedure`)[0]!;
      const f0 = await fn();
      expect(String(f0["b"]).trim()).toBe(DELIVERED_T);
      await r.unsafe(M0213);
      expect(await fn()).toEqual(f0);
    } finally { r.release(); }
  });

  it("Z3 ausgelieferter Stand, zeitfest: Speicher 3 zählt ab T (nicht davor); Kauf vor T abgelehnt, ab T erlaubt – je nach Uhr", async () => {
    const all = ["granary", "granary2", "granary3"];
    const id = await village(sql, all, "europe");
    expect(await caps(sql, id, T4 - 1)).toEqual({ wood: 400, stone: 400 });
    expect(await caps(sql, id, T4)).toEqual({ wood: 550, stone: 550 });
    for (const at of [T4 - 1, T4, T4 + 864e5]) expect(await caps(sql, id, at)).toEqual(tsCaps(all, at, "europe"));
    // der Kaufwächter auf dem ausgelieferten Stand: vor T 'item not yet', ab T nicht mehr diese Ablehnung
    const [row] = await sql`select now() >= public.ft2_4_since('europe') aktiv`;
    const v = await village(sql, ["granary", "granary2"], "europe");
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`insert into public.rank_certificates (seed_id, rank, citizens, ways, certified_at) values (${v}, 5, 3000, 2, now())`;
      await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) select ${v}, user_id, 'test_money', -400000, '2026-11-01T00:00:00Z' from public.seeds where id = ${v}`;
    });
    const res = await err(sql.begin(async (tx) => {
      await tx.unsafe("set local role service_role");
      await tx`insert into public.purchases (seed_id, user_id, item, cost, kontor_max) select ${v}, user_id, 'granary3', 0, 100000 from public.seeds where id = ${v}`;
    }));
    if (row!["aktiv"]) expect(res).not.toContain("item not yet");
    else expect(res).toContain("item not yet");
    expect(row!["aktiv"]).toBe(Date.now() >= T4);
  });
});

d("FT2-4 Migration 0211 (Zustände)", () => {
  let sql: postgres.Sql, url = "";
  const name = `${DB}_m`;
  beforeAll(async () => { url = await buildFullSchema(BASE!, name, UPTO_0210); sql = postgres(url, { max: 1, onnotice: () => {} }); }, 180000);
  afterAll(async () => { await sql.end(); await dropDatabase(BASE!, name); });

  it("M1 davor → eingespielt → wiederholt (nichts getan); Rechte und Besitzer von resource_cap bleiben; Zeilen bleiben", async () => {
    expect(await zustand(sql)).toBe("davor");
    const id = await village(sql, ["granary", "granary2", "granary3"]);
    const cap0 = await capBody(sql), caps0 = await caps(sql, id, AFTER);
    const integ = async () => sql`select pruefung, fehler from public.economy_integrity_check() order by pruefung`;
    const integ0 = await integ();
    const rows = async () => sql`select id, item, cost, created_at from public.purchases where seed_id = ${id} order by id`;
    const rows0 = await rows();
    await sql.unsafe(M0211);
    expect(await zustand(sql)).toBe("danach");
    const cap1 = await capBody(sql);
    expect(cap1["a"]).toBe(cap0["a"]);
    expect(cap1["o"]).toBe(cap0["o"]);
    expect(cap1["b"]).not.toBe(cap0["b"]);
    expect(await caps(sql, id, AFTER)).toEqual(caps0);                                    // Schalter aus: gleiche Grenze
    expect(await integ()).toEqual(integ0);
    expect(await rows()).toEqual(rows0);
    const notices: string[] = [];
    const q2 = postgres(url, { max: 1, onnotice: (m) => notices.push(String(m["message"])) });
    try {
      await q2.unsafe(M0211);
      expect(notices.join("|")).toContain("0211: bereits eingespielt");
    } finally { await q2.end(); }
    expect((await capBody(sql))["b"]).toBe(cap1["b"]);
  });

  it("M2 abweichender Zustand bricht ohne Änderung ab: fremder resource_cap-Rumpf, ft2_4_since mit Datum", async () => {
    // ft2_4_since liefert ein Datum → nicht 'danach' → Abbruch
    await sql.unsafe(`CREATE OR REPLACE FUNCTION public.ft2_4_since(_realm text) RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO 'public' AS $$ SELECT now() $$`);
    expect(await zustand(sql)).toBe("abweichend");
    const cap = await capBody(sql);
    expect(await err(sql.unsafe(M0211))).toMatch(/0211: unerwarteter Ausgangszustand/);
    expect(await capBody(sql)).toEqual(cap);
    // zurück auf den ausgelieferten Rumpf; dann resource_cap verändern → Abbruch, ft2_4_since unverändert
    await sql.unsafe(`CREATE OR REPLACE FUNCTION public.ft2_4_since(_realm text) RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO 'public' AS $$ SELECT NULL::timestamptz $$`);
    expect(await zustand(sql)).toBe("danach");
    await sql.unsafe(`CREATE OR REPLACE FUNCTION public.resource_cap(_seed uuid, _resource text, _at timestamptz) RETURNS integer LANGUAGE sql STABLE SET search_path TO 'public' AS $$ SELECT 999 $$`);
    expect(await zustand(sql)).toBe("abweichend");
    expect(await err(sql.unsafe(M0211))).toMatch(/0211: unerwarteter Ausgangszustand/);
    expect((await capBody(sql))["b"]).toBe(" SELECT 999 ");
  });
});

// Aktivierung (Vorlage docs/sql/ft2-4-aktivierung): wird mit Stephans Stichtag zur Migration. Hier mit Test-Stichtagen.
const VORLAGE = readFileSync(new globalThis.URL("../../docs/sql/ft2-4-aktivierung/aktivierung_vorlage.sql", import.meta.url), "utf8");
const RUECK = readFileSync(new globalThis.URL("../../docs/sql/ft2-4-aktivierung/ruecknahme_vorlage.sql", import.meta.url), "utf8");
const TOKEN = "__FT2_4_T__";
/** the template with the instant `ms` (a SQL literal 'YYYY-MM-DD HH:MI:SS+00'); the token stands exactly twice */
const withT = (text: string, ms: number) => {
  expect(text.split(TOKEN).length - 1, "Token-Stellen").toBe(3); // 2 im Code + 1 im Kopf
  const lit = new Date(ms).toISOString().replace("T", " ").replace(/\.\d+Z$/, "+00");
  return text.replaceAll(TOKEN, lit);
};
const DAY = 864e5;
const zustandA = async (q: postgres.Sql) => {
  const text = readFileSync(new globalThis.URL("../../docs/sql/ft2-4-aktivierung/zustand_aktivierung.sql", import.meta.url), "utf8");
  expect(text).toMatch(/^BEGIN TRANSACTION READ ONLY;$/m);
  const sets = (await q.unsafe(text)) as unknown as Record<string, unknown>[][];
  const row = sets.flat().find((r) => "zustand" in r)!;
  return { zustand: row["zustand"] as string, code: row["code_muss"] == null ? null : Number(row["code_muss"]), mechanik: row["mechanik_0211"] as boolean };
};

d("FT2-4 Aktivierung (Vorlage, Schema bis 0212)", () => {
  let sql: postgres.Sql, url = "";
  const name = `${DB}_a`;
  beforeAll(async () => { url = await buildFullSchema(BASE!, name, UPTO_0212); sql = postgres(url, { max: 1, onnotice: () => {} }); }, 180000);
  afterAll(async () => { await sql.end(); await dropDatabase(BASE!, name); });
  afterEach(() => { for (const k of Object.keys(FT2_4_TEST)) delete FT2_4_TEST[k]; });
  const since = async (r: string | null) => {
    const t = (await sql`select public.ft2_4_since(${r}) t`)[0]!["t"] as Date | null;
    return t == null ? null : t.getTime();
  };
  const acl = async () => (await sql`select coalesce(proacl::text, '') a from pg_proc where oid = 'public.ft2_4_since(text)'::regprocedure`)[0]!["a"];

  it("A1 künftiger Stichtag: jede Karte denselben UTC-Tagesbeginn, ohne Karte NULL; Rechte gleich; Wiederholung ändert nichts; Zustandsskript nennt den Wert für den Code", async () => {
    expect(await zustandA(sql)).toEqual({ zustand: "kein Stichtag", code: null, mechanik: true });
    const T = (Math.floor(Date.now() / DAY) + 3) * DAY, a0 = await acl();
    await sql.unsafe(withT(VORLAGE, T));
    for (const r of [...REALMS, "lab"]) expect(await since(r), r).toBe(T);
    expect([await since(null), await since("")]).toEqual([null, null]);
    expect(await acl()).toBe(a0);
    const z = await zustandA(sql);
    expect(z.zustand).toBe(`Stichtag ${new Date(T).toISOString().slice(0, 10)} 00:00 UTC`);
    expect(z.code).toBe(T);                                             // = FT2_4_SINCE des zu veröffentlichenden Codes
    await sql.unsafe(withT(VORLAGE, T));                                // danach: nichts getan
    expect(await since("europe")).toBe(T);
    // anderer Stichtag bei gesetztem Schalter: Abbruch, nichts geändert
    expect(await err(sql.unsafe(withT(VORLAGE, T + DAY)))).toMatch(/unerwarteter Rumpf/);
    expect(await since("europe")).toBe(T);
    // Rücknahme vor T
    await sql.unsafe(withT(RUECK, T));
    expect(await zustandA(sql)).toEqual({ zustand: "kein Stichtag", code: null, mechanik: true });
    expect(await acl()).toBe(a0);
  });

  it("A2 Schranken: kein UTC-Tagesbeginn, veränderte Mechanik → Abbruch ohne Änderung", async () => {
    const T = (Math.floor(Date.now() / DAY) + 3) * DAY;
    expect(await err(sql.unsafe(withT(VORLAGE, T + 3600e3)))).toMatch(/kein UTC-Tagesbeginn/);
    expect(await since("europe")).toBeNull();
    const [cap] = await sql`select pg_get_functiondef('public.resource_cap(uuid, text, timestamptz)'::regprocedure) d`;
    await sql.unsafe(`CREATE OR REPLACE FUNCTION public.resource_cap(_seed uuid, _resource text, _at timestamptz) RETURNS integer LANGUAGE sql STABLE SET search_path TO 'public' AS $$ SELECT 100 $$`);
    expect(await err(sql.unsafe(withT(VORLAGE, T)))).toMatch(/nicht die Fassung aus 0211/);
    expect(await since("europe")).toBeNull();
    await sql.unsafe(cap!["d"] as string);
    expect((await zustandA(sql)).mechanik).toBe(true);
  });

  it("A3 vergangener Stichtag: ohne Besitzer-Dörfer (CI) gesetzt und wirksam – Speicher 3 +150, TS = DB; mit Besitzer-Dorf verweigert, Rücknahme nach T ebenso", async () => {
    const T = (Math.floor(Date.now() / DAY) - 1) * DAY;
    expect(Number((await sql`select count(*) n from public.seeds where user_id is not null`)[0]!["n"])).toBe(0);
    await sql.unsafe(withT(VORLAGE, T));
    FT2_4_TEST["europe"] = T;
    const items = ["granary", "granary2", "granary3"];
    const id = await village(sql, items, "europe");
    const now = Date.now();
    expect(await caps(sql, id, now)).toEqual({ wood: 550, stone: 550 });
    expect(await caps(sql, id, now)).toEqual(tsCaps(items, now, "europe"));
    expect(await caps(sql, id, T - 1)).toEqual(tsCaps(items, T - 1, "europe"));
    expect(await caps(sql, id, T - 1)).toEqual({ wood: 400, stone: 400 });
    // ein Dorf mit Besitzer (wie die Produktion): Rücknahme nach T verweigert
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`update public.seeds set user_id = ${uid()} where id = ${id}`; });
    expect(await err(sql.unsafe(withT(RUECK, T)))).toMatch(/keine automatische Rücknahme/);
    expect(await since("europe")).toBe(T);
    // und ein vergangener oder zu naher Stichtag wird in einer Datenbank mit Besitzer-Dörfern nie gesetzt
    await sql.unsafe(`CREATE OR REPLACE FUNCTION public.ft2_4_since(_realm text) RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO 'public' AS $$ SELECT NULL::timestamptz $$`);
    expect(await err(sql.unsafe(withT(VORLAGE, T)))).toMatch(/nicht mindestens 6 Stunden/);
    expect(await since("europe")).toBeNull();
  });
});

// Kaufsperre (Migration 0212): purchase_guard verkauft Speicher 3 erst ab ft2_4_since(Karte) – unabhängig vom Client.
const M0212 = migration("0212_ft2_4_kaufsperre");
const UPTO_0211 = "0211_ft2_4_speicher3";
const zustand0212 = async (q: postgres.Sql) => {
  const text = readFileSync(new globalThis.URL("../../docs/sql/0212/zustand.sql", import.meta.url), "utf8");
  expect(text).toMatch(/^BEGIN TRANSACTION READ ONLY;$/m);
  expect(text.trimEnd().endsWith("ROLLBACK;")).toBe(true);
  const sets = (await q.unsafe(text)) as unknown as Record<string, unknown>[][];
  return sets.flat().find((r) => "zustand" in r)!["zustand"] as string;
};
const zustand0207 = async (q: postgres.Sql) => {
  const text = readFileSync(new globalThis.URL("../../docs/sql/0207/zustand.sql", import.meta.url), "utf8");
  const sets = (await q.unsafe(text)) as unknown as Record<string, unknown>[][];
  return sets.flat().find((r) => "zustand" in r)!["zustand"] as string;
};
type V = { id: string; owner: string };

d("FT2-4 Kaufsperre (0212, Schema bis 0212 = vor der Aktivierung)", () => {
  let sql: postgres.Sql;
  const name = `${DB}_k`;
  beforeAll(async () => { sql = postgres(await buildFullSchema(BASE!, name, UPTO_0212), { max: 1, onnotice: () => {} }); }, 180000);
  afterAll(async () => { await sql.end(); await dropDatabase(BASE!, name); });
  const setSinceSql = (body: string) => sql.unsafe(`CREATE OR REPLACE FUNCTION public.ft2_4_since(_realm text) RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO 'public' AS $$ ${body} $$`);
  const DELIVERED = "SELECT NULL::timestamptz";

  /** A village that meets every other condition of Speicher 3: rank 5 certificate, Kornspeicher + Speicher 2, money, store. */
  const village = async (had: [string, number][] = [["granary", 300], ["granary2", 450]]): Promise<V> => {
    const id = uid(), owner = uid(), x = 100 + (n % 80) * 5, y = 500;
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id}, ${owner}, 'Test', ${"Sperre " + n}, ${x}, ${y}, 'lab', now() - interval '5 days')`;
      await tx`insert into public.village_sites (seed_id, way, certified_at) values (${id}, 'grain', now() - interval '4 days')`;
      await tx`insert into public.charters (seed_id, user_id, path) values (${id}, ${owner}, 'craft')`;
      await tx`insert into public.rank_certificates (seed_id, rank, citizens, ways, certified_at) values (${id}, 5, 3000, 2, now())`;
      await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${id}, ${owner}, 'test_money', -400000, '2026-11-01T00:00:00Z')`;
      for (const [i, [item, cost]] of had.entries())
        await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${id}, ${owner}, ${item}, ${cost}, ${new Date(Date.parse("2026-11-02T00:00:00Z") + i * 3600e3).toISOString()})`;
    });
    await sql`select public.resource_refresh_try(${id}, (now() at time zone 'utc')::date)`;
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      for (const r of ["wood", "stone"]) await tx`insert into public.resource_ledger (seed_id, resource, amount, kind, ref, at) values (${id}, ${r}, 90, 'prod', ${"sperre-" + ++n}, now())`;
    });
    return { id, owner };
  };
  /** A purchase exactly as any client sends it — an old client with a stale offer included: role authenticated, real guards. */
  const buy = (v: V, item: string) => sql.begin(async (tx) => {
    await tx`select set_config('test.uid', ${v.owner}, true), set_config('test.role', 'authenticated', true)`;
    await tx.unsafe("set local role authenticated");
    return (await tx`insert into public.purchases (seed_id, user_id, item, cost, kontor_max) values (${v.id}, ${v.owner}, ${item}, 0, 100000) returning cost, created_at`)[0]!;
  });
  /** the same row from the trusted server (service_role): the guard decides, not the caller */
  const buyServer = (v: V, item: string) => sql.begin(async (tx) => {
    await tx.unsafe("set local role service_role");
    return (await tx`insert into public.purchases (seed_id, user_id, item, cost, kontor_max) values (${v.id}, ${v.owner}, ${item}, 0, 100000) returning cost`)[0]!;
  });
  /** everything a purchase could touch for the village: rows, store, chest */
  const snapshot = async (v: V) => ({
    purchases: await sql`select id, item, cost, created_at, material from public.purchases where seed_id = ${v.id} order by created_at, id`,
    ledger: await sql`select id, resource, amount, kind, ref, at from public.resource_ledger where seed_id = ${v.id} order by at, id`,
    balance: (await sql`select public.village_balance(${v.id}) b`)[0]!["b"],
  });

  it("K1 vor der Aktivierung (kein Stichtag): Speicher 3 abgelehnt – Client und Server; keine Nebenwirkung; andere Käufe unverändert", async () => {
    expect(await zustand0212(sql)).toBe("danach");
    expect(await zustand0207(sql)).toBe("danach");                      // FT2-1 erkennt seinen Stand weiter
    const v = await village();
    const before = await snapshot(v);
    expect(await err(buy(v, "granary3"))).toContain("item not yet");
    expect(await err(buyServer(v, "granary3"))).toContain("item not yet");
    expect(await snapshot(v)).toEqual(before);
    // andere Käufe gehen wie bisher
    const w = await village([["granary", 300], ["backhaus", 260]]);
    expect((await buy(w, "granary2"))["cost"]).toBe(450);
    expect((await buy(w, "backhaus2"))["cost"]).toBe(400);
    expect((await buy(w, "hunter"))["cost"]).toBeGreaterThan(0);
  });

  it("K2 Aktivierung eingespielt, T in der Zukunft: Speicher 3 bis T abgelehnt; eine Mikrosekunde vor T abgelehnt, genau ab T erlaubt", async () => {
    const T = (Math.floor(Date.now() / DAY) + 3) * DAY;
    await sql.unsafe(withT(VORLAGE, T));
    try {
      expect((await zustandA(sql)).zustand).toBe(`Stichtag ${new Date(T).toISOString().slice(0, 10)} 00:00 UTC`);
      const v = await village();
      const before = await snapshot(v);
      expect(await err(buy(v, "granary3"))).toContain("item not yet");
      expect(await snapshot(v)).toEqual(before);
      expect((await buy(await village([["granary", 300]]), "granary2"))["cost"]).toBe(450);
      // Grenze: der Kauf zählt now() (= created_at der Zeile) gegen T, wie resource_cap den Tagesbeginn gegen T
      await setSinceSql("SELECT CASE WHEN _realm IS NULL OR _realm = '' THEN NULL ELSE now() + interval '1 microsecond' END");
      expect(await err(buy(v, "granary3"))).toContain("item not yet");
      await setSinceSql("SELECT CASE WHEN _realm IS NULL OR _realm = '' THEN NULL ELSE now() END");
      const r = await buy(v, "granary3");
      expect(r["cost"]).toBe(1000);
    } finally {
      await setSinceSql(DELIVERED);
    }
  });

  it("K3 ab T: Speicher 3 regulär (Preis, Vorstufe, einmal, Rang); wirkt ab dem nächsten gebuchten Tag wie jede Lagerstufe; andere Käufe unverändert", async () => {
    const T = (Math.floor(Date.now() / DAY) - 1) * DAY;                // T = gestern 00:00 UTC
    await setSinceSql(`SELECT CASE WHEN _realm IS NULL OR _realm = '' THEN NULL ELSE timestamptz '${new Date(T).toISOString()}' END`);
    FT2_4_TEST["lab"] = T;
    try {
      const v = await village();
      const r = await buy(v, "granary3");
      expect(r["cost"]).toBe(1000);
      const bought = (r["created_at"] as Date).getTime();
      expect(bought).toBeGreaterThanOrEqual(T);
      expect(await err(buy(v, "granary3"))).toContain("step already paid");
      expect(await err(buy(await village([["granary", 300]]), "granary3"))).toContain("previous step open");
      // Zeitsemantik: resource_cap zählt Speicher 3 ab dem ersten UTC-Tagesbeginn nach dem Kauf – wie TypeScript
      const nextDay = (Math.floor(bought / DAY) + 1) * DAY;
      expect(await caps(sql, v.id, bought)).toEqual({ wood: 400, stone: 400 });
      expect(await caps(sql, v.id, nextDay)).toEqual({ wood: 550, stone: 550 });
      const owned = (at: number) => resourceRates(new Set(["granary", "granary2", ...(bought < at ? ["granary3"] : [])]), null, ft24Active("lab", at));
      expect([owned(nextDay).wood.cap, owned(nextDay).stone.cap]).toEqual([550, 550]);
      // andere Käufe nach T unverändert
      const w = await village([["granary", 300], ["backhaus", 260]]);
      expect((await buy(w, "granary2"))["cost"]).toBe(450);
      expect((await buy(w, "backhaus2"))["cost"]).toBe(400);
      // ohne Karte (leerer Name) bleibt der Schalter aus
      expect(await sql`select public.ft2_4_since('') s`).toEqual([{ s: null }]);
    } finally {
      delete FT2_4_TEST["lab"];
      await setSinceSql(DELIVERED);
    }
  });

  it("K4 Aktivierung verweigert sich ohne Kaufsperre", async () => {
    const [d0] = await sql`select pg_get_functiondef('public.purchase_guard()'::regprocedure) d`;
    const block = readFileSync(new globalThis.URL("../../drizzle/migrations/0212_ft2_4_kaufsperre.sql", import.meta.url), "utf8");
    const b = /block CONSTANT text := \$s\$([\s\S]*?)\$s\$;/.exec(block)![1]!;
    await sql.unsafe((d0!["d"] as string).replace(b, ""));
    try {
      expect(await zustand0212(sql)).toBe("davor");
      expect(await err(sql.unsafe(withT(VORLAGE, (Math.floor(Date.now() / DAY) + 3) * DAY)))).toMatch(/Kaufsperre aus 0212 fehlt/);
      expect(await sql`select public.ft2_4_since('lab') s`).toEqual([{ s: null }]);
    } finally {
      await sql.unsafe(d0!["d"] as string);
    }
    expect(await zustand0212(sql)).toBe("danach");
  });
});

d("FT2-4 Migration 0212 (Zustände)", () => {
  let sql: postgres.Sql, url = "";
  const name = `${DB}_m12`;
  beforeAll(async () => { url = await buildFullSchema(BASE!, name, UPTO_0211); sql = postgres(url, { max: 1, onnotice: () => {} }); }, 180000);
  afterAll(async () => { await sql.end(); await dropDatabase(BASE!, name); });
  const guard = async () => (await sql`select pg_get_functiondef(p.oid) d, coalesce(p.proacl::text, '') a, p.proowner::int o, p.prosecdef s, p.proconfig::text c
    from pg_proc p where p.oid = 'public.purchase_guard()'::regprocedure`)[0]!;
  const integ = async () => sql`select pruefung, fehler from public.economy_integrity_check() order by pruefung`;

  it("N1 davor → eingespielt: nur der Sperrblock vor dem FT2-1-Block kommt hinzu; Rechte, Besitzer, SECURITY DEFINER, search_path gleich; FT2-1 'danach'; Wiederholung nichts", async () => {
    expect(await zustand0212(sql)).toBe("davor");
    expect(await zustand0207(sql)).toBe("danach");
    const g0 = await guard(), i0 = await integ();
    const text = M0212;
    const block = /block CONSTANT text := \$s\$([\s\S]*?)\$s\$;/.exec(text)![1]!;
    const anchor = /anchor CONSTANT text := \$s\$([\s\S]*?)\$s\$;/.exec(text)![1]!;
    await sql.unsafe(M0212);
    const g1 = await guard();
    expect(g1["d"]).toBe((g0["d"] as string).replace(anchor, block + anchor));
    expect([g1["a"], g1["o"], g1["s"], g1["c"]]).toEqual([g0["a"], g0["o"], g0["s"], g0["c"]]);
    expect(await integ()).toEqual(i0);
    expect(await zustand0212(sql)).toBe("danach");
    expect(await zustand0207(sql)).toBe("danach");
    const notices: string[] = [];
    const q2 = postgres(url, { max: 1, onnotice: (m) => notices.push(String(m["message"])) });
    try { await q2.unsafe(M0212); } finally { await q2.end(); }
    expect(notices.join("|")).toContain("0212: bereits eingespielt");
    expect((await guard())["d"]).toBe(g1["d"]);
  });

  it("N2 abweichender purchase_guard → Abbruch ohne Änderung", async () => {
    const g = await guard();
    const anchor = /anchor CONSTANT text := \$s\$([\s\S]*?)\$s\$;/.exec(M0212)![1]!;
    const block = /block CONSTANT text := \$s\$([\s\S]*?)\$s\$;/.exec(M0212)![1]!;
    // Block entfernt, aber Anker doppelt → abweichend
    const odd = (g["d"] as string).replace(block, "").replace(anchor, anchor + anchor);
    await sql.unsafe(odd);
    expect(await zustand0212(sql)).toBe("abweichend");
    expect(await err(sql.unsafe(M0212))).toMatch(/0212: unerwarteter Ausgangszustand/);
    expect((await guard())["d"]).toBe(odd);
    await sql.unsafe(g["d"] as string);
    expect(await zustand0212(sql)).toBe("danach");
  });
});

d("FT2-4 Migration 0213 mit Besitzer-Dorf (Schema bis 0212, wie die Produktion)", () => {
  let sql: postgres.Sql;
  const name = `${DB}_z`;
  beforeAll(async () => { sql = postgres(await buildFullSchema(BASE!, name, UPTO_0212), { max: 1, onnotice: () => {} }); }, 180000);
  afterAll(async () => { await sql.end(); await dropDatabase(BASE!, name); });

  it("Z4 6-Stunden-Schranke der echten Migration: vor T − 6 h gesetzt (Rechte unverändert), danach Abbruch ohne Änderung; Rücknahme 0213 nur vor T − 15 min", async () => {
    await village(sql, ["granary"], "europe");                          // user_id gesetzt: wie die Produktion
    const fn = async () => (await sql`select p.prosrc b, coalesce(p.proacl::text, '') a, p.prosecdef s from pg_proc p where p.oid = 'public.ft2_4_since(text)'::regprocedure`)[0]!;
    const f0 = await fn();
    expect(String(f0["b"]).trim()).toBe("SELECT NULL::timestamptz");
    const [c] = await sql`select clock_timestamp() <= timestamptz '2026-12-22 00:00:00+00' - interval '6 hours' frueh, clock_timestamp() <= timestamptz '2026-12-22 00:00:00+00' - interval '15 minutes' rueck`;
    const res = await err(sql.unsafe(M0213));
    if (c!["frueh"]) {
      expect(res).toBe("ok");
      const f1 = await fn();
      expect(String(f1["b"]).trim()).toBe(DELIVERED_T);
      expect([f1["a"], f1["s"]]).toEqual([f0["a"], f0["s"]]);
      for (const r of [...REALMS, "lab"]) expect(((await sql`select public.ft2_4_since(${r}) t`)[0]!["t"] as Date).getTime()).toBe(FT2_4_SINCE);
      const rb = readFileSync(new globalThis.URL("../../docs/sql/0213/ruecknahme.sql", import.meta.url), "utf8");
      if (c!["rueck"]) {
        await sql.unsafe(rb);
        expect(await fn()).toEqual(f0);
      } else expect(await err(sql.unsafe(rb))).toMatch(/keine automatische Rücknahme/);
    } else {
      expect(res).toMatch(/nicht mindestens 6 Stunden/);
      expect(await fn()).toEqual(f0);
    }
  });
});
