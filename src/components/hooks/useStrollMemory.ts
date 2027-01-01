import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { onStrollChange } from "@/game/stroll-changed";
import { syncStroll, type StrollAccount } from "@/game/stroll-memory";

const QUIET_MS = 1500;
type Answer<T> = PromiseLike<{ data: T; error: unknown }>;
const accountOf = (uid: string): StrollAccount => {
  const db = supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
  const ok = async <T,>(q: Answer<T>) => { const { data, error } = await q; if (error) throw error; return data; };
  return {
    load: async () => (await ok(db.from("stroll_memory").select("data, rev").eq("user_id", uid).maybeSingle())) as { data: unknown; rev: number } | null,
    keep: async (data, rev) => (await ok(db.rpc("stroll_memory_keep", { _data: data, _rev: rev }))) !== null,
  };
};

/** Keeps the memory of the stroll on the account: read when the mayor sets out, written shortly after something happened and when he
 *  comes home. No stroll, no request. */
export function useStrollMemory(uid: string | null, walk: boolean): void {
  useEffect(() => {
    if (!uid || !walk) return;
    const account = accountOf(uid);
    let timer: ReturnType<typeof setTimeout> | null = null, busy = false, again = false;
    const run = async () => {
      if (timer) { clearTimeout(timer); timer = null; }
      if (busy) { again = true; return; }
      busy = true;
      do { again = false; await syncStroll(uid, account); } while (again);
      busy = false;
    };
    onStrollChange(() => { if (timer) clearTimeout(timer); timer = setTimeout(() => void run(), QUIET_MS); });
    void run();
    return () => { onStrollChange(null); if (timer) void run(); };
  }, [uid, walk]);
}
