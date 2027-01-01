/** Conversations with innkeeper, smith, miller and baker of other players' villages during the mayor's stroll.
 *  Purely atmospheric — no money, growth or tax; what was said lives in this browser, per account, village and trade (shared between devices: stroll-memory.ts). */
import { strollChanged } from "./stroll-changed";
import type { Job } from "./people";
import type { Kind } from "./world";

export type Trade = "wirt" | "schmied" | "mueller" | "baecker";
export const TRADES: readonly Trade[] = ["wirt", "schmied", "mueller", "baecker"];
/** The three answers; `r<answer>` is the greeting at the next meeting. */
export const ANSWERS = ["a", "b", "c"] as const;
export type Answer = (typeof ANSWERS)[number];
export type TalkNode = "start" | Answer | `r${Answer}`;
export const TALK_AGAIN_D = 7;
const DAY = 864e5;

const OF_JOB: Partial<Record<Job, Trade>> = { innkeeper: "wirt", smith: "schmied", miller: "mueller", baker: "baecker" };
const OF_HOUSE: Partial<Record<Kind, Trade>> = { inn: "wirt", herberge: "wirt", smithy: "schmied", hammerworks: "schmied", mill: "mueller", watermill: "mueller", millrow: "mueller", bakery: "baecker", backhaus: "baecker" };
export const tradeOfJob = (job: Job): Trade | null => OF_JOB[job] ?? null;
/** The trade at work in a house: tapping it asks for whoever works inside. */
export const tradeOfHouse = (kind: Kind): Trade | null => OF_HOUSE[kind] ?? null;

/** `said` is kept until the next meeting; afterwards the story of this village is told (`said` null). `who` is the resident
 *  spoken to: only the same one remembers. */
export type TalkMemory = Partial<Record<string, { at: number; who: number; said: Answer | null }>>;
const spot = (village: string, trade: Trade) => `${village}:${trade}`;

/** How a conversation with resident `who` opens now, or null: nothing new to say, the everyday sentence is enough. */
export function talkStart(mem: TalkMemory, village: string, trade: Trade, who: number, now: number): TalkNode | null {
  const m = mem[spot(village, trade)];
  if (!m) return "start";
  return m.said && m.who === who && now - m.at >= TALK_AGAIN_D * DAY ? `r${m.said}` : null;
}

const KEY = "samenland-talk";
export function readTalk(uid: string | null): TalkMemory {
  try { return talkOf(JSON.parse(localStorage.getItem(`${KEY}:${uid ?? ""}`) ?? "null")); } catch { /* storage blocked */ }
  return {};
}
/** A memory from storage or from the account; anything else is an empty one. */
export const talkOf = (v: unknown): TalkMemory => (v && typeof v === "object" && !Array.isArray(v) ? (v as TalkMemory) : {});
export function keepTalks(uid: string | null, m: TalkMemory): void {
  try { localStorage.setItem(`${KEY}:${uid ?? ""}`, JSON.stringify(m)); } catch { /* storage blocked */ }
  strollChanged();
}
/** What two devices remember: of each spot the later conversation. */
export function mergeTalk(a: TalkMemory, b: TalkMemory): TalkMemory {
  const out = { ...a };
  for (const [k, m] of Object.entries(b)) if (m && m.at > (out[k]?.at ?? -Infinity)) out[k] = m;
  return out;
}
/** An answer was given (`said`), or the next meeting has taken place (null). */
export function keepTalk(uid: string | null, village: string, trade: Trade, who: number, said: Answer | null, now: number): void {
  const m = readTalk(uid); m[spot(village, trade)] = { at: now, who, said };
  keepTalks(uid, m);
}
