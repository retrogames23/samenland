import { geldpaketActive } from "./geldpaket";

/**
 * Spital und Waage heben den Wohlstand (Produktentscheidung Stephan 27.12.2026, docs/gemeindebau-wohlstand.md): je fertig gebauter
 * Baustufe GEMEINDEBAU_WOHLSTAND Punkte, zusätzlich zu den Bürgerwerken und ihrer Obergrenze (prosperity.ts), wie die Universität.
 * Es zählt der Fertigstellungsbeleg (`spitalN`, `waageN`), nie eine Rate, nie eine Stiftung. Alle übrigen Wirkungen bleiben.
 *
 * Schalter: der gemeinsame Zeitpunkt des Geldpakets (geldpaket.ts), nur im Code: Die Bewohnersteuer rechnet allein der Server in TypeScript.
 */
/** Wohlstandspunkte je fertiger Baustufe. */
export const GEMEINDEBAU_WOHLSTAND = 2;
/** Die fünf Stufen (civic.ts CIVIC_STAGES; hier eigenständig, damit prosperity.ts keinen Importkreis bekommt – ein Test hält sie gleich). */
export const GEMEINDEBAU_STUFEN = ["spital1", "spital2", "spital3", "waage1", "waage2"] as const;

/** Wohlstandspunkte aus fertigen Gemeindebauten; `own` = die bis `at` gekauften oder fertigen Einträge des Dorfs. */
export const gemeindebauWohlstand = (realm: string | null | undefined, at: number, own: ReadonlySet<string>): number =>
  geldpaketActive(realm, at) ? GEMEINDEBAU_WOHLSTAND * GEMEINDEBAU_STUFEN.filter((k) => own.has(k)).length : 0;
