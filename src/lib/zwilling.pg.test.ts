// „Sperre zuerst“ (docs/zwillingsbau-absicherung.md): Vorlage docs/sql/zwillingsbau und der echte Serverweg payTwinWork gegen ein
// Wegwerf-PostgreSQL mit vollem Schema. BUILD_MAIL_TEST_PG=postgres://… ; eigene Datenbank, nie eine geteilte oder die der Produktion.
//   M  Migration: Abbruch bei bezahlten Hälften, Platzhalter, zweiter Lauf, fremder Stand, Rücknahme, Rechte
//   Z  Zahlung: Platz und Abbuchung zusammen oder gar nicht, Wiederholung, kein Platz, alte Clients, vor dem Stichtag
//   K  Gleichzeitigkeit: dasselbe Paar, zwei Paare, laufende Schreiber, geänderte Umgebung
//   G  Schutz des Platzes: Käufe, 2×2, Umsetzungen, Bäume, Gemeindebauten, Burgen, Gründungen, jede Rolle
//   E  dieselbe Welt für Steuer, Rang, Versorgung und Browser
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildFullSchema, dropDatabase, journalTags } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: twin work DB tests must run");
const d = BASE ? describe : describe.skip;
const pg = vi.hoisted(() => ({ sql: null as unknown as import("postgres").Sql, before: null as import("./pg-supabase.testkit").PgBefore | null }));
vi.mock("@/integrations/supabase/client.server", async () => (await import("./pg-supabase.testkit")).pgSupabase(pg));
const { payTwinWork, zwillingsplaetzeDerKarte, zwillingsSig, ZWILLING_TRIES } = await import("./zwilling.server");
const { certifyFounding } = await import("./founding.server");
const { loadEconomyInput, PAGE } = await import("./treasury.server");
const { economyWorldAt } = await import("@/game/economy-world");
const { inRealm } = await import("@/game/time");
const { PLATZTAUSCH_SINCE, PLATZTAUSCH_TEST } = await import("@/game/platztausch");
const { mitBurgen } = await import("@/game/sitz-ebene");
const { mitZwillingen, strassenUmfang, strasseVon, zwillingsbauten, zwillingsplatzFuer } = await import("@/game/zwillingsplatz");
const W = await import("@/game/world");
const { belegtePlaetze, occupiedHomes, townTiles } = await import("@/game/households");
const { rosterOf } = await import("@/game/people");

const D = 864e5, SEIT = new Date(Math.floor(Date.now() / D) * D - 3 * D);
const VORLAGE = readFileSync("docs/sql/zwillingsbau/migration_vorlage.sql", "utf8"), WEG = readFileSync("docs/sql/zwillingsbau/ruecknahme_vorlage.sql", "utf8");
const mitStichtag = (t: Date) => VORLAGE.replace("'__STICHTAG__'", `'${t.toISOString()}'`);
const err = (p: PromiseLike<unknown>) => Promise.resolve(p).then(() => "ok", (e: Error) => e.message);
type Tx = postgres.TransactionSql;

describe("Vorlage: Form", () => {
  it("ein DO-Block, der nichts Bestehendes ändert, liegt außerhalb des Journals; der Schalter im Spiel ist aus", () => {
    const bare = VORLAGE.replace(/--.*$/gm, "").trim();
    expect(bare.startsWith("DO $samenland_zwilling$")).toBe(true); expect(bare.endsWith("END\n$samenland_zwilling$;")).toBe(true);
    expect(bare).not.toMatch(/statement-breakpoint|\bCOMMIT\b|\bROLLBACK\b|CONCURRENTLY|EXCEPTION WHEN|DROP |CREATE OR REPLACE|DELETE FROM|\bUPDATE public|ALTER TABLE public\.(?!twin_sites)/);
    expect(journalTags().filter((t) => /zwilling|twin_site/.test(t))).toEqual([]);
    expect(PLATZTAUSCH_SINCE).toBeNull();
    // die Kasse kommt nicht vor, und die 2×2-Liste ist die des Spiels
    expect(bare).not.toMatch(/village_balance|chest/);
    expect(/IN \(('beginen'[^)]*)\)/.exec(bare)![1]!.replace(/'/g, "").split(", ").sort()).toEqual(Object.keys(W.SPECIAL_KIND).filter((k) => W.FOOT2.has(W.SPECIAL_KIND[k]!)).sort());
    // VOR jeder Änderung die Prüfung auf bezahlte Hälften
    expect(bare.indexOf("LOCK TABLE public.twin_works")).toBeLessThan(bare.indexOf("CREATE TABLE")); expect(bare.indexOf("LOCK TABLE public.twin_works")).toBeGreaterThan(0);
  });
});

d("Zwillingsbau, Sperre zuerst (vollständiges Schema, echtes PostgreSQL)", () => {
  const DB = `zwilling_${process.pid}_${Date.now()}`;
  let sql: postgres.Sql;
  type V = { id: string; user: string; x: number; y: number; realm: string };
  const fixture = <T,>(f: (tx: Tx) => Promise<T>) => sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; return f(tx); });
  const dorf = async (x: number, y: number, o: { realm?: string; tage?: number; geld?: number; user?: string | null } = {}): Promise<V> => {
    const v = { id: randomUUID(), user: randomUUID(), x, y, realm: o.realm ?? "europe" }, uid = o.user === null ? null : v.user;
    await fixture(async (tx) => {
      await tx`insert into auth.users (id) values (${v.user})`;
      await tx`insert into public.seeds (id, name, owner, x, y, hue, realm, user_id, created_at) values (${v.id}, 'S', 'O', ${x}, ${y}, 1, ${v.realm}, ${uid}, now() - ${`${o.tage ?? 400} days`}::interval)`;
      if (o.geld !== undefined) await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v.id}, ${v.user}, 'ankauf:20200101', ${-o.geld}, now() - interval '1 hour')`;
    });
    return v;
  };
  /** Zwei Zwillingsdörfer mit Straße und Bund; so nah, dass sie zusammengewachsen sind. */
  const paar = async (x: number, y: number, dx = 26, dy = -6, o: { a?: number; b?: number; realm?: string } = {}): Promise<[V, V]> => {
    const ort = o.realm ? { realm: o.realm } : {}, a = await dorf(x, y, { geld: o.a ?? 5000, ...ort }), b = await dorf(x + dx, y + dy, { geld: o.b ?? 5000, ...ort });
    await fixture(async (tx) => {
      await tx`insert into public.first_roads (seed_id, target_id, user_id, created_at) values (${a.id}, ${b.id}, ${a.user}, now() - interval '390 days')`;
      for (const [p, q] of [[a, b], [b, a]] as const) await tx`insert into public.twin_votes (seed_id, partner_id, user_id, pact, created_at) values (${p.id}, ${q.id}, ${p.user}, 'trade', now() - interval '2 days')`;
    });
    return [a, b];
  };
  const kasse = async (v: V) => Number((await sql`select public.village_balance(${v.id}) b`)[0]!["b"]);
  const stand = async () => ({ plaetze: (await sql`select * from public.twin_sites`).length, haelften: (await sql`select * from public.twin_works`).length });
  /** Ein Schreibversuch als Rolle, immer zurückgenommen. */
  const als = async (role: string, uid: string, f: (tx: Tx) => PromiseLike<unknown>) => {
    let out = "";
    await sql.begin(async (tx) => { await tx.unsafe(`set local role ${role}`); await tx`select set_config('test.uid', ${uid}, true), set_config('test.role', ${role}, true)`; out = await err(f(tx)); throw new Error("zurück"); }).catch(() => {});
    return out;
  };
  const haelfte = (tx: Tx, a: V, b: V, work = "hall") => tx`insert into public.twin_works (seed_id, partner_id, user_id, work) values (${a.id}, ${b.id}, ${a.user}, ${work})`;
  const wartet = async (soll = 1) => { for (let i = 0; i < 300; i++) { const [r] = await sql`select count(*)::int n from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`; if (r!["n"] >= soll) return; await new Promise((ok) => setTimeout(ok, 20)); } throw new Error("niemand wartet"); };
  /** Die geprüfte Anfrage, wie sie der Server schickt, für diesen Augenblick. */
  const anfrage = async (a: V, b: V) => {
    const input = await loadEconomyInput(a.realm, { moves: true }), now = Date.now();
    return inRealm("europe", () => { const s = economyWorldAt(input, now), l = strasseVon(a, b, s)!, k = zwillingsplatzFuer(l, s, now)!; return { x: k % W.MAP, y: Math.floor(k / W.MAP), box: strassenUmfang(l), now, input }; });
  };
  const rpc = async (a: V, b: V, q: Awaited<ReturnType<typeof anfrage>>, o: { x?: number; y?: number; work?: string; user?: string; at?: Date; box?: number[]; c?: postgres.Sql | Tx } = {}) =>
    (await (o.c ?? sql)`select public.twin_work_pay(${o.user ?? a.user}, ${a.id}, ${b.id}, ${o.work ?? "hall"}, ${o.x ?? q.x}, ${o.y ?? q.y}, ${o.box ?? q.box}::integer[], ${await zwillingsSig(q.input, q.box)}, ${o.at ?? new Date(q.now)}) r`)[0]!["r"] as { code: string };

  beforeAll(async () => {
    sql = postgres(await buildFullSchema(BASE!, DB), { max: 14, onnotice: () => {} }); pg.sql = sql;
    await sql.unsafe(mitStichtag(SEIT)); PLATZTAUSCH_TEST["europe"] = SEIT.getTime();
  }, 180_000);
  beforeEach(() => { pg.before = null; });
  afterAll(async () => { delete PLATZTAUSCH_TEST["europe"]; await sql?.end(); if (BASE) await dropDatabase(BASE, DB); });

  const INHALT = "21345d6cc29d6afa124f3eb5c517a38b";
  it("M  Platzhalter, bezahlte Hälften, zweiter Lauf, fremder Stand und Rücknahme", async () => {
    const probe = (f: (tx: Tx) => Promise<unknown>) => err(sql.begin(async (tx) => { await f(tx); throw new Error("zurück"); }));
    const teile = async (tx: Tx) => (await tx.unsafe(readFileSync("docs/sql/zwillingsbau/zustand.sql", "utf8"))).map((r) => (r as Record<string, unknown>)["ist"]);
    expect(await probe(async (tx) => { await tx.unsafe(WEG); await tx.unsafe(VORLAGE); })).toMatch(/invalid input syntax.*__STICHTAG__/);
    await probe(async (tx) => { expect(await teile(tx)).toEqual(["16", "0", "0", "0", String(SEIT.getTime() / 1000), "1", INHALT]); expect(readFileSync("docs/sql/zwillingsbau/zustand.sql", "utf8")).toContain(`nachher ${INHALT}`);
      await tx.unsafe((await tx`select pg_get_functiondef('public.twin_site_required()'::regprocedure) d`)[0]!["d"].replace("twin site missing", "twin site  missing")); expect((await teile(tx))[6]).not.toBe(INHALT);
      await tx.unsafe(WEG); expect(await teile(tx)).toEqual(["0", "0", "0", "0", "(fehlt)", "0", "(fehlt)"]); });
    expect(await probe(async (tx) => { await tx.unsafe(mitStichtag(SEIT)); await tx.unsafe(WEG); await tx.unsafe(mitStichtag(SEIT)); await tx.unsafe(mitStichtag(SEIT)); })).toBe("zurück");
    const [a, b] = [await dorf(900, 900, { realm: "asia" }), await dorf(960, 900, { realm: "asia" })];
    // eine einzige Hälfte, auch eine sehr alte oder eine ohne Partner: Abbruch, und nichts davon steht danach da
    for (const partner of [b.id, null]) {
      let danach: unknown[] = [];
      await probe(async (tx) => {
        await tx.unsafe(WEG); await tx`set local session_replication_role = replica`;
        await tx`insert into public.twin_works (seed_id, partner_id, user_id, work, cost, created_at) values (${a.id}, ${partner}, ${a.user}, 'hall', 300, '2026-08-01')`;
        await tx`set local session_replication_role = origin`;
        expect(await err(tx.savepoint((t) => t.unsafe(mitStichtag(new Date(Date.now() + 9 * D)))))).toMatch(/1 bezahlte Hälften ohne vergebenen Platz vorhanden\. Nichts geändert/);
        danach = await teile(tx);
      });
      expect(danach).toEqual(["0", "1", "0", "0", "(fehlt)", "0", "(fehlt)"]);
    }
    // mit Spielerdörfern muss der Stichtag vorausliegen
    expect(await probe(async (tx) => { await tx.unsafe(WEG); await tx.unsafe(mitStichtag(new Date(Date.now() + 6e5))); })).toMatch(/nicht mindestens 15 Minuten voraus/);
    expect(await probe(async (tx) => { await tx.unsafe(WEG); await tx.unsafe(mitStichtag(new Date(Date.now() + 9e6))); })).toBe("zurück");
    for (const [aendern, soll] of [
      ["drop trigger twin_site_required on public.twin_works", /unerwartetem Stand/], ["alter table public.plantings disable trigger twin_site_guard", /unerwartetem Stand/],
      ["alter table public.twin_sites add column z integer", /unerwartetem Stand/], ["alter function public.twin_site_since(text) rename to twin_alt", /unerwartetem Stand/],
      ["alter table public.seeds disable trigger twin_site_founding", /unerwartetem Stand/],
      [`${WEG}; drop trigger twin_work_guard on public.twin_works`, /Voraussetzung fehlt/], [`${WEG}; alter table public.seeds disable trigger seeds_founding_cert`, /Voraussetzung fehlt/],
    ] as const) expect(await probe(async (tx) => { await tx.unsafe(aendern); await tx.unsafe(mitStichtag(SEIT)); }), aendern).toMatch(soll);
    expect(await probe((tx) => tx.unsafe(mitStichtag(new Date(SEIT.getTime() + D)))), "anderer Stichtag").toMatch(/unerwartetem Stand/);
  }, 60_000);

  it("M  eine laufende Zahlung wird abgewartet und dann gefunden", async () => {
    const EIGEN = `${DB}_lauf`;
    const neu = postgres(await buildFullSchema(BASE!, EIGEN), { max: 4, onnotice: () => {} });
    try {
      const ids = [randomUUID(), randomUUID(), randomUUID()] as const; let weiter!: () => void; const halt = new Promise<void>((ok) => (weiter = ok)); let da!: () => void; const drin = new Promise<void>((ok) => (da = ok));
      await neu.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into auth.users (id) values (${ids[2]})`; for (const i of [0, 1]) await tx`insert into public.seeds (id, name, owner, x, y, hue, realm, user_id) values (${ids[i]!}, 'S', 'O', ${100 + i * 60}, 100, 1, 'asia', ${i ? null : ids[2]})`; });
      const zahlt = neu.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.twin_works (seed_id, partner_id, user_id, work, cost) values (${ids[0]}, ${ids[1]}, ${ids[2]}, 'hall', 300)`; da(); await halt; });
      await drin; const lauf = err(neu.unsafe(mitStichtag(new Date(Date.now() + D)))); await new Promise((ok) => setTimeout(ok, 300)); weiter(); await zahlt;
      expect(await lauf).toMatch(/1 bezahlte Hälften/); expect((await neu`select to_regclass('public.twin_sites') t`)[0]!["t"]).toBeNull();
    } finally { await neu.end(); await dropDatabase(BASE!, EIGEN); }
  }, 180_000);

  it("M  alle lesen, niemand schreibt oder ändert einen Platz direkt, kein Spieler ruft die Funktion auf", async () => {
    for (const role of ["anon", "authenticated", "service_role"]) {
      expect(await als(role, "", (tx) => tx`select * from public.twin_sites`)).toBe("ok");
      for (const s of ["update public.twin_sites set x = 3", "delete from public.twin_sites", "truncate public.twin_sites", "insert into public.twin_sites select * from public.twin_sites"]) expect(await als(role, "", (tx) => tx.unsafe(s)), `${role}: ${s}`).toMatch(/permission denied/);
      if (role !== "service_role") expect(await als(role, "", (tx) => tx`select public.twin_work_pay(${randomUUID()}, ${randomUUID()}, ${randomUUID()}, 'hall', 1, 1, null, null, now())`)).toMatch(/permission denied/);
    }
  });

  it("Z  Platz und Abbuchung entstehen zusammen; Wiederholung bucht nichts; die zweite Hälfte nutzt denselben Platz", async () => {
    const [a, b] = await paar(500, 340), vor = [await kasse(a), await kasse(b)], n = await stand();
    const r = await payTwinWork(a.user, a.id, b.id, "hall"); if (!r.ok) throw new Error(r.error);
    expect(await stand()).toEqual({ plaetze: n.plaetze + 1, haelften: n.haelften + 1 }); expect(r.row).toMatchObject({ seed_id: a.id, partner_id: b.id, cost: 300 });
    expect(await kasse(a)).toBe(vor[0]! - 300); expect(await kasse(b)).toBe(vor[1]);
    // verlorene Antwort, zehnfacher Klick
    for (const q of await Promise.all(Array.from({ length: 10 }, () => payTwinWork(a.user, a.id, b.id, "hall")))) expect(q).toMatchObject({ ok: true, row: { id: r.row.id }, site: { x: r.site.x, y: r.site.y } });
    expect(await kasse(a)).toBe(vor[0]! - 300); expect((await stand()).haelften).toBe(n.haelften + 1);
    expect(await payTwinWork(b.user, b.id, a.id, "tower"), "anderer Bau als der Partner").toEqual({ ok: false, error: "work" });
    expect(await payTwinWork(b.user, a.id, b.id, "hall"), "fremdes Dorf").toEqual({ ok: false, error: "denied" });
    const z = await payTwinWork(b.user, b.id, a.id, "hall"); expect(z).toMatchObject({ ok: true, site: { x: r.site.x, y: r.site.y } });
    expect(await kasse(b)).toBe(vor[1]! - 300); expect((await stand()).plaetze).toBe(n.plaetze + 1);
    expect((await zwillingsplaetzeDerKarte("europe")).map((q) => [q.x, q.y])).toContainEqual([r.site.x, r.site.y]);
    // eine Zahlung ohne Zwilling: abgelehnt
    const fremd = await dorf(560, 340, { geld: 900 }); expect(await payTwinWork(fremd.user, fremd.id, a.id, "hall")).toEqual({ ok: false, error: "denied" });
    // Dorf gelöscht: der Platz geht mit, die Hälfte des Partners bleibt wie heute ohne Rückzahlung
    await sql.begin(async (tx) => { await tx`select set_config('test.uid', ${b.user}, true), set_config('test.role', 'authenticated', true)`; await tx`select public.abandon_village(${b.id})`; });
    expect((await stand()).plaetze).toBe(n.plaetze); expect((await sql`select partner_id from public.twin_works where seed_id = ${a.id}`)[0]!["partner_id"]).toBeNull();
    await fixture(async (tx) => { for (const v of [a, fremd]) await tx`delete from public.seeds where id = ${v.id}`; await tx`delete from public.twin_works where seed_id = ${a.id}`; });
  }, 120_000);

  it("Z  zu wenig Geld: kein Platz und keine Zahlung; kein geeigneter Platz: keine Zahlung, später geht es", async () => {
    const [a, b] = await paar(500, 340, 26, -6, { a: 0 }), n = await stand(), vor = await kasse(a);
    await fixture((tx) => tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${a.id}, ${a.user}, 'herbs', ${Math.max(0, vor - 299)}, now() - interval '1 minute')`);
    expect(await kasse(a)).toBeLessThan(300);
    expect(await payTwinWork(a.user, a.id, b.id, "hall")).toEqual({ ok: false, error: "poor" }); expect(await stand()).toEqual(n);
    // jede Kachel neben der Straße trägt einen Baum
    const q = await anfrage(a, b), [x0, y0, x1, y1] = q.box, vorB = await kasse(b);
    await fixture((tx) => tx`insert into public.plantings (seed_id, kind, x, y) select ${a.id}, 'tree', i, j from generate_series(${x0}::int, ${x1}::int) i, generate_series(${y0}::int, ${y1}::int) j`);
    expect(await payTwinWork(b.user, b.id, a.id, "hall")).toEqual({ ok: false, error: "noplace" }); expect(await stand()).toEqual(n); expect(await kasse(b)).toBe(vorB);
    await fixture((tx) => tx`delete from public.plantings where seed_id = ${a.id}`);
    expect(await payTwinWork(b.user, b.id, a.id, "hall")).toMatchObject({ ok: true }); expect(await kasse(b)).toBe(vorB - 300);
    await raeume(a, b);
  }, 120_000);
  const raeume = (...vs: V[]) => fixture(async (tx) => { const ids = vs.map((v) => v.id); for (const t of ["twin_works", "purchases", "building_moves", "plantings", "civic_sites", "first_roads", "twin_votes"]) await tx`delete from ${tx(`public.${t}`)} where seed_id = any(${ids}::uuid[])`; await tx`delete from public.twin_sites where a_seed = any(${ids}::uuid[]) or b_seed = any(${ids}::uuid[])`; await tx`delete from public.seeds where id = any(${ids}::uuid[])`; });

  it("Z  alte Clients und direkte Schreibzugriffe: ohne Platz keine Zahlung, für keine Rolle; mit Platz geht die zweite Hälfte", async () => {
    const [a, b] = await paar(500, 340), vor = await kasse(a);
    for (const role of ["authenticated", "service_role", "postgres"]) {
      expect(await als(role, a.user, (tx) => haelfte(tx, a, b)), role).toBe("twin site missing");
      expect(await als(role, a.user, (tx) => tx`insert into public.twin_works (seed_id, partner_id, user_id, work) values (${a.id}, ${b.id}, ${a.user}, 'hall') on conflict (seed_id, partner_id) do update set work = 'hall'`), role).toBe("twin site missing");
    }
    expect(await als("authenticated", a.user, (tx) => tx`insert into public.twin_sites (a_seed, b_seed, realm, work, x, y, created_at) values (${a.id}, ${b.id}, 'europe', 'hall', 1, 1, now())`)).toMatch(/permission denied/);
    expect(await kasse(a)).toBe(vor);
    expect(await payTwinWork(b.user, b.id, a.id, "hall")).toMatchObject({ ok: true });
    expect(await als("authenticated", a.user, (tx) => haelfte(tx, a, b, "tower")), "anderer Bau").toBe("twin site missing");
    expect(await als("authenticated", a.user, (tx) => haelfte(tx, a, b))).toBe("ok");
    // der Platz selbst ist unveränderlich, auch für den Eigentümer der Tabelle
    expect(await als("postgres", "", (tx) => tx`update public.twin_sites set x = x + 1`)).toMatch(/economy input/);
    expect(await err(sql`delete from public.twin_sites`)).toMatch(/leave only with/);
    await raeume(a, b);
  }, 120_000);

  it("Z  vor dem Stichtag und mit unvollständiger oder veralteter Anfrage: nichts", async () => {
    const [a, b] = await paar(500, 340), n = await stand(), q = await anfrage(a, b);
    PLATZTAUSCH_TEST["europe"] = Date.now() + D; expect(await payTwinWork(a.user, a.id, b.id, "hall")).toEqual({ ok: false, error: "early" }); PLATZTAUSCH_TEST["europe"] = SEIT.getTime();
    await err(sql.begin(async (tx) => { await tx.unsafe(WEG); await tx.unsafe(mitStichtag(new Date(Date.now() + D))); expect((await rpc(a, b, q, { c: tx })).code).toBe("early"); expect(await err(tx.savepoint((t) => haelfte(t, a, b)))).toBe("twin site missing"); throw new Error("zurück"); }));
    expect((await rpc(a, b, q, { user: b.user })).code).toBe("denied");
    expect((await rpc(a, b, q, { at: new Date(q.now - 61_000) })).code).toBe("stale"); expect((await rpc(a, b, q, { at: new Date(q.now + 60_000) })).code).toBe("stale");
    expect(await err(rpc(a, b, q, { x: q.box[0] - 1 }))).toMatch(/Gebiet passt nicht/); expect(await err(rpc(a, b, q, { box: [q.x, q.y, q.x, q.y] }))).toMatch(/Gebiet passt nicht/);
    expect(await err(sql.begin("isolation level repeatable read", (tx) => rpc(a, b, q, { c: tx })))).toBe("site check needs read committed");
    expect(await stand()).toEqual(n); await raeume(a, b);
  }, 120_000);

  it("K  beide Hälften zugleich: ein Platz, zwei Zahlungen; verschiedene Bauten zugleich: genau eine", async () => {
    let [a, b] = await paar(500, 340); const n = await stand();
    const r = await Promise.all([payTwinWork(a.user, a.id, b.id, "hall"), payTwinWork(b.user, b.id, a.id, "hall")]);
    expect(r.map((q) => q.ok)).toEqual([true, true]); expect(await stand()).toEqual({ plaetze: n.plaetze + 1, haelften: n.haelften + 2 });
    await raeume(a, b); [a, b] = await paar(500, 340);
    const s = await Promise.all([payTwinWork(a.user, a.id, b.id, "hall"), payTwinWork(b.user, b.id, a.id, "tower")]);
    expect(s.filter((q) => q.ok)).toHaveLength(1); expect(s.find((q) => !q.ok)).toEqual({ ok: false, error: "work" }); expect(await stand()).toEqual({ plaetze: n.plaetze + 1, haelften: n.haelften + 1 });
    await raeume(a, b);
  }, 120_000);

  it("K  zwei Paare wollen dieselbe Kachel: einer bekommt sie, der andere sucht neu; keiner zahlt ohne Platz", async () => {
    const [a, b] = await paar(500, 340), q = await anfrage(a, b), [c, e] = [await dorf(520, 400, { geld: 5000 }), await dorf(540, 270, { geld: 5000 })], n = await stand();
    const box: [number, number, number, number] = [Math.min(q.box[0], 518), 268, Math.max(q.box[2], 542), 402], q1 = { ...(await anfrage(a, b)), box };
    const r = await Promise.all([rpc(a, b, q1, { x: q.x, y: q.y }), rpc(c, e, q1, { x: q.x, y: q.y })]);
    expect(r.map((z) => z.code).sort()).toEqual(["ok", "stale"]); expect(await stand()).toEqual({ plaetze: n.plaetze + 1, haelften: n.haelften + 1 });
    // auch mit neuer Unterschrift bleibt die Kachel vergeben
    const [p, o] = r[0]!.code === "ok" ? [c, e] : [a, b], neu = { ...q1, input: await loadEconomyInput("europe", { moves: true }), now: Date.now() };
    expect((await rpc(p, o, neu, { x: q.x, y: q.y })).code).toBe("stale"); expect(await kasse(p)).toBeGreaterThanOrEqual(5000);
    await raeume(a, b, c, e);
  }, 120_000);

  it("K  ein laufender Kauf auf der Kachel wird abgewartet, dann wird neu gesucht; eine immer wieder geänderte Umgebung endet ohne Buchung", async () => {
    const [a, b] = await paar(500, 340), q = await anfrage(a, b), n = await stand();
    let weiter!: () => void, da!: () => void; const halt = new Promise<void>((ok) => (weiter = ok)), drin = new Promise<void>((ok) => (da = ok));
    const kauf = sql.begin(async (tx) => { await tx`select set_config('test.uid', ${a.user}, true)`; await tx`insert into public.plantings (seed_id, kind, x, y) values (${a.id}, 'tree', ${q.x}, ${q.y})`; da(); await halt; });
    await drin; const zahlt = payTwinWork(b.user, b.id, a.id, "hall"); await wartet(); weiter(); await kauf;
    const r = await zahlt; if (!r.ok) throw new Error(r.error); expect([r.site.x, r.site.y]).not.toEqual([q.x, q.y]);
    await raeume(a, b);
    const [c, e] = await paar(500, 340); let mal = 0;
    pg.before = async (o) => { if (o.kind === "rpc" && o.name === "twin_work_pay") { mal++; await fixture((tx) => tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${e.id}, ${e.user}, ${`ankauf:2020020${mal}`}, -1, now())`); } };
    expect(await err(payTwinWork(c.user, c.id, e.id, "hall"))).toBe("Twin work: map kept changing"); expect(mal).toBe(ZWILLING_TRIES); expect(await stand()).toEqual(n);
    pg.before = null; await raeume(c, e);
  }, 120_000);

  it("G  jede Kachel jedes Wegs: Kauf, 2×2 mit allen vier Kacheln, Umsetzung, Baum, Gemeindebau und Burg scheitern am Platz, daneben nicht", async () => {
    const [a, b] = await paar(500, 340), r = await payTwinWork(a.user, a.id, b.id, "hall"); if (!r.ok) throw new Error(r.error);
    const { x, y } = r.site;
    /** nur dieser Wächter, als jede Rolle dasselbe: Der Trigger fragt nicht, wer schreibt */
    const versuch = async (t: string, f: (tx: Tx) => PromiseLike<unknown>) => { let out = ""; await sql.begin(async (tx) => { await tx.unsafe(`alter table public.${t} disable trigger user; alter table public.${t} enable trigger twin_site_guard`); out = await err(f(tx)); throw new Error("zurück"); }).catch(() => {}); return out; };
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const eins = !i && !j ? "site reserved" : "ok", vier = (i === 0 || i === 1) && (j === 0 || j === 1) ? "site reserved" : "ok", wo = `${i},${j}`;
      for (const t of ["purchases", "building_moves"]) for (const [item, soll] of [["herbs", eins], ["beginen", vier], ["cathedral1", vier], ["orangery1", vier], ["university1", vier]] as const)
        expect(await versuch(t, (tx) => tx`insert into ${tx(`public.${t}`)} (seed_id, user_id, item, cost, x, y) values (${b.id}, ${b.user}, ${item}, 1, ${x + i}, ${y + j})`), `${t} ${item} ${wo}`).toBe(soll);
      expect(await versuch("plantings", (tx) => tx`insert into public.plantings (seed_id, kind, x, y) values (${b.id}, 'tree', ${x + i}, ${y + j})`), wo).toBe(eins);
      expect(await versuch("civic_sites", (tx) => tx`insert into public.civic_sites (seed_id, chain, realm, x, y) values (${b.id}, 'spital', 'europe', ${x + i}, ${y + j})`), wo).toBe(eins);
      expect(await versuch("ritter_sitze", (tx) => tx`insert into public.ritter_sitze (seed_id, realm, x, y) values (${b.id}, 'europe', ${x + i}, ${y + j})`), wo).toBe(vier);
    }
    // mit allen echten Wächtern, als Spieler und als Dienstrolle; ein UPDATE hilft auch nicht
    const id = randomUUID(); await fixture((tx) => tx`insert into public.plantings (id, seed_id, kind, x, y) values (${id}, ${a.id}, 'tree', 3, 3)`);
    for (const role of ["authenticated", "service_role"]) {
      expect(await als(role, a.user, (tx) => tx`insert into public.purchases (seed_id, user_id, item, x, y) values (${a.id}, ${a.user}, 'hunter', ${x}, ${y})`), role).toBe("site reserved");
      expect(await als(role, a.user, (tx) => tx`insert into public.plantings (seed_id, kind, x, y) values (${a.id}, 'tree', ${x}, ${y})`), role).toBe("site reserved");
    }
    expect(await als("service_role", "", (tx) => tx`update public.plantings set x = ${x}, y = ${y} where id = ${id}`)).toBe("site reserved");
    expect(await err(sql.begin("isolation level repeatable read", (tx) => tx`insert into public.plantings (seed_id, kind, x, y) values (${a.id}, 'tree', ${x}, ${y})`))).toMatch(/needs read committed/);
    // eine andere Karte stört der Platz nicht
    const fern = await dorf(x, y, { realm: "asia" }); expect(await versuch("plantings", (tx) => tx`insert into public.plantings (seed_id, kind, x, y) values (${fern.id}, 'tree', ${x}, ${y})`)).toBe("ok");
    await raeume(a, b, fern);
  }, 120_000);

  it("G  Gründung: Ein Zertifikat von vor der Vergabe verfällt, auf dem Platz gibt es keines mehr; eine geprüfte Zahlung verfällt mit der Gründung", async () => {
    const [a, b] = await paar(500, 340), uid = randomUUID(); await fixture((tx) => tx`insert into auth.users (id) values (${uid})`);
    // ein zulässiger Ort in der Umgebung
    let ort: [number, number] | null = null; for (const [i, j] of [[60, 40], [-60, 40], [60, -60], [-70, -30], [0, 80], [90, 0]] as const) { const c = await certifyFounding("europe", uid, 500 + i, 340 + j); if (c.ok) { ort = [500 + i, 340 + j]; break; } }
    expect(ort).not.toBeNull();
    const gruende = (id: string) => err(sql.begin(async (tx) => { await tx`set local role authenticated`; await tx`select set_config('test.uid', ${uid}, true), set_config('test.role', 'authenticated', true)`; await tx`insert into public.seeds (id, name, owner, x, y, hue, realm, user_id) values (${id}, 'Neu', 'O', ${ort![0]}, ${ort![1]}, 1, 'europe', ${uid})`; }));
    const alt = await certifyFounding("europe", uid, ...ort!); if (!alt.ok) throw new Error(alt.error);
    const r = await payTwinWork(a.user, a.id, b.id, "hall"); if (!r.ok) throw new Error(r.error);
    expect(await gruende(alt.id)).toMatch(/founding stale/);
    expect(await certifyFounding("europe", uid, r.site.x, r.site.y)).toMatchObject({ ok: false });
    await fixture(async (tx) => { await tx`delete from public.twin_works where seed_id = ${a.id}`; await tx`delete from public.twin_sites`; });
    // umgekehrt: Zahlung geprüft, dann gründet jemand in der Nähe
    const neu = await certifyFounding("europe", uid, ...ort!); if (!neu.ok) throw new Error(neu.error); const n = await stand();
    const vorher = { ...(await anfrage(a, b)) }; expect(await gruende(neu.id)).toBe("ok"); expect((await rpc(a, b, vorher)).code).toBe("stale"); expect(await stand()).toEqual(n);
    expect(await payTwinWork(a.user, a.id, b.id, "hall")).toMatchObject({ ok: true });
    await raeume(a, b, { id: neu.id, user: uid, x: 0, y: 0, realm: "europe" });
  }, 180_000);

  it("G  alle Gründungswege: im Code gründet nur der Spieler im Browser, in der Datenbank gründet keine Funktion", async () => {
    const treffer: string[] = [];
    for (const f of readdirSync("src", { recursive: true, encoding: "utf8" })) {
      if (!/\.tsx?$/.test(f) || /\.test\.|testkit|\.bench\./.test(f)) continue;
      const t = readFileSync(`src/${f}`, "utf8"); for (const m of t.matchAll(/from\(\s*["'`]seeds["'`]\s*(?:as \w+\s*)?\)([\s\S]{0,40}?)\.(insert|upsert)\(/g)) if (!/\.\w+\(/.test(m[1]!)) treffer.push(`${f}:${m[2]}`);
    }
    expect(treffer).toEqual(["components/Game.tsx:insert"]);
    expect((await sql`select proname from pg_proc where pronamespace = 'public'::regnamespace and prosrc ~* '(insert\\s+into|copy)\\s+("?public"?\\s*\\.\\s*)?"?seeds"?\\M'`).map((q) => q["proname"])).toEqual([]);
  });

  it("G  Gründung durch Admin, Server und SQL-Editor: Admins brauchen dasselbe Zertifikat, ohne Zertifikat ist das ganze Fenster um den Platz gesperrt", async () => {
    expect([...new Set(VORLAGE.match(/abs\(t\.[xy] - NEW\.[xy]\) <= (\d+)/g))], "dasselbe Fenster wie platzSperrtGruendung").toEqual([`abs(t.x - NEW.x) <= ${2 * W.PLAN_NEAR}`, `abs(t.y - NEW.y) <= ${2 * W.PLAN_NEAR}`]);
    const [a, b] = await paar(500, 340), r = await payTwinWork(a.user, a.id, b.id, "hall"); if (!r.ok) throw new Error(r.error);
    const { x, y } = r.site, chef = await dorf(100, 900, { realm: "asia" }); await fixture((tx) => tx`insert into public.user_roles (user_id, role) values (${chef.user}, 'admin')`);
    const neu = (tx: Tx, o: { x: number; y: number; user?: string | null; realm?: string; id?: string }) => tx`insert into public.seeds (id, name, owner, x, y, hue, realm, user_id, created_at) values (${o.id ?? randomUUID()}, 'Neu', 'O', ${o.x}, ${o.y}, 1, ${o.realm ?? "europe"}, ${o.user ?? null}, '2026-01-01')`;
    // Admin im Spiel: ein zweites Dorf darf er haben, das Zertifikat aber nicht umgehen; auf dem Platz bekommt er keines
    expect(await als("authenticated", chef.user, (tx) => neu(tx, { x, y, user: chef.user }))).toBe("founding certificate missing");
    expect(await certifyFounding("europe", chef.user, x, y)).toMatchObject({ ok: false });
    const frei = await certifyFounding("europe", chef.user, 700, 340); if (!frei.ok) throw new Error(frei.error);
    expect(await als("authenticated", chef.user, (tx) => neu(tx, { x, y, user: chef.user, id: frei.id })), "Zertifikat für einen anderen Ort").toBe("founding certificate mismatch");
    expect(await als("authenticated", chef.user, (tx) => neu(tx, { x: 700, y: 340, user: chef.user, id: frei.id })), "geprüfter Ort").toBe("ok");
    // Wege ohne Zertifikat: Dienstrolle, Eigentümer der Tabelle
    for (const role of ["service_role", "postgres"]) {
      for (const [i, j] of [[0, 0], [1, 0], [40, -40], [300, 0], [0, 300]] as const) expect(await als(role, "", (tx) => neu(tx, { x: x + i, y: y + j })), `${role} ${i},${j}`).toBe("founding near reserved site");
      expect(await als(role, "", (tx) => neu(tx, { x: x + 301, y })), role).toBe("ok");
      expect(await als(role, "", (tx) => neu(tx, { x, y, realm: "asia" })), `${role}, andere Karte`).toBe("ok");
      expect(await als(role, "", (tx) => tx`update public.seeds set x = ${x}, y = ${y} where id = ${chef.id}`), `${role}, versetzen`).toMatch(/economy input/);
    }
    expect(await als("authenticated", chef.user, async (tx) => { const q = await tx`update public.seeds set x = ${x} where id = ${chef.id} returning id`; if (!q.length) throw new Error("keine Zeile"); })).toBe("keine Zeile");
    expect(await err(sql.begin("isolation level repeatable read", (tx) => neu(tx, { x, y })))).toMatch(/needs read committed/);
    await fixture((tx) => tx`delete from public.user_roles where user_id = ${chef.user}`); await raeume(a, b, chef);
  }, 180_000);

  it("K  Gründung ohne Zertifikat und Zahlung zugleich: Wer später kommt, wartet und sieht den anderen", async () => {
    let [a, b] = await paar(500, 340); const id = randomUUID(), q = await anfrage(a, b), n = await stand();
    const gruende = (tx: Tx) => tx`insert into public.seeds (id, name, owner, x, y, hue, realm) values (${id}, 'Neu', 'O', ${q.x}, ${q.y + 60}, 1, 'europe')`;
    let weiter!: () => void, da!: () => void; let halt = new Promise<void>((ok) => (weiter = ok)), drin = new Promise<void>((ok) => (da = ok));
    const gruendung = sql.begin(async (tx) => { await gruende(tx); da(); await halt; });
    await drin; const zahlt = rpc(a, b, q); await wartet(); weiter(); await gruendung;
    expect((await zahlt).code).toBe("stale"); expect(await stand()).toEqual(n); await raeume(a, b, { id, user: "", x: 0, y: 0, realm: "europe" });
    [a, b] = await paar(500, 340); const q2 = await anfrage(a, b); halt = new Promise<void>((ok) => (weiter = ok)); drin = new Promise<void>((ok) => (da = ok));
    const zahlung = sql.begin(async (tx) => { const z = await rpc(a, b, q2, { c: tx }); da(); await halt; return z; });
    await drin; const spaeter = err(sql.begin((tx) => gruende(tx))); await wartet(); weiter(); expect((await zahlung).code).toBe("ok");
    expect(await spaeter).toBe("founding near reserved site"); await raeume(a, b);
  }, 120_000);

  it("E  Seiten: mehr als eine volle Seite in derselben Spalte, jeder Platz genau einmal; ein Dorf, das beim Lesen verschwindet, lässt keinen aus", async () => {
    const soll: string[] = [], paarId = (n: number) => [`00000000-0000-4000-8000-${n.toString(16).padStart(12, "0")}`, `ffffffff-0000-4000-8000-${n.toString(16).padStart(12, "0")}`] as const;
    const fuelle = async (spalten: [number, number][]) => { let k = 0; await fixture(async (tx) => { const z = spalten.flatMap(([x, zahl]) => Array.from({ length: zahl }, (_, y) => { const [p, q] = paarId(k++); return { a_seed: p, b_seed: q, realm: "asia", work: "hall", x, y, created_at: "2026-12-01T00:00:00Z" }; })); soll.push(...z.map((v) => `${v.x},${v.y}`)); for (let i = 0; i < z.length; i += 1000) await tx`insert into public.twin_sites ${tx(z.slice(i, i + 1000))}`; }); return k; };
    const leer = () => fixture((tx) => tx`delete from public.twin_sites where realm = 'asia'`); PLATZTAUSCH_TEST["asia"] = SEIT.getTime();
    try {
      // 1024 Plätze in Spalte 7 (Seite: 1000), davor und danach weitere; zusammen 2.048 + 5: auch die zweite Seite ist voll und beginnt mitten in einer Spalte
      expect(PAGE).toBe(1000); expect(await fuelle([[6, 3], [7, 1024], [8, 1024], [9, 2]])).toBe(2053);
      let fragen = 0; pg.before = async (o) => { if (o.name === "twin_sites" && ++fragen > 5) return "Endlosschleife"; return undefined; };
      expect((await zwillingsplaetzeDerKarte("asia")).map((q) => `${q.x},${q.y}`)).toEqual(soll); expect(fragen).toBe(3);
      // genau eine volle Seite, alles in einer Spalte: eine zweite, leere Frage, dann Schluss
      await leer(); soll.length = 0; await fuelle([[7, 1000]]); fragen = 0;
      expect((await zwillingsplaetzeDerKarte("asia")).map((q) => `${q.x},${q.y}`)).toEqual(soll); expect(fragen).toBe(2);
      // zwischen zwei Seiten geht ein schon gelesener Platz: Keiner der übrigen wird übersprungen
      await leer(); soll.length = 0; await fuelle([[7, 1024]]); fragen = 0;
      pg.before = async (o) => { if (o.name === "twin_sites" && ++fragen === 2) await fixture((tx) => tx`delete from public.twin_sites where realm = 'asia' and y < 10`); return undefined; };
      expect((await zwillingsplaetzeDerKarte("asia")).map((q) => `${q.x},${q.y}`)).toEqual(soll);
    } finally { pg.before = null; delete PLATZTAUSCH_TEST["asia"]; await leer(); }
  }, 60_000);

  it("E  Steuer, Rang und Versorgung lesen denselben Platz wie der Browser; ein unlesbarer Platz lässt nichts rechnen", async () => {
    const [a, b] = await paar(500, 340), r = await payTwinWork(a.user, a.id, b.id, "hall"); if (!r.ok) throw new Error(r.error); expect(await payTwinWork(b.user, b.id, a.id, "hall")).toMatchObject({ ok: true });
    const k = r.site.y * W.MAP + r.site.x, t = Date.now() + 3 * D;
    const steuer = await loadEconomyInput("europe"), rang = await loadEconomyInput("europe", { moves: true }), rows = await zwillingsplaetzeDerKarte("europe");
    const bild = (input: Awaited<ReturnType<typeof loadEconomyInput>>, browser = false) => inRealm("europe", () => {
      // der Browser: dieselben Zeilen, dieselbe Funktion wie in Game.tsx
      const w = browser ? mitZwillingen(mitBurgen(economyWorldAt({ ...input, zwillinge: [], sitze: [] }, t), []), rows) : economyWorldAt(input, t);
      return { bau: zwillingsbauten(w).map((z) => [z.k, z.ab, z.fertig]), steht: W.structureAt(r.site.x, r.site.y, w, t)?.kind, doerfer: [a, b].map((v) => { const s = w.find((q) => q.id === v.id)!, n = townTiles(s, w, t).byKind; return [W.effAge(s, w, t), belegtePlaetze(s, w, t, n, Infinity), occupiedHomes(s, w, t, n).length, rosterOf(s, w, t).people.length]; }) };
    });
    const soll = bild(steuer); expect(soll.bau).toHaveLength(1); expect(soll.bau[0]![0]).toBe(k); expect(soll.steht).toBe("markethall");
    expect(bild(rang)).toEqual(soll); expect(bild(steuer, true)).toEqual(soll);
    // vor der Vergabe gilt der Platz nicht
    inRealm("europe", () => expect(zwillingsbauten(economyWorldAt(steuer, Date.parse(r.site.created_at) - 1))).toEqual([]));
    pg.before = async (o) => (o.name === "twin_sites" ? "kaputt" : undefined);
    await expect(loadEconomyInput("europe")).rejects.toThrow("Twin sites unreadable"); pg.before = null;
    // ohne Stichtag wird nicht einmal gefragt
    delete PLATZTAUSCH_TEST["europe"]; let gefragt = 0; pg.before = async (o) => { if (o.name === "twin_sites") gefragt++; return undefined; }; const heute = await loadEconomyInput("europe"); PLATZTAUSCH_TEST["europe"] = SEIT.getTime();
    expect(gefragt).toBe(0); expect(heute.zwillinge).toBeUndefined();
    await raeume(a, b);
  }, 120_000);
});
