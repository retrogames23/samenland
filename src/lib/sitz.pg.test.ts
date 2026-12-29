// Migration 0232 (ritter_sitze, sitz_bauen) und der echte Serverweg buildSitz gegen ein Wegwerf-PostgreSQL mit vollem Schema.
// BUILD_MAIL_TEST_PG=postgres://… ; eigene Datenbank. Nie auf eine geteilte oder die Produktionsdatenbank richten.
//   F  Form, zweiter Lauf, fremder Stand      S  Serverweg: Recht, Platz, Wiederholung, belegte Kacheln
//   R  Rechte                                 K  Gleichzeitigkeit, Löschen des Dorfs, sonst bewegt sich nichts
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buildFullSchema, dropDatabase, migration } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"]))
  throw new Error("BUILD_MAIL_TEST_PG missing: Rittersitz DB tests must run");
const d = BASE ? describe : describe.skip;
const TAG = "0232_ritter_sitze";

const pg = vi.hoisted(() => ({ sql: null as unknown as import("postgres").Sql }));
vi.mock("@/integrations/supabase/client.server", async () =>
  (await import("./pg-supabase.testkit")).pgSupabase(pg),
);
const { buildSitz, sitzeDerKarte } = await import("./sitz.server");
const { certifyCivicPlace } = await import("./civic-place.server");
const { loadEconomyInput } = await import("./treasury.server");
const { economyWorldAt } = await import("@/game/economy-world");
const { canPlaceSitz } = await import("@/game/rittersitz");
const { canPlaceCivic } = await import("@/game/civic-site");
const { inRealm } = await import("@/game/time");

const err = (p: PromiseLike<unknown>) =>
  Promise.resolve(p).then(
    () => "ok",
    (e: Error) => e.message,
  );

describe("0232: Form", () => {
  it("ein DO-Block, der kein bestehendes Objekt ändert", () => {
    const bare = migration(TAG).replace(/--.*$/gm, "").trim();
    expect(bare.startsWith("DO $samenland_0232_sitz$")).toBe(true);
    expect(bare.endsWith("END\n$samenland_0232_sitz$;")).toBe(true);
    expect(migration(TAG)).not.toMatch(/statement-breakpoint|\bCOMMIT\b|\bROLLBACK\b|CONCURRENTLY/);
    expect(bare).not.toMatch(
      /ALTER TABLE public\.(?!ritter_sitze)|DROP |CREATE OR REPLACE|UPDATE |DELETE FROM/,
    );
  });
});

d("0232 ritter_sitze (vollständiges Schema, echtes PostgreSQL)", () => {
  const DB = `sitz_${process.pid}_${Date.now()}`;
  let sql: postgres.Sql;
  type V = { id: string; user: string; x: number; y: number };
  let n = 0;
  const village = async (
    o: { x?: number; y?: number; realm?: string; knight?: boolean; done?: boolean } = {},
  ): Promise<V> => {
    n++;
    const v = { id: randomUUID(), user: randomUUID(), x: o.x ?? 20 + n * 9, y: o.y ?? 40 };
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`insert into auth.users (id) values (${v.user})`;
      await tx`insert into public.seeds (id, name, owner, x, y, hue, realm, user_id, created_at)
        values (${v.id}, ${`S${n}`}, 'O', ${v.x}, ${v.y}, 1, ${o.realm ?? "asia"}, ${v.user}, now() - interval '40 days')`;
      if (o.knight !== false) await tx`insert into public.knighthoods (seed_id) values (${v.id})`;
      await tx`insert into public.story_state (seed_id, story, access, story_version, step, facts, events, rev, applied_actions, started_at, updated_at, done_at)
        values (${v.id}, 'ritter', 'knight', 1, ${o.done === false ? "r24_brief" : "end"}, '{}', '[]', 74, array[gen_random_uuid()], now(), now(), ${o.done === false ? null : new Date()})`;
    });
    return v;
  };
  const rpc = async (v: V, x: number, y: number, user = v.user) => {
    const [r] = await sql`select public.sitz_bauen(${user}::uuid, ${v.id}::uuid, ${x}, ${y}) as r`;
    return r!["r"] as { code: string; row: { x: number; y: number } | null };
  };
  const reihen = async () => (await sql`select * from public.ritter_sitze order by seed_id`).length;

  beforeAll(async () => {
    sql = postgres(await buildFullSchema(BASE!, DB), { max: 12, onnotice: () => {} });
    pg.sql = sql;
  }, 180_000);
  afterAll(async () => {
    await sql?.end();
    if (BASE) await dropDatabase(BASE, DB);
  });

  it("F  zweiter Lauf ändert nichts, fremder Stand bricht ab, die Zustandsabfrage besteht", async () => {
    const nur = await sql.reserve();
    const alle = await nur.unsafe(readFileSync("docs/sql/0232/zustand.sql", "utf8"));
    nur.release();
    const zeilen = (alle as unknown as Record<string, unknown>[][]).find((r) => r.length)!;
    expect(zeilen.length).toBe(7);
    for (const z of zeilen)
      expect([z["objekt"], z["vorhanden"], z["passt"]]).toEqual([z["objekt"], true, true]);
    expect(await err(sql.unsafe(migration(TAG)))).toBe("ok");
    const zurueck = "zurück";
    for (const [aendern, soll] of [
      [
        "alter function public.sitz_bauen(uuid,uuid,integer,integer) rename to sitz_alt",
        /unerwartetem Stand/,
      ],
      ["drop table public.ritter_sitze", /unerwartetem Stand/],
      [
        "drop table public.ritter_sitze; drop function public.sitz_bauen(uuid,uuid,integer,integer); drop table public.story_state",
        /Voraussetzung fehlt/,
      ],
      [
        "drop table public.ritter_sitze; drop function public.sitz_bauen(uuid,uuid,integer,integer)",
        /^zurück$/,
      ],
    ] as const)
      expect(
        await err(
          sql.begin(async (tx) => {
            await tx.unsafe(aendern);
            await tx.unsafe(migration(TAG));
            throw new Error(zurueck);
          }),
        ),
      ).toMatch(soll);
  });

  it("F  Rücknahme-Entwurf: ohne Sitz sauber und danach wieder einspielbar, mit Sitz verweigert", async () => {
    const zurueck = readFileSync("docs/sql/0232/ruecknahme_entwurf.sql", "utf8");
    const v = await village();
    const probe = (mitSitz: boolean) =>
      err(
        sql.begin(async (tx) => {
          if (mitSitz) await tx`select public.sitz_bauen(${v.user}::uuid, ${v.id}::uuid, 300, 300)`;
          await tx.unsafe(zurueck);
          await tx.unsafe(migration(TAG));
          throw new Error("zurück");
        }),
      );
    expect(await probe(false)).toBe("zurück");
    expect(await probe(true)).toMatch(/Es stehen Rittersitze/);
  });

  it("S  Serverweg: baut auf freiem Platz, Wiederholung nennt den stehenden Sitz, alles andere lehnt ab", async () => {
    const v = await village({ x: 525, y: 902, realm: "europe" });
    const input = await loadEconomyInput("europe", { moves: true });
    const [frei, belegt] = inRealm("europe", () => {
      const seeds = economyWorldAt(input, Date.now());
      const s = seeds.find((q) => q.id === v.id)!;
      const out: [number, number][] = [];
      let voll: [number, number] | null = null;
      for (let y = v.y - 30; y <= v.y + 30; y++)
        for (let x = v.x - 30; x <= v.x + 30; x++) {
          const e = canPlaceSitz(x, y, s, seeds, Date.now(), [], []);
          if (e === null)
            out[
              canPlaceCivic("spital", x, y, s, seeds, Date.now(), []) === null ? "unshift" : "push"
            ]([x, y]);
          if (e === "plan") voll ??= [x, y];
        }
      return [out, voll!] as const;
    });
    expect(frei.length).toBeGreaterThan(20); // die ersten taugen auch für einen Gemeindebau
    const [x, y] = frei[0]!;
    const vor = await reihen();
    expect(await buildSitz(randomUUID(), v.id, x, y)).toEqual({ ok: false, error: "denied" });
    expect(await buildSitz(v.user, v.id, ...belegt)).toEqual({ ok: false, error: "plan" });
    expect(await buildSitz(v.user, v.id, v.x, v.y + 31)).toEqual({ ok: false, error: "far" });
    const baum = await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      return tx`insert into public.plantings (seed_id, kind, x, y) values (${v.id}, 'tree', ${x - 1}, ${y}) returning id`;
    });
    expect(await buildSitz(v.user, v.id, x, y)).toEqual({ ok: false, error: "taken" });
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`delete from public.plantings where id = ${baum[0]!["id"] as string}`;
    });
    expect(await reihen()).toBe(vor);
    expect((await certifyCivicPlace(v.id, "europe", v.user, "spital", x, y)).ok).toBe(true);
    expect(await buildSitz(v.user, v.id, x, y)).toMatchObject({
      ok: true,
      row: { seed_id: v.id, x, y },
    });
    expect(await buildSitz(v.user, v.id, ...frei[1]!)).toMatchObject({
      ok: false,
      error: "placed",
      row: { x, y },
    });
    expect((await sitzeDerKarte("europe")).map((r) => [r.seed_id, r.x, r.y])).toEqual([
      [v.id, x, y],
    ]);
    // danach sperrt die Burg ihre Kacheln für einen Gemeindebau
    expect(await certifyCivicPlace(v.id, "europe", v.user, "spital", x, y)).toEqual({
      ok: false,
      error: "taken",
    });
  }, 120_000);

  it("S  ohne Ritterschlag, ohne beendete Geschichte, fremdes oder unbekanntes Dorf: abgelehnt ohne Zeile", async () => {
    const vor = await reihen();
    const a = await village({ knight: false });
    const b = await village({ done: false });
    const c = await village();
    expect((await rpc(a, 500, 500)).code).toBe("denied");
    expect((await rpc(b, 500, 500)).code).toBe("denied");
    expect((await rpc(c, 500, 500, a.user)).code).toBe("denied");
    expect((await rpc({ ...c, id: randomUUID() }, 500, 500)).code).toBe("denied");
    expect(await buildSitz(b.user, b.id, 500, 500)).toEqual({ ok: false, error: "denied" });
    for (const [x, y] of [
      [1, 500],
      [500, 1024],
    ] as const)
      expect(await err(rpc(c, x, y))).toMatch(/check/);
    expect(await reihen()).toBe(vor);
  });

  it("R  alle lesen, niemand schreibt direkt, kein Spieler ruft die Funktion auf", async () => {
    const v = await village();
    expect((await rpc(v, 600, 600)).code).toBe("ok");
    const als = (role: string, s: string) =>
      err(
        sql.begin(async (tx) => {
          await tx.unsafe(`set local role ${role}`);
          await tx`select set_config('test.uid', ${v.user}, true)`;
          await tx.unsafe(s);
        }),
      );
    for (const role of ["anon", "authenticated", "service_role"]) {
      expect(await als(role, "select * from public.ritter_sitze")).toBe("ok");
      for (const s of [
        "update public.ritter_sitze set x = 3",
        "delete from public.ritter_sitze",
        "truncate public.ritter_sitze",
        "insert into public.ritter_sitze select * from public.ritter_sitze",
      ])
        expect(await als(role, s), `${role}: ${s}`).toMatch(/permission denied/);
    }
    for (const role of ["anon", "authenticated"])
      expect(await als(role, `select public.sitz_bauen('${v.user}', '${v.id}', 700, 700)`)).toMatch(
        /permission denied/,
      );
  });

  it("K  gleichzeitig: ein Dorf baut einmal, zwei Burgen überdecken sich nie, auf zwei Karten stört nichts", async () => {
    const v = await village();
    const r = await Promise.all(Array.from({ length: 10 }, (_, i) => rpc(v, 700 + i * 5, 700)));
    expect(r.filter((x) => x.code === "ok")).toHaveLength(1);
    expect(r.filter((x) => x.code === "placed")).toHaveLength(9);
    const vs: V[] = [];
    for (let i = 0; i < 8; i++) vs.push(await village());
    const e = await Promise.all(vs.map((w, i) => rpc(w, 800 + (i % 3), 800 + (i % 2))));
    expect(e.filter((x) => x.code === "ok")).toHaveLength(1);
    expect(e.filter((x) => x.code === "taken")).toHaveLength(7);
    const fern = await village({ realm: "us-west" });
    expect((await rpc(fern, 800, 800)).code).toBe("ok");
  });

  it("K  eine Kachel eines Gemeindebaus ist belegt", async () => {
    const [a, b] = [await village(), await village()];
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`insert into public.civic_sites (seed_id, chain, realm, x, y) values (${a.id}, 'spital', 'asia', 900, 900)`;
    });
    for (const [x, y] of [
      [900, 900],
      [901, 901],
      [901, 900],
    ] as const)
      expect((await rpc(b, x, y)).code).toBe("taken");
    expect((await rpc(b, 899, 899)).code).toBe("ok");
  });

  it("K  Bauen bewegt sonst nichts; mit dem Dorf verschwindet der Sitz", async () => {
    const v = await village();
    const andere = async () =>
      JSON.stringify(
        await sql`select (select count(*) from public.purchases) p, (select count(*) from public.resource_ledger) l, (select count(*) from public.tax_receipts) t,
          (select count(*) from public.encounters) e, (select to_jsonb(s) from public.seeds s where id = ${v.id}) s, (select to_jsonb(q) from public.story_state q where seed_id = ${v.id}) q,
          public.village_balance(${v.id}) b`,
      );
    const vor = await andere();
    expect((await rpc(v, 950, 950)).code).toBe("ok");
    expect(await andere()).toBe(vor);
    await sql.begin(async (tx) => {
      await tx`select set_config('test.uid', ${v.user}, true)`;
      await tx`select public.abandon_village(${v.id}::uuid)`;
    });
    expect(await sql`select 1 from public.ritter_sitze where seed_id = ${v.id}`).toHaveLength(0);
  });
});
