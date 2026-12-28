import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { RITTER } from "@/game/story/regeln/ritter";
import { resultOf } from "@/game/story/row";
import { anyRule } from "@/game/story/rules";
import { storyService } from "@/game/story/service";
import type { StoreCommand, StoryResult, StoryStore } from "@/game/story/store";

/**
 * Rollenspiel-Geschichten auf dem Server. Regeln stehen im Code (src/game/story/regeln), geprüft und geschrieben wird in
 * EINEM Aufruf von story_apply (Migration 0230): Dorf, Besitzer, Ritterschlag, Kennung, Fassung, Revision, Fakten, Kartentag.
 * Kein Kartenladen, kein Dorfzustand, kein Geld.
 */
type Rpc = (
  f: string,
  a: Record<string, unknown>,
) => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>;

export const applyArgs = (c: StoreCommand) => ({
  _user: c.user,
  _seed: c.village,
  _story: c.story,
  _access: c.access,
  _pace: c.pace,
  _first: c.first,
  _version: c.version,
  _rev: c.rev,
  _action: c.actionId,
  _t: c.transition,
  _basis: c.basis ?? null,
});

export const databaseStore = (rpc: Rpc): StoryStore => ({
  // Ein ungültiger oder veralteter Aufruf bekommt keine Zeile: Den eigenen Stand liest der Browser selbst (RLS).
  load: async () => null,
  async apply(c) {
    const { data, error } = await rpc("story_apply", applyArgs(c));
    // PGRST202: Die Migration ist noch nicht eingespielt. Dann gibt es keine Geschichte; jeder andere Fehler bleibt einer.
    if (error?.code === "PGRST202") return { code: "denied", row: null };
    const r = error ? null : resultOf(data);
    if (!r) throw new Error("Story action failed");
    return r;
  },
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function act(user: string, raw: unknown): Promise<StoryResult> {
  const q = raw as { village?: unknown; actionId?: unknown } | null;
  if (!UUID.test(String(q?.village)) || !UUID.test(String(q?.actionId)))
    return { code: "denied", row: null };
  const rpc = supabaseAdmin.rpc.bind(supabaseAdmin) as unknown as Rpc;
  return storyService([anyRule(RITTER)], databaseStore(rpc)).act(user, raw);
}
