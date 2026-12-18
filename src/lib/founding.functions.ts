import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { MAP } from "@/game/world";
import { REALMS } from "@/game/time";

/** AP3-14 (L1): prüft einen Gründungsplatz auf dem vertrauenswürdigen Server und stellt das Gründungszertifikat aus. */
export const certifyMyFounding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ realm: z.enum(["lab", ...REALMS] as unknown as [string, ...string[]]), x: z.number().int().min(0).max(MAP - 1), y: z.number().int().min(0).max(MAP - 1) }).parse(data))
  .handler(async ({ data, context }) => {
    const { certifyFounding } = await import("./founding.server");
    return certifyFounding(data.realm, context.userId, data.x, data.y);
  });
