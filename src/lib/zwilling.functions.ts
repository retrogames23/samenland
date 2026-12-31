import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Bezahlt die eigene Hälfte des gemeinsamen Zwillingsbaus; Besitz, Bund, Platz und Kasse prüft der Server (zwilling.server.ts). */
export const payMyTwinWork = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ seed: z.string().uuid(), partner: z.string().uuid(), work: z.enum(["bridge", "hall", "tower"]) }).parse(data))
  .handler(async ({ data, context }) => {
    const { payTwinWork } = await import("./zwilling.server");
    return payTwinWork(context.userId, data.seed, data.partner, data.work);
  });
