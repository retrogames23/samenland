import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { MAP } from "@/game/world";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Baut den Rittersitz des eigenen Dorfs; Besitz, Ritterschlag, abgeschlossene Geschichte und Platz prüft der Server. */
export const buildMySitz = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        seed: z.string().uuid(),
        x: z
          .number()
          .int()
          .min(0)
          .max(MAP - 1),
        y: z
          .number()
          .int()
          .min(0)
          .max(MAP - 1),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { buildSitz } = await import("./sitz.server");
    return buildSitz(context.userId, data.seed, data.x, data.y);
  });
