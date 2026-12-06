// The Hofdienst rows (princely_errands) the client shows for the open "court" decree.
// The rows are owner-only (RLS: a player reads the errands of the own village), so only a signed-in player is asked:
// a guest has none, and a database where anon holds no read right on the table would answer the request with an error
// (docs/produktionsabweichungen.md, A6). The read never throws: an error yields null and the caller keeps what it shows.
export type ErrandRow = { task_id: string; errand: string };

/**
 * The errands of the loaded map for the signed-in player.
 * - no player (guest): [] without asking the database
 * - read succeeded: the rows
 * - read failed: null — nothing is known, keep the previous state (the map load itself is never affected)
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
