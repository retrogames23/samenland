import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import type { Realm } from "@/game/time";
import { istGekoppelt } from "@/game/versorgung/kopplung";

/** FT5: food in store and the state of the move-in rule, for the owner of the village only. Reads, never books. */
export const meineVersorgungslage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ seed: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: own, error } = await context.supabase
      .from("seeds")
      .select("id, realm")
      .eq("id", data.seed)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error || !own) throw new Error("Forbidden");
    if (!istGekoppelt(own.realm)) return null;
    const { ladeVersorgungslage } = await import("./versorgungslage.server");
    return ladeVersorgungslage(own.id, own.realm as Realm);
  });
