import type { Seed } from "./world";
import { stepsDone, PLAN_DEMAND_SINCE, PLAN_DEMAND_OFF } from "./world";

/**
 * Wirtschaftsumbau Fast Track, Paket FT1 – echte Versorgungswirkung bezahlter Stufen (Beschlüsse P2-B08 und P2-B09).
 *
 * Bisher wirken Backhaus 2/3 und Erntedankhalle 2 nur in der alten Vorratskammer (goods.ts larderOf): weniger Getreide je
 * Mahlzeit bzw. weniger Winterhunger. Das ist keine Spielwirkung auf Haushalte, Wachstum oder Steuer. Ab dem Schalter
 * zählen sie zusätzlich in der Tragfähigkeit (households.ts capacityAt, Nahrungsteil) als Bruchteil eines
 * Versorgungsbaus – wie der Marktbrunnen 3 (FOUNTAIN_FOOD) und der Klostergarten (ORANGERY_FOOD):
 *   - Backhaus Stufe 2 (gekauft): +1/16 Versorgungsbau        (P2-B08)
 *   - Backhaus Stufe 3 (gekauft): weitere +1/8 Versorgungsbau  (P2-B08) – zusammen 3/16; additiv je Stufe, von Stephan
 *     am 18.12.2026 bestätigt (entschieden, keine Lesart mehr)
 *   - Erntedankhalle, Abschnitt 2 fertig gebaut: +1/4 Versorgungsbau (P2-B09) – nur fertig, nie schon bei Zahlung
 * Die Werte erhöhen nur die Tragfähigkeit; sie nehmen nie etwas weg (P1). Die alte Vorratskammer bleibt unverändert, bis
 * Paket C sie abschaltet.
 *
 * Schalter: Die Wirkung gilt ab ft1Since(realm), geprüft gegen den Zeitpunkt der Rechnung (`now`), nie gegen das Kaufdatum –
 * ein vor dem Schalter gekaufter Ausbau wirkt ab dem Schalter mit. Vor dem Schalter rechnet alles byte-gleich wie bisher.
 * Gemeinsamer Zeitpunkt (Release FT1 + AP3, Entscheidung Stephan 18.12.2026): FT1 gilt auf jeder Karte ab demselben
 * Zeitpunkt wie die bedarfsabhängige Dorfplanung – world.ts PLAN_DEMAND_SINCE, EINE Zeile für beide. Solange der Stichtag
 * deaktiviert ist (PLAN_DEMAND_OFF), ist auch FT1 aus. Ein Dorf ohne Karte (Testdaten, Simulation) schaltet nie.
 * Keine Datenbank: die Tragfähigkeit rechnet ausschließlich TypeScript (Client und vertrauenswürdiger Server).
 */
export const FT1_OFF = PLAN_DEMAND_OFF;
/** Nur für Tests: abweichender Zeitpunkt je Karte. Die Produktion trägt hier nichts ein – der Zeitpunkt ist PLAN_DEMAND_SINCE. */
export const FT1_SINCE: Record<string, number> = {};
export const ft1Since = (realm: string | null | undefined) => (realm ? FT1_SINCE[realm] ?? PLAN_DEMAND_SINCE : FT1_OFF);
export const ft1Active = (realm: string | null | undefined, at: number) => at >= ft1Since(realm);

/** P2-B08: zusätzlicher Bruchteil eines Versorgungsbaus je gekaufter Backhaus-Ausbaustufe (je Stufe, additiv). */
export const BACKHAUS_STEP_FOOD = { backhaus2: 1 / 16, backhaus3: 1 / 8 } as const;
/** P2-B09: die fertige Erntedankhalle (Abschnitt 2) als Viertel eines Versorgungsbaus. */
export const HARVEST2_FOOD = 0.25;

/** Zusätzliche Versorgungsbau-Einheiten aus FT1 zum Zeitpunkt `now` (0 vor dem Schalter). `own`: bis `now` gekaufte Posten. */
export function ft1FoodUnits(s: Seed, own: ReadonlySet<string>, now: number): number {
  if (!ft1Active(s.realm, now)) return 0;
  let u = 0;
  if (own.has("backhaus")) for (const [k, v] of Object.entries(BACKHAUS_STEP_FOOD)) if (own.has(k)) u += v;
  if (own.has("harvest2") && stepsDone(s, "harvest", now) >= 2) u += HARVEST2_FOOD;
  return u;
}
