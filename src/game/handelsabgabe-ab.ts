/** Switch of the trade levy (handelsabgabe.ts). A leaf module, because the growth rules in world.ts read it too. */
import { KOPPLUNGSSTART, kopplungsstart } from "./versorgung/kopplungsstart";
/** The common instant of the food coupling, the same on every map; null = off. Never an instant of its own. */
export const HANDELSABGABE_SINCE: number | null = KOPPLUNGSSTART;
/** Only for tests and tools: an instant per map. Production never writes here. */
export const HANDELSABGABE_TEST: Record<string, number> = {};
export const handelsabgabeSince = (realm: string | null | undefined): number | null => (realm ? (HANDELSABGABE_TEST[realm] ?? kopplungsstart()) : null);
export const handelsabgabeActive = (realm: string | null | undefined, at: number): boolean => { const t = handelsabgabeSince(realm); return t !== null && at >= t; };
