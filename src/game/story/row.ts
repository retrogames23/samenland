/** Zeile von story_state (Migration 0231) ↔ StoryRow. Browser und Server lesen sie mit derselben Prüfung. */
import type { FactShape } from "./condition";
import type { ResultCode, StoryResult, StoryRow } from "./store";

export const STORY_COLUMNS =
  "story, story_version, step, facts, events, rev, applied_actions, task_started_at, done_at";

const obj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const zeit = (v: unknown): number | null => {
  const t = typeof v === "string" ? Date.parse(v) : NaN;
  return Number.isFinite(t) ? t : null;
};
/** null bei allem, was nicht wie eine Zeile aussieht; geraten wird nichts. */
export function rowOf(v: unknown): StoryRow | null {
  if (!obj(v)) return null;
  const { story, story_version: version, step, facts, events, rev, applied_actions: applied } = v;
  if (typeof story !== "string" || typeof step !== "string") return null;
  if (typeof version !== "number" || typeof rev !== "number") return null;
  if (!obj(facts) || !Array.isArray(events) || !Array.isArray(applied)) return null;
  if (!Object.values(facts).every((x) => x === true || typeof x === "string")) return null;
  const list = events.map((e) =>
    obj(e) && typeof e["key"] === "string" ? { key: e["key"], at: zeit(e["at"]) } : null,
  );
  if (list.some((e) => !e || e.at === null)) return null;
  return {
    story,
    version,
    step,
    facts: facts as FactShape,
    events: list as { key: string; at: number }[],
    rev,
    applied: applied.map(String),
    taskStartedAt: zeit(v["task_started_at"]),
    done: v["done_at"] != null,
  };
}

const CODES: readonly ResultCode[] = ["ok", "already", "stale", "wait", "denied", "reload"];
/** Antwort von story_apply. */
export function resultOf(v: unknown): StoryResult | null {
  if (!obj(v) || !CODES.includes(v["code"] as ResultCode)) return null;
  const row = v["row"] == null ? null : rowOf(v["row"]);
  if (v["row"] != null && !row) return null;
  return { code: v["code"] as ResultCode, row };
}
