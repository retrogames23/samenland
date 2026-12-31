/**
 * Dauerhafter Burgschutz (Beschluss Stephan 29.12.2026, docs/rittersitz.md): Auf den vier Kacheln einer Burg steht nie etwas anderes,
 * auch nicht aus einem später gegründeten Dorf, einer neuen Straße oder spätem Wachstum. Und: Mit Burg wächst kein Dorf schlechter.
 *
 * Beides zugleich leistet eine reine LAGESCHICHT über der unveränderten Berechnung. structureAt und links rechnen, als gäbe es
 * keine Burg; Haushalte, Bauplan, Gründungsprüfung, Steuer, Versorgung, Rang und Straßenbauzeit sind deshalb auf den Tag gleich.
 * Erst die Karte verlegt, was unter der Burg stünde: das Haus auf den nächsten Platz, der frei oder offenes Land ist, die Straße um die Burg herum.
 * Felder, Gärten und Dorfwege werden dort nur nicht gezeichnet. Findet ein Haus gerade keinen Platz, zählt es weiter und fehlt
 * nur im Bild.
 *
 * Nur für Anzeige, Laufwege und Antippen. Kein Rechenweg und kein Server darf hier lesen (rittersitz.test.ts führt die Liste).
 * Ohne geladene Burg ist jede Funktion genau structureAt, links oder die Kachel selbst.
 */
import { nearWonder } from "./civic-site";
import { inCourt } from "./court";
import { L1_AGE } from "./founding-check";
import { inMark } from "./mark-field";
import { sitzAt, sitze, sitzStand } from "./sitz-ebene";
import { labVersion } from "./lab-ctl";
import { cacheTick, onRealmSwitch } from "./time";
import { zwillingsbauten } from "./zwillingsplatz";
import {
  buildable,
  FLAT,
  hash,
  inSettlementPlan,
  isTwin,
  isWater,
  landmarkRefuges,
  landmarkSpots,
  links,
  MAP,
  onRoadCourse,
  onVillageLane,
  pondTiles,
  radiusOf,
  reachOf,
  roadProgress,
  specialSites,
  structureAt,
  terrain,
  twinSiteGet,
  type Link,
  type Seed,
  type Structure,
} from "./world";

type Tile = [number, number];
const key = (x: number, y: number) => y * MAP + x;
const tileOf = (k: number): Tile => [k % MAP, Math.floor(k / MAP)];
const NB4 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
/** So weit um die Burg herum wird ein Ersatzplatz gesucht, und so weit darf eine Umleitung ausholen. */
export const VERLEGT_REACH = 14;
/** Zäune und Heuhaufen sind Feldschmuck, kein Bau: Unter der Burg entfallen sie im Bild. */
const SCHMUCK: ReadonlySet<string> = new Set(["hay", "fence"]);
/** Offenes Land, über das eine Handelsstraße läuft (world.ts ROAD_YIELDS im Ergebnis). */
const LAND: ReadonlySet<string> = new Set(["field", "pasture", "garden", "hay", "fence"]);

/** Von Spielern gepflanzte Schmuckbäume dieses Bildes (render.ts): Dort steht kein Haus. */
let baeume: ReadonlySet<number> = new Set(),
  baumStand = 0;
export function setBaeume(next: ReadonlySet<number>) {
  baeume = next;
  baumStand++;
}

// ---------------- Straßen ----------------
type Wege = {
  list: Link[];
  /** gezeichneter Verlauf → Straße der Berechnung */
  raw: Map<Link, Link>;
  /** Kachel einer Umleitung → Straße und Stelle in ihrem ursprünglichen Verlauf */
  neu: Map<number, { link: Link; i: number }>;
  /** Kacheln, die durch eine Umleitung keine Straße mehr tragen */
  weg: Set<number>;
  /** Brunnen, Plätze und Marktstände an der Mitte einer Zwillingsstraße: Kachel der Karte → Kachel der Berechnung und zurück */
  tor: Map<number, number>;
  torVon: Map<number, number>;
};
let wegeMemo: { seeds: Seed[]; base: Link[]; stand: number; wege: Wege } | null = null;
/** Verplante Kacheln (nur Gelände und Dorflage), je Dorfliste. */
let planMemo = new WeakMap<
  Seed[],
  { reach: number[]; bau: Set<number>; tiles: Map<number, number> }
>();
let lageMemo: { seeds: Seed[]; stand: string; lage: Lage } | null = null;
onRealmSwitch(() => {
  wegeMemo = null;
  lageMemo = null;
  planMemo = new WeakMap();
});

/** Der angestammte Platz eines gemeinsamen Zwillingsbaus neben der Straßenmitte, gebaut oder nicht (dieselbe Lage wie twinSites in world.ts).
 *  Weicht der Bau aus, steht er nach zwillingsplatz.ts woanders; festeBauten kennt beide. */
export function werkPlatz(l: Link): Tile | null {
  const m = Math.floor(l.tiles.length / 2);
  if (l.tiles.length < 7 || l.water[m]) return null;
  const [x, y] = l.tiles[m]!,
    [ax, ay] = l.tiles[m - 1]!,
    [bx, by] = l.tiles[m + 1]!;
  return [x + (-Math.sign(by - ay) * 2 || 2), y + Math.sign(bx - ax) * 2];
}
/** Feste Bauplätze: Kaufbauten, Gemeindebauten, Wahrzeichen (auch verdrängte) und Zwillingsbauten aller Dörfer. */
function festeBauten(seeds: Seed[]): Set<number> {
  const out = new Set<number>();
  // verdrängte Wahrzeichen hängen an den Käufen: gelesen nach dem jüngsten, damit der Verlauf nicht mit der Uhr wandert
  const at = Math.max(
    0,
    ...sitze().map((r) => Date.parse(r.created_at)),
    ...seeds.flatMap((v) => [
      ...(v.bought ?? []).map((b) => b.at),
      ...(v.civic ?? []).map((c) => c.at),
    ]),
  );
  for (const v of seeds) {
    if (!sitze().some((r) => Math.hypot(r.x - v.x, r.y - v.y) < 60)) continue; // keine Burg in Reichweite einer Verlegung
    if (v.bought?.length || v.civic?.length) for (const k of specialSites(v).keys()) out.add(k);
    for (const k of landmarkSpots(v).keys()) {
      const [i, j] = k.split(",").map(Number) as Tile;
      out.add(key(v.x + i, v.y + j));
    }
    if (at >= Date.parse(v.created_at))
      for (const k of landmarkRefuges(v, seeds, at).keys()) out.add(k);
  }
  for (const l of links(seeds)) {
    const w = werkPlatz(l);
    if (w) out.add(key(...w));
  }
  for (const b of zwillingsbauten(seeds)) if (b.k !== null) out.add(b.k);
  return out;
}
/** 2 = fester Bauplatz, 1 = Siedlungsplanung irgendeines Dorfs, 0 = von niemandem verplant. */
function verplant(x: number, y: number, seeds: Seed[]): number {
  let m = planMemo.get(seeds);
  if (!m) {
    m = {
      reach: seeds.map((v) => reachOf(v, radiusOf(L1_AGE)) + 2),
      bau: festeBauten(seeds),
      tiles: new Map(),
    };
    planMemo.set(seeds, m);
  }
  const k = key(x, y),
    hit = m.tiles.get(k);
  if (hit !== undefined) return hit;
  const imPlan = (v: Seed, i: number) =>
    Math.abs(v.x - x) <= m.reach[i]! &&
    Math.abs(v.y - y) <= m.reach[i]! &&
    inSettlementPlan(x, y, v, L1_AGE);
  const r = m.bau.has(k) ? 2 : seeds.some(imPlan) ? 1 : 0;
  m.tiles.set(k, r);
  return r;
}
const fest = (x: number, y: number) =>
  x < 0 || y < 0 || x >= MAP || y >= MAP || !!sitzAt(x, y) || inMark(x, y) || inCourt(x, y);

/** Der billigste Weg von `a` nach `b` um alle Burgen herum; null, wenn das Gelände keinen lässt. */
function umweg(a: Tile, b: Tile, seeds: Seed[]): Tile[] | null {
  const x0 = Math.min(a[0], b[0]) - VERLEGT_REACH,
    x1 = Math.max(a[0], b[0]) + VERLEGT_REACH;
  const y0 = Math.min(a[1], b[1]) - VERLEGT_REACH,
    y1 = Math.max(a[1], b[1]) + VERLEGT_REACH;
  const cost = (x: number, y: number) => {
    if (x === b[0] && y === b[1]) return 1;
    if (fest(x, y)) return Infinity;
    const t = terrain(x, y);
    if (t === "deep" || t === "mountain") return 400;
    let c = isWater(t) ? 40 : t === "hill" ? 4 : t === "forest" ? 1.8 : 1;
    if (nearWonder(x, y) || baeume.has(key(x, y)) || pondTiles(seeds).has(key(x, y))) c += 60;
    return c + [0, 6, 60][verplant(x, y, seeds)]!; // nie durch einen Bau, wenn es anders geht
  };
  const g = new Map<number, number>([[key(...a), 0]]),
    from = new Map<number, number>(),
    done = new Set<number>(),
    goal = key(...b);
  for (;;) {
    // wenige hundert Kacheln, einmal je Burg und Straße: die einfache Suche genügt
    let k = -1,
      best = Infinity;
    for (const [i, c] of g) if (!done.has(i) && c < best) [k, best] = [i, c];
    if (k < 0) return null;
    if (k === goal) break;
    done.add(k);
    const [x, y] = tileOf(k);
    for (const [i, j] of NB4) {
      const nx = x + i,
        ny = y + j;
      if (nx < x0 || nx > x1 || ny < y0 || ny > y1) continue;
      const c = best + cost(nx, ny),
        n = key(nx, ny);
      if (c < (g.get(n) ?? Infinity)) {
        g.set(n, c);
        from.set(n, k);
      }
    }
  }
  const out: Tile[] = [];
  for (let k: number | undefined = goal; k !== undefined; k = from.get(k)) out.push(tileOf(k));
  return out.reverse();
}

/** Der Verlauf einer Straße um die Burgen herum, mit der Stelle jeder Kachel im alten Verlauf; null = unverändert. */
function umBurgen(l: Link, seeds: Seed[]): { link: Link; at: number[] } | null {
  const n = l.tiles.length;
  if (!l.tiles.some(([x, y]) => sitzAt(x, y))) return null;
  let tiles: Tile[] = [],
    at: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!sitzAt(...l.tiles[i]!)) {
      tiles.push(l.tiles[i]!);
      at.push(i);
      continue;
    }
    // bis zur letzten Kachel dieser Burg: Ein Verlauf, der sie zweimal streift, bekommt eine Umleitung, keine zwei
    let j = i;
    for (let m = i; m < Math.min(n, i + 8); m++) if (sitzAt(...l.tiles[m]!)) j = m;
    if (i === 0 || j === n - 1) return null; // nie: Jeder Dorfplatz hält SITZ_CORE Abstand
    const w = umweg(l.tiles[i - 1]!, l.tiles[j + 1]!, seeds);
    if (!w) return null;
    for (const [q, t] of w.slice(1, -1).entries()) {
      tiles.push(t);
      at.push(i + Math.round((q / Math.max(1, w.length - 3)) * (j - i)));
    }
    i = j;
  }
  // Schleifen fallen weg, wenn die Umleitung den eigenen Verlauf früher wieder trifft
  const last = new Map(tiles.map(([x, y], i) => [key(x, y), i]));
  const keep: number[] = [];
  for (let i = 0; i < tiles.length; i++) keep.push((i = last.get(key(...tiles[i]!))!));
  tiles = keep.map((i) => tiles[i]!);
  at = keep.map((i) => at[i]!);
  return { link: { ...l, tiles, water: tiles.map(([x, y]) => isWater(terrain(x, y))) }, at };
}

/**
 * Liegt ein Teil des Zwillingstors unter der Burg oder abseits der Umleitung, zieht das ganze Tor an die nächste passende Stelle
 * des gezeichneten Verlaufs: Brunnen, Plätze und Stände bleiben beisammen und an der Straße.
 */
function torAn(l: Link, u: { link: Link; at: number[] }, seeds: Seed[], wege: Wege) {
  const m = Math.floor(l.tiles.length / 2),
    neu = u.link.tiles,
    da = new Set(neu.map(([x, y]) => key(x, y))),
    teile = [-2, -1, 0, 1, 2];
  if (l.tiles.length < 7 || neu.length < 7) return;
  if (teile.every((d) => da.has(key(...l.tiles[m + d]!)))) return;
  let best = -1,
    bw = Infinity;
  for (let q = 2; q < neu.length - 2; q++) {
    let w = Math.abs(u.at[q]! - m);
    // auf der Kachel eines Marktstands steht außerhalb der Marktzeit manchmal ein Haus: kein Platz für den Brunnen
    if ([-2, 2].some((d) => key(...l.tiles[m + d]!) === key(...neu[q]!))) w += 40;
    // der Brunnen zählt am meisten: Auf seiner Kachel soll nie ein Haus des Dorfs stehen
    for (const d of teile)
      w += (u.link.water[q + d] ? 40 : 10 * verplant(...neu[q + d]!, seeds)) * (d ? 1 : 4);
    if (w < bw) [bw, best] = [w, q];
  }
  for (const d of teile) {
    const von = key(...l.tiles[m + d]!),
      nach = key(...neu[best + d]!);
    wege.tor.set(nach, von);
    wege.torVon.set(von, nach);
  }
}

/** Wohin dieser Teil des Tors jetzt zieht; undefined, wenn dort keiner ist oder am neuen Platz ein Haus steht. */
function torZiel(von: number, wege: Wege, seeds: Seed[], now: number): number | undefined {
  const nach = wege.torVon.get(von);
  if (nach === undefined || !twinSiteGet(von, seeds, now)) return undefined;
  const st = structureAt(...tileOf(nach), seeds, now);
  const frei = !st || FLAT.has(st.kind) || LAND.has(st.kind) || !!twinSiteGet(nach, seeds, now);
  return frei ? nach : undefined;
}

function wegeOf(seeds: Seed[]): Wege | null {
  if (!sitze().length) return null;
  const base = links(seeds);
  if (
    wegeMemo &&
    wegeMemo.seeds === seeds &&
    wegeMemo.base === base &&
    wegeMemo.stand === sitzStand()
  )
    return wegeMemo.wege;
  const wege: Wege = {
    list: [],
    raw: new Map(),
    neu: new Map(),
    weg: new Set(),
    tor: new Map(),
    torVon: new Map(),
  };
  const bleibt = new Set<number>();
  for (const l of base) {
    const u = umBurgen(l, seeds);
    if (!u) {
      wege.list.push(l);
      for (const [x, y] of l.tiles) bleibt.add(key(x, y));
      continue;
    }
    wege.list.push(u.link);
    wege.raw.set(u.link, l);
    const alt = new Set(l.tiles.map(([x, y]) => key(x, y)));
    u.link.tiles.forEach(([x, y], i) => {
      const k = key(x, y);
      bleibt.add(k);
      if (!alt.has(k) && !wege.neu.has(k)) wege.neu.set(k, { link: l, i: u.at[i]! });
    });
    for (const k of alt) wege.weg.add(k);
    torAn(l, u, seeds, wege);
  }
  for (const k of bleibt) wege.weg.delete(k);
  wegeMemo = { seeds, base, stand: sitzStand(), wege };
  return wege;
}

/** Die Handelsstraßen, wie sie auf der Karte verlaufen. Ohne Burg im Weg dieselben Objekte wie links(). */
export const linksView = (seeds: Seed[]): Link[] => wegeOf(seeds)?.list ?? links(seeds);
/** Die Straße der Berechnung zu einem gezeichneten Verlauf: Reisezeiten und Kalender hängen an ihr, nie am Umweg. */
export const rawLink = (l: Link): Link => wegeMemo?.wege.raw.get(l) ?? l;

// ---------------- Häuser ----------------
type Lage = { hin: Map<number, number>; her: Map<number, number> };
const LEER: Lage = { hin: new Map(), her: new Map() };

function frei(x: number, y: number, seeds: Seed[], now: number, wege: Wege): boolean {
  const k = key(x, y),
    st = structureAt(x, y, seeds, now);
  return (
    // offenes Land zählt wie unter der Burg selbst weiter; ein freier Platz ohne Feld wäre bald überwachsen, das Haus zöge um
    (!st || LAND.has(st.kind)) &&
    !fest(x, y) &&
    buildable(terrain(x, y)) &&
    !baeume.has(k) &&
    !wege.neu.has(k) &&
    !nearWonder(x, y) &&
    !pondTiles(seeds).has(k) &&
    !onRoadCourse(x, y, seeds, now)
  );
}

/** Was unter den Burgen stünde, und wo es stattdessen steht. */
function lageOf(seeds: Seed[], now: number): Lage {
  const alle = sitze();
  if (!alle.length) return LEER;
  const stand = `${sitzStand()}|${baumStand}|${cacheTick(now)}|${labVersion()}`;
  if (lageMemo && lageMemo.seeds === seeds && lageMemo.stand === stand) return lageMemo.lage;
  const wege = wegeOf(seeds)!,
    lage: Lage = { hin: new Map(), her: new Map() };
  for (const r of [...alle].sort((a, b) => (a.seed_id < b.seed_id ? -1 : 1))) {
    for (const [x, y] of [
      [r.x, r.y],
      [r.x - 1, r.y],
      [r.x, r.y - 1],
      [r.x - 1, r.y - 1],
    ] as const) {
      if (torZiel(key(x, y), wege, seeds, now) !== undefined) continue; // steht mit dem Tor an der Straße
      const st = structureAt(x, y, seeds, now);
      if (!st || FLAT.has(st.kind) || SCHMUCK.has(st.kind)) continue;
      // zuerst Plätze, die kein Dorf verplant hat: Dort bleibt das Haus für immer stehen
      let ziel = -1;
      for (const nurFrei of [true, false]) {
        // Abstand 2: Neben der Burg bleibt Raum für Weg und Bild
        for (let d = 2; d <= VERLEGT_REACH && ziel < 0; d++) {
          let best = Infinity;
          for (let j = -d - 1; j <= d; j++)
            for (let i = -d - 1; i <= d; i++) {
              if (i !== -d - 1 && i !== d && j !== -d - 1 && j !== d) continue;
              const a = r.x + i,
                b = r.y + j;
              // von den gleich weiten der Platz, der dem Dorfplatz am nächsten ist; Wald nur, wenn sonst keiner frei ist
              const w =
                Math.hypot(a - st.seed.x, b - st.seed.y) + (terrain(a, b) === "forest" ? 8 : 0);
              if (w >= best || lage.her.has(key(a, b)) || !frei(a, b, seeds, now, wege)) continue;
              if (nurFrei && verplant(a, b, seeds)) continue;
              best = w;
              ziel = key(a, b);
            }
        }
        if (ziel >= 0) break;
      }
      if (ziel < 0) continue; // das Haus zählt weiter, nur sein Bild fehlt
      lage.hin.set(key(x, y), ziel);
      lage.her.set(ziel, key(x, y));
    }
  }
  lageMemo = { seeds, stand, lage };
  return lage;
}

/** Was auf dieser Kachel der Karte zu sehen ist. Ohne Burg genau structureAt. */
export function structureView(x: number, y: number, seeds: Seed[], now: number): Structure | null {
  if (!sitze().length) return structureAt(x, y, seeds, now);
  if (sitzAt(x, y)) return null;
  const k = key(x, y),
    her = lageOf(seeds, now).her.get(k);
  if (her !== undefined) return structureAt(...tileOf(her), seeds, now);
  const st = structureAt(x, y, seeds, now),
    wege = wegeOf(seeds)!;
  const teil = wege.tor.get(k),
    hier = torZiel(k, wege, seeds, now) !== undefined;
  if (teil !== undefined && torZiel(teil, wege, seeds, now) !== undefined)
    return structureAt(...tileOf(teil), seeds, now);
  if (hier) return wege.weg.has(k) ? null : { kind: "street", seed: st!.seed, v: st!.v };
  if (wege.weg.has(k)) {
    if (st?.kind === "road" || st?.kind === "bridge") return null;
    // das Pflaster einer Zwillingsstraße geht mit ihr, eine Gasse des Dorfs selbst bleibt
    if (
      st?.kind === "street" &&
      !seeds.some((v) => Math.hypot(v.x - x, v.y - y) < 60 && onVillageLane(x, y, v, L1_AGE))
    )
      return null;
  }
  const neu = wege.neu.get(k);
  if (!neu || (st && !LAND.has(st.kind))) return st;
  // dieselbe Regel wie roadAt in world.ts, gemessen am alten Verlauf: Die Umleitung ist so weit gebaut wie die Straße
  const n = neu.link.tiles.length;
  if (
    now < neu.link.since ||
    Math.min(neu.i, n - 1 - neu.i) > (roadProgress(neu.link, now) * n) / 2
  )
    return st;
  const kind = isWater(terrain(x, y)) ? "bridge" : isTwin(neu.link, seeds, now) ? "street" : "road";
  return { kind, seed: neu.link.a, v: hash(x, y, 5) };
}

/** Kachel der Berechnung → Kachel auf der Karte (dieselbe, solange keine Burg darauf steht). */
export function tileView(t: Tile, seeds: Seed[], now: number): Tile {
  if (!sitze().length) return t;
  const tor = torZiel(key(t[0], t[1]), wegeOf(seeds)!, seeds, now);
  if (tor !== undefined) return tileOf(tor);
  if (!sitzAt(t[0], t[1])) return t;
  const z = lageOf(seeds, now).hin.get(key(t[0], t[1]));
  return z === undefined ? t : tileOf(z);
}
/** Kachel auf der Karte → Kachel der Berechnung (Gegenstück zu tileView). */
export function tileOrigin(x: number, y: number, seeds: Seed[], now: number): Tile {
  if (!sitze().length) return [x, y];
  const wege = wegeOf(seeds)!,
    tor = wege.tor.get(key(x, y));
  if (tor !== undefined && torZiel(tor, wege, seeds, now) !== undefined) return tileOf(tor);
  const h = lageOf(seeds, now).her.get(key(x, y));
  return h === undefined ? [x, y] : tileOf(h);
}
/** Trägt die Kachel ein verlegtes Haus oder eine Umleitung? Dort baut und pflanzt niemand. */
export function verlegtAuf(
  x: number,
  y: number,
  seeds: Seed[],
  now: number,
): "taken" | "road" | null {
  if (!sitze().length) return null;
  const k = key(x, y);
  return lageOf(seeds, now).her.has(k) ? "taken" : wegeOf(seeds)!.neu.has(k) ? "road" : null;
}
/** Stand der Verlegungen, für Zwischenspeicher der Zeichnung; leer ohne Burg. */
export function lageStand(seeds: Seed[], now: number): string {
  if (!sitze().length) return "";
  return `${sitzStand()}:${[...lageOf(seeds, now).her].join(";")}`;
}
