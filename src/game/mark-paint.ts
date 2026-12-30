/**
 * Zeichnet die Brookmark (mark-map.ts) mit vorhandenen Bildern des Spiels. Der Boden (Bach, Bruch, Damm, Wege) wird in die
 * gebackenen Bodenkacheln gemalt und kostet danach nichts; Häuser, Einzelstücke und Figuren zeichnet render.ts kachelweise.
 *
 * Gemeinsam für alle ist der neutrale Zustand. Was der eigene Ritter verändert hat (Wegzeichen, freigeschnittener Stein,
 * neuer Steg, Hochwasser in Aufgabe 8), kommt aus dem eigenen Stand und ist nur für ihn zu sehen (setMarkScene).
 */
import { MARK_H, MARK_W, markCorner } from "./mark-field";
import {
  ALTBETT,
  ALTER_DAMM,
  BACH,
  BEETE,
  BRUCH,
  BRUNNEN,
  DAMM,
  FEUER,
  KAMP,
  KLAUSUR,
  MARK_BAUTEN,
  MAUER,
  OBST,
  PFAEHLE,
  STEG,
  STEIN,
  TORF,
  TURM,
  WEGE,
  ZEICHEN,
  type MarkBau,
} from "./mark-map";

type C = CanvasRenderingContext2D;
type P = readonly [number, number];
export type MarkZeichen = "steht" | "liegt" | "gerichtet" | "kraemer";
export type MarkFigure = { id: string; x: number; y: number; important: boolean };
export type MarkScene = {
  figures: readonly MarkFigure[];
  /** Orte ohne Figur, an denen es etwas zu untersuchen gibt. */
  spots: readonly { x: number; y: number; important: boolean }[];
  zeichen: MarkZeichen;
  steinFrei: boolean;
  stegNeu: boolean;
  flut: boolean;
};
export const NEUTRAL: MarkScene = {
  figures: [],
  spots: [],
  zeichen: "steht",
  steinFrei: false,
  stegNeu: false,
  flut: false,
};
let scene: MarkScene = NEUTRAL;
export const setMarkScene = (s: MarkScene) => {
  scene = s;
};
export const markScene = () => scene;

export type MarkPiece =
  | { art: "bau"; bau: MarkBau }
  | {
      art:
        "brunnen" | "turm" | "stein" | "zeichen" | "feuer" | "pfahl" | "torf" | "tor" | "klausur";
    }
  | { art: "mauer"; arme: readonly P[] }
  | { art: "obst"; sorte: "cherry" | "quince" }
  /** `rand`: Seiten ohne Nachbarbeet, dort steht die Einfassung (Nord, Ost, Süd, West). */
  | { art: "beet"; rand: boolean[] };
/** Erst die hinteren, dann die vorderen Nachbarn. */
const RICHTUNG: readonly P[] = [
  [-1, 0],
  [0, -1],
  [1, 0],
  [0, 1],
];
let pieces: Map<number, MarkPiece> | null = null;
/** Einzelstücke und Häuser nach Kachel (j · MARK_W + i). */
function byTile(): Map<number, MarkPiece> {
  if (pieces) return pieces;
  const m = new Map<number, MarkPiece>();
  const put = ([i, j]: P, p: MarkPiece) => void m.set(j * MARK_W + i, p);
  // jede Mauerkachel reicht von der Mitte bis zu ihren Nachbarn, so schließen auch die Ecken und das Tor
  const { x0, y0, x1, y1, tor } = MAUER;
  const wand = (x: number, y: number) =>
    x >= x0 && x <= x1 && y >= y0 && y <= y1 && (x === x0 || x === x1 || y === y0 || y === y1);
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++) {
      if (!wand(x, y)) continue;
      if (x === x0 && y === tor) put([x, y], { art: "tor" });
      else put([x, y], { art: "mauer", arme: RICHTUNG.filter(([i, j]) => wand(x + i, y + j)) });
    }
  // auf der Kachel gezeichnet, nach der alles hinter und vor der alles vor dem Bau an der Reihe ist
  put([KLAUSUR.x1 - 1, KLAUSUR.y1 - 2], { art: "klausur" });
  for (const bau of MARK_BAUTEN) put([bau.x, bau.y], { art: "bau", bau });
  OBST.forEach((p, i) => put(p, { art: "obst", sorte: i % 3 === 1 ? "quince" : "cherry" }));
  const beet = (x: number, y: number) => BEETE.some((b) => b[0] === x && b[1] === y);
  for (const [x, y] of BEETE)
    put([x, y], {
      art: "beet",
      rand: [!beet(x, y - 1), !beet(x + 1, y), !beet(x, y + 1), !beet(x - 1, y)],
    });
  put(BRUNNEN, { art: "brunnen" });
  put(TURM, { art: "turm" });
  put(STEIN, { art: "stein" });
  put(ZEICHEN, { art: "zeichen" });
  put(FEUER, { art: "feuer" });
  for (const p of PFAEHLE) put(p, { art: "pfahl" });
  for (const p of TORF) put(p, { art: "torf" });
  return (pieces = m);
}
export function markPieceAt(x: number, y: number): MarkPiece | undefined {
  const c = markCorner();
  if (!c) return undefined;
  const i = x - c[0];
  const j = y - c[1];
  return i >= 0 && j >= 0 && i < MARK_W && j < MARK_H ? byTile().get(j * MARK_W + i) : undefined;
}
/** Berührt dieser Kachelbereich das Feld? */
export function markTouches(x0: number, x1: number, y0: number, y1: number): boolean {
  const c = markCorner();
  return !!c && x1 >= c[0] - 1 && x0 <= c[0] + MARK_W && y1 >= c[1] - 1 && y0 <= c[1] + MARK_H;
}

type Tools = {
  iso: (x: number, y: number) => readonly [number, number];
  texture: (c: C, k: "dirt" | "water" | "forest" | "grass") => CanvasPattern | null;
  hash: (x: number, y: number, k: number) => number;
  winter: boolean;
};
/** Weicher Zug durch die Punkte einer Linie, in Kartenkoordinaten. */
function zug(c: C, at: (p: P) => P, p: readonly P[]) {
  c.beginPath();
  const q = p.map(at);
  c.moveTo(q[0]![0], q[0]![1]);
  for (let i = 1; i < q.length - 1; i++) {
    const a = q[i]!;
    const b = q[i + 1]!;
    c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  }
  const e = q[q.length - 1]!;
  c.lineTo(e[0], e[1]);
}

/** Boden der Mark; der Aufrufer beschneidet auf seine Bodenkachel. */
export function drawMarkGround(c: C, o: Tools) {
  const ecke = markCorner();
  if (!ecke) return;
  const at = ([i, j]: P) => o.iso(ecke[0] + i, ecke[1] + j);
  const mitte = ([i, j]: P) => at([i + 0.5, j]);
  c.save();
  c.lineCap = "round";
  c.lineJoin = "round";
  // das Bruch: dunkler, nasser Grund mit ausgefranstem Rand
  const [bx0, by0, bx1, by1] = BRUCH;
  const rand: P[] = [];
  const n = 14;
  const aus = (a: number, b: number, t: number) => a + ((b - a) * t) / n;
  const w = (k: number) => (o.hash(ecke[0] + k, ecke[1], 611) - 0.5) * 2.2;
  for (let t = 0; t < n; t++) rand.push([aus(bx0, bx1, t), by0 + w(t)]);
  for (let t = 0; t < n; t++) rand.push([bx1 + w(20 + t), aus(by0, by1, t)]);
  for (let t = 0; t < n; t++) rand.push([aus(bx1, bx0, t), by1 + w(40 + t)]);
  for (let t = 0; t < n; t++) rand.push([bx0 + w(60 + t), aus(by1, by0, t)]);
  const moor = () => {
    zug(c, at, [...rand, rand[0]!]);
    c.closePath();
  };
  moor();
  c.fillStyle = o.texture(c, "forest") ?? "#5c6442";
  c.fill();
  moor();
  c.fillStyle = o.winter ? "rgba(70,78,84,0.45)" : "rgba(40,36,22,0.5)";
  c.fill();
  // Tümpel und Schilf, fest gestreut
  for (let j = by0 + 1; j < by1; j++)
    for (let i = bx0 + 1; i < bx1; i++) {
      const h = o.hash(ecke[0] + i, ecke[1] + j, 620);
      const [x, y] = at([i, j]);
      if (h < 0.07) {
        c.fillStyle = o.winter ? "rgba(196,210,220,0.75)" : "rgba(38,52,58,0.7)";
        c.beginPath();
        c.ellipse(x, y, 7 + h * 60, 3 + h * 26, 0, 0, 7);
        c.fill();
      } else if (h > 0.82) {
        c.strokeStyle = o.winter ? "rgba(150,140,110,0.8)" : "rgba(126,130,70,0.85)";
        c.lineWidth = 0.5;
        c.beginPath();
        for (let b = -2; b <= 2; b++) {
          c.moveTo(x + b * 1.1, y + 1);
          c.lineTo(x + b * 1.5 + (h - 0.9) * 6, y - 3 - Math.abs(b) * 0.4);
        }
        c.stroke();
      }
    }
  // Wege
  const erde = o.texture(c, "dirt") ?? "#c49e6c";
  for (const weg of WEGE) {
    zug(c, at, weg);
    c.strokeStyle = "rgba(70,52,28,0.25)";
    c.lineWidth = 7.5;
    c.stroke();
    c.strokeStyle = erde;
    c.lineWidth = 5.5;
    c.globalAlpha = o.winter ? 0.55 : 1;
    c.stroke();
    c.globalAlpha = 1;
  }
  // altes, trockenes Bett: flache Rinne
  zug(c, at, ALTBETT);
  c.strokeStyle = "rgba(96,84,54,0.38)";
  c.lineWidth = 13;
  c.stroke();
  c.strokeStyle = "rgba(178,164,122,0.4)";
  c.lineWidth = 6;
  c.stroke();
  // Eggerts Bruchkamp
  for (const [i, j] of KAMP) {
    const [x, y] = at([i, j]);
    c.fillStyle = erde;
    c.beginPath();
    c.moveTo(x, y - 8);
    c.lineTo(x + 16, y);
    c.lineTo(x, y + 8);
    c.lineTo(x - 16, y);
    c.closePath();
    c.fill();
    c.strokeStyle = o.winter ? "rgba(110,96,70,0.6)" : "rgba(186,158,74,0.9)";
    c.lineWidth = 1;
    for (let k = -3; k <= 3; k++) {
      c.beginPath();
      c.moveTo(x + k * 4 - 6, y - 3 + k * 0.2);
      c.lineTo(x + k * 4 + 2, y + 1 + k * 0.2);
      c.stroke();
    }
  }
  // der Grenzbach, heutiger Lauf; er kommt aus einer Quelle und verliert sich in einem Tümpel im Bruch
  for (const [q, b] of [
    [BACH[0]!, 17],
    [BACH[BACH.length - 1]!, 34],
  ] as const) {
    const [x, y] = mitte(q);
    c.fillStyle = "rgba(72,62,38,0.55)";
    c.beginPath();
    c.ellipse(x, y, b * 1.18, b * 0.62, 0, 0, 7);
    c.fill();
    c.fillStyle = o.texture(c, "water") ?? "#7fa6b4";
    c.beginPath();
    c.ellipse(x, y, b, b * 0.5, 0, 0, 7);
    c.fill();
  }
  zug(c, mitte, BACH);
  c.strokeStyle = "rgba(72,62,38,0.6)";
  c.lineWidth = 24;
  c.stroke();
  c.strokeStyle = o.texture(c, "water") ?? "#7fa6b4";
  c.lineWidth = 19;
  c.stroke();
  c.strokeStyle = "rgba(255,255,255,0.16)";
  c.lineWidth = 6;
  c.stroke();
  // Knüppeldamm, heil und verfallen, und die Sandkuppe des Turms
  const knueppel = (p: readonly P[], heil: boolean) => {
    const q = p.map(at);
    for (let k = 1; k < q.length; k++) {
      const [ax, ay] = q[k - 1]!;
      const [ex, ey] = q[k]!;
      const l = Math.hypot(ex - ax, ey - ay);
      const nx = -(ey - ay) / l;
      const ny = (ex - ax) / l;
      for (let s = 0; s < l; s += 3.2) {
        if (!heil && o.hash(Math.round(ax + s), k, 640) < 0.62) continue;
        const x = ax + ((ex - ax) * s) / l;
        const y = ay + ((ey - ay) * s) / l;
        c.strokeStyle = heil ? "#7a5c38" : "rgba(84,66,44,0.7)";
        c.lineWidth = 2.1;
        c.beginPath();
        c.moveTo(x - nx * 6.5, y - ny * 6.5);
        c.lineTo(x + nx * 6.5, y + ny * 6.5);
        c.stroke();
        c.strokeStyle = "rgba(214,184,138,0.45)";
        c.lineWidth = 0.6;
        c.stroke();
      }
    }
  };
  const [tx, ty] = at(TURM);
  for (const [g, a] of [
    [1.16, 0.3],
    [1.06, 0.45],
    [0.94, 0.8],
  ] as const) {
    c.fillStyle = o.winter ? `rgba(206,200,182,${a})` : `rgba(196,176,128,${a})`;
    c.beginPath();
    c.ellipse(tx, ty + 6, 62 * g, 32 * g, 0, 0, 7);
    c.fill();
  }
  knueppel(ALTER_DAMM, false);
  knueppel(DAMM, true);
  c.restore();
}

/** Steg über die Furt: alt und geflickt, nach dem Frieden neu. Live, weil er sich je Ritter unterscheidet. */
export function drawMarkSteg(c: C, iso: Tools["iso"], bohle: string) {
  const ecke = markCorner();
  if (!ecke) return;
  const y = (STEG.y0 + STEG.y1) / 2;
  const [ax, ay] = iso(ecke[0] + STEG.x0 - 0.7, ecke[1] + y);
  const [ex, ey] = iso(ecke[0] + STEG.x1 + 0.7, ecke[1] + y);
  const l = Math.hypot(ex - ax, ey - ay);
  c.save();
  c.lineCap = "butt";
  for (let s = 0, k = 0; s <= l; s += 3, k++) {
    const x = ax + ((ex - ax) * s) / l;
    const yy = ay + ((ey - ay) * s) / l;
    const alt = !scene.stegNeu && k % 4 === 1;
    c.strokeStyle = scene.stegNeu ? "#b98d55" : alt ? "#c9a56c" : bohle;
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(x - 7, yy + 3.5);
    c.lineTo(x + 7 + (alt ? 1.5 : 0), yy - 3.5);
    c.stroke();
  }
  c.strokeStyle = "rgba(60,42,22,0.8)";
  c.lineWidth = 0.9;
  for (const k of [-1, 1]) {
    c.beginPath();
    c.moveTo(ax + k * 7, ay - k * 3.5 - 5);
    c.lineTo(ex + k * 7, ey - k * 3.5 - 5);
    c.stroke();
  }
  c.restore();
}
/** Aufgabe 8: Das Wasser findet für einen Tag sein altes Bett. */
export function drawMarkFlood(c: C, iso: Tools["iso"], t: number) {
  const ecke = markCorner();
  if (!ecke || !scene.flut) return;
  c.save();
  c.lineCap = "round";
  for (const [p, b, a] of [
    [ALTBETT, 20, 0.62],
    [BACH, 44, 0.42],
  ] as const) {
    zug(c, ([i, j]) => iso(ecke[0] + i + 0.5, ecke[1] + j), p);
    c.strokeStyle = `rgba(110,142,150,${a + Math.sin(t / 900) * 0.04})`;
    c.lineWidth = b;
    c.stroke();
  }
  c.restore();
}

/** Gezeichnete Figur oder Untersuchungsstelle, in Weltpunkten; `tile` ist ihre Kachel. */
export type StorySpot = {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly tile: readonly [number, number];
  /** Darüber steht eine Sprechblase. */
  readonly important: boolean;
};
/**
 * Worauf der Spieler tippt: die nächste Figur oder Stelle. Es zählt der ganze Streifen von den Füßen bis zum Kopf, mit
 * Sprechblase bis zu deren Mitte (`mark` Weltpunkte über den Füßen).
 */
export function storyAt(
  spots: readonly StorySpot[],
  wx: number,
  wy: number,
  reach: number,
  mark: number,
): StorySpot | null {
  let best: StorySpot | null = null;
  let d = reach;
  for (const s of spots) {
    const top = s.y - (s.important ? mark : 5);
    const h = Math.hypot(s.x - wx, wy - Math.min(s.y, Math.max(top, wy)));
    if (h < d) {
      d = h;
      best = s;
    }
  }
  return best;
}
