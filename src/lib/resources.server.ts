import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Realm } from "@/game/time";

/**
 * Certifies the village's location for wood and stone (Wirtschaft Paket 2, DB village_sites): the main way from
 * townCharacter on the trusted server — terrain never changes, so the row is written once and never updated. The
 * client supplies nothing but the village id; the position and map are read here.
 */
export async function certifySite(id: string): Promise<{ site: "grain" | "workshop" | "gateway" }> {
  const { data: seed, error } = await supabaseAdmin
    .from("seeds")
    .select("id, x, y, realm")
    .eq("id", id)
    .maybeSingle();
  if (error || !seed) throw new Error("Missing village");
  const { inRealm } = await import("@/game/time");
  const { townCharacter } = await import("@/game/character");
  // realm isolation (time.ts inRealm): one synchronous piece under the village's map. The character cache is keyed by
  // position only; it is forgotten whenever the map state switches (character.ts), so no map reads another map's terrain
  const site = inRealm(seed.realm as Realm, () => townCharacter({ x: seed.x, y: seed.y }).main);
  const { error: we } = await supabaseAdmin
    .from("village_sites")
    .upsert({ seed_id: id, way: site }, { onConflict: "seed_id", ignoreDuplicates: true });
  if (we) throw new Error("Site certificate failed");
  // an existing row is final: report what is stored, not what was just computed
  const { data: row, error: re } = await supabaseAdmin
    .from("village_sites")
    .select("way")
    .eq("seed_id", id)
    .single();
  if (re || !row) throw new Error("Site certificate failed");
  return { site: row.way as "grain" | "workshop" | "gateway" };
}
