/**
 * Platztausch (Beschluss Stephan 09./10.12.2026: kein Kauf kostet durch seine eigene Wirkung einen Haushalt; Freigabe der Umsetzung 31.12.2026;
 * docs/hausplatz-kaeufe.md). Steht ein gekauftes oder umgesetztes Gebäude, ein Gemeindebau oder ein Zwillingsbau auf einem Feld, auf dem der Dorfplan
 * später ein Wohnhaus gebaut hätte, zieht dieser Hausplatz auf das nächste offene Feld am Weg um (Garten oder freies Land) und behält seine Stelle in der
 * Baureihenfolge, seine Hausart und seinen Zeitpunkt. Kein stehendes Haus bewegt sich, und das Dorf bekommt nie mehr Wohnungen als ohne das Gebäude.
 * Er gilt nur für Plätze, die ab dem Stichtag belegt werden; frühere bleiben, wie sie sind (world.ts planTausch).
 * NICHT GESETZT: Stichtag, Merge und Veröffentlichung brauchen je Stephans Freigabe. Ohne Karte gilt nichts.
 * Mit dem Stichtag braucht es ein eigenes Tor in client-protocol.ts, sonst zeigen alte Tabs andere Häuser als der Server.
 */
export const PLATZTAUSCH_SINCE: number | null = null;
/** Nur für Tests und Messungen: Zeitpunkt je Karte. Danach clearPlanCaches (world.ts) aufrufen. */
export const PLATZTAUSCH_TEST: Record<string, number> = {};
export const platztauschSince = (realm: string | null | undefined): number | null => (realm ? (PLATZTAUSCH_TEST[realm] ?? PLATZTAUSCH_SINCE) : null);
