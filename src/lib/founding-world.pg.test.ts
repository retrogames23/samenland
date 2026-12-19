// AP3-15 (A): Migration 0205 (L1-Gründungsschutz, vorher Entwurf docs/sql/l1-gruendung) auf dem VOLLSTÄNDIGEN Schema (full-schema.testkit.ts: jede
// Journal-Migration, Dateien unverändert) gegen ein echtes PostgreSQL (BUILD_MAIL_TEST_PG=postgres://…; eigene Datenbank).
// Geprüft: dieselbe Unterschrift in TypeScript (founding-sig.ts, aus den Zeilen, wie PostgREST sie liefert) und SQL
// (founding_world_sig); Kauf, Umsetzung, Gemeindebau, Nachbarschaft und Straße zwischen Zertifikat und Insert machen das
// Zertifikat ungültig; unveränderte Welt, andere Karte und unabhängige Änderungen nicht; laufende schreibende Transaktionen
// und parallele Gründungen; Gründungszeit = Prüfzeitpunkt; Integritätsprüfung 0195 und Rechte unverändert.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildFullSchema, dropDatabase } from "./full-schema.testkit";
import { foundingWorldSig } from "./founding-sig";
import type { EconomyWorld } from "@/game/economy-world";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: L1 DB tests must run");
const d = BASE ? describe : describe.skip;
const MIGRATION = readFileSync(new globalThis.URL("../../drizzle/migrations/0205_l1_gruendungsschutz.sql", import.meta.url), "utf8");
const LESEN = readFileSync(new globalThis.URL("../../docs/sql/l1-gruendung/LESEPRUEFUNG_gruendungswege.sql", import.meta.url), "utf8");
const REALM = "europe-5", OTHER = "asia-2";
let n = 0;
const uid = () => `00000000-0000-4000-8000-${(0xa00000 + ++n).toString(16).padStart(12, "0")}`;
type J = Record<string, unknown>;

d("AP3-15 A: L1-Weltzustand im Zertifikat (Migration 0205 auf vollem Schema)", () => {
  const DB = `l1welt_${process.pid}_${Date.now()}`;
  let sql: postgres.Sql;
  let integritaetVorher: J[] = [];
  const fx = (f: (tx: postgres.TransactionSql) => Promise<unknown>) => sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await f(tx); });
  const seed = async (x: number, y: number, realm = REALM, ageDays = 50) => {
    const id = uid();
    await fx((tx) => tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id}, ${uid()}, 'T', ${"D" + n}, ${x}, ${y}, ${realm}, now() - make_interval(days => ${ageDays}))`);
    return id;
  };
  /** Die Eingaben einer Karte als JSON, wie PostgREST sie liefert (Zeiten mit Mikrosekunden), in der Form von loadEconomyInput. */
  const load = async (realm = REALM): Promise<EconomyWorld> => {
    const all = async (q: string) => ((await sql.unsafe(`select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) j from (${q}) t`))[0]!["j"]) as never;
    return {
      seeds: await all(`select * from public.seeds where realm = '${realm}'`),
      purchases: await all("select id, seed_id, item, created_at, x, y from public.purchases"),
      blessings: await all("select id, seed_id, created_at from public.blessings"),
      charters: await all("select id, seed_id, path, created_at from public.charters"),
      encounters: await all("select * from public.encounters"),
      roads: await all("select id, seed_id, target_id, created_at from public.first_roads"),
      votes: await all("select id, seed_id, partner_id, pact, created_at from public.twin_votes"),
      works: await all("select id, seed_id, partner_id, work, cost, created_at from public.twin_works"),
      gifts: await all("select id, from_seed, to_seed, kind, created_at from public.gifts"),
      moves: await all("select id, seed_id, item, x, y, cost, created_at from public.building_moves"),
      civic: await all(`select seed_id, chain, x, y, created_at, stage, build_from, build_until from public.civic_sites where realm = '${realm}'`),
      roadArchive: await all("select seed_id, done_at, ended_at from public.road_archive"),
    };
  };
  const sqlSig = async (x: number, y: number, realm = REALM) => (await sql`select public.founding_world_sig(${realm}, ${x}, ${y}) s`)[0]!["s"] as string;
  /** Das Zertifikat, wie certifyFounding es schreibt: Unterschrift aus den gelesenen Zeilen, Prüfzeitpunkt. */
  const cert = async (user: string, id: string, x: number, y: number, o: { realm?: string; issued?: string } = {}) => {
    const realm = o.realm ?? REALM, sig = await foundingWorldSig(await load(realm), x, y);
    const [r] = await sql`insert into public.founding_certs (user_id, realm, seed_id, x, y, sig, issued_at) values (${user}, ${realm}, ${id}, ${x}, ${y}, ${sig}, ${o.issued ?? sql`now()`})
      on conflict (user_id, realm) do update set seed_id = excluded.seed_id, x = excluded.x, y = excluded.y, sig = excluded.sig, issued_at = excluded.issued_at returning issued_at`;
    return r!["issued_at"] as Date;
  };
  const asPlayer = (user: string, f: (tx: postgres.TransactionSql) => Promise<unknown>) => sql.begin(async (tx) => {
    await tx`select set_config('test.uid', ${user}, true), set_config('test.role', 'authenticated', true)`;
    await tx.unsafe("set local role authenticated");
    await f(tx);
  });
  const found = (user: string, id: string, x: number, y: number, realm = REALM) =>
    asPlayer(user, (tx) => tx`insert into public.seeds (id, user_id, owner, name, x, y, realm) values (${id}, ${user}, 'T', 'Neu', ${x}, ${y}, ${realm})`).then(() => "ok", (e: Error) => e.message);

  // Dörfer: V im Fenster um (400,400), N Nachbar, F außerhalb (> 300), A auf einer anderen Karte
  let V = "", N = "", F = "", A = "";
  beforeAll(async () => {
    const url = await buildFullSchema(BASE!, DB);
    sql = postgres(url, { max: 6, onnotice: () => {} });
    // 0205 ist Teil des Journals: buildFullSchema hat sie schon eingespielt
    integritaetVorher = await sql`select pruefung, fehler from public.economy_integrity_check() order by 1`;
    V = await seed(420, 400); N = await seed(400, 560); F = await seed(720, 400); A = await seed(400, 400, OTHER);
  }, 600_000);
  afterAll(async () => { await sql?.end(); await dropDatabase(BASE!, DB); });

  it("0205 auf vollem Schema: Integritätsprüfung (0195) ohne Befund, wiederholt einspielbar, nichts für Spieler ausführbar", async () => {
    expect(await sql`select pruefung, fehler from public.economy_integrity_check() order by 1`).toEqual(integritaetVorher);
    expect(integritaetVorher.every((r) => Number(r["fehler"]) === 0)).toBe(true);
    await sql.unsafe(MIGRATION); // zweiter Lauf: erkennt den Zustand, ändert nichts
    expect((await sql`select count(*)::int c from pg_trigger where tgname = 'founding_world_touch' and not tgisinternal`)[0]!["c"]).toBe(12);
    const [r] = await sql`select
      has_function_privilege('authenticated', 'public.founding_world_sig(text,integer,integer)', 'EXECUTE') a,
      has_function_privilege('anon', 'public.founding_world_touch()', 'EXECUTE') b,
      has_function_privilege('authenticated', 'public.seed_founding_cert()', 'EXECUTE') c,
      has_function_privilege('authenticated', 'public.founding_lock_key(text)', 'EXECUTE') k,
      has_function_privilege('service_role', 'public.founding_world_sig(text,integer,integer)', 'EXECUTE') s,
      has_table_privilege('authenticated', 'public.founding_certs', 'SELECT') t`;
    expect(r).toEqual({ a: false, b: false, c: false, k: false, s: true, t: false });
  });

  it("Unterschrift: TypeScript aus den gelesenen Zeilen = SQL, mit allen zwölf Eingabearten, Mikrosekunden und leeren Feldern", async () => {
    const leer = await sqlSig(400, 400);
    expect(await foundingWorldSig(await load(), 400, 400)).toBe(leer);
    const t = "now() - interval '3 days' + interval '0.123456 seconds'";
    await fx(async (tx) => {
      await tx.unsafe(`insert into public.purchases (seed_id, user_id, item, cost, created_at, x, y) values ('${V}', '${uid()}', 'healer', 100, ${t}, 421, 405), ('${V}', '${uid()}', 'herbs', 50, ${t}, null, null), ('${F}', '${uid()}', 'herbs', 50, ${t}, null, null), ('${A}', '${uid()}', 'herbs', 50, ${t}, null, null)`);
      await tx.unsafe(`insert into public.building_moves (seed_id, user_id, item, x, y, cost, created_at) values ('${V}', '${uid()}', 'healer', 425, 410, 50, ${t})`);
      await tx.unsafe(`insert into public.charters (seed_id, user_id, path, created_at) values ('${N}', '${uid()}', 'trade', ${t})`);
      await tx.unsafe(`insert into public.blessings (seed_id, user_id, kind, created_at) values ('${N}', '${uid()}', 'bell', ${t})`);
      await tx.unsafe(`insert into public.first_roads (seed_id, user_id, target_id, created_at) values ('${F}', '${uid()}', '${V}', ${t})`);
      await tx.unsafe(`insert into public.twin_votes (seed_id, user_id, partner_id, pact, created_at) values ('${F}', '${uid()}', '${N}', 'trade', ${t})`);
      await tx.unsafe(`insert into public.gifts (from_seed, to_seed, user_id, kind, created_at) values ('${F}', '${V}', '${uid()}', 'aid', ${t}), ('${F}', '${V}', '${uid()}', 'gift', ${t})`);
      await tx.unsafe(`insert into public.civic_sites (seed_id, realm, chain, x, y, created_at, stage, build_from, build_until) values ('${V}', '${REALM}', 'spital', 430, 395, ${t}, 'spital1', ${t}, now() + interval '2 days 0.5 seconds'), ('${N}', '${REALM}', 'waage', 402, 565, ${t}, null, null, null)`);
      await tx.unsafe(`insert into public.road_archive (seed_id, done_at, ended_at) values ('${N}', date_trunc('milliseconds', ${t}), date_trunc('milliseconds', now() - interval '1 day'))`);
    });
        await fx((tx) => tx.unsafe(`insert into public.twin_works (seed_id, user_id, partner_id, work, cost, created_at) values ('${N}', '${uid()}', '${V}', 'bridge', 10, ${t})`));
    await fx((tx) => tx.unsafe(`insert into public.encounters (seed_id, user_id, event, choice, cost, created_at) values ('${V}', '${uid()}', 'merchant', 'inn', 15, ${t})`));
    const w = await load();
    expect(w.purchases.length + (w.moves?.length ?? 0) + (w.civic?.length ?? 0) + (w.roadArchive?.length ?? 0)).toBeGreaterThanOrEqual(8);
    const s = await sqlSig(400, 400);
    expect(s).not.toBe(leer);
    expect(await foundingWorldSig(w, 400, 400)).toBe(s);
    for (const [x, y] of [[700, 400], [100, 100], [420, 700]] as const) expect(await foundingWorldSig(w, x, y)).toBe(await sqlSig(x, y));
    expect(await foundingWorldSig(await load(OTHER), 400, 400)).toBe(await sqlSig(400, 400, OTHER));
  });

  it("6 – unveränderte Welt: Gründung gelingt; ihre Gründungszeit ist der Prüfzeitpunkt", async () => {
    const u = uid(), id = uid(), at = await cert(u, id, 470, 440);
    await new Promise((r) => setTimeout(r, 1100));
    expect(await found(u, id, 470, 440)).toBe("ok");
    const [r] = await sql`select created_at from public.seeds where id = ${id}`;
    expect((r!["created_at"] as Date).getTime()).toBe(at.getTime());
  });

  it("1 – Kauf eines Dorfs im Fenster zwischen Zertifikat und Insert: veraltet", async () => {
    const u = uid(), id = uid(); await cert(u, id, 380, 300);
    await fx((tx) => tx`insert into public.purchases (seed_id, user_id, item, cost, x, y) values (${V}, ${uid()}, 'school', 100, 418, 398)`);
    expect(await found(u, id, 380, 300)).toBe("founding stale");
  });

  it("2 – Umsetzung zwischen Zertifikat und Insert: veraltet", async () => {
    const u = uid(), id = uid(); await cert(u, id, 380, 300);
    await fx((tx) => tx`insert into public.building_moves (seed_id, user_id, item, x, y, cost) values (${V}, ${uid()}, 'school', 412, 395, 50)`);
    expect(await found(u, id, 380, 300)).toBe("founding stale");
  });

  it("3 – Gemeindebau zwischen Zertifikat und Insert (neuer Platz oder Baufortschritt): veraltet", async () => {
    const u = uid(), id = uid(); await cert(u, id, 380, 300);
    await fx((tx) => tx`update public.civic_sites set build_until = build_until + interval '1 hour' where seed_id = ${V}`);
    expect(await found(u, id, 380, 300)).toBe("founding stale");
    await cert(u, id, 380, 300);
    await fx((tx) => tx`insert into public.civic_sites (seed_id, realm, chain, x, y) values (${V}, ${REALM}, 'waage', 433, 392)`);
    expect(await found(u, id, 380, 300)).toBe("founding stale");
  });

  it("4 – Änderung der Nachbarschaft: neues oder aufgegebenes Dorf, Straße von außerhalb zu einem Dorf im Fenster: veraltet", async () => {
    const u = uid(), id = uid(); await cert(u, id, 380, 300);
    const X = await seed(300, 250);
    expect(await found(u, id, 380, 300)).toBe("founding stale");
    await cert(u, id, 380, 300);
    await fx((tx) => tx`delete from public.seeds where id = ${X}`);
    expect(await found(u, id, 380, 300)).toBe("founding stale");
    const G = await seed(900, 900); // außerhalb jedes Fensters um (380,300)
    await cert(u, id, 380, 300);
    await fx((tx) => tx`insert into public.first_roads (seed_id, user_id, target_id) values (${G}, ${uid()}, ${N})`);
    expect(await found(u, id, 380, 300)).toBe("founding stale");
  });

  it("7/8 – andere Karte, Dorf außerhalb des Fensters, Umbenennung, Steuerbeleg, Geschenk: Zertifikat bleibt gültig", async () => {
    const u = uid(), id = uid(); await cert(u, id, 300, 640);
    await fx(async (tx) => {
      await tx`insert into public.purchases (seed_id, user_id, item, cost, x, y) values (${A}, ${uid()}, 'school', 100, 402, 402)`; // andere Karte
      await tx`insert into public.purchases (seed_id, user_id, item, cost) values (${F}, ${uid()}, 'school', 100)`; // F liegt > 300 von (300,640)
      await tx`update public.seeds set name = 'Umbenannt', mayor_age = 40 where id = ${N}`; // nur Anzeige
      await tx`insert into public.gifts (from_seed, to_seed, user_id, kind) values (${F}, ${N}, ${uid()}, 'gift')`; // keine Nothilfe
    });
    await fx((tx) => tx`insert into public.tax_receipts (seed_id, day, population, households, income, assessed_at) values (${N}, 20000, 10, 3, 5, now())`); // keine L1-Eingabe
    expect(await found(u, id, 300, 640)).toBe("ok");
  });

  it("Prüfzeitpunkt der Server-Uhr in der Zukunft: veraltet statt einer Gründungszeit nach dem Insert", async () => {
    const u = uid(), id = uid();
    await cert(u, id, 600, 200, { issued: new Date(Date.now() + 30_000).toISOString() });
    expect(await found(u, id, 600, 200)).toBe("founding stale");
  });

  it("5 – eine laufende schreibende Transaktion: die Gründung wartet auf sie, sieht danach ihre Zeile und ist veraltet", async () => {
    // nur für diesen Test: die Wächter des Kaufs aus, der Trigger founding_world_touch an (Wegwerf-Datenbank)
    await sql.unsafe("alter table public.purchases disable trigger user; alter table public.purchases enable trigger founding_world_touch");
    const u = uid(), id = uid(); await cert(u, id, 380, 300);
    let held!: () => void; const holding = new Promise<void>((r) => { held = r; });
    let release!: () => void; const commit = new Promise<void>((r) => { release = r; });
    const writer = sql.begin(async (tx) => {
      await tx`insert into public.purchases (seed_id, user_id, item, cost) values (${V}, ${uid()}, 'dairy', 100)`;
      held(); await commit;
    });
    await holding;
    let done = false;
    const f = found(u, id, 380, 300).then((r) => { done = true; return r; });
    await new Promise((r) => setTimeout(r, 400));
    expect(done).toBe(false); // wartet auf die geteilte Sperre des Schreibers
    // ein zweiter Schreiber derselben Karte wartet nicht auf den ersten (geteilt) – wohl aber auf die wartende Gründung
    release(); await writer;
    expect(await f).toBe("founding stale");
  });

  it("5 – zwei Schreiber derselben Karte warten nicht aufeinander; ein Schreiber wartet, solange eine Gründung die Sperre hält", async () => {
    let r1!: () => void; const c1 = new Promise<void>((r) => { r1 = r; });
    let h1!: () => void; const in1 = new Promise<void>((r) => { h1 = r; });
    const w1 = sql.begin(async (tx) => { await tx`insert into public.purchases (seed_id, user_id, item, cost) values (${V}, ${uid()}, 'hunter', 1)`; h1(); await c1; });
    await in1;
    const t0 = Date.now();
    await sql.begin(async (tx) => { await tx`insert into public.purchases (seed_id, user_id, item, cost) values (${N}, ${uid()}, 'fisher', 1)`; });
    expect(Date.now() - t0).toBeLessThan(300);
    r1(); await w1;
    // Gründung hält die Sperre bis zum Commit
    const u = uid(), id = uid(); await cert(u, id, 380, 300);
    let rel!: () => void; const fc = new Promise<void>((r) => { rel = r; });
    let inF!: () => void; const fIn = new Promise<void>((r) => { inF = r; });
    const fnd = asPlayer(u, async (tx) => { await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm) values (${id}, ${u}, 'T', 'Neu', 380, 300, ${REALM})`; inF(); await fc; });
    await fIn;
    let wrote = false;
    const w2 = sql.begin(async (tx) => { await tx`insert into public.purchases (seed_id, user_id, item, cost) values (${V}, ${uid()}, 'smokehouse', 1)`; }).then(() => { wrote = true; });
    await new Promise((r) => setTimeout(r, 300));
    expect(wrote).toBe(false);
    rel(); await fnd; await w2;
    expect(wrote).toBe(true);
    await sql.unsafe("alter table public.purchases enable trigger user");
  });

  it("5 – zwei parallele Gründungen mit Zertifikaten vom selben Stand: die zweite wartet und ist veraltet", async () => {
    const a = uid(), ia = uid(), b = uid(), ib = uid();
    await cert(a, ia, 250, 470); await cert(b, ib, 300, 470);
    let rel!: () => void; const c = new Promise<void>((r) => { rel = r; });
    let inA!: () => void; const aIn = new Promise<void>((r) => { inA = r; });
    const fa = asPlayer(a, async (tx) => { await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm) values (${ia}, ${a}, 'T', 'A', 250, 470, ${REALM})`; inA(); await c; });
    await aIn;
    const fb = found(b, ib, 300, 470);
    await new Promise((r) => setTimeout(r, 300));
    rel(); await fa;
    expect(await fb).toBe("founding stale");
  });

  it("D – Wege einer Gründung: Admin über die Spieloberfläche wie ein Spieler; Server, Migration und Testdaten ohne; anon gar nicht", async () => {
    const adm = uid();
    await sql`insert into auth.users (id, email) values (${adm}, 'admin@example.com')`;
    await sql`insert into public.user_roles (user_id, role) values (${adm}, 'admin')`;
    // ein Admin gründet über die Spieloberfläche (Rolle authenticated): ohne Zertifikat abgelehnt
    expect(await found(adm, uid(), 150, 150)).toBe("founding certificate missing");
    // mit Zertifikat: gelingt, und eine selbst gesetzte Gründungszeit weicht dem Prüfzeitpunkt
    const id1 = uid(), at = await cert(adm, id1, 150, 150);
    await asPlayer(adm, (tx) => tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id1}, ${adm}, 'T', 'Admin', 150, 150, ${REALM}, '2020-01-01T00:00:00Z')`);
    expect(((await sql`select created_at from public.seeds where id = ${id1}`)[0]!["created_at"] as Date).getTime()).toBe(at.getTime());
    // AP3-16: auch eine Zeit in der Zukunft und die eines gewöhnlichen Spielers – immer der Prüfzeitpunkt des Servers
    const id2 = uid(), at2 = await cert(adm, id2, 150, 300, { realm: OTHER }); // Admins: ein Dorf je Karte
    await asPlayer(adm, (tx) => tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id2}, ${adm}, 'T', 'Admin2', 150, 300, ${OTHER}, '2099-01-01T00:00:00Z')`);
    expect(((await sql`select created_at from public.seeds where id = ${id2}`)[0]!["created_at"] as Date).getTime()).toBe(at2.getTime());
    const sp = uid(), id3 = uid(), at3 = await cert(sp, id3, 600, 900);
    await asPlayer(sp, (tx) => tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id3}, ${sp}, 'T', 'Spieler', 600, 900, ${REALM}, '2021-06-01T00:00:00Z')`);
    expect(((await sql`select created_at from public.seeds where id = ${id3}`)[0]!["created_at"] as Date).getTime()).toBe(at3.getTime());
    // ein zweites Dorf des Admins (seed_owner_guard erlaubt es) braucht wieder ein eigenes Zertifikat
    expect(await found(adm, uid(), 150, 230)).toBe("founding certificate missing");
    // service_role (Server, Lovable mit Dienstschlüssel) und ohne Anfragerolle (Migration, SQL-Editor, Testdaten): ohne L1
    await sql.begin(async (tx) => { await tx`select set_config('test.role', 'service_role', true)`; await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm) values (${uid()}, ${uid()}, 'T', 'Srv', 160, 900, ${REALM})`; });
    await sql`insert into public.seeds (id, owner, name, x, y, realm) values (${uid()}, 'T', 'Mig', 170, 950, ${REALM})`;
    // anon darf überhaupt nicht in seeds schreiben (Richtlinie nur für authenticated)
    const anon = await sql.begin(async (tx) => { await tx`select set_config('test.role', 'anon', true)`; await tx.unsafe("set local role anon"); await tx`insert into public.seeds (id, owner, name, x, y, realm) values (${uid()}, 'T', 'Anon', 180, 980, ${REALM})`; }).then(() => "ok", (e: Error) => e.message);
    expect(anon).not.toBe("ok");
  });

  it("D – die lesende Prüfung der Gründungswege läuft in einer READ-ONLY-Transaktion und zeigt den lokalen Stand", async () => {
    const teile = LESEN.split(/;\s*\n/).map((q) => q.replace(/--.*$/gm, "").trim()).filter(Boolean);
    expect(teile.length).toBe(7);
    const r = await sql.begin(async (tx) => {
      await tx.unsafe("set transaction read only");
      const out: unknown[] = [];
      for (const q of teile.slice(0, 6)) out.push(await tx.unsafe(q));
      if ((out[5] as unknown[]).length) out.push(await tx.unsafe(teile[6]!)); // 6b nur mit pg_stat_statements (6a)
      return out;
    });
    const rechte = new Map((r[0] as unknown as J[]).map((x) => [x["rolle"], x["darf_insert"]]));
    expect(rechte.get("authenticated")).toBe(true); // Tabellenrecht; die Richtlinie begrenzt auf das eigene Dorf
    expect([...rechte.keys()].some((k) => String(k).startsWith("seeds: rls an=true"))).toBe(true);
    const trig = r[2] as unknown as J[];
    expect(trig.map((x) => x["tgname"])).toContain("seeds_founding_cert");
    expect(trig.every((x) => typeof x["rumpf_md5"] === "string")).toBe(true);
    expect((r[3] as unknown as J[]).filter((x) => x["fuegt_ein"])).toEqual([]); // keine Funktion legt Dörfer an
    const arten = r[4] as unknown as J[];
    expect(arten.reduce((n, x) => n + Number(x["ohne_besitzer"]), 0)).toBeGreaterThanOrEqual(3); // Musterdörfer aus 0000
  });

  it("AP3-16 – eine Kauftransaktion, die vor einer Gründung begann und erst danach schreibt, ändert die Prüfung nicht rückwirkend", async () => {
    await sql.unsafe("alter table public.purchases disable trigger user; alter table public.purchases enable trigger founding_world_touch");
    try {
      const kauf = (seed: string, gate: Promise<void>, started: () => void) => sql.begin(async (tx) => {
        await tx`select now()`; started(); await gate; // Transaktion läuft, now() steht fest
        await tx`insert into public.purchases (seed_id, user_id, item, cost) values (${seed}, ${uid()}, 'bigstore', 1)`;
      }).then(() => "ok", (e: Error & { code?: string }) => `${e.code}:${e.message}`);
      // drei Kauftransaktionen beginnen VOR der Gründung: V im Fenster, F außerhalb (> 300 Felder), dazu eine danach
      let go!: () => void; const gate = new Promise<void>((r) => { go = r; });
      let s1!: () => void, s2!: () => void; const b1 = new Promise<void>((r) => { s1 = r; }), b2 = new Promise<void>((r) => { s2 = r; });
      const imFenster = kauf(V, gate, s1), aussen = kauf(F, gate, s2);
      await b1; await b2;
      await new Promise((r) => setTimeout(r, 50));
      const u = uid(), id = uid(); await cert(u, id, 400, 320);
      expect(await found(u, id, 400, 320)).toBe("ok"); // die Kaufzeilen gab es noch nicht: Prüfung und Gründung gelingen
      go();
      expect(await imFenster).toBe("40001:founding since transaction start"); // ihre Zeit läge vor der Gründung
      expect(await aussen).toBe("ok"); // F liegt außerhalb des Fensters des neuen Dorfs
      // nach der Gründung neu begonnen: gelingt
      expect(await kauf(V, Promise.resolve(), () => undefined)).toBe("ok");
      // die Zeile, die es geben könnte, gibt es nicht: kein Kauf von V mit einer Zeit vor der Gründung, die nach ihr kam
      const [r] = await sql`select count(*)::int c from public.purchases p, public.seeds n where p.seed_id = ${V} and n.id = ${id} and p.item = 'bigstore' and p.created_at <= n.created_at`;
      expect(r!["c"]).toBe(0);
    } finally {
      await sql.unsafe("alter table public.purchases enable trigger user");
    }
  });
});
