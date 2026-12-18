import type { EconomyWorld } from "@/game/economy-world";

/** AP3-14 (L1): Kantenlänge des Nachbarschaftsfensters der Gründungsunterschrift (je Achse, Felder) = 2 × PLAN_NEAR. */
export const FOUNDING_SIG_BOX = 300;

/**
 * AP3-15 (A): Unterschrift des für L1 maßgeblichen Weltzustands um einen Gründungsplatz.
 *
 * Fenster: alle Dörfer der Karte, deren Mittelpunkt höchstens FOUNDING_SIG_BOX Felder je Achse vom Platz entfernt liegt.
 * Die L1-Prüfung rechnet die Bauplatztafel jedes Dorfs im Umkreis PLAN_NEAR (150) des Platzes, und diese Tafel liest die
 * Dörfer im Umkreis PLAN_NEAR um jenes Dorf – zusammen höchstens 300 Felder je Achse.
 *
 * Unterschrieben wird jede Zeile der Eingabetabellen, die economyWorldAt für diese Dörfer liest, also alles, woraus
 * villagePlan und buildPotential ihren Stand gewinnen (Käufe mit und ohne Lage, Umsetzungen, Gemeindebauten, Straßen und
 * Straßenarchiv, Zwillingsbeschlüsse und -werke, Segen, Satzungen, Begegnungen, Nothilfe). Eine Zeile gehört dazu, wenn
 * eines ihrer Dörfer im Fenster liegt. Eine Zeile ergibt eine Textzeile:
 *   s:<seed id>                                     Dorf im Fenster (Lage, Gründung, Besitzer sind seit 0195 unveränderlich)
 *   p:/m:/c:/e:/b:<id>                              purchases, building_moves, charters, encounters, blessings (seed_id)
 *   r:<id>                                          first_roads (seed_id oder target_id im Fenster)
 *   v:/w:<id>                                       twin_votes, twin_works (seed_id oder partner_id im Fenster)
 *   g:<id>                                          gifts der Art 'aid' (to_seed im Fenster) – nur sie wirken (Seed.aid)
 *   k:<seed>|<chain>|<x>|<y>|<ms>|<stage>|<ms>|<ms> civic_sites mit allem, was economyWorldAt liest (Zeilen sind änderbar)
 *   a:<seed>|<done ms>|<ended ms>                   road_archive (änderbar nur durch Korrekturmigrationen)
 * Die Tabellen mit Wächter 0195 sind unveränderlich (Löschen nur mit dem Dorf: dann fehlt dessen s:-Zeile), dort genügt die
 * Id. Zeiten als ganze Millisekunden seit 1970 (SQL: floor(extract(epoch …) * 1000)). Die Zeilen werden bytweise sortiert
 * (SQL: COLLATE "C"), mit \n verbunden und mit SHA-256 unterschrieben. SQL-Gegenstück: founding_world_sig() im Entwurf
 * docs/sql/l1-gruendung. Gleiche Unterschrift ⇒ seit dem Lesen der Server-Eingaben hat sich im Fenster nichts geändert.
 */
export function foundingWorldLines(input: EconomyWorld, x: number, y: number): string[] {
  const box = new Set(input.seeds.filter((s) => Math.abs(s.x - x) <= FOUNDING_SIG_BOX && Math.abs(s.y - y) <= FOUNDING_SIG_BOX).map((s) => s.id.toLowerCase()));
  const inBox = (...ids: (string | null | undefined)[]) => ids.some((i) => i != null && box.has(i.toLowerCase()));
  const ms = (t: string | null | undefined) => (t == null ? "" : String(Date.parse(t)));
  const out: string[] = [];
  for (const id of box) out.push(`s:${id}`);
  type Row = { id: string | number; seed_id: string };
  const own = (tag: string, rows: readonly unknown[] | undefined) => { for (const r of (rows ?? []) as Row[]) if (inBox(r.seed_id)) out.push(`${tag}:${String(r.id).toLowerCase()}`); };
  own("p", input.purchases); own("m", input.moves); own("c", input.charters); own("e", input.encounters); own("b", input.blessings);
  for (const r of input.roads as unknown as (Row & { target_id: string })[]) if (inBox(r.seed_id, r.target_id)) out.push(`r:${String(r.id).toLowerCase()}`);
  for (const r of input.votes as unknown as (Row & { partner_id: string | null })[]) if (inBox(r.seed_id, r.partner_id)) out.push(`v:${String(r.id).toLowerCase()}`);
  for (const r of input.works as unknown as (Row & { partner_id: string | null })[]) if (inBox(r.seed_id, r.partner_id)) out.push(`w:${String(r.id).toLowerCase()}`);
  for (const g of input.gifts) if (g.kind === "aid" && inBox(g.to_seed)) out.push(`g:${String(g.id).toLowerCase()}`);
  for (const c of input.civic ?? []) if (inBox(c.seed_id))
    out.push(`k:${c.seed_id.toLowerCase()}|${c.chain}|${c.x}|${c.y}|${ms(c.created_at)}|${c.stage ?? ""}|${ms(c.build_from)}|${ms(c.build_until)}`);
  for (const a of input.roadArchive ?? []) if (inBox(a.seed_id)) out.push(`a:${a.seed_id.toLowerCase()}|${ms(a.done_at)}|${ms(a.ended_at)}`);
  // bytweise wie COLLATE "C" (alle Zeilen sind ASCII)
  return out.sort((p, q) => (p < q ? -1 : p > q ? 1 : 0));
}

export async function foundingWorldSig(input: EconomyWorld, x: number, y: number): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(foundingWorldLines(input, x, y).join("\n")));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Spätester Zeitpunkt aller gelesenen Eingaben (ms). Der Prüfzeitpunkt liegt nie davor: jede gelesene Zeile gehört
 *  dann zur geprüften Welt, auch wenn die Uhr der Datenbank der des Servers etwas voraus ist. */
export function latestInput(input: EconomyWorld): number {
  let t = -Infinity;
  const see = (rows: readonly { created_at?: string | null }[] | undefined) => { for (const r of rows ?? []) if (r.created_at) { const v = Date.parse(r.created_at); if (v > t) t = v; } };
  see(input.seeds as unknown as { created_at: string }[]); see(input.purchases); see(input.moves); see(input.charters); see(input.encounters); see(input.blessings);
  see(input.roads); see(input.votes); see(input.works); see(input.gifts); see(input.civic);
  for (const a of input.roadArchive ?? []) { const v = Date.parse(a.done_at); if (v > t) t = v; }
  return t;
}

/** AP3-14-Fassung (nur die Ids der Dörfer im Fenster); bleibt für die Tests der Fensterabgrenzung. */
export async function neighbourhoodSig(seeds: { id: string; x: number; y: number }[], x: number, y: number): Promise<string> {
  const ids = seeds.filter((s) => Math.abs(s.x - x) <= FOUNDING_SIG_BOX && Math.abs(s.y - y) <= FOUNDING_SIG_BOX).map((s) => s.id.toLowerCase()).sort();
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ids.join(",")));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
