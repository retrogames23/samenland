import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { economyWorldAt } from "@/game/economy-world";
import type { SitzError } from "@/game/rittersitz";
import type { SitzRow } from "@/game/sitz-ebene";
import { foundingWorldSig, latestInput } from "./founding-sig";
import { fetchPaged, loadEconomyInput, PAGE } from "./treasury.server";

/** `row`: der gebaute Sitz; bei „placed“ der schon vorhandene (Wiederholung nach verlorener Antwort). */
export type SitzResult =
  { ok: true; row: SitzRow } | { ok: false; error: SitzError | "denied"; row?: SitzRow };

/** Alle Sitze einer Karte. Fehlt die Tabelle (Migration 0232 nicht eingespielt), gibt es keine. */
export async function sitzeDerKarte(realm: string): Promise<SitzRow[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabaseAdmin as any;
  const out: SitzRow[] = [];
  for (;;) {
    let q = db.from("ritter_sitze").select("seed_id,x,y,created_at").eq("realm", realm);
    if (out.length) q = q.gt("seed_id", out[out.length - 1]!.seed_id);
    const { data, error } = await q.order("seed_id").limit(PAGE);
    if (error?.code === "42P01" || error?.code === "PGRST205") return [];
    if (error || !data) throw new Error("Rittersitze unreadable");
    out.push(...data);
    if (data.length < PAGE) return out;
  }
}

/** So oft liest und prüft der Server neu, wenn sich die Umgebung zwischen Prüfung und Buchung geändert hat. */
export const SITZ_TRIES = 4;
/** Serialisierung, Verklemmung, Zeitlimit der Kartensperre: nichts gebucht, neuer Versuch lohnt. */
const AGAIN = new Set(["40001", "40P01", "55P03"]);

/**
 * Der Client nennt nur Dorf und Kachel. Erst die billige Frage nach dem Baurecht, dann die Karte: Den Platz beurteilt
 * dieselbe Funktion wie in der Vorschau, auf dem Weltbild und mit der Uhr des Servers.
 *
 * Prüfung und Buchung gehören zusammen: sitz_bauen bekommt die Unterschrift der geprüften Welt (foundingWorldSig, dieselbe wie bei
 * Gründungen) und rechnet sie unter der ausschließlichen Kartensperre nach. Jeder Kauf, jede Umsetzung, Straße, Gründung und jeder
 * Gemeindebau seit dem Lesen ergibt „stale“; dann wird neu gelesen und neu geprüft. Pflanzungen und andere Burgen prüft die Funktion selbst.
 */
export async function buildSitz(
  user: string,
  seed: string,
  x: number,
  y: number,
): Promise<SitzResult> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabaseAdmin as any;
  const { data: own, error: oe } = await db
    .from("seeds")
    .select("id, realm")
    .eq("id", seed)
    .eq("user_id", user)
    .maybeSingle();
  if (oe) throw new Error("Village unreadable");
  if (!own) return { ok: false, error: "denied" };
  const { data: story, error: se } = await db
    .from("story_state")
    .select("done_at")
    .eq("seed_id", seed)
    .eq("story", "ritter")
    .maybeSingle();
  if (se) throw new Error("Story unreadable");
  if (!story?.done_at) return { ok: false, error: "denied" };

  const realm = own.realm as string;
  for (let i = 0; i < SITZ_TRIES; i++) {
    const r = await versuch(realm, user, seed, x, y);
    if (r) return r;
  }
  throw new Error("Rittersitz: map kept changing");
}

/** Ein Durchgang lesen, prüfen, buchen; null = die Welt hat sich dabei geändert, nichts ist gebucht. */
async function versuch(
  realm: string,
  user: string,
  seed: string,
  x: number,
  y: number,
): Promise<SitzResult | null> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabaseAdmin as any;
  const sitze = await sitzeDerKarte(realm);
  const mine = sitze.find((r) => r.seed_id === seed);
  if (mine) return { ok: false, error: "placed", row: mine };
  const input = { ...(await loadEconomyInput(realm, { moves: true })), sitze };
  const ids = input.seeds.map((s) => s.id);
  type Tree = { id: string; x: number; y: number };
  const planted = await fetchPaged<Tree>("Plantings", (c) => {
    let q = db.from("plantings").select("id,x,y").in("seed_id", ids);
    if (c) q = q.gt("id", c.id);
    return q.order("id").limit(PAGE);
  });
  const { inRealm, asRealm } = await import("@/game/time");
  const { canPlaceSitz } = await import("@/game/rittersitz");
  const now = Math.max(Date.now(), latestInput(input));
  const judged = inRealm(asRealm(realm), () => {
    const seeds = economyWorldAt(input, now);
    const s = seeds.find((v) => v.id === seed);
    return s ? { error: canPlaceSitz(x, y, s, seeds, now, planted, sitze) } : null;
  });
  if (!judged) throw new Error("Missing village");
  if (judged.error) return { ok: false, error: judged.error };
  const { data, error } = await db.rpc("sitz_bauen", {
    _user: user,
    _seed: seed,
    _x: x,
    _y: y,
    _sig: await foundingWorldSig(input, x, y),
    _at: new Date(now).toISOString(),
  });
  if (error && AGAIN.has(error.code)) return null;
  if (error || !data) throw new Error("Rittersitz not stored");
  if (data.code === "stale") return null;
  if (data.code === "ok") return { ok: true, row: data.row };
  return { ok: false, error: data.code, ...(data.row ? { row: data.row } : {}) };
}
