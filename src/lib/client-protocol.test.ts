// Abschluss Paket B, Punkt 3 (alte Clients) und Punkt 1 (Ratsbuch, Serverseite).
//   K  a client from before Paket B is reloaded by the server before the switch can make anything pending; the gate
//      never fires while the switch is the placeholder; current clients always send their protocol.
//   R  acceptRatsbuch settles the weddings (with proof) before its money-relevant insert.
import { GELDPAKET_SINCE } from "@/game/geldpaket";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isRedirect, redirect } from "@tanstack/react-router";
import { CLIENT_GATE_LEAD, CLIENT_PROTOCOL, CLIENT_RELEASE, RELEASE_GATES, RELOAD_TARGET, clientOutdated, releaseOutdated } from "./client-protocol";
import { FT2_1_SINCE } from "@/game/ft2-1";
import { FT2_4_SINCE } from "@/game/ft2-4";
import { FT2_3_FIRST } from "@/game/ft2-3";
import { DORFFRAGEN_SINCE } from "@/game/dorffragen";
import { FT2_5_SINCE } from "@/game/ft2-5";
import { MEISTER_SINCE } from "@/game/meister";
import { OEFFENTLICH_AB } from "@/game/versorgung/kopplung";
import { KOPPLUNGSSTART } from "@/game/versorgung/kopplungsstart";
import { PLAN_DEMAND_SINCE } from "@/game/world";
import { weddingSwitchSince, WEDDING_SWITCH_SINCE } from "@/game/weddings";

const src = (p: string) => readFileSync(new globalThis.URL(`../${p}`, import.meta.url), "utf8");
const lib = (p: string) => readFileSync(new globalThis.URL(`../../node_modules/${p}`, import.meta.url), "utf8");

describe("Paket B – Mindestversion alter Clients vor der Umschaltung", () => {
  const T = weddingSwitchSince("europe");
  it("K1 the gate: old callers (no protocol, or below it) from CLIENT_GATE_LEAD before the switch on; current callers never", () => {
    expect(clientOutdated(undefined, "europe", T - CLIENT_GATE_LEAD - 1)).toBe(false);
    expect(clientOutdated(undefined, "europe", T - CLIENT_GATE_LEAD)).toBe(true);
    expect(clientOutdated(1, "europe", T + 1)).toBe(true);
    expect(clientOutdated(CLIENT_PROTOCOL, "europe", T + 365 * 864e5)).toBe(false);
    expect(clientOutdated(CLIENT_PROTOCOL, "lab", weddingSwitchSince("lab"))).toBe(false);
  });
  it("K1 today (switch on the placeholder 2100-01-04) the gate never fires, so nothing changes before Paket C", () => {
    expect(WEDDING_SWITCH_SINCE).toBe(Date.UTC(2100, 0, 4));
    expect(clientOutdated(undefined, "europe", Date.now())).toBe(false);
    expect(clientOutdated(undefined, "lab", Date.now())).toBe(false);
  });
  it("K2 the answer is a redirect that reloads the document (the old tab loads the current client)", () => {
    const r = redirect(RELOAD_TARGET);
    expect(isRedirect(r)).toBe(true);
    expect(r.options).toMatchObject({ to: "/", reloadDocument: true });
  });
  it("K2 the installed libraries follow it: useServerFn navigates on a thrown redirect, navigate with reloadDocument sets window.location", () => {
    const usf = lib("@tanstack/react-start/dist/esm/useServerFn.js");
    expect(usf).toContain("if (isRedirect(err))");
    expect(usf).toContain("return router.navigate(router.resolveRedirect(err).options)");
    const core = lib("@tanstack/router-core/dist/esm/router.js");
    expect(core).toMatch(/if \(hrefScheme \|\| reloadDocument\) \{[\s\S]{0,400}return documentNavigation\(this, reloadHref, rest\);/);
    expect(core).toMatch(/async function documentNavigation[\s\S]{0,900}else window\.location\.href = href;/);
  });
  it("K3 all three server functions an old client calls before a money action check the gate before any work", () => {
    const tf = src("lib/treasury.functions.ts"), ef = src("lib/encounter.functions.ts");
    for (const [file, name, work] of [[tf, "settleTreasury", "calculateTreasury("], [tf, "callNothilfe", "bookNothilfe("], [ef, "decideEncounter", "bookEncounter("]] as const) {
      const body = file.slice(file.indexOf(`export const ${name}`));
      const gate = body.indexOf("if (clientOutdated(data.client, own.realm, Date.now())) throw redirect(RELOAD_TARGET);");
      expect(gate, name).toBeGreaterThan(0);
      expect(gate, name).toBeLessThan(body.indexOf(work));
      expect(body.slice(0, gate), name).toContain("client: z.number().int().optional()");
    }
  });
  it("K4 the current client sends its protocol with every one of these calls", () => {
    expect(src("components/hooks/useTreasurySync.ts")).toContain("treasuryFn({ data: { seed: id, client: CLIENT_PROTOCOL, rel: CLIENT_RELEASE } })");
    const game = src("components/Game.tsx");
    expect(game).toContain("decideFn({ data: { seed: my.id, event, choice, client: CLIENT_PROTOCOL } })");
    expect(game).toContain("nothilfeFn({ data: { seed: my.id, kind, at, client: CLIENT_PROTOCOL } })");
    expect(game.match(/\b(decideFn|nothilfeFn)\(\{ data: \{/g)?.length).toBe(2);       // no call without the protocol
    expect(src("components/hooks/useTreasurySync.ts").match(/treasuryFn\(\{ data:/g)?.length).toBe(1);
  });
});

describe("Paket B – Ratsbuch-Annahme folgt O2 (Serverseite)", () => {
  it("R3 acceptRatsbuch settles the weddings with their proof before the encounter insert; pending maps to its own code", () => {
    const rb = src("lib/ratsbuch.server.ts");
    const body = rb.slice(rb.indexOf("export async function acceptRatsbuch"));
    const settle = body.indexOf("settleBeforeSpendById(seedId, Date.now())");
    expect(settle).toBeGreaterThan(0);
    expect(settle).toBeLessThan(body.indexOf('.from("encounters")'));
    expect(body).toContain("guardCode(error?.message");
    const tre = src("lib/treasury.server.ts");
    const fn = tre.slice(tre.indexOf("export async function settleBeforeSpendById"));
    expect(fn.indexOf("if (now < Math.min(sw.ts, sw.db)) return null;")).toBeLessThan(fn.indexOf("loadEconomyInput(realm)")); // no realm load before the switch
    expect(fn).toContain("return settleBeforeSpend(seed, now);");
  });
});

describe("Release FT1 + AP3 – alte Tabs nach dem gemeinsamen Schalterzeitpunkt", () => {
  it("R1 vor dem Zeitpunkt wird niemand neu geladen, ab dem Zeitpunkt jeder Aufrufer ohne Release-Kennung", () => {
    // vor dem frühesten Tor niemand (die Tore sind unabhängig; FT2-1 könnte auch vor AP3 liegen)
    expect(releaseOutdated(undefined, Math.min(PLAN_DEMAND_SINCE, FT2_1_SINCE ?? Infinity) - 1)).toBe(false);
    expect(releaseOutdated(undefined, PLAN_DEMAND_SINCE)).toBe(true);
    expect(releaseOutdated(0, PLAN_DEMAND_SINCE + 864e5)).toBe(true);
    expect(releaseOutdated(CLIENT_RELEASE, PLAN_DEMAND_SINCE + 365 * 864e5)).toBe(false);
    expect(releaseOutdated(CLIENT_RELEASE + 1, PLAN_DEMAND_SINCE)).toBe(false);
  });
  it("R3 FT2-1: Release 2 lädt Tabs mit Release-1-Code genau ab FT2_1_SINCE neu – eigener Zeitpunkt, kein Reload des aktuellen Clients", () => {
    expect(FT2_1_SINCE).not.toBeNull();
    const T = FT2_1_SINCE!;
    expect(RELEASE_GATES.slice(0, 2)).toEqual([[1, PLAN_DEMAND_SINCE], [2, T]]);
    expect(releaseOutdated(1, T - 1)).toBe(false);             // V2-Tab vor T: bleibt
    expect(releaseOutdated(1, T)).toBe(true);                  // V2-Tab ab T: lädt neu
    expect(releaseOutdated(undefined, T)).toBe(true);          // noch älterer Tab ebenso
    expect(releaseOutdated(2, T)).toBe(false);                 // Release-2-Code nie (Tor 3 ohne Stichtag) …
    for (const at of [T - 864e5, T, T + 1, T + 365 * 864e5, Math.max(T, PLAN_DEMAND_SINCE) + 1]) expect(releaseOutdated(CLIENT_RELEASE, at)).toBe(false);
    // vor dem früheren der beiden Zeitpunkte wird niemand neu geladen
    expect(releaseOutdated(undefined, Math.min(T, PLAN_DEMAND_SINCE) - 1)).toBe(false);
  });
  it("R4 FT2-4: Tor 3 = T (2026-12-22 00:00 UTC) lädt ab T jeden Tab vor Release 3 neu, vorher niemanden", () => {
    const T4 = Date.UTC(2026, 11, 22);
    expect(FT2_4_SINCE).toBe(T4);
    expect(RELEASE_GATES.slice(0, 3)).toEqual([[1, PLAN_DEMAND_SINCE], [2, FT2_1_SINCE], [3, T4]]);
    // ein Release-2-Tab (FT2-1 schon, FT2-4 noch nicht) bleibt bis T und wird ab T neu geladen
    if (FT2_1_SINCE != null && FT2_1_SINCE < T4) expect(releaseOutdated(2, T4 - 1)).toBe(false);
    expect(releaseOutdated(2, T4)).toBe(true);
    expect(releaseOutdated(undefined, T4)).toBe(true);
    for (const at of [T4 - 1, T4]) expect(releaseOutdated(3, at)).toBe(false); // until gate 4 (FT2-3)
  });
  // Tor 7 (Dorffragen, 2027-01-03 00:00 UTC) liegt zeitlich vor den Toren 4 bis 6: ab da lädt ohnehin jeder Tab vor Release 7 neu
  const vor = (T: number) => Math.min(T, DORFFRAGEN_SINCE) - 1;
  it("R5 FT2-3: Tor 4 = erste Ortsmitternacht des Stichtags (Asien, 2027-01-03 15:00 UTC) lädt jeden Tab vor Release 4 neu, vorher niemanden mit Release 3", () => {
    const T = Date.parse("2027-01-03T15:00:00Z");
    expect(FT2_3_FIRST).toBe(T);
    expect(RELEASE_GATES[3]).toEqual([4, T]);
    expect([releaseOutdated(3, vor(T)), releaseOutdated(3, T), releaseOutdated(undefined, T)]).toEqual([false, true, true]);
    expect(releaseOutdated(4, vor(T))).toBe(false); expect(releaseOutdated(CLIENT_RELEASE, T)).toBe(false);
  });
  it("R6 FT4 E1: Tor 5 = öffentlicher Stichtag (2027-01-09 00:00 UTC) lädt jeden Tab ohne die öffentlichen Karten neu, vorher niemanden mit Release 4", () => {
    const T = Date.parse("2027-01-09T00:00:00Z");
    expect(OEFFENTLICH_AB).toBe(T); expect(RELEASE_GATES[4]).toEqual([5, T]);
    expect([releaseOutdated(4, vor(T)), releaseOutdated(4, T), releaseOutdated(undefined, T)]).toEqual([false, true, true]);
    for (const at of [T - 1, T]) expect(releaseOutdated(CLIENT_RELEASE, at)).toBe(false);
  });
  it("R6b Geldpaket: Tor 6 lädt am Stichtag auch die Tabs von Release 5 neu, vorher niemanden", () => {
    const T = Date.UTC(2027, 0, 9); expect(GELDPAKET_SINCE).toBe(T); expect(RELEASE_GATES[5]).toEqual([6, T]); expect([releaseOutdated(5, vor(T)), releaseOutdated(5, T), releaseOutdated(CLIENT_RELEASE, T)]).toEqual([false, true, false]);
  });
  it("R7 Dorffragen: Tor 7 lädt zum Stichtag die Tabs von Release 6 neu, vorher niemanden", () => {
    const T = DORFFRAGEN_SINCE; expect(RELEASE_GATES[6]).toEqual([7, T]);
    expect([releaseOutdated(6, T - 1), releaseOutdated(6, T), releaseOutdated(7, T)]).toEqual([false, true, false]);
  });
  it("R8 P2-B10: Tor 8 lädt am Stichtag 19.01.2027, 00:00 UTC, die Tabs von Release 7 neu, vorher niemanden", () => {
    const T = Date.UTC(2027, 0, 19); expect(MEISTER_SINCE).toBe(T); expect(RELEASE_GATES[7]).toEqual([8, T]); expect([releaseOutdated(7, T - 1), releaseOutdated(7, T), releaseOutdated(8, T)]).toEqual([false, true, false]);
  });
  it("R9 FT2-5: Tor 9 gibt es erst mit dem Stichtag – ohne Datum bleibt der Client Release 8, damit seine Tabs am Stichtag neu laden", () => {
    if (FT2_5_SINCE === null && KOPPLUNGSSTART === null) { expect(CLIENT_RELEASE).toBe(8); expect(RELEASE_GATES).toHaveLength(8); }
    else if (FT2_5_SINCE !== null && KOPPLUNGSSTART === null) { expect(CLIENT_RELEASE).toBe(9); expect(RELEASE_GATES[8]).toEqual([9, FT2_5_SINCE]); expect(FT2_5_SINCE % 864e5).toBe(0); expect([releaseOutdated(8, FT2_5_SINCE - 1), releaseOutdated(8, FT2_5_SINCE)]).toEqual([false, true]); }
  });
  it("R10 gemeinsamer Zeitpunkt: Er hat ein eigenes Tor, sobald er gesetzt ist, und jede Nummer gibt es genau einmal, aufsteigend", () => {
    const nr = RELEASE_GATES.map(([n]) => n); expect(nr).toEqual([...new Set(nr)].sort((a, b) => a - b));
    expect(RELEASE_GATES.some(([n, t]) => n > 8 && t === KOPPLUNGSSTART)).toBe(KOPPLUNGSSTART !== null);
  });
  it("R10 mit Zeitpunkt lädt das Tor die Tabs des heutigen Stands neu, den neuen Client nie", async () => {
    const T = Date.UTC(2027, 1, 20); vi.resetModules(); vi.doMock("@/game/versorgung/kopplungsstart", async (echt) => ({ ...(await echt<object>()), KOPPLUNGSSTART: T }));
    try { const m = await import("./client-protocol"); expect(m.CLIENT_RELEASE).toBe(9); expect([m.releaseOutdated(8, T - 1), m.releaseOutdated(8, T), m.releaseOutdated(9, T)]).toEqual([false, true, false]); }
    finally { vi.doUnmock("@/game/versorgung/kopplungsstart"); vi.resetModules(); }
  });
  it("R2 der Kassenabgleich prüft die Kennung vor jeder Arbeit; der aktuelle Client sendet sie; CLIENT_PROTOCOL bleibt (Datenbankspiegel)", () => {
    const tf = src("lib/treasury.functions.ts"), body = tf.slice(tf.indexOf("export const settleTreasury"), tf.indexOf("export const certifyMyRank"));
    const gate = body.indexOf("if (releaseOutdated(data.rel, Date.now())) throw redirect(RELOAD_TARGET);");
    expect(gate).toBeGreaterThan(0);
    expect(gate).toBeLessThan(body.indexOf("calculateTreasury("));
    expect(body.slice(0, gate)).toContain("rel: z.number().int().optional()");
    expect(src("components/hooks/useTreasurySync.ts")).toContain("rel: CLIENT_RELEASE");
    expect(CLIENT_PROTOCOL).toBe(2);
  });
});
