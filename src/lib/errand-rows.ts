// The Hofdienst rows (princely_errands) the client shows for the open "court" decree.
// The rows are owner-only (RLS: a player reads the errands of the own village), so only a signed-in player is asked:
// a guest has none, and a database where anon holds no read right on the table would answer the request with an error
// (docs/produktionsabweichungen.md, A6). Nothing here ever throws or rejects: the map load that starts it goes on
// whatever the read does.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type ErrandRow = { task_id: string; errand: string };

/** The one request for Hofdienst rows: the errands of the given villages (RLS leaves the player's own). */
export const errandQuery = (sb: SupabaseClient<Database>, seedIds: string[]) =>
  sb.from("princely_errands").select("id, task_id, errand").in("seed_id", seedIds);

/**
 * The errands of the loaded map for the signed-in player.
 * - no player (guest): [] without asking the database
 * - read succeeded: the rows
 * - read failed: null — nothing is known, keep the previous state
 */
export async function readErrands<T extends ErrandRow>(
  uid: string | null | undefined,
  ids: string[],
  read: (ids: string[]) => Promise<T[]>,
): Promise<T[] | null> {
  if (!uid) return [];
  try {
    return await read(ids);
  } catch {
    return null;
  }
}

export type ErrandLoad = "guest" | "applied" | "superseded" | "failed";

/**
 * One load of the Hofdienst rows on behalf of a map load (Game.tsx loadErrands).
 * - guest: nothing is asked, the shown rows are cleared ("guest")
 * - signed-in player: the rows are handed to `apply` ("applied")
 * - a newer map load has started meanwhile: nothing is applied ("superseded")
 * - the read (or `apply`) failed: nothing is applied, the shown rows stay ("failed")
 * The promise always resolves; started with `void`, it can never abort or reject its caller.
 */
export async function loadErrandRows<T extends ErrandRow>(o: {
  uid: string | null | undefined;
  ids: string[];
  read: (ids: string[]) => Promise<T[]>;
  isCurrent: () => boolean;
  apply: (rows: T[]) => void;
}): Promise<ErrandLoad> {
  try {
    const rows = await readErrands(o.uid, o.ids, o.read);
    if (!rows) return "failed";
    if (!o.isCurrent()) return "superseded";
    o.apply(rows);
    return o.uid ? "applied" : "guest";
  } catch {
    return "failed";
  }
}
