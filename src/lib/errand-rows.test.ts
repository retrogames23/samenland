// loadErrands (Game.tsx) — the Hofdienst rows of the open "court" decree:
//   A  an anonymous visitor does not trigger the request
//   B  a signed-in player gets the rows (the real request, through the real data client and the real paging reader)
//   C  a read error (permission denied, server error, network) never aborts or rejects the map load
//   D  a superseded map load applies nothing
//   W  the wiring in Game.tsx is this module, and the call is a plain statement of the map load
// The data client is the real @supabase/supabase-js client; only the network is replaced (a fetch that answers like the
// data API). This is not a browser test: Game.tsx itself is not rendered here.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import { allIn } from "./fetch-all";
import { errandQuery, loadErrandRows, readErrands, type ErrandRow } from "./errand-rows";

type Answer = { status: number; body: unknown } | "network";
/** A data client whose network is `answer`: every request is recorded and answered like the data API would. */
function client(answer: (url: URL) => Answer) {
  const urls: URL[] = [];
  const fetch = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(
      typeof input === "string" ? input : input instanceof URL ? input.href : input.url,
    );
    urls.push(url);
    const a = answer(url);
    if (a === "network") throw new TypeError("Failed to fetch");
    return new Response(JSON.stringify(a.body), {
      status: a.status,
      headers: { "content-type": "application/json" },
    });
  });
  const sb = createClient<Database>("http://data.test", "anon-key", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: fetch as unknown as typeof globalThis.fetch },
  });
  /** exactly what Game.tsx hands to loadErrandRows as `read` (mapRows is allIn) */
  const read = (ids: string[]) => allIn<ErrandRow & { id: string }>(ids, (c) => errandQuery(sb, c));
  return { sb, read, fetch, urls };
}
const ROWS = [
  { id: "e1", task_id: "t1", errand: "gardener" },
  { id: "e2", task_id: "t1", errand: "groom" },
];
const DENIED = {
  status: 403,
  body: {
    code: "42501",
    details: null,
    hint: null,
    message: "permission denied for table princely_errands",
  },
};
const ids = (n: number) =>
  Array.from({ length: n }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`);

/** loadErrands exactly as Game.tsx writes it, with the component's state replaced by plain variables. */
function game(read: (ids: string[]) => Promise<(ErrandRow & { id?: string })[]>, mapIds: string[]) {
  const state = {
    errandDone: [{ task_id: "old", errand: "groom" }] as ErrandRow[],
    bumps: 0,
    current: 1,
    pending: [] as Promise<unknown>[],
  };
  const loadErrands = (epoch: number, uid: string | null) => {
    state.pending.push(
      loadErrandRows<ErrandRow>({
        uid,
        ids: mapIds,
        read,
        isCurrent: () => state.current === epoch,
        apply: (data) => {
          state.errandDone = data;
          state.bumps++;
        },
      }),
    );
  };
  return { state, loadErrands };
}

describe("Hofdienst rows: only for a signed-in player, never in the way of the map load", () => {
  let unhandled: unknown[] = [];
  const onUnhandled = (e: unknown) => unhandled.push(e);
  beforeEach(() => {
    unhandled = [];
    process.on("unhandledRejection", onUnhandled);
  });
  afterEach(async () => {
    await new Promise((r) => setTimeout(r, 0));
    process.off("unhandledRejection", onUnhandled);
    expect(unhandled).toEqual([]); // no test may leave a rejected promise behind
  });

  // ---------------------------------------------------------------- A guest
  it("A1 an anonymous visitor triggers no request at all — not even where the data API would deny it — and sees no errands", async () => {
    const { read, fetch } = client(() => DENIED);
    const g = game(read, ids(3));
    g.loadErrands(1, null);
    expect(await Promise.all(g.state.pending)).toEqual(["guest"]);
    expect(fetch).not.toHaveBeenCalled();
    expect([g.state.errandDone, g.state.bumps]).toEqual([[], 1]); // rows of an earlier signed-in load are cleared
  });
  it("A2 every form of 'nobody signed in' asks nothing", async () => {
    const read = vi.fn(async () => ROWS);
    expect([
      await readErrands(null, ["a"], read),
      await readErrands(undefined, ["a"], read),
      await readErrands("", ["a"], read),
    ]).toEqual([[], [], []]);
    expect(read).not.toHaveBeenCalled();
  });

  // ---------------------------------------------------------------- B signed in
  it("B1 a signed-in player gets the Hofdienst rows: one request for the villages of the map with exactly the columns id, task_id, errand", async () => {
    const { read, urls } = client(() => ({ status: 200, body: ROWS }));
    const g = game(read, ids(3));
    g.loadErrands(1, "user-1");
    expect(await Promise.all(g.state.pending)).toEqual(["applied"]);
    expect([g.state.errandDone, g.state.bumps]).toEqual([ROWS, 1]);
    expect(urls.length).toBe(1);
    const u = urls[0]!;
    expect(u.pathname).toBe("/rest/v1/princely_errands");
    expect(u.searchParams.get("select")).toBe("id,task_id,errand");
    expect(u.searchParams.get("seed_id")).toBe(`in.(${ids(3).join(",")})`);
    expect([u.searchParams.get("order"), u.searchParams.get("limit")]).toEqual(["id.asc", "1000"]);
  });
  it("B2 a big map is asked in chunks of 150 villages and the rows of all chunks arrive together", async () => {
    let n = 0;
    const { read, urls } = client(() => ({
      status: 200,
      body: [{ id: `e${++n}`, task_id: `t${n}`, errand: "gardener" }],
    }));
    const g = game(read, ids(320));
    g.loadErrands(1, "user-1");
    expect(await Promise.all(g.state.pending)).toEqual(["applied"]);
    expect(urls.length).toBe(3);
    expect(g.state.errandDone.map((r) => r.task_id)).toEqual(["t1", "t2", "t3"]);
  });
  it("B3 a player without errands gets an empty list (RLS answers with no rows, not with an error)", async () => {
    const { read } = client(() => ({ status: 200, body: [] }));
    const g = game(read, ids(2));
    g.loadErrands(1, "user-1");
    expect(await Promise.all(g.state.pending)).toEqual(["applied"]);
    expect(g.state.errandDone).toEqual([]);
  });

  // ---------------------------------------------------------------- C read errors
  it.each([
    ["permission denied (the table gives the role no read right)", () => DENIED],
    ["a server error", () => ({ status: 500, body: { message: "internal" } })],
    ["no network", () => "network" as const],
    ["an answer without rows", () => ({ status: 200, body: null })],
  ])(
    "C1 %s: the load ends as 'failed', nothing is applied, the shown rows stay, nothing is thrown or rejected",
    async (_label, answer) => {
      const { read, fetch } = client(answer);
      const g = game(read, ids(2));
      expect(() => g.loadErrands(1, "user-1")).not.toThrow();
      expect(await Promise.all(g.state.pending)).toEqual(["failed"]);
      expect(fetch).toHaveBeenCalled(); // (the data client repeats a request that got no answer a few times)
      expect([g.state.errandDone, g.state.bumps]).toEqual([
        [{ task_id: "old", errand: "groom" }],
        0,
      ]);
    },
    30_000,
  );
  it("C2 the statements of the map load after loadErrands run, in order, whatever the read does — also when it throws at once", async () => {
    const reads: [string, (ids: string[]) => Promise<ErrandRow[]>][] = [
      ["rejects", () => Promise.reject(new Error("rows: read failed after 0 rows"))],
      [
        "throws synchronously",
        () => {
          throw new Error("sync");
        },
      ],
      ["never answers", () => new Promise<ErrandRow[]>(() => {})],
      ["answers", async () => ROWS],
    ];
    for (const [label, read] of reads) {
      const g = game(read, ids(1)),
        steps: string[] = [];
      // the shape of the map load's continuation in Game.tsx: princely rows, loadErrands, knights, claims, claimsReady
      const continuation = (uid: string | null) => {
        steps.push("princelyRows");
        g.loadErrands(1, uid);
        steps.push("knighthoods");
        steps.push("claims");
        steps.push("claimsReady");
      };
      expect(() => continuation("user-1"), label).not.toThrow();
      expect(steps, label).toEqual(["princelyRows", "knighthoods", "claims", "claimsReady"]);
      const guest: string[] = [];
      expect(() => {
        guest.push("a");
        g.loadErrands(1, null);
        guest.push("b");
      }, label).not.toThrow();
      expect(guest).toEqual(["a", "b"]);
    }
  });
  it("C3 an error while applying the rows is contained as well", async () => {
    const r = await loadErrandRows<ErrandRow>({
      uid: "u",
      ids: ["a"],
      read: async () => ROWS,
      isCurrent: () => true,
      apply: () => {
        throw new Error("render");
      },
    });
    expect(r).toBe("failed");
    expect(
      await loadErrandRows<ErrandRow>({
        uid: "u",
        ids: ["a"],
        read: async () => ROWS,
        isCurrent: () => {
          throw new Error("gate");
        },
        apply: () => {},
      }),
    ).toBe("failed");
  });

  // ---------------------------------------------------------------- D superseded
  it("D a map load that was superseded meanwhile applies nothing — neither rows nor the guest's empty list", async () => {
    const { read } = client(() => ({ status: 200, body: ROWS }));
    const g = game(read, ids(2));
    g.loadErrands(1, "user-1");
    g.loadErrands(1, null);
    g.state.current = 2; // a newer load began before the answers arrived
    expect(await Promise.all(g.state.pending)).toEqual(["superseded", "superseded"]);
    expect([g.state.errandDone, g.state.bumps]).toEqual([[{ task_id: "old", errand: "groom" }], 0]);
  });

  // ---------------------------------------------------------------- W wiring
  it("W Game.tsx: loadErrands is loadErrandRows with the user of the map load, started with void as a plain statement between the princely rows and the knighthoods; the table is read only here and never written directly", () => {
    const src = readFileSync(join(__dirname, "..", "components", "Game.tsx"), "utf8");
    const mod = readFileSync(join(__dirname, "errand-rows.ts"), "utf8");
    expect((src.match(/from\("princely_errands"\)/g) ?? []).length).toBe(0);
    expect((mod.match(/from\("princely_errands"\)/g) ?? []).length).toBe(1);
    expect(mod).toContain(
      'sb.from("princely_errands").select("id, task_id, errand").in("seed_id", seedIds)',
    );
    const fn =
      /const loadErrands = \(epoch: number, uid: string \| null\) => \{([\s\S]*?)\n {2}\};/.exec(
        src,
      )?.[1] ?? "";
    expect(fn.trim().startsWith("void loadErrandRows<ErrandRow>({")).toBe(true);
    expect(fn).toContain(
      "uid, ids: mapIds.current, read: (ids) => mapRows<ErrandRow>(ids, (c) => errandQuery(supabase, c)),",
    );
    expect(fn).toContain("isCurrent: () => rtGate.current.isCurrent(epoch),");
    expect(fn).toContain(
      "apply: (data) => { errandDone.current = data; errNear.current = null; bumpErrand((n) => n + 1); },",
    );
    expect(src).toMatch(/const mapRows = allIn;/);
    // the only call: a statement of its own inside the map load, after the princely rows and before the knighthoods
    expect(src.match(/loadErrands\([^)]*\)/g)).toEqual(["loadErrands(epoch, uid)"]);
    const at = src.indexOf("        loadErrands(epoch, uid);\n");
    expect(at).toBeGreaterThan(0);
    const before = src.slice(at - 400, at),
      after = src.slice(at, at + 400);
    expect(before).toContain("princelyRows.current = (pt.data ?? []) as PrincelyRow[];");
    expect(after).toContain('supabase.from("knighthoods")');
    expect(src.indexOf("setClaimsReady(true);", at)).toBeGreaterThan(at);
    // no direct write anywhere: Hofdienst is written only through the function princely_errand
    expect(src + mod).not.toMatch(/from\("princely_errands"\)\s*\.(insert|update|upsert|delete)/);
    expect((src.match(/rpc\("princely_errand"/g) ?? []).length).toBe(1);
  });
});
