import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// FT4 E1 (docs/ft4-e1-hintergrundlauf.md): books the completed village days of coupled maps, whether or not the owner visits.
// Meant to run every 15 minutes like build-mail; one bounded pass per request, no arguments, no state of its own.
// NOT scheduled and without effect: only the test map lab is coupled (game/versorgung/kopplung.ts), and without a switch date the pass books nothing.
// 409 when a village or map failed (named in the server log); everything else of the pass is booked all the same.
export const Route = createFileRoute("/api/public/supply-sweep")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        const { hintergrundlauf } = await import("@/lib/fortschreibung.server");
        const { fehler, ...bericht } = await hintergrundlauf();
        return Response.json({ ...bericht, fehler: fehler.length }, { status: fehler.length ? 409 : 200 });
      },
    },
  },
});
