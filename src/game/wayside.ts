/** Wayside encounters on the mayor's stroll: pure placement from (map cell, time window); only "met" marks and what a figure
 *  remembers of the mayor live in browser storage (shared between devices: stroll-memory.ts).
 *  Purely atmospheric — no money, growth, tax or settlers are touched. */
import { strollChanged } from "./stroll-changed";
import { hash, terrain, isWater, townDist, radiusOf, effAge } from "./world";
import type { Seed } from "./world";

export type WayFig = "walker" | "cart" | "rider" | "deer" | "boar" | "hut";
export type WayTree = "talk" | "beast" | "theriak" | "huette";
export const WAYSIDE = {
  pilger: { fig: "walker", tree: "talk" }, spielmann: { fig: "walker", tree: "talk" }, kraemer: { fig: "walker", tree: "talk", carry: "bundle" },
  moench: { fig: "walker", tree: "talk" }, torf: { fig: "walker", tree: "talk", carry: "log" }, schaefer: { fig: "walker", tree: "talk" },
  landsknecht: { fig: "walker", tree: "talk" }, kraeuter: { fig: "walker", tree: "talk", carry: "bundle" }, fuhrmann: { fig: "cart", tree: "talk" },
  salzfuhre: { fig: "cart", tree: "talk" }, bote: { fig: "rider", tree: "talk" }, brief: { fig: "walker", tree: "talk" },
  deichbauer: { fig: "walker", tree: "talk" }, jaeger: { fig: "walker", tree: "talk" }, hirtenkind: { fig: "walker", tree: "talk" },
  koehler: { fig: "walker", tree: "talk", carry: "log" }, scholar: { fig: "walker", tree: "talk", carry: "bundle" },
  hirschkalb: { fig: "deer", tree: "beast" }, frischling: { fig: "boar", tree: "beast" }, rothirsch: { fig: "deer", tree: "beast" }, bache: { fig: "boar", tree: "beast" },
  theriak: { fig: "walker", tree: "theriak", carry: "bundle" },
  huette: { fig: "hut", tree: "huette" },
} as const satisfies Record<string, { fig: WayFig; tree: WayTree; carry?: "bundle" | "log" }>;
export type WayKey = keyof typeof WAYSIDE;
/** Painted scene prop beside the figure (render.ts WAY_PROPS), display only. */
export type WayProp = "cross" | "letter" | "snare" | "kiln" | "peat" | "basket";
export const WAY_PROP: Partial<Record<WayKey, WayProp>> = {
  pilger: "cross", moench: "cross", brief: "letter", hirschkalb: "snare", frischling: "snare", koehler: "kiln", torf: "peat", kraemer: "basket",
};
export const WAY_KEYS = Object.keys(WAYSIDE) as WayKey[];
/** The figures that turn up anywhere in the open; a hut has its fixed place (huts.ts). */
const WAY_ROAMING = WAY_KEYS.filter((k) => WAYSIDE[k].fig !== "hut");
/** Dialogue graph: each node lists the follow-up nodes; leaving is always possible on top. */
export const WAY_GRAPH: Record<WayTree, Record<string, string[]>> = {
  talk: { start: ["a", "b"], a: ["a1"], b: ["b1"], a1: [], b1: [] },
  beast: { start: ["a", "b"], a: [], b: [] },
  theriak: { start: ["inhalt", "probe", "dulden", "fort"], inhalt: ["drei", "dulden", "fort"], drei: ["dulden", "fort"], probe: ["dulden", "fort"], dulden: [], fort: [] },
  huette: { start: ["klopfen", "rein"], klopfen: ["rein"], rein: ["schuesseln", "feuer", "haken"], schuesseln: ["feuer", "haken", "wer"], feuer: ["schuesseln", "haken", "wer"], haken: ["schuesseln", "feuer", "wer"],
    wer: ["paar", "gast", "egal"], paar: ["zu", "offen"], gast: ["zu", "offen"], egal: ["zu", "offen"], zu: [], offen: [] },
};
/** What a figure remembers: the answer given → the greeting of the next meeting, which leads on to `<greeting>a`. */
export const WAY_AGAIN: Partial<Record<WayKey, Record<string, "r1" | "r2">>> = {
  theriak: { dulden: "r1", fort: "r2" }, pilger: { a: "r1" }, kraeuter: { b1: "r1" }, fuhrmann: { a: "r1" },
  hirtenkind: { a1: "r1" }, koehler: { b1: "r1" }, brief: { a: "r1", b: "r2" }, huette: { zu: "r1", offen: "r2" },
};
const againOf = (key: WayKey, answer: string | undefined) => {
  const t = WAY_AGAIN[key];
  return t && answer !== undefined && Object.hasOwn(t, answer) ? t[answer]! : null;
};
/** The node a conversation opens with: the first greeting, or the one of a figure that remembers the mayor. */
export const wayStart = (key: WayKey, mem: WayMemory, place?: string): string => againOf(key, mem.said?.[memKey(key, place)]) ?? "start";
/** The answers offered after a node, without those already given in this conversation. */
export const wayNext = (key: WayKey, node: string, path: readonly string[] = []): readonly string[] =>
  node === "r1" || node === "r2" ? [`${node}a`] : (WAY_GRAPH[WAYSIDE[key].tree][node] ?? []).filter((k) => !path.includes(k));
/** The last answer of this conversation the figure will remember, or null. */
export const wayKept = (key: WayKey, path: readonly string[]): string | null =>
  [...path].reverse().find((n) => againOf(key, n)) ?? null;
export const WAY_CELL = 28, WAY_WINDOW_H = 3, WAY_CHANCE = 0.35, WAY_PAUSE_H = 2, WAY_REPEAT_D = 14, WAY_SEE = 16;
const H = 3600e3;

export type WayMemory = { last: number; met: Partial<Record<string, number>>; said?: Partial<Record<string, string>> };
/** `place` names the spot where an encounter keeps its own memory (each forest hut, huts.ts). */
export type Wayside = { key: WayKey; x: number; y: number; id: string; place?: string };
function memKey(key: WayKey, place?: string) { return place ? `${key}:${place}` : key; }
/** When this encounter was last met (-Infinity: never). */
export const wayMet = (mem: WayMemory, key: WayKey, place?: string): number => mem.met[memKey(key, place)] ?? -Infinity;

/** The encounter waiting near the strolling mayor, or null (rare: cooldown, chance per cell and window, no repeats for 14 days). */
export function waysideNear(mx: number, my: number, now: number, mem: WayMemory, ok: (x: number, y: number) => boolean): Wayside | null {
  if (now - mem.last < WAY_PAUSE_H * H) return null;
  const w = Math.floor(now / (WAY_WINDOW_H * H));
  const cx0 = Math.floor(mx / WAY_CELL), cy0 = Math.floor(my / WAY_CELL);
  let best: Wayside | null = null, bd = Infinity;
  for (let cy = cy0 - 1; cy <= cy0 + 1; cy++) for (let cx = cx0 - 1; cx <= cx0 + 1; cx++) {
    if (hash(cx * 7 + w, cy * 13 - w, 911) >= WAY_CHANCE) continue;
    const fresh = WAY_ROAMING.filter((k) => now - wayMet(mem, k) >= WAY_REPEAT_D * 24 * H);
    if (!fresh.length) continue;
    const key = fresh[Math.floor(hash(cx, cy, 917 + w) * fresh.length) % fresh.length]!;
    const x = cx * WAY_CELL + 3 + Math.floor(hash(cx, cy, 919 + w) * (WAY_CELL - 6)), y = cy * WAY_CELL + 3 + Math.floor(hash(cx, cy, 923 + w) * (WAY_CELL - 6));
    const d = Math.hypot(x - mx, y - my);
    if (d > WAY_SEE || d >= bd || !ok(x, y)) continue;
    best = { key, x, y, id: `${w}:${cx}:${cy}` }; bd = d;
  }
  return best;
}

/** Open land outside every town's reach: no water, no mountain. */
export function freeLand(x: number, y: number, seeds: Seed[], now: number) {
  const tr = terrain(x, y);
  if (isWater(tr) || tr === "mountain") return false;
  for (const s of seeds) {
    if (Math.abs(s.x - x) > 90 || Math.abs(s.y - y) > 90) continue;
    if (townDist(x, y, s) <= radiusOf(effAge(s, seeds, now)) + 4) return false;
  }
  return true;
}

/**
 * The hint "something stirs by the wayside": due once for each encounter that comes into sight — not again while the
 * same one waits, and not for one whose dialogue is open. `shown` is the id last hinted at. Returns the id to hint at
 * now, or null. Pure.
 */
export function wayHintDue(shown: string | null, w: Wayside | null, talking: boolean): string | null {
  if (!w || talking) return null;
  const id = `${w.id}:${w.key}`;
  return id === shown ? null : id;
}
/** How long the hint stays (ms). */
export const WAY_HINT_MS = 12_000;

const MEM_KEY = "samenland-wayside";
export function readWayMem(uid: string | null): WayMemory {
  try { return wayMemOf(JSON.parse(localStorage.getItem(`${MEM_KEY}:${uid ?? ""}`) ?? "null")); } catch { /* storage blocked */ }
  return { last: 0, met: {} };
}
/** A memory from storage or from the account; anything else is an empty one. */
export const wayMemOf = (v: unknown): WayMemory => { const m = v as WayMemory | null; return m && typeof m.last === "number" && m.met && typeof m.met === "object" ? m : { last: 0, met: {} }; };
export function keepWayMem(uid: string | null, m: WayMemory): void {
  try { localStorage.setItem(`${MEM_KEY}:${uid ?? ""}`, JSON.stringify(m)); } catch { /* storage blocked */ }
  strollChanged();
}
/** What two devices remember: the later meeting counts, with the answer given there (or the one still known). */
export function mergeWayMem(a: WayMemory, b: WayMemory): WayMemory {
  const met = { ...a.met }, said = { ...b.said, ...a.said };
  for (const [k, t] of Object.entries(b.met)) if (t! > (met[k] ?? -Infinity)) { met[k] = t; if (b.said?.[k]) said[k] = b.said[k]; }
  return { last: Math.max(a.last, b.last), met, ...(Object.keys(said).length ? { said } : {}) };
}
/** The conversation is over: the figure was met, and remembers the answer worth remembering (an earlier one stays otherwise). */
export function markMet(uid: string | null, key: WayKey, now: number, path: readonly string[] = [], place?: string): WayMemory {
  const m = readWayMem(uid), kept = wayKept(key, path); m.last = now; m.met[memKey(key, place)] = now;
  if (kept) m.said = { ...m.said, [memKey(key, place)]: kept };
  keepWayMem(uid, m);
  return m;
}

/** Scenes of the hut told from outside its door. */
const HUT_OUTSIDE = new Set(["start", "klopfen", "zu", "offen", "r1", "r1a", "r2", "r2a"]);
/** Woodcut vignette shown atop the wayside parchment (display only). */
export type WayVignette = "walker" | "cart" | "rider" | "beast" | "craft" | "fawn" | "piglet" | "stag" | "sow" | "hut" | "hutInside";
export function vignetteOf(k: WayKey, node = "start"): WayVignette {
  if (k === "huette") return HUT_OUTSIDE.has(node) ? "hut" : "hutInside";
  const f = WAYSIDE[k].fig;
  // one animal per scene, matching the text: snared fawn / snared piglet, free stag, sow with litter
  if (k === "hirschkalb") return "fawn";
  if (k === "frischling") return "piglet";
  if (k === "rothirsch") return "stag";
  if (k === "bache") return "sow";
  if (f === "deer" || f === "boar") return "beast";
  if (f === "cart") return "cart";
  if (f === "rider" || k === "brief") return "rider";
  if (k === "koehler" || k === "torf") return "craft";
  return "walker";
}
