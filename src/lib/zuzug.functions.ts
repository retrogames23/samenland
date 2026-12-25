import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { istGekoppelt } from "@/game/versorgung/kopplung";

/** FT4 E1: the stored admissions of a coupled map for the browser (guests too: the map is public) — the very reader the
 *  server's own calculations use, so nobody sees another state than the booked one. Household numbers only, no stock. */
export const zulassungenDerKarte = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => z.object({ realm: z.string().max(40) }).parse(data))
  .handler(async ({ data }) => {
    if (!istGekoppelt(data.realm)) return [];
    const { ladeZuzug } = await import("./fortschreibung.server");
    return (await ladeZuzug(data.realm)).zulassungen ?? [];
  });
