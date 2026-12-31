// Test support: a PostgREST stand-in over postgres.js for the trusted server's database client (supabaseAdmin), so the
// real server code (loadEconomyInput, settleWeddings, calculateTreasury, the wedding audit) runs against a real
// PostgreSQL. Every statement runs as the role `service_role` in its own transaction — exactly the rights the server
// has, so a missing GRANT fails here as it would in production. Rows come back as PostgREST renders them (to_jsonb:
// timestamps as ISO strings with microseconds). Only what the server code uses is implemented; anything else throws.
// Never point this at a shared or production database.
import type postgres from "postgres";

type Result = { data: unknown; error: { message: string; code?: string } | null; count?: number | null };
const ident = (s: string) => { if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw new Error(`bad identifier ${s}`); return s; };

/** An instant is compared as one, as PostgREST does. */
const ZEIT = /^\d{4}-\d\d-\d\dT[\d:.]+Z$/;

/** Test hook, called before every statement of the stand-in. It may change the database first (a deletion that
 *  commits between two reads of the server) or return a message: the statement then fails with it (a temporary error). */
export type PgBefore = (op: { kind: "read" | "rpc" | "write"; name: string; eq: Record<string, string>; args: Record<string, unknown> }) => Promise<string | void>;

export function pgSupabase(pg: { sql: postgres.Sql; before?: PgBefore | null }, role = "service_role") {
  const run = async (text: string, params: unknown[]): Promise<{ rows: Record<string, unknown>[] } | { error: { message: string; code?: string } }> => {
    try {
      const rows = await pg.sql.begin(async (tx) => {
        await tx.unsafe(`set local role ${ident(role)}`);
        // the server's key carries the role claim: guards that ask auth.role() (0125 Nothilfe, 0138 encounters) see it
        await tx.unsafe(`select set_config('test.role', '${ident(role)}', true)`);
        return tx.unsafe(text, params as never[]);
      });
      return { rows: rows as unknown as Record<string, unknown>[] };
    } catch (e) {
      const err = e as { message: string; code?: string };
      // PostgREST reports an unknown table from its schema cache; PostgreSQL itself says 42P01 — both mean "not there"
      return { error: { message: err.message, ...(err.code ? { code: err.code } : {}) } };
    }
  };

  const from = (table: string) => {
    const where: string[] = [], params: unknown[] = [], orders: string[] = [], eqs: Record<string, string> = {};
    let cols = "*", limit = "", single: "maybe" | "one" | null = null, head = false;
    const p = (v: unknown) => { params.push(v); return `$${params.length}`; };
    const q = {
      upsert(rows: Record<string, unknown>[] | Record<string, unknown>, o?: { onConflict?: string; ignoreDuplicates?: boolean }) { return upsert(table, Array.isArray(rows) ? rows : [rows], o); },
      /** `insert(row).select(cols).single()` — the bookings the database guards judge (purchases, encounters, market_sales). */
      insert(row: Record<string, unknown>) {
        let back = "*";
        const ins = {
          select(c = "*") { back = c.trim() === "*" ? "*" : c.split(",").map((x) => ident(x.trim())).join(", "); return ins; },
          single() { return ins; },
          async exec(): Promise<Result> {
            const fault = await pg.before?.({ kind: "write", name: table, eq: {}, args: {} });
            if (typeof fault === "string") return { data: null, error: { message: fault } };
            const keys = Object.keys(row).map(ident);
            const r = await run(`with new_ as (insert into public.${ident(table)} (${keys.join(", ")}) select ${keys.join(", ")} from jsonb_populate_record(null::public.${ident(table)}, $1::jsonb) returning ${back})
              select to_jsonb(new_) as j from new_`, [row]);
            if ("error" in r) return { data: null, error: r.error };
            return { data: r.rows[0]?.["j"] ?? null, error: null };
          },
          then<A, B>(ok?: ((v: Result) => A) | null, bad?: ((e: unknown) => B) | null) { return ins.exec().then(ok, bad); },
        };
        return ins;
      },
      select(c = "*", o?: { count?: string; head?: boolean }) {
        cols = c.trim() === "*" ? "*" : c.split(",").map((x) => ident(x.trim())).join(", ");
        head = !!o?.head;
        return q;
      },
      eq(k: string, v: unknown) { eqs[k] = String(v); where.push(`${ident(k)}::text = ${p(String(v))}`); return q; },
      gt(k: string, v: unknown) { where.push(typeof v === "number" ? `${ident(k)} > ${p(v)}::numeric` : ZEIT.test(String(v)) ? `${ident(k)} > ${p(v)}::timestamptz` : `${ident(k)}::text > ${p(String(v))}`); return q; },
      gte(k: string, v: unknown) { where.push(typeof v === "number" ? `${ident(k)} >= ${p(v)}::numeric` : `${ident(k)}::text >= ${p(String(v))}`); return q; },
      in(k: string, v: unknown[]) { where.push(v.length ? `${ident(k)}::text in (${v.map((x) => p(String(x))).join(", ")})` : "false"); return q; },
      is(k: string, v: null) { if (v !== null) throw new Error("is: only null"); where.push(`${ident(k)} is null`); return q; },
      or(f: string) {
        // the keyset cursor of treasury.server.ts afterChrono: (created_at, id) strictly after the last row read
        const m = /^created_at\.gt\."(.*)",and\(created_at\.eq\."(.*)",id\.gt\."(.*)"\)$/.exec(f);
        // the cursor (x, y) of the reserved twin sites (zwilling.server.ts): strictly after the last row read
        const xy = /^x\.gt\.(\d+),and\(x\.eq\.(\d+),y\.gt\.(\d+)\)$/.exec(f);
        if (xy) { where.push(`(x > ${p(Number(xy[1]))}::numeric or (x = ${p(Number(xy[2]))}::numeric and y > ${p(Number(xy[3]))}::numeric))`); return q; }
        if (!m) throw new Error("unexpected or filter " + f);
        const t = p(m[1]), id = p(m[3]);
        where.push(`(created_at > ${t}::timestamptz or (created_at = ${t}::timestamptz and id::text > ${id}))`);
        return q;
      },
      order(k: string, o?: { ascending?: boolean }) { orders.push(`${ident(k)}${o?.ascending === false ? " desc" : ""}`); return q; },
      limit(n: number) { limit = ` limit ${Math.floor(n)}`; return q; },
      maybeSingle() { single = "maybe"; return q; },
      single() { single = "one"; return q; },
      async exec(): Promise<Result> {
        const fault = await pg.before?.({ kind: "read", name: table, eq: eqs, args: {} });
        if (typeof fault === "string") return { data: null, error: { message: fault } };
        const tail = `${where.length ? " where " + where.join(" and ") : ""}`;
        if (head) {
          const r = await run(`select count(*)::int as n from public.${ident(table)}${tail}`, params);
          return "error" in r ? { data: null, error: r.error, count: null } : { data: null, error: null, count: r.rows[0]!["n"] as number };
        }
        // (the alias must not be a column name of any table: seeds has x and y)
        const r = await run(`select to_jsonb(row_) as j from (select ${cols} from public.${ident(table)}${tail}${orders.length ? " order by " + orders.join(", ") : ""}${limit}) row_`, params);
        if ("error" in r) return { data: null, error: r.error };
        const out = r.rows.map((x) => x["j"]);
        if (single === "one" && out.length !== 1) return { data: null, error: { message: "JSON object requested, multiple (or no) rows returned", code: "PGRST116" } };
        return { data: single ? out[0] ?? null : out, error: null };
      },
      then<A, B>(ok?: ((v: Result) => A) | null, bad?: ((e: unknown) => B) | null) { return q.exec().then(ok, bad); },
    };
    return q;
  };

  /** `upsert(rows, { onConflict, ignoreDuplicates: true })` — the tax booking of a server before migration 0189 — and
   *  `upsert(row, { onConflict })`, which overwrites the other columns (rank and placement certificates). */
  const upsert = async (table: string, rows: Record<string, unknown>[], o?: { onConflict?: string; ignoreDuplicates?: boolean }): Promise<Result> => {
    if (!o?.onConflict) throw new Error("upsert: only with onConflict");
    if (!rows.length) return { data: null, error: null };
    const fault = await pg.before?.({ kind: "write", name: table, eq: {}, args: {} });
    if (typeof fault === "string") return { data: null, error: { message: fault } };
    const cols = Object.keys(rows[0]!).map(ident);
    const r = await run(`insert into public.${ident(table)} (${cols.join(", ")}) select ${cols.join(", ")} from jsonb_populate_recordset(null::public.${ident(table)}, $1::jsonb)
      on conflict (${o.onConflict.split(",").map((c) => ident(c.trim())).join(", ")}) do ${o.ignoreDuplicates ? "nothing"
        : "update set " + cols.filter((c) => !o.onConflict!.split(",").map((x) => x.trim()).includes(c)).map((c) => `${c} = excluded.${c}`).join(", ")}`, [rows]);
    return "error" in r ? { data: null, error: r.error } : { data: null, error: null };
  };

  const rpc = async (fn: string, args: Record<string, unknown> = {}): Promise<Result> => {
    const keys = Object.keys(args);
    const fault = await pg.before?.({ kind: "rpc", name: fn, eq: {}, args });
    if (typeof fault === "string") return { data: null, error: { message: fault } };
    const found = await run(
      `select p.proretset as set, p.proargnames as names, (select array_agg(format_type(t, null) order by o) from unnest(p.proargtypes) with ordinality u(t, o)) as types
         from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = $1`, [fn]);
    if ("error" in found) return { data: null, error: found.error };
    const sig = found.rows.find((r) => {
      const names = ((r["names"] as string[] | null) ?? []).slice(0, ((r["types"] as string[] | null) ?? []).length);
      return names.length === keys.length && keys.every((k) => names.includes(k));
    });
    if (!sig) return { data: null, error: { message: `Could not find the function public.${fn}(${keys.join(", ")}) in the schema cache`, code: "PGRST202" } };
    const names = sig["names"] as string[] | null, types = sig["types"] as string[] | null;
    const cast = (k: string) => types![names!.indexOf(k)]!;
    // postgres.js learns the parameter types from the casts and serializes jsonb, arrays and timestamps itself
    const vals = keys.map((k) => args[k] ?? null);
    const call = `public.${ident(fn)}(${keys.map((k, i) => `${ident(k)} := $${i + 1}::${cast(k)}`).join(", ")})`;
    const r = await run(`select to_jsonb(res_) as j from ${call} res_`, vals);
    if ("error" in r) return { data: null, error: r.error };
    return { data: sig["set"] ? r.rows.map((x) => x["j"]) : r.rows[0]?.["j"] ?? null, error: null };
  };

  return { supabaseAdmin: { from, rpc } };
}
