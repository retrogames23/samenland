import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { economyWorldAt } from "@/game/economy-world";
import type { Seed } from "@/game/world";
import { loadEconomyInput } from "./treasury.server";
import { foundingWorldSig, latestInput } from "./founding-sig";

/**
 * AP3-14 (R2, L1): Gründungszertifikat. Die Gründung selbst bleibt ein Insert des Spielers in public.seeds; die Datenbank
 * (Entwurf docs/sql/l1-gruendung, Trigger seeds_founding_cert) lässt ihn nur mit einem gültigen Zertifikat dieses Servers zu.
 *
 * Der Server liest die ganze Karte mit Dienstrechten (Dörfer, Käufe mit Lage, Umsetzungen, Gemeindebau-Plätze, Straßen) und
 * prüft den Platz mit derselben TypeScript-Regel wie die Spielwelt (founding-check.ts checkFounding: canPlant, dann L1 an
 * der AP3-Bauplatztafel). Nur ein zulässiger Platz bekommt ein Zertifikat. Es ist gebunden an Spieler, Karte, x/y und die
 * vom Server vergebene Dorf-Id (die Mittellinie entscheidet Gleichstände nach der Id: tieWins) und gilt FOUNDING_CERT_SECONDS.
 *
 * AP3-15 (A): Das Zertifikat trägt die Unterschrift des L1-Weltzustands (founding-sig.ts foundingWorldSig): die Dörfer im
 * Fenster von 300 Feldern je Achse UND jede Eingabezeile dieser Dörfer, aus der die Prüfung gerechnet hat (Käufe mit und
 * ohne Lage, Umsetzungen, Gemeindebauten, Straßen, Straßenarchiv, Zwillingsbeschlüsse und -werke, Segen, Satzungen,
 * Begegnungen, Nothilfe). Sie wird aus genau den gelesenen Zeilen gebildet. Der Trigger rechnet sie unter der Kartensperre
 * nach; jede seither festgeschriebene Änderung im Fenster ergibt 'founding stale'. Schreibende Transaktionen auf diesen
 * Tabellen halten bis zu ihrem Ende eine geteilte Kartensperre (founding_world_touch); eine Gründung wartet daher, bis
 * jede laufende Änderung festgeschrieben ist, und sieht sie dann. Geprüft wird zum Zeitpunkt `at`; der Trigger setzt die
 * Gründungszeit des neuen Dorfs genau darauf (issued_at), sodass die geprüfte und die gegründete Welt dieselbe sind.
 */
export const FOUNDING_CERT_SECONDS = 120;
/** PostgREST / PostgreSQL: Tabelle nicht vorhanden (Datenbank vor der L1-Migration). */
const NO_TABLE = new Set(["42P01", "PGRST205"]);

export type FoundingCertAnswer = { ok: true; id: string } | { ok: false; error: string };

export async function certifyFounding(realm: string, userId: string, x: number, y: number): Promise<FoundingCertAnswer> {
  const input = await loadEconomyInput(realm, { moves: true });
  const { inRealm, asRealm } = await import("@/game/time");
  const { checkFounding } = await import("@/game/founding-check");
  // nie vor der jüngsten gelesenen Zeile: jede gelesene Zeile gehört zur geprüften Welt (Uhrenabweichung DB ↔ Server)
  const now = Math.max(Date.now(), latestInput(input)), id = crypto.randomUUID();
  const cand: Seed = { id, name: "", owner: "", x, y, hue: 0, realm, user_id: userId, created_at: new Date(now).toISOString(), bought: [], blessed: [], decisions: [], roads: [], votes: [], works: [], aid: [], civicRoads: [] } as Seed;
  const { releasePlanCaches } = await import("@/game/world");
  const verdict = inRealm(asRealm(realm), () => {
    const seeds = economyWorldAt(input, now);
    // AP3-17: the plan tables of this check are of no use to the next request – freed at once (memory of the isolate)
    let v: ReturnType<typeof checkFounding>;
    try { v = checkFounding(cand, seeds, now); } finally { releasePlanCaches(); }
    if (v.ok) return { ok: true as const };
    if (!v.error.startsWith("land:")) return { ok: false as const, error: v.error };
    const who = v.error.slice(5);
    return { ok: false as const, error: `land:${who === id ? "" : seeds.find((s) => s.id === who)?.name ?? ""}` };
  });
  if (!verdict.ok) return verdict;
  const sig = await foundingWorldSig(input, x, y);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabaseAdmin as any;
  const { error } = await db.from("founding_certs").upsert({ user_id: userId, realm, seed_id: id, x, y, sig, issued_at: new Date(now).toISOString() }, { onConflict: "user_id,realm" });
  // vor der Migration (Tabelle fehlt) gibt es nichts einzulösen: der Platz ist geprüft, der Insert läuft wie bisher
  if (error && !NO_TABLE.has(error.code)) throw new Error("Founding certificate failed");
  return { ok: true, id };
}
