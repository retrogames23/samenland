import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// Scheduled every few hours: warns opted-in mayors whose village chest is nearly full.
// Balance comes from the authoritative DB village_balance (via village_balance_checked: only a proven-complete chest); at most one letter per RESEND window.
const RESEND = 3 * 864e5;

export const Route = createFileRoute("/api/public/chest-mail")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { chestCap, CHEST_WARN } = await import("@/game/economy");
        const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
        const db = supabaseAdmin as unknown as import("@supabase/supabase-js").SupabaseClient;
        const now = Date.now();

        const { allPages, allIn } = await import("@/lib/fetch-all");
        // user_id is the primary key of chest_mail: unique keyset cursor
        const opts = await allPages<{ user_id: string; lang: string; last_sent_at: string | null }>(() => db.from("chest_mail").select("user_id, lang, last_sent_at").eq("enabled", true), "user_id", 1000, "chest_mail");
        const due = (opts ?? []).filter((o) => !o.last_sent_at || now - Date.parse(o.last_sent_at) > RESEND);
        if (!due.length) return Response.json({ sent: 0 });
        const seeds = await allIn<{ id: string; user_id: string | null; name: string; owner: string }>(due.map((o) => o.user_id), (c) => supabaseAdmin.from("seeds").select("id, user_id, name, owner").in("user_id", c).neq("realm", "lab"));
        if (!seeds?.length) return Response.json({ sent: 0 });
        const buys = await allIn(seeds.map((s) => s.id), (c) => supabaseAdmin.from("purchases").select("id, seed_id, item, created_at").in("seed_id", c).like("item", "chest%"));

        let sent = 0;
        for (const s of seeds) {
          const cap = chestCap(s.id, buys ?? [], now);
          // Paket B (O2): only a proven-complete chest goes into a letter; while the wedding settlement is outstanding the
          // village is skipped and gets its letter on a later run (never a lower-bound amount presented as the chest)
          const { data: chk, error } = await db.rpc("village_balance_checked", { _seed: s.id });
          const bal = (chk as { balance?: unknown } | null)?.balance;
          if (error || typeof bal !== "number" || (chk as { settled?: unknown }).settled !== true || bal < cap * CHEST_WARN) continue;
          const o = due.find((x) => x.user_id === s.user_id)!;
          const { data: u } = await supabaseAdmin.auth.admin.getUserById(s.user_id!);
          const email = u.user?.email;
          if (!email) continue;
          try {
            const r = await sendTemplateEmail("chest-full", email, {
              templateData: { lang: o.lang, mayor: s.owner, town: s.name, cash: Math.min(bal, cap), cap },
              idempotencyKey: `chest-full-${s.id}-${Math.floor(now / RESEND)}`,
            });
            if (r.sent) sent++;
            await db.from("chest_mail").update({ last_sent_at: new Date(now).toISOString() }).eq("user_id", s.user_id!);
          } catch (e) {
            console.error("chest-mail", e);
          }
        }
        return Response.json({ sent });
      },
    },
  },
});
