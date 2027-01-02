/**
 * Platztausch (Beschluss Stephan 09./10.12.2026: kein Kauf kostet durch seine eigene Wirkung einen Haushalt; docs/hausplatz-kaeufe.md).
 * STAND: ein Lösungsvorschlag, zur unabhängigen Prüfung in PR #293 bereitgestellt. Keine freigegebene Produktregel; beschlossen ist nur die Grenze null.
 * Steht ein gekauftes oder umgesetztes Gebäude, ein Gemeindebau oder ein Zwillingsbau auf einem Feld, auf dem der Dorfplan später ein Wohnhaus gebaut
 * hätte, zieht dieser Hausplatz auf das nächste offene Feld am Weg um (Garten oder freies Land) und behält seine Stelle in der Baureihenfolge, seine
 * Hausart, seinen Zeitpunkt, die Größe seiner Familien und die Brände und Hochwasser seines ersten Platzes. Fehlt ein Feld mit Weg, nimmt er eines in
 * Reichweite, das seinen Weg später bekommt; gibt es auch das nicht, wohnen seine Familien beim Nachbarn, bis das Haus steht. Kein stehendes Haus bewegt sich, und das Dorf bekommt nie mehr Wohnungen als ohne das Gebäude.
 * Der gemeinsame Zwillingsbau weicht einem stehenden Haus aus und braucht vor der ersten Zahlung einen vergebenen Platz (Produktentscheidungen
 * Stephan, 31.12.2026): zwillingsplatz.ts, derselbe Schalter. Die Migration dazu (docs/sql/zwillingsbau) muss VOR dem Stichtag eingespielt sein und
 * denselben Zeitpunkt nennen (twin_site_since).
 * Er gilt nur für Plätze, die ab dem Stichtag belegt werden; frühere bleiben, wie sie sind (world.ts planTausch).
 * Kein eigener Zeitpunkt (Entscheidung Stephan 01.01.2027): Er gilt genau ab dem gemeinsamen Start der Nahrungskopplung, damit der alte
 * Wachstumsbonus des Zwillingsbaus nie neben der Kopplung läuft (versorgung/kopplungsstart.ts).
 * NICHT GESETZT: Stichtag, Merge und Veröffentlichung brauchen je Stephans Freigabe. Ohne Karte gilt nichts.
 * Das Tor für alte Tabs (client-protocol.ts) entsteht mit dem gemeinsamen Zeitpunkt von selbst.
 */
import { KOPPLUNGSSTART, kopplungsstart } from "./versorgung/kopplungsstart";

export const PLATZTAUSCH_SINCE: number | null = KOPPLUNGSSTART;
/** Nur für Tests und Messungen: Zeitpunkt je Karte. Danach clearPlanCaches (world.ts) aufrufen. */
export const PLATZTAUSCH_TEST: Record<string, number> = {};
export const platztauschSince = (realm: string | null | undefined): number | null => (realm ? (PLATZTAUSCH_TEST[realm] ?? kopplungsstart()) : null);
