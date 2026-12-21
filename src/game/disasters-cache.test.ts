/**
 * Uferkacheln des Hochwassers (disasters.ts shoreTiles): das Ergebnis darf nicht davon abhängen, was der
 * Zwischenspeicher schon enthält. Bis Dezember 2026 trug der Schlüssel den auf ganze Felder gerundeten Radius; die
 * erste Abfrage eines gerundeten Radius bestimmte die Kacheln aller weiteren. Geprüft wird hier nicht, dass der
 * Speicher trifft, sondern dass jede Flut genau die Kacheln der direkten Rechnung ohne Speicher hat – bei leerem und
 * vorbefülltem Speicher, in jeder Reihenfolge und nach dem Leeren.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { floods, tileHits, type Flood } from "./disasters";
import { setRealm } from "./time";
import { ageHours, isWater, MAP, radiusOf, reachOf, riverDistAt, terrain, type Seed } from "./world";

const DAY = 864e5, c0 = Date.parse("2026-01-01T00:00:00Z"), NOW = c0 + 900 * DAY;
const dorf = (id: string, alterTage = 0): Seed => ({ id, name: "T", owner: "o", x: 354, y: 150, hue: 1, created_at: new Date(c0 - alterTage * DAY).toISOString() });
const DOERFER = Array.from({ length: 12 }, (_, i) => dorf(`dc${i + 1}`));

/** Der Speicher wird beim Kartenwechsel geleert (onRealmSwitch): einmal weg und zurück = leerer Speicher. */
const leeren = () => { setRealm("europe-2"); setRealm("europe"); };
beforeEach(leeren);

const flusswasser = (x: number, y: number) => isWater(terrain(x, y)) && riverDistAt(x, y) < 0;
/** Direkte Rechnung ohne Speicher: trockene Kachel im Radius r mit Flusswasser unter den 8 Nachbarn. */
function direkt(s: Seed, r: number): number[] {
  const out: number[] = [], R = Math.ceil(r);
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
    if (Math.hypot(i, j) > r) continue;
    const x = s.x + i, y = s.y + j; if (isWater(terrain(x, y))) continue;
    let nass = false;
    for (let b = -1; b <= 1 && !nass; b++) for (let a = -1; a <= 1; a++) if (flusswasser(x + a, y + b)) { nass = true; break; }
    if (nass) out.push(y * MAP + x);
  }
  return out;
}
const radius = (s: Seed, at: number) => reachOf(s, radiusOf(ageHours(s, at)));
const soll = (s: Seed, f: Flood) => direkt(s, radius(s, f.at));
/** Vergleichbares Abbild eines Flutkalenders. */
const bild = (fl: Flood[]) => fl.map((f) => ({ at: f.at, end: f.end, tiles: [...f.tiles], ruined: [...f.ruined] }));
const pruefe = (s: Seed, now = NOW) => { for (const f of floods(s, now)) expect(f.tiles, `${s.id} Flut ${new Date(f.at).toISOString()}`).toEqual(soll(s, f)); };

describe("Hochwasser: Uferkacheln unabhängig vom Zwischenspeicher", () => {
  it("die Stichprobe enthält den früheren Fehlerfall: zwei Fluten eines Dorfs mit gleich gerundetem, aber verschiedenem Radius und verschiedenen Kacheln", () => {
    let faelle = 0;
    for (const s of DOERFER) {
      const fl = floods(s, NOW);
      for (let a = 0; a < fl.length; a++) for (let b = a + 1; b < fl.length; b++) {
        const ra = radius(s, fl[a]!.at), rb = radius(s, fl[b]!.at);
        if (ra !== rb && Math.round(ra) === Math.round(rb) && direkt(s, ra).length !== direkt(s, rb).length) faelle++;
      }
    }
    expect(faelle).toBeGreaterThan(0);
  });

  it("leerer Speicher: jede Flut hat genau die Kacheln der direkten Rechnung", () => {
    let fluten = 0;
    for (const s of DOERFER) { pruefe(s); fluten += floods(s, NOW).length; }
    expect(fluten).toBeGreaterThan(20);
  });

  it("vorbefüllter Speicher: dieselbe Abfrage liefert dasselbe wie bei leerem Speicher", () => {
    const leer = DOERFER.map((s) => { leeren(); return bild(floods(s, NOW)); });
    leeren();
    // befüllen: alle Dörfer zu anderen Zeitpunkten und in anderer Reihenfolge, dazu ältere Zwillinge mit derselben Kennung
    for (const s of [...DOERFER].reverse()) { floods(s, c0 + 200 * DAY); floods(dorf(s.id, 400), NOW); floods(s, c0 + 2000 * DAY); }
    DOERFER.forEach((s, i) => expect(bild(floods(s, NOW))).toEqual(leer[i]));
    for (const s of DOERFER) pruefe(s);
  });

  it("verschiedene Radien desselben gerundeten Werts: die Reihenfolge der Abfragen ändert nichts", () => {
    // Zwillinge: gleiche Kennung und Lage (früher derselbe Schlüssel), anderes Gründungsdatum und damit andere Radien
    for (const s of DOERFER.slice(0, 3)) {
      const alt = dorf(s.id, 60), aelter = dorf(s.id, 411);
      leeren(); const a1 = bild(floods(s, NOW)), b1 = bild(floods(alt, NOW)), c1 = bild(floods(aelter, NOW));
      leeren(); const c2 = bild(floods(aelter, NOW)), b2 = bild(floods(alt, NOW)), a2 = bild(floods(s, NOW));
      leeren(); const b3 = bild(floods(alt, NOW)), a3 = bild(floods(s, NOW)), c3 = bild(floods(aelter, NOW));
      expect(a2).toEqual(a1); expect(a3).toEqual(a1);
      expect(b2).toEqual(b1); expect(b3).toEqual(b1);
      expect(c2).toEqual(c1); expect(c3).toEqual(c1);
      pruefe(s); pruefe(alt); pruefe(aelter);
    }
  });

  it("späterer Zeitpunkt zuerst oder zuletzt: die gemeinsamen Fluten sind dieselben", () => {
    for (const s of DOERFER.slice(0, 4)) {
      leeren(); const frueh1 = bild(floods(s, c0 + 400 * DAY)), spaet1 = bild(floods(s, NOW));
      leeren(); const spaet2 = bild(floods(s, NOW)), frueh2 = bild(floods(s, c0 + 400 * DAY));
      expect(frueh2).toEqual(frueh1); expect(spaet2).toEqual(spaet1);
      expect(spaet1.slice(0, frueh1.length)).toEqual(frueh1);
    }
  });

  it("wiederholte gleiche Abfragen liefern jedes Mal dasselbe", () => {
    for (const s of DOERFER.slice(0, 4)) {
      const erste = bild(floods(s, NOW));
      for (let n = 0; n < 5; n++) expect(bild(floods(s, NOW))).toEqual(erste);
    }
  });

  it("voller Speicher, der zwischendurch geleert wird (über 300 Einträge): gleiche Ergebnisse wie zuvor", () => {
    const s = DOERFER[0]!, vorher = bild(floods(s, NOW));
    for (let n = 0; n < 330; n++) floods(dorf(`voll${n}`), c0 + 120 * DAY);
    expect(bild(floods(s, NOW))).toEqual(vorher);
    for (let n = 0; n < 330; n++) { floods(dorf(`leer${n}`), c0 + 90 * DAY); if (n % 110 === 0) pruefe(s); }
    expect(bild(floods(s, NOW))).toEqual(vorher);
  });

  it("über 64 verschiedene Radien eines Dorfs in einem Kachelkasten: weiterhin die direkte Rechnung", () => {
    const s = DOERFER[0]!;
    for (let n = 0; n < 90; n++) pruefe(dorf(s.id, n * 3));
    pruefe(s);
  });

  it("Häuser (tileHits) vor oder nach dem Flutkalender: dieselben überfluteten Kacheln", () => {
    const s = DOERFER.find((d) => floods(d, NOW).length > 1)!;
    const f = floods(s, NOW).at(-1)!, mitte = f.at + (f.end - f.at) / 2;
    const nasse = () => [...tileHits(s, mitte)].filter(([, h]) => h.flood).map(([k]) => k).sort((a, b) => a - b);
    leeren(); const haus1 = nasse(), kal1 = bild(floods(s, NOW));
    leeren(); const kal2 = bild(floods(s, NOW)), haus2 = nasse();
    expect(haus2).toEqual(haus1); expect(kal2).toEqual(kal1);
    expect(haus1.length).toBeGreaterThan(0);
    // jede nasse Kachel der Häuser gehört zu den direkt gerechneten Uferkacheln dieser Flut
    const ufer = new Set(soll(s, f));
    expect(haus1.every((k) => ufer.has(k))).toBe(true);
  });
});
