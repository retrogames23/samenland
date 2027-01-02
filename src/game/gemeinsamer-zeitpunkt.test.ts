// Entscheidung Stephan, 01.01.2027: Nahrungskopplung nach Regelfassung 3, Ersatzwirkungen, Handelsabgabe, Stiftung mit Abgabe und Zwillingsbau mit
// Wohlstand beginnen zum selben Zeitpunkt. Keine Zwischenphase, in der alte Wachstumsboni bei laufender Kopplung weiterwirken.
import { afterEach, describe, expect, it } from "vitest";
import { ersatzSince } from "./ersatzwirkung";
import { handelsabgabeSince } from "./handelsabgabe-ab";
import { platztauschSince } from "./platztausch";
import { stiftAbgabeSince } from "./stiftungszeit";
import { REALMS } from "./time";
import { grunddorfGilt } from "./versorgung/grunddorf-ab";
import { KOPPLUNGSSTART, KOPPLUNGSSTART_TEST, startPasst } from "./versorgung/kopplungsstart";

const T = Date.UTC(2027, 1, 20), ALLE = [...REALMS, "lab"] as const, REGELN = { ersatzSince, handelsabgabeSince, stiftAbgabeSince, platztauschSince };
afterEach(() => { KOPPLUNGSSTART_TEST.ab = null; });

describe("ein Zeitpunkt für alle Regeln der Nahrungskopplung", () => {
  it("ausgeliefert ist alles aus, und keine öffentliche Karte lässt sich koppeln", () => {
    expect(KOPPLUNGSSTART).toBeNull(); expect(grunddorfGilt(8e15)).toBe(false);
    for (const [name, f] of Object.entries(REGELN)) for (const r of ALLE) expect(f(r), `${name} ${r}`).toBeNull();
    for (const r of REALMS) { expect(startPasst(r, null, T)).toBe(true); expect(startPasst(r, T, T), r).toBe(false); }
  });
  it("mit Zeitpunkt beginnt auf jeder Karte alles in derselben Millisekunde; ein anderer Stichtag der Karte wird abgelehnt", () => {
    KOPPLUNGSSTART_TEST.ab = T; expect([grunddorfGilt(T - 1), grunddorfGilt(T)]).toEqual([false, true]);
    for (const [name, f] of Object.entries(REGELN)) for (const r of ALLE) expect(f(r), `${name} ${r}`).toBe(T);
    for (const r of REALMS) expect([T - 1, T, T + 1].map((x) => startPasst(r, x, T)), r).toEqual([false, true, false]);
    // und nie ohne Kopplung der Karte
    for (const r of ALLE) expect([startPasst(r, null, T - 1), startPasst(r, null, T)], r).toEqual([true, false]);
  });
});
