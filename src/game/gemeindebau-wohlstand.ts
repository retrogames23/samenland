/**
 * Spital und Waage heben den Wohlstand (Produktentscheidung Stephan 27.12.2026, docs/gemeindebau-wohlstand.md): je fertig gebauter
 * Baustufe GEMEINDEBAU_WOHLSTAND Punkte, zusätzlich zu den Bürgerwerken und ihrer Obergrenze (prosperity.ts), wie die Universität.
 * Es zählt der Fertigstellungsbeleg (`spitalN`, `waageN`), nie eine Rate, nie eine Stiftung. Alle übrigen Wirkungen bleiben.
 *
 * Schalter: ein Zeitpunkt für alle Karten, nur im Code (die Bewohnersteuer rechnet allein der Server in TypeScript; keine
 * Datenbankfunktion kennt diesen Wohlstand, also keine Migration). `null` schaltet nie. NOCH NICHT GESETZT: Stichtag und
 * Veröffentlichung brauchen Stephans Freigabe. Mit dem Stichtag gehört ein eigenes Tor in client-protocol.ts RELEASE_GATES (Test).
 * Geprüft wird gegen den Zeitpunkt der Rechnung: gebuchte Steuertage vor dem Stichtag bleiben, wie sie sind.
 */
export const GEMEINDEBAU_SINCE: number | null = null;
/** Nur für Tests und Simulation: abweichender Zeitpunkt je Karte. Die Produktion trägt hier nichts ein. */
export const GEMEINDEBAU_TEST: Record<string, number> = {};
/** Wohlstandspunkte je fertiger Baustufe. */
export const GEMEINDEBAU_WOHLSTAND = 2;
/** Die fünf Stufen (civic.ts CIVIC_STAGES; hier eigenständig, damit prosperity.ts keinen Importkreis bekommt – ein Test hält sie gleich). */
export const GEMEINDEBAU_STUFEN = ["spital1", "spital2", "spital3", "waage1", "waage2"] as const;

/** Gilt die Regel auf der Karte zum Zeitpunkt `at`? Ohne Karte oder ohne Stichtag nie. */
export const gemeindebauActive = (realm: string | null | undefined, at: number): boolean => {
  const t = realm ? (GEMEINDEBAU_TEST[realm] ?? GEMEINDEBAU_SINCE) : null;
  return t !== null && at >= t;
};
/** Wohlstandspunkte aus fertigen Gemeindebauten; `own` = die bis `at` gekauften oder fertigen Einträge des Dorfs. */
export const gemeindebauWohlstand = (realm: string | null | undefined, at: number, own: ReadonlySet<string>): number =>
  gemeindebauActive(realm, at) ? GEMEINDEBAU_WOHLSTAND * GEMEINDEBAU_STUFEN.filter((k) => own.has(k)).length : 0;
