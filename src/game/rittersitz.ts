/**
 * Der Rittersitz: die kleine Burg nach Aufgabe 24 der Rittergeschichte (Freigabe Stephan 29.12.2026, docs/rittersitz.md).
 * 2 × 2 Kacheln, kostenlos, einmal je Dorf, für alle sichtbar und ohne jeden Vorteil.
 *
 * Er ist eine eigene Bildebene wie Fürstenhof und Mark und steht NICHT in Seed, specialSites oder structureAt. Haushalte,
 * Bauplan, Steuer, Versorgung und Rang lesen ihn deshalb nie. Gespeichert ist nur die vordere Kachel (DB ritter_sitze).
 */
import { nearWonder } from "./civic-site";
import { inCourt } from "./court";
import { L1_AGE } from "./founding-check";
import { inMark } from "./mark-field";
import { sitzTiles, type SitzRow } from "./sitz-ebene";
import {
  buildable,
  FOOT2_RING_BACK,
  inSettlementPlan,
  MAP,
  onRoadCourse,
  PLAN_NEAR,
  pondTiles,
  specialSites,
  structureAt,
  terrain,
  type Seed,
} from "./world";
import { zwillingsbauAuf } from "./zwillingsplatz";

/** Kennung in der Platzvorschau des Spiels; kein Kaufartikel und keine Kartenart. */
export const SITZ = "rittersitz";
/** So weit vom eigenen Dorfplatz darf jede seiner vier Kacheln liegen (DB sitz_bauen: 29). */
export const SITZ_REACH = 29;
/**
 * So viel Abstand hält jede Kachel zu jedem Dorfplatz (DB sitz_bauen: 11). Ein Kaufbau ohne gewählten Platz sucht sich selbst einen
 * bis 9 Kacheln vom Dorfplatz (specialSites), ein 2×2-Bau reicht noch eine nach hinten: Er trifft die Burg also nie. Steingrube und
 * Karpfenteich reichen weiter; sie lassen die Burgkacheln aus (Seed.burgen, mitBurgen). Für später
 * gegründete Dörfer folgt dasselbe aus MIN_SEED_DISTANCE − SITZ_REACH.
 */
export const SITZ_CORE = 11;
export const SITZ_ERRORS = ["far", "ground", "taken", "road", "plan", "placed"] as const;
export type SitzError = (typeof SITZ_ERRORS)[number];
const OPEN: ReadonlySet<string> = new Set(["field", "pasture", "garden"]);

/**
 * Darf dieses Dorf seinen Sitz hier bauen? null = ja. Dieselbe Funktion im Browser (Vorschau) und auf dem Server.
 *
 * „plan“: Die Kachel gehört zur geplanten Siedlungsfläche dieses oder eines anderen Dorfs (inSettlementPlan bis L1_AGE);
 * dort könnte einmal ein Haus oder ein Weg liegen. Das gilt auch für die fünf Kacheln dahinter, die das Bild teils verdeckt.
 */
export function canPlaceSitz(
  x: number,
  y: number,
  s: Seed,
  seeds: Seed[],
  now: number,
  planted: readonly { x: number; y: number }[] | ReadonlyMap<string, unknown>,
  sitze: readonly SitzRow[],
): SitzError | null {
  if (sitze.some((r) => r.seed_id === s.id)) return "placed";
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 2 || y < 2 || x >= MAP || y >= MAP)
    return "ground";
  const tree = (a: number, b: number) =>
    planted instanceof Map
      ? planted.has(`${a},${b}`)
      : (planted as readonly { x: number; y: number }[]).some((p) => p.x === a && p.y === b);
  const own = sitzTiles(x, y);
  if (own.some(([a, b]) => Math.hypot(a - s.x, b - s.y) > SITZ_REACH)) return "far";
  const teiche = pondTiles(seeds);
  for (const [a, b] of own) {
    if (!buildable(terrain(a, b)) || inMark(a, b) || inCourt(a, b)) return "ground";
    if (nearWonder(a, b) || tree(a, b) || teiche.has(b * MAP + a)) return "taken";
  }
  if (sitze.some((r) => Math.abs(r.x - x) < 3 && Math.abs(r.y - y) < 3)) return "taken";
  const all = [...own, ...FOOT2_RING_BACK.map(([i, j]) => [x + i, y + j] as const)];
  for (const [a, b] of all) {
    if (onRoadCourse(a, b, seeds, now)) return "road";
    const st = structureAt(a, b, seeds, now);
    if ((st && !OPEN.has(st.kind)) || zwillingsbauAuf(b * MAP + a, seeds, now)) return "taken";
  }
  for (const v of seeds) {
    if (Math.abs(v.x - x) > PLAN_NEAR || Math.abs(v.y - y) > PLAN_NEAR) continue;
    if (v.bought?.length || v.civic?.length) {
      const sites = specialSites(v);
      if (all.some(([a, b]) => sites.has(b * MAP + a))) return "taken";
    }
    if (own.some(([a, b]) => Math.hypot(a - v.x, b - v.y) < SITZ_CORE)) return "plan";
    if (all.some(([a, b]) => inSettlementPlan(a, b, v, L1_AGE))) return "plan";
  }
  return null;
}
