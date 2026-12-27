/**
 * Künstliche Karte für die Messung der Dorfchronik über das größte Fenster (120 Tage, CHRON_MAX; docs/ft2-5-chronik-120.md).
 * Enthält keine Spielerdaten: Lage, Käufe, Segen, Begegnungen und Straßen werden ausgewürfelt (fester Startwert, also
 * jedes Mal dieselbe Karte). Aus der Karte europe vom 21.12.2026 stammen nur Summenwerte: Altersverteilung, Häufigkeit je
 * Lebensalter und die Streuung zwischen tätigen und stillen Dörfern. Offline-Werkzeug, vom Spiel nie eingebunden.
 *
 * Die Gründungstage liegen fest; `bis` verlängert nur die Zeit. Der Stand vom 21.12.2026 ist deshalb der Anfang des Stands
 * vom 11.03.2027 und lässt sich mit der echten Karte vergleichen, bevor man dem 120-Tage-Wert traut.
 */
import type { EconomyWorld } from "@/game/economy-world";
import { setRealm, type Realm } from "@/game/time";
import { MAP, canPlant, roadCandidates, type Seed } from "@/game/world";

const TAG = 864e5;
/** Stand, dessen Summenwerte nachgebildet sind, und der Tag, an dem das Dorf mittleren Alters 121 Tage alt ist. */
export const HEUTE = Date.parse("2026-12-21T12:00:00Z"), TAG_120 = HEUTE + 80 * TAG;
/** Alter in Tagen am Stand HEUTE: [Alter, Anzahl Dörfer]. */
const ALTER: [number, number][] = [[75, 1], [53, 8], [52, 5], [51, 1], [50, 3], [49, 2], [48, 2], [47, 3], [46, 1], [45, 6], [44, 7], [43, 1], [42, 1], [41, 42], [40, 4], [39, 1], [17, 1]];
/** Ereignisse je Dorf und Tag nach Lebensjahrzehnt (0–9, 10–19 … Tage); der letzte Wert gilt weiter. */
const RATE = { kauf: [0.41, 0.28, 0.28, 0.2, 0.2], segen: [0.44, 0.33, 0.31, 0.26, 0.21], begegnung: [0.69, 0.37, 0.35, 0.27, 0.14] };
/** Kaufreihenfolge eines Dorfs, danach die Teilzahlungen des Spitals, danach die Bauten ab Kleinstadt. */
const KAEUFE = ["herbs", "hunter", "fisher", "woodcamp", "backhaus", "granary", "herberge", "steingrube", "healer", "beginen", "rank2", "chest2", "badestube", "fireorder",
  "backhaus2", "bigstore", "herberge2", "granary2", "bauhuette1", "freimarkt1", ...Array.from({ length: 15 }, (_, i) => `spital1:r${i + 1}`), "spital1", "school", "belfry1", "belfry2",
  "belfry3", "belfry4", "firehouse", "chest3", "rank3", "guard", "freimarkt2", "bauhuette2", "theater1", "theater2", "theater3", ...Array.from({ length: 15 }, (_, i) => `waage1:r${i + 1}`), "waage1"];
const BEGEGNUNGEN: [string, string][] = [["healer", "invite"], ["minstrel", "play"], ["orphan", "adopt"], ["journeyman", "settle"], ["pilgrims", "lodge"], ["monk", "copy"], ["widow", "shelter"],
  ["storm", "together"], ["merchant", "market"], ["cow", "show"], ["storm", "repair"], ["tinker", "mend"], ["well", "dig"], ["wolf", "fence"], ["werber", "quarter"], ["harvest", "feast"]];
const WEGE = ["trade", "craft", "culture", "farm"];

/** mulberry32: kleiner Zufallsgenerator mit festem Startwert. */
const wuerfel = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const iso = (t: number) => new Date(t).toISOString();

export type WeltWahl = { bis: number; startwert?: number; /** Vielfaches der gemessenen Häufigkeit (2 = doppelt so viele Ereignisse). */ dichte?: number; /** andere Karte und Zahl der Dörfer (Lasttest, scripts/hintergrundlauf); ohne Angabe europe mit allen */ karte?: Realm; doerfer?: number; /** jüngere Dörfer weglassen (Tage am Stand HEUTE) */ abAlter?: number };
export function chronikWelt({ bis, startwert = 1, dichte = 1, karte = "europe", doerfer, abAlter = 0 }: WeltWahl): EconomyWorld {
  setRealm(karte);
  const r = wuerfel(startwert), alle = ALTER.filter(([t]) => t >= abAlter).flatMap(([t, n]) => Array.from({ length: n }, () => t)), anzahlDoerfer = doerfer ?? alle.length, alter = Array.from({ length: anzahlDoerfer }, (_, i) => alle[Math.floor((i * alle.length) / anzahlDoerfer)]!), seeds: Seed[] = [];
  // 1. Lage: wie im Spiel nur, wo gegründet werden darf (canPlant: Land, mindestens 40 Felder Abstand); meist nahe bei einem anderen Dorf
  for (let i = 0; i < alter.length; i++) {
    let x = 0, y = 0, frei = false;
    for (let v = 0; v < 20000 && !frei; v++) {
      if (!seeds.length || r() < 0.03) { x = Math.floor(r() * MAP); y = Math.floor(r() * MAP); }
      else { const o = seeds[Math.floor(r() * seeds.length)]!, w = r() * 2 * Math.PI, d = 40 + 45 * r() ** 1.5; x = Math.round(o.x + d * Math.cos(w)); y = Math.round(o.y + d * Math.sin(w)); }
      frei = x > 20 && y > 20 && x < MAP - 20 && y < MAP - 20 && canPlant(x, y, seeds) === null;
    }
    if (!frei) throw new Error(`kein Platz für Dorf ${i}`);
    seeds.push({ id: `0000${i.toString(16).padStart(4, "0")}-0000-4000-8000-000000000000`, name: `Dorf ${i + 1}`, owner: "", hue: 0, x, y, realm: karte, user_id: `n${i}`, created_at: iso(HEUTE - (alter[i]! + r() * 0.9) * TAG) } as Seed);
  }
  const w = { seeds, purchases: [], blessings: [], charters: [], encounters: [], roads: [], votes: [], works: [], gifts: [] } as unknown as Record<string, Record<string, unknown>[]>;
  // 2. Leben: jedes Dorf hat einen eigenen Würfel, damit ein späteres `bis` nichts Früheres ändert
  const welt = seeds.map((s) => ({ ...s, roads: [] as { target: string; at: number }[] }));
  seeds.forEach((s, i) => {
    const d = wuerfel(startwert * 7919 + i * 104729 + 13), u = (i * 37 % seeds.length + 0.5) / seeds.length, t0 = Date.parse(s.created_at);
    const eifer = { kauf: 2.4 * u ** 1.4, segen: 5 * u ** 4, begegnung: 5 * u ** 4 }; // im Mittel 1; Median und höchster Wert wie auf der Karte
    let gekauft = 0, n = 0;
    const zeile = (liste: string, at: number, feld: Record<string, unknown>) => { n++; if (at <= bis) w[liste]!.push({ id: `${i}-${liste}-${n}`, seed_id: s.id, created_at: iso(at), ...feld }); };
    zeile("charters", t0 + (1.5 + 3 * d()) * TAG, { path: WEGE[Math.floor(d() * 4)] });
    // Straßen: in den ersten Tagen, nacheinander, nur zu Orten, die das Spiel anbietet
    const ziele = Math.round(9 * u ** 1.5);
    for (let k = 0; k < ziele; k++) {
      const at = t0 + (0.5 + 2.6 * k) * TAG, da = welt.filter((o) => Date.parse(o.created_at) <= at).map((o) => ({ ...o, roads: o.roads.filter((q) => q.at <= at) }));
      const ich = da.find((o) => o.id === s.id), ziel = ich && roadCandidates(ich, da)[0]; if (!ziel) continue;
      welt[i]!.roads.push({ target: ziel.id, at }); zeile("roads", at, { target_id: ziel.id });
    }
    for (let tag = 0; t0 + tag * TAG < bis; tag++) {
      const z = Math.min(4, Math.floor(tag / 10)), at = () => t0 + (tag + d()) * TAG;
      const anzahl = (rate: number) => { const a = rate * dichte; return Math.floor(a) + (d() < a % 1 ? 1 : 0); };
      for (let k = anzahl(RATE.kauf[z]! * eifer.kauf); k > 0; k--) { const zeit = at(), item = KAEUFE[gekauft++]; if (item) zeile("purchases", zeit, { item, cost: 100, x: null, y: null }); }
      if (d() < RATE.segen[z]! * eifer.segen * dichte) zeile("blessings", at(), {}); // höchstens einer am Tag
      for (let k = anzahl(RATE.begegnung[z]! * eifer.begegnung); k > 0; k--) { const [event, choice] = BEGEGNUNGEN[Math.floor(d() * BEGEGNUNGEN.length)]!; zeile("encounters", at(), { event, choice, cost: 40, request_id: null }); }
    }
  });
  return w as unknown as EconomyWorld;
}
