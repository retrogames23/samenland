/**
 * Dom, Universität, Börse und Klostergarten ab Kleinstadt statt ab Handelsstadt (Beschluss B, Stephan 02.01.2027; docs/grossbauten-kleinstadt.md).
 * Abgeschaltet: gilt ab dem gemeinsamen Zeitpunkt der Nahrungskopplung (KOPPLUNGSSTART), nie mit einem eigenen. Datenbank: grossbau_since und
 * grossbau_rang in docs/sql/grossbauten-kleinstadt (eine Vorlage außerhalb des Journals). Preis, Stufen, Material und Wirkung bleiben.
 */
import { handelsabgabeActive, handelsabgabeSince } from "./handelsabgabe-ab";
export const GROSSBAUTEN = ["cathedral", "university", "exchange", "orangery"] as const;
export const GROSSBAU_RANG = 3;
export const grossbauSince = handelsabgabeSince;
export const grossbauActive = handelsabgabeActive;
/** Rang für die erste Stufe eines Monuments zu `at`; `rang` ist der bisherige (economy.ts MONUMENTS). */
export const grossbauRang = (key: string, rang: number, realm: string | null | undefined, at: number): number =>
  (GROSSBAUTEN as readonly string[]).includes(key) && grossbauActive(realm, at) ? Math.min(rang, GROSSBAU_RANG) : rang;
