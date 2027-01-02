import { afterEach, describe, expect, it } from "vitest";
import { gewoehnlichOffen } from "./simulation/angebot";
import { MONUMENTS } from "./economy";
import { abgabeMark, handelsabgabe, stiftAnteil, stiftPreisSteuer } from "./handelsabgabe";
import { HANDELSABGABE_TEST } from "./handelsabgabe-ab";
import { stiftOpenLock, type StiftRow } from "./stiftung";
import { STIFT_MS, stiftCloseAllowed, stiftMarker, stiftWirksam } from "./stiftungszeit";
import { GROSSBAUTEN, VERSUCH, monumentRang } from "./versuch";
import type { Seed } from "./world";

const R = "europe", AB = Date.UTC(2027, 5, 1), DAY = 864e5;
const dorf = (n: number, path = "farm"): Seed => ({ id: "v", name: "v", owner: "", user_id: "v", x: 500, y: 340, hue: 0, realm: R, created_at: new Date(AB - 200 * DAY).toISOString(), charter: { path, at: AB - 199 * DAY },
  bought: [{ item: "spital1", at: AB - 100 * DAY }, { item: "waage1", at: AB - 100 * DAY }, ...Array.from({ length: n }, (_, i) => ({ item: stiftMarker(i % 2 ? "spital" : "waage", (i >> 1) + 1), at: AB + i * DAY }))] }) as unknown as Seed;
const zeilen = (n: number): StiftRow[] => Array.from({ length: n }, (_, i) => ({ bau: i % 2 ? "spital" : "waage", nr: (i >> 1) + 1, price: 100, paid: 100, opened_at: new Date(AB + i * DAY).toISOString(), funded_at: "x", done_at: new Date(AB + i * DAY).toISOString(), until_at: null, kontor: 0 }));
const sperre = (n: number) => stiftOpenLock({ realm: R, seed: dorf(n), bau: "waage", rows: zeilen(n), civic: [], civicPaid: 0, lastTax: 1000, now: AB + n * DAY });
afterEach(() => { Object.assign(VERSUCH, { stiftFrei: false, grossAbKleinstadt: false, preisOhneStiftung: false }); delete HANDELSABGABE_TEST[R]; });

describe("Versuch gegen Geldverfall (abgeschaltet)", () => {
  it("steht aus, und aus heißt: fünf Stiftungen, Pause, Rang Handelsstadt, Preis aus der vollen Steuer", () => {
    HANDELSABGABE_TEST[R] = AB;
    expect(VERSUCH).toEqual({ stiftFrei: false, grossAbKleinstadt: false, preisOhneStiftung: false });
    expect(sperre(5)).toEqual({ why: "max" }); expect(sperre(1)?.why).toBe("pause"); expect(stiftWirksam(dorf(8), AB + 9 * DAY)).toBe(5);
    expect(stiftCloseAllowed(AB, AB + 15 * DAY)).toBe(false); expect(stiftPreisSteuer(dorf(5), AB + 9 * DAY, 2000, 1000)).toBe(2000);
    for (const k of GROSSBAUTEN) expect(monumentRang(k, MONUMENTS[k].rank)).toBe(4);
  });
  it("A: jede Stiftung zählt, keine Pause, keine Grenze der Stiftungszeit; nur ab dem Zeitpunkt der Abgabe", () => {
    VERSUCH.stiftFrei = true; HANDELSABGABE_TEST[R] = AB;
    expect([sperre(1), sperre(5), sperre(30)]).toEqual([null, null, null]); expect(stiftWirksam(dorf(8), AB + 9 * DAY)).toBe(8); expect(handelsabgabe(dorf(8), AB + 9 * DAY).stiftung).toBe(16);
    expect(stiftCloseAllowed(AB, AB + 50 * STIFT_MS)).toBe(true);
    delete HANDELSABGABE_TEST[R]; expect(sperre(1)?.why).toBe("pause");
  });
  it("B: nur die vier großen Bauten, auch einzeln, und nie ein höherer Rang", () => {
    VERSUCH.grossAbKleinstadt = true; expect(GROSSBAUTEN.map((k) => monumentRang(k, 4))).toEqual([3, 3, 3, 3]); expect([monumentRang("opera", 5), monumentRang("belfry", 3)]).toEqual([5, 3]);
    VERSUCH.grossAbKleinstadt = ["cathedral"]; expect(GROSSBAUTEN.map((k) => monumentRang(k, 4))).toEqual([3, 4, 4, 4]);
  });
  it("C: zieht genau die Abgabe der Stiftungen ab, auch neben der Handelssatzung", () => {
    HANDELSABGABE_TEST[R] = AB; VERSUCH.preisOhneStiftung = true; const at = AB + 9 * DAY;
    for (const path of ["farm", "trade"]) for (const pop of [0, 37, 333, 1234, 2999]) {
      const mit = dorf(5, path), ohne = dorf(0, path); expect(stiftAnteil(mit, at, pop)).toBe(abgabeMark(mit, at, pop) - abgabeMark(ohne, at, pop)); expect(stiftPreisSteuer(mit, at, 5000, pop)).toBe(5000 - stiftAnteil(mit, at, pop));
    }
    expect(stiftPreisSteuer(dorf(0), at, 5000, 1000)).toBe(5000);
  });
  it("Messwerkzeug: offen ist nur, was Rang, Vorstufe und Besitz heute erlauben; kein Monument, kein Ehrenamt", () => {
    const all = [["chest2", 300, 2, "chest"], ["chest3", 900, 3, "chest"], ["healer", 200, 2, "care"], ["rank3", 800, 3, "guild"], ["title1", 100, 1, "title"], ["cathedral1", 9000, 3, "monument"], ["library", 500, 4, "civic"]]
      .map(([item, cost, rank, group]) => ({ item, cost, rank, group })) as never;
    const offen = (rank: number, ...hat: string[]) => gewoehnlichOffen({ now: AB, rank, owned: new Set(hat), all, brunnen: false }).map((o) => o.item);
    expect(offen(1)).toEqual([]); expect(offen(2)).toEqual(["chest2", "healer"]); expect(offen(3, "chest2")).toEqual(["chest3", "healer"]);
    expect(offen(4, "chest2", "chest3", "belfry4", "rank2")).toEqual(["healer", "rank3", "library"]);
  });
});
