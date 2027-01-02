/**
 * Paket B – Mindestversion der Clients vor der echten Umschaltung (Voraussetzung für Paket C).
 *
 * Clients from before Paket B cannot tell "wedding settlement pending" from a lack of money — most clearly the
 * Gemeinschaftswerk, which shows "zu wenig Geld" for every refusal (main c8dcba4, Game.tsx payWork). The server can not
 * change an old client's texts, but it can stop it from working: every money action of an old client first calls one
 * of three server functions (settleTreasury via prepareSpend/refreshTreasury, decideEncounter, callNothilfe), and all
 * three go through useServerFn, which follows a thrown redirect. From CLIENT_GATE_LEAD before the wedding switch of
 * the realm, these functions answer a caller without CLIENT_PROTOCOL with a redirect that reloads the document — the
 * old tab loads the current client before any pending answer can exist (pending exists only from the switch on).
 * Current clients send `client: CLIENT_PROTOCOL` with these calls. While the switch is the placeholder 2100-01-04,
 * the gate never fires.
 */
import { GELDPAKET_SINCE } from "@/game/geldpaket";
import { weddingSwitchSince } from "@/game/weddings";
import { PLAN_DEMAND_SINCE } from "@/game/world";
import { FT2_1_SINCE } from "@/game/ft2-1";
import { FT2_4_SINCE } from "@/game/ft2-4";
import { FT2_3_FIRST } from "@/game/ft2-3";
import { DORFFRAGEN_SINCE } from "@/game/dorffragen";
import { FT2_5_SINCE } from "@/game/ft2-5";
import { MEISTER_SINCE } from "@/game/meister";
import { OEFFENTLICH_AB } from "@/game/versorgung/kopplung";
import { KOPPLUNGSSTART } from "@/game/versorgung/kopplungsstart";

/** 2 = understands "wedding settlement pending" (Paket B). Raise together with a server change old clients cannot handle. */
export const CLIENT_PROTOCOL = 2;
/** The gate opens this long before the realm's wedding switch (Paket C must deploy at least this early). */
export const CLIENT_GATE_LEAD = 7 * 864e5;
/** True when the caller must reload before it may continue. */
export const clientOutdated = (client: number | undefined, realm: string | null | undefined, now: number): boolean =>
  (client ?? 0) < CLIENT_PROTOCOL && now >= weddingSwitchSince(realm) - CLIENT_GATE_LEAD;
/** The redirect the server functions throw for an outdated caller: a full document load of the game. */
export const RELOAD_TARGET = { to: "/", reloadDocument: true } as const;

/**
 * Release FT1 + AP3 (18.12.2026): a tab opened before the release carries code without the switch date – after the
 * instant it would go on drawing and counting the village by the old rule while the server assesses by the new one.
 * Clients of the release send `rel: CLIENT_RELEASE` with the treasury sync (every minute in a visible tab, and before
 * every spend); from PLAN_DEMAND_SINCE on a caller without it gets the reloading redirect. Deliberately separate from
 * CLIENT_PROTOCOL, which the database mirrors (client_protocol_min) – this gate needs no migration. While the switch is
 * the placeholder it never fires. Not covered: a tab without an own village (it makes no sync) and a hidden tab until
 * it is shown again – both only display, neither books anything.
 */
/**
 * One gate per release that brings a switch of its own: from that release's instant every caller below its number gets
 * the reloading redirect. Append a row for a new release, never edit or reorder an earlier one; a release whose instant is
 * not set (null) never reloads anybody.
 *   1  FT1 + AP3 (V2)      from PLAN_DEMAND_SINCE
 *   2  FT2-1               from FT2_1_SINCE (its own constant, not tied to the AP3 instant — Stephan 20.12.2026)
 *   3  FT2-4 + FT5b-0      from FT2_4_SINCE (null until its activation migration; the purchase text of Speicher 3)
 *   4  FT2-3               from FT2_3_FIRST (the first map midnight of its day, Asia; the new code knows every map's own)
 *   5  FT4 E1              from OEFFENTLICH_AB (public maps coupled to the food supply; an older tab would not read the admissions)
 *   6  Geldpaket           from GELDPAKET_SINCE (same instant as row 5, but its own release: tabs of release 5 lack the rules)
 *   7  Dorffragen          from DORFFRAGEN_SINCE
 *   8  P2-B10 Meister      from MEISTER_SINCE (2027-01-19): old tabs would show 800 Mark and be charged 2,400
 *   9  FT2-5               from FT2_5_SINCE; the row exists only once the instant is set: a build without it must go on calling itself
 *                           release 8, otherwise its tabs would never reload when the date comes
 *   9  common instant      from KOPPLUNGSSTART (food coupling, substitute effects, levies, twin building); likewise only once it is set. FT2-5 and this
 *                           row both wait for a date: the first to get one is 9, the second must then be renumbered to 10 (R10 fails until it is)
 * The current client sends the highest number, so it is never outdated (no reload loop).
 */
export const RELEASE_GATES: readonly (readonly [release: number, since: number | null])[] = [
  [1, PLAN_DEMAND_SINCE],
  [2, FT2_1_SINCE],
  [3, FT2_4_SINCE],
  [4, FT2_3_FIRST],
  [5, OEFFENTLICH_AB],
  [6, GELDPAKET_SINCE],
  [7, DORFFRAGEN_SINCE],
  ...(MEISTER_SINCE === null ? [] : [[8, MEISTER_SINCE] as const]),
  ...(FT2_5_SINCE === null ? [] : [[9, FT2_5_SINCE] as const]),
  ...(KOPPLUNGSSTART === null ? [] : [[9, KOPPLUNGSSTART] as const]),
];
export const CLIENT_RELEASE = RELEASE_GATES[RELEASE_GATES.length - 1]![0];
export const releaseOutdated = (rel: number | undefined, now: number): boolean =>
  RELEASE_GATES.some(([release, since]) => since != null && (rel ?? 0) < release && now >= since);
