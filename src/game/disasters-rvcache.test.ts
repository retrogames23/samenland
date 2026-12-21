/**
 * nearRiver (disasters.ts) merkt sich je Lage, ob ein Fluss in Reichweite liegt. Die Suchweite hängt über die Dorfform
 * (landShape) vom Gründungsdatum ab: vor und ab COAST_AREA_SINCE gelten verschiedene Streckungen. Bis Dezember 2026
 * war nur die Lage der Schlüssel – zwei Dörfer auf derselben Kachel mit verschiedener Suchweite bekamen die Antwort
 * dessen, das zuerst gefragt wurde. Verglichen wird mit der direkten Suche ohne Speicher.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { floods, nearRiver } from "./disasters";
import { setRealm } from "./time";
import { COAST_AREA_SINCE, isWater, landShape, radiusOf, reachOf, riverDistAt, terrain, type Seed } from "./world";

const DAY = 864e5, JAHR = 365 * DAY;
const ALT = new Date(COAST_AREA_SINCE - 182 * DAY).toISOString(), NEU = new Date(COAST_AREA_SINCE + 10 * DAY).toISOString();
const dorf = (id: string, x: number, y: number, created_at: string): Seed => ({ id, name: "T", owner: "o", hue: 1, x, y, created_at });
/** Der Speicher wird beim Kartenwechsel geleert (onRealmSwitch). */
const leeren = () => { setRealm("europe-2"); setRealm("europe"); };
beforeEach(leeren);

const flusswasser = (x: number, y: number) => isWater(terrain(x, y)) && riverDistAt(x, y) < 0;
/** Direkte Suche ohne Speicher, dieselbe Regel wie nearRiver. */
function direkt(s: Seed): boolean {
  const R = Math.ceil(reachOf(s, radiusOf(40000))) + 1;
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (Math.hypot(i, j) <= R && flusswasser(s.x + i, s.y + j)) return true;
  return false;
}
/** Lagen auf Europa, an denen die Suchweite der beiden Gründungsregeln über die Antwort entscheidet. */
const LAGEN = [[432, 132], [468, 156], [420, 336], [156, 588]] as const;
const paar = ([x, y]: readonly [number, number]) => [dorf("rv-alt", x, y, ALT), dorf("rv-neu", x, y, NEU)] as const;

describe("nearRiver: Antwort unabhängig vom Zwischenspeicher", () => {
  it("die Lagen sind der Fehlerfall: verschiedene Streckung je Gründungsdatum und verschiedene direkte Antwort", () => {
    for (const l of LAGEN) { const [a, n] = paar(l); expect(landShape(a).k).not.toBe(landShape(n).k); expect(direkt(a)).not.toBe(direkt(n)); }
  });
  it("altes Dorf zuerst, neues zuerst, leerer Speicher: jedes Mal die direkte Antwort", () => {
    for (const l of LAGEN) {
      const [a, n] = paar(l), sa = direkt(a), sn = direkt(n);
      leeren(); expect(nearRiver(a)).toBe(sa);
      leeren(); expect(nearRiver(n)).toBe(sn);
      leeren(); expect([nearRiver(a), nearRiver(n)]).toEqual([sa, sn]);
      leeren(); expect([nearRiver(n), nearRiver(a)]).toEqual([sn, sa]);
      // wiederholt und abwechselnd
      for (let i = 0; i < 3; i++) expect([nearRiver(n), nearRiver(a), nearRiver(a), nearRiver(n)]).toEqual([sn, sa, sa, sn]);
    }
  });
  it("der Flutkalender eines Dorfs ändert sich nicht, wenn vorher ein anderes Dorf derselben Lage gefragt wurde", () => {
    let mitFluten = 0;
    for (const l of LAGEN) {
      const [a, n] = paar(l), gross = direkt(a) ? a : n, klein = direkt(a) ? n : a;
      const t = Date.parse(gross.created_at) + 4 * JAHR;
      const bild = () => floods(gross, t).map((f) => ({ at: f.at, tiles: [...f.tiles] }));
      leeren(); const frei = bild();
      leeren(); nearRiver(klein); floods(klein, t); const danach = bild();
      expect(danach).toEqual(frei);
      leeren(); bild(); expect(floods(klein, t)).toEqual([]);              // und umgekehrt: das Dorf ohne Fluss bleibt ohne Flut
      if (frei.length) mitFluten++;
    }
    expect(mitFluten).toBeGreaterThan(0);
  });
  it("Dörfer gleicher Lage und gleicher Regel teilen die Antwort weiterhin (unabhängig von Kennung und Alter)", () => {
    const [x, y] = LAGEN[0];
    const a = dorf("rv-1", x, y, NEU), b = dorf("rv-2", x, y, new Date(COAST_AREA_SINCE + 300 * DAY).toISOString());
    expect(nearRiver(a)).toBe(direkt(a)); expect(nearRiver(b)).toBe(direkt(b)); expect(nearRiver(b)).toBe(nearRiver(a));
  });
});
