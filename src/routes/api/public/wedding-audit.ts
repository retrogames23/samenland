import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// Hochzeitsintegrität (migration 0189, src/lib/wedding-audit.server.ts): the regular check of every owned village's
// booked wedding receipts against the TypeScript calendar and the SQL calendar — also for villages whose owner never
// opens the game. Meant to be scheduled (hourly or daily); one realm and one bounded batch per request:
//   POST {"apply":true}                       the regular run: the realm checked longest ago, from its stored cursor;
//                                             a finding quarantines the village and is written to integrity_events
//   POST {"realm":"europe"}                   dry run from the start: reports findings, records nothing, moves no cursor
//   POST {"realm":"europe","apply":true,"after":id,"limit":100}   an explicit batch
// It never books a receipt, a dowry or a tax day and never changes a booked value.
// A village whose check did not succeed (error, world changed under it, quarantine not written) is noted in the
// database and checked again first by the next regular run (`retried`, `pending`); the cursor never loses it.
// 409 when the run was halted (switch mismatch, world_stale, retry_unrecorded) or a village is still open
// (`errors`, `pending`); findings that are recorded are a normal result (200).

export const Route = createFileRoute("/api/public/wedding-audit")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        let body: { realm?: unknown; apply?: unknown; after?: unknown; limit?: unknown } = {};
        const text = await request.text();
        if (text.trim()) { try { body = JSON.parse(text) as typeof body; } catch { return new Response("Bad request", { status: 400 }); } }
        const { REALMS } = await import("@/game/time");
        if (body.realm !== undefined && !(typeof body.realm === "string" && (body.realm === "lab" || (REALMS as string[]).includes(body.realm))))
          return new Response("Unknown realm", { status: 400 });
        const { auditWeddings } = await import("@/lib/wedding-audit.server");
        const report = await auditWeddings({
          ...(typeof body.realm === "string" ? { realm: body.realm } : {}),
          apply: body.apply === true,
          ...(typeof body.after === "string" ? { after: body.after } : body.after === null ? { after: null } : {}),
          ...(typeof body.limit === "number" ? { limit: body.limit } : {}),
        });
        return Response.json(report, { status: report.halted || report.errors.length || report.pending.length ? 409 : 200 });
      },
    },
  },
});
