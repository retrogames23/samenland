import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { MAP } from "@/game/world";

/** Certifies a tile for the caller's own Gemeindebau chain (G0); civic_open / civic_place redeem it within 15 minutes. */
export const certifyMyCivicPlace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ seed: z.string().uuid(), chain: z.enum(["spital", "waage"]), x: z.number().int().min(0).max(MAP - 1), y: z.number().int().min(0).max(MAP - 1) }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: own, error } = await context.supabase.from("seeds").select("id, realm").eq("id", data.seed).eq("user_id", context.userId).maybeSingle();
    if (error || !own) throw new Error("Forbidden");
    const { certifyCivicPlace } = await import("./civic-place.server");
    return certifyCivicPlace(own.id, own.realm, context.userId, data.chain, data.x, data.y);
  });
