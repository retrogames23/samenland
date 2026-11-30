import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Marktverkauf: booked only by the trusted server, which checks the surplus for the big sale. */
export const holdMarketSale = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ seed: z.string().uuid(), small: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: own, error } = await context.supabase.from("seeds").select("id, realm").eq("id", data.seed).eq("user_id", context.userId).maybeSingle();
    if (error || !own) throw new Error("Forbidden");
    const { bookMarket } = await import("./market.server");
    return bookMarket(own.id, own.realm, context.userId, data.small);
  });
