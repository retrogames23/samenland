import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mergeStroll, readStroll, sameStroll, strollOf, syncStroll, type StrollAccount, type StrollMemory } from "./stroll-memory";
import { EMPTY_SATCHEL, keepSatchel, take, thingsIn } from "./satchel";
import { keepTalk } from "./village-talk";
import { markMet, wayStart } from "./wayside";
import { onStrollChange } from "./stroll-changed";

const T0 = 1_800_000_000_000;
let store = new Map<string, string>();
beforeEach(() => { store = new Map(); vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) }); });
afterEach(() => { vi.unstubAllGlobals(); onStrollChange(null); });
/** The table: compare-and-set on `rev`, and jsonb that hands the keys back in another order. */
function table() {
  const t = { row: null as { data: unknown; rev: number } | null, writes: 0 };
  const turn = (v: unknown): unknown => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, turn(x)])) : v);
  const account: StrollAccount = { load: async () => t.row && { data: turn(t.row.data), rev: t.row.rev }, keep: async (data, rev) => { if (rev !== (t.row?.rev ?? 0)) return false; t.row = { data: JSON.parse(JSON.stringify(data)), rev: rev + 1 }; t.writes++; return true; } };
  return { t, account };
}
it("takes along what the browser already knew, and a second device then knows it too", async () => {
  const { t, account } = table();
  markMet("me", "theriak", T0, ["dulden"]); keepTalk("me", "v", "wirt", 7, "b", T0); keepSatchel("me", take(EMPTY_SATCHEL, { who: "pilger" }, "zeichen", T0));
  const phone = store; expect(await syncStroll("me", account)).toBe(true); expect(t.writes).toBe(1);
  store = new Map(); markMet("me", "pilger", T0 + 5, ["a"]);
  expect(await syncStroll("me", account)).toBe(true);
  const desk = readStroll("me");
  expect(wayStart("theriak", desk.way)).toBe("r1"); expect(wayStart("pilger", desk.way)).toBe("r1"); expect(desk.talk["v:wirt"]?.said).toBe("b"); expect(thingsIn(desk.satchel)).toEqual(["zeichen"]);
  store = phone; await syncStroll("me", account); expect(sameStroll(readStroll("me"), desk)).toBe(true);
  const n = t.writes; await syncStroll("me", account); expect(t.writes).toBe(n); // nothing new: one read, no write
  expect(readStroll("other").way.last).toBe(0);
});
it("another device writing in between is merged, never overwritten", async () => {
  const { t, account } = table(); keepTalk("me", "v", "wirt", 1, "a", T0);
  const there: StrollMemory = { ...strollOf(null), talk: { "w:baecker": { at: T0, who: 2, said: "c" } } };
  let first = true;
  const racing: StrollAccount = { ...account, load: async () => { const r = await account.load(); if (first) { first = false; await account.keep(there, 0); } return r; } };
  expect(await syncStroll("me", racing)).toBe(true);
  expect(Object.keys((t.row!.data as StrollMemory).talk).sort()).toEqual(["v:wirt", "w:baecker"]);
});
it("without the account the browser keeps what it has; what comes from the account is no news", async () => {
  keepTalk("me", "v", "wirt", 1, "a", T0); const before = readStroll("me"), heard = vi.fn();
  expect(await syncStroll("me", { load: async () => { throw new Error("offline"); }, keep: async () => true })).toBe(false);
  expect(readStroll("me")).toEqual(before);
  onStrollChange(heard); const { account } = table(); await account.keep({ ...strollOf(null), talk: { x: { at: T0, who: 1, said: null } } }, 0);
  await syncStroll("me", account); expect(readStroll("me").talk["x"]).toBeTruthy(); expect(heard).not.toHaveBeenCalled();
  keepTalk("me", "v", "wirt", 1, "a", T0 + 1); expect(heard).toHaveBeenCalledOnce();
});
it("the later answer counts, whichever side it comes from", () => {
  const a = strollOf({ way: { last: 5, met: { pilger: 5, brief: 9 }, said: { pilger: "a", brief: "a" } } }), b = strollOf({ way: { last: 7, met: { pilger: 6, brief: 3 }, said: { pilger: "a1", brief: "b" } } });
  for (const m of [mergeStroll(a, b), mergeStroll(b, a)]) expect(m.way).toEqual({ last: 7, met: { pilger: 6, brief: 9 }, said: { pilger: "a1", brief: "a" } });
  expect(strollOf("rubbish")).toEqual(strollOf(null));
});
