import type { SupabaseClient } from "@supabase/supabase-js";

/** Removes every stored bug-report screenshot of a user (folder = user id), so issued signed links stop working. */
export async function purgeBugShots(db: SupabaseClient, uid: string): Promise<boolean> {
  for (let round = 0; round < 50; round++) {
    const { data, error } = await db.storage.from("bug-shots").list(uid, { limit: 100 });
    if (error) { console.error("bug-shots list", error); return false; }
    if (!data || data.length === 0) return true;
    const { error: e } = await db.storage.from("bug-shots").remove(data.map((f) => `${uid}/${f.name}`));
    if (e) { console.error("bug-shots remove", e); return false; }
  }
  return false;
}
