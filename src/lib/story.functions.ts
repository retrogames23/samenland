import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Eine Aufgabenaktion einer Geschichte. Der Client nennt nur Dorf, Aktion, Ausgang, eigene Kennung und erwarteten Stand
 * (parseRequest weist jedes weitere Feld ab); Besitz, Ritterschlag, Kartentag und Folgen bestimmen Server und Datenbank.
 */
export const actInStory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => data as Record<string, string | number>)
  .handler(async ({ data, context }) => {
    const { act } = await import("./story.server");
    return act(context.userId, data);
  });
