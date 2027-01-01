/** What the mayor did on the stroll — talks, figures met, the satchel — as one document that several devices share through the
 *  account (DB stroll_memory, migration 0239, docs/ausgang-gedaechtnis.md). The browser's copy stays the one the game reads; without
 *  the account (not signed in, offline, table missing) everything works as before. Nothing in the game may ever be computed from it. */
import { keepSatchel, mergeSatchel, readSatchel, satchelOf, type Satchel } from "./satchel";
import { quietly } from "./stroll-changed";
import { keepTalks, mergeTalk, readTalk, talkOf, type TalkMemory } from "./village-talk";
import { keepWayMem, mergeWayMem, readWayMem, wayMemOf, type WayMemory } from "./wayside";

export type StrollMemory = { way: WayMemory; talk: TalkMemory; satchel: Satchel };
export const readStroll = (uid: string): StrollMemory => ({ way: readWayMem(uid), talk: readTalk(uid), satchel: readSatchel(uid) });
export function keepStroll(uid: string, m: StrollMemory): void { quietly(() => { keepWayMem(uid, m.way); keepTalks(uid, m.talk); keepSatchel(uid, m.satchel); }); }
export function strollOf(v: unknown): StrollMemory {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return { way: wayMemOf(o["way"]), talk: talkOf(o["talk"]), satchel: satchelOf(o["satchel"]) };
}
export const mergeStroll = (a: StrollMemory, b: StrollMemory): StrollMemory =>
  ({ way: mergeWayMem(a.way, b.way), talk: mergeTalk(a.talk, b.talk), satchel: mergeSatchel(a.satchel, b.satchel) });
/** The same content, whatever order the keys come in (jsonb sorts them anew). */
const text = (v: unknown): string => JSON.stringify(v, (_, x: unknown) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : 1))) : x));
export const sameStroll = (a: StrollMemory, b: StrollMemory): boolean => text(a) === text(b);

/** The account's copy. `load`: null when there is none yet; both throw when the account cannot be reached. `keep`: false when another
 *  device has written since `rev` was read. */
export type StrollAccount = { load: () => Promise<{ data: unknown; rev: number } | null>; keep: (data: StrollMemory, rev: number) => Promise<boolean> };
/** Brings this browser and the account to the same state. True: done; false: not reached, the browser keeps what it has. */
export async function syncStroll(uid: string, account: StrollAccount): Promise<boolean> {
  try {
    for (let i = 0; i < 3; i++) {
      const row = await account.load(), there = strollOf(row?.data), here = readStroll(uid), both = mergeStroll(here, there);
      if (!sameStroll(both, here)) keepStroll(uid, both);
      if (sameStroll(both, there) || (await account.keep(both, row?.rev ?? 0))) return true;
    }
  } catch { /* offline, or the table does not exist yet */ }
  return false;
}
