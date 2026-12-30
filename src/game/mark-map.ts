/**
 * Die Brookmark als Ort (Fassung 2 von „Die strittige Mark“, Teil B): Grundriss auf dem freigegebenen Feld von 72 × 52
 * Kacheln (mark-field.ts). Für alle Spieler einer Karte gleich, reine Konstanten, nie aus der Datenbank und ohne Einfluss
 * auf Dörfer, Wirtschaft oder Gelände. Vorbild ist der Fürstenhof (court.ts).
 *
 * Verbindlich sind die räumlichen Beziehungen aus Fassung 2 (mark-map.test.ts): Bach zwischen den Dörfern, nur Furt und
 * Steg führen hinüber, Stein, alte Pfähle und Turm liegen auf einer Geraden, das Bruch trägt nur auf dem Damm. Die
 * Zahlen dieser Fassung sind seit dem Beschluss von Stephan vom 30.12.2026 ebenso verbindlich, samt der drei angenommenen
 * Abweichungen von Fassung 2 (Kloster, Bruch, Mettes Haus). Abgleich aller Orte: docs/rittergeschichte.md.
 */
import { MARK_H, MARK_W, inMark, markCorner } from "./mark-field";
import { MARK_ORTE, type MarkOrt } from "./story/orte";
import type { Kind } from "./world";

type P = readonly [number, number];
/** Alle Kacheln einer gebrochenen Linie. */
function linie(p: readonly P[]): P[] {
  const out = new Map<number, P>();
  for (let k = 1; k < p.length; k++) {
    const [a, b] = p[k - 1]!;
    const [c, d] = p[k]!;
    const n = Math.max(Math.abs(c - a), Math.abs(d - b)) * 3;
    for (let i = 0; i <= n; i++) {
      const x = Math.round(a + ((c - a) * i) / n);
      const y = Math.round(b + ((d - b) * i) / n);
      out.set(y * MARK_W + x, [x, y]);
    }
  }
  return [...out.values()];
}

/** Heutiger Lauf des Grenzbachs, vom Waldrand bis ins Bruch; altes, trockenes Bett; Damm; Wege. Auch fürs Zeichnen. */
export const BACH: readonly P[] = [
  [38, 5],
  [37, 8],
  [33, 12],
  [30, 16],
  [29, 22],
  [28, 28],
  [28, 31],
  [31, 33],
  [34, 36],
];
export const ALTBETT: readonly P[] = [
  [37, 8],
  [35, 12],
  [35, 30],
  [34, 36],
];
export const DAMM: readonly P[] = [
  [11, 32],
  [13, 34],
  [17, 36],
  [26, 41],
  [35, 45],
];
/** Verfallene Fortsetzung zum Kloster, nicht begehbar. */
export const ALTER_DAMM: readonly P[] = [
  [36, 43],
  [44, 38],
  [52, 34],
];
export const BRUCH = [6, 34, 66, 49] as const;
export const WEGE: readonly (readonly P[])[] = [
  [
    [0, 22],
    [5, 22],
    [19, 22],
    [28, 22],
    [32, 22],
    [47, 22],
    [50, 18],
    [51, 11],
    [55, 11],
    [58, 12],
    [62, 13],
  ],
  // zur Pforte der Klausur
  [
    [58, 12],
    [60, 11],
  ],
  [
    [5, 22],
    [9, 14],
    [16, 9],
    [26, 6],
    [34, 8],
  ],
  [
    [5, 22],
    [9, 27],
    [11, 32],
  ],
  [
    [16, 9],
    [20, 13],
    [17, 20],
    [12, 29],
    [11, 32],
  ],
  [
    [19, 22],
    [14, 26],
  ],
  [
    [19, 22],
    [22, 26],
  ],
  [
    [32, 22],
    [32, 30],
  ],
];
/** Furt mit Steg: die einzigen begehbaren Kacheln des Bachs. */
export const STEG = { x0: 28, y0: 22, x1: 31, y1: 23 } as const;
export const PFAEHLE: readonly P[] = [
  [35, 21],
  [35, 23],
];
export const KAMP: readonly P[] = [
  [33, 27],
  [33, 28],
  [33, 29],
  [32, 27],
];

export type MarkBau = { kind: Kind; x: number; y: number; v: number };
/** Häuser, je auf ihrer Kachel. */
export const MARK_BAUTEN: readonly MarkBau[] = [
  // Oldenhorst
  { kind: "farmhouse", x: 16, y: 20, v: 1 },
  { kind: "farmhouse", x: 19, y: 19, v: 2 },
  { kind: "barn", x: 22, y: 20, v: 1 },
  { kind: "farmhouse", x: 23, y: 25, v: 3 },
  { kind: "hut", x: 13, y: 25, v: 1 },
  // Wendhagen
  { kind: "farmhouse", x: 44, y: 20, v: 2 },
  { kind: "farmhouse", x: 47, y: 20, v: 3 },
  { kind: "granary", x: 50, y: 21, v: 0 },
  { kind: "farmhouse", x: 44, y: 24, v: 1 },
  { kind: "hut", x: 49, y: 25, v: 2 },
  // Sankt Marien
  { kind: "steinhaus", x: 63, y: 13, v: 0 },
  { kind: "granary", x: 56, y: 14, v: 0 },
  // Gesches Kate
  { kind: "hut", x: 12, y: 34, v: 3 },
];
export const BRUNNEN: P = [20, 23];
export const TURM: P = [35, 44];
export const STEIN: P = [35, 8];
export const ZEICHEN: P = [6, 21];
export const FEUER: P = [21, 14];
/** Klostermauer mit dem Tor im Westen; das Torhaus steht über der Öffnung, der Weg führt hindurch. */
export const MAUER = { x0: 52, y0: 4, x1: 65, y1: 16, tor: 11 as number };
/** Klausur in einem Bild: Kirche im Norden, Kreuzgang, Kapitelsaal im Osten, Pforte im Süden. 4 × 4 Kacheln. */
export const KLAUSUR = { x0: 58, y0: 7, x1: 61, y1: 10 } as const;
/** Innerhalb der Mauer: Baumgarten im Nordwesten und Osten, Kräuter- und Gemüsebeete im Süden. Alles gesperrt. */
export const OBST: readonly P[] = [
  [54, 6],
  [56, 6],
  [55, 8],
  [53, 8],
  [64, 6],
  [64, 10],
];
export const BEETE: readonly P[] = [
  [58, 14],
  [59, 14],
  [58, 15],
  [59, 15],
];
export const TORF: readonly P[] = [
  [16, 40],
  [22, 45],
  [44, 41],
  [50, 45],
  [29, 47],
  [9, 38],
];

export type Grund =
  "bach" | "altbett" | "bruch" | "damm" | "kuppe" | "steg" | "weg" | "kamp" | "frei";
type Kachel = { grund: Grund; fest: boolean; kahl: boolean };

let feld: Kachel[] | null = null;
function grundriss(): Kachel[] {
  if (feld) return feld;
  const f: Kachel[] = Array.from({ length: MARK_W * MARK_H }, () => ({
    grund: "frei",
    fest: false,
    kahl: false,
  }));
  const drin = (x: number, y: number) => x >= 0 && y >= 0 && x < MARK_W && y < MARK_H;
  const setze = (x: number, y: number, grund: Grund, fest: boolean) => {
    if (drin(x, y)) f[y * MARK_W + x] = { grund, fest, kahl: true };
  };
  const breit = (p: readonly P[], g: Grund, fest: boolean, quer: readonly P[]) => {
    for (const [x, y] of linie(p))
      for (const [i, j] of [[0, 0] as const, ...quer]) setze(x + i, y + j, g, fest);
  };
  for (let y = BRUCH[1]; y <= BRUCH[3]; y++)
    for (let x = BRUCH[0]; x <= BRUCH[2]; x++) setze(x, y, "bruch", true);
  for (const w of WEGE) breit(w, "weg", false, []);
  for (const [x, y] of linie(ALTBETT)) if (y < BRUCH[1]) setze(x, y, "altbett", false);
  for (const [x, y] of KAMP) setze(x, y, "kamp", false);
  breit(BACH, "bach", true, [[1, 0]]);
  for (let y = STEG.y0; y <= STEG.y1; y++)
    for (let x = STEG.x0; x <= STEG.x1; x++) setze(x, y, "steg", false);
  breit(DAMM, "damm", false, [
    [1, 0],
    [0, 1],
  ]);
  for (let y = 43; y <= 47; y++) for (let x = 33; x <= 37; x++) setze(x, y, "kuppe", false);
  // Wände, Mauer und Einzelstücke sperren; um sie herum steht kein wilder Baum
  const sperre = (x: number, y: number) => {
    if (drin(x, y)) f[y * MARK_W + x] = { ...f[y * MARK_W + x]!, fest: true };
  };
  const kahl = (x: number, y: number, r: number) => {
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++)
        if (drin(x + i, y + j))
          f[(y + j) * MARK_W + x + i] = { ...f[(y + j) * MARK_W + x + i]!, kahl: true };
  };
  for (const b of MARK_BAUTEN) {
    sperre(b.x, b.y);
    kahl(b.x, b.y, 2);
  }
  for (const [x, y] of [BRUNNEN, TURM, STEIN, ZEICHEN, FEUER, ...PFAEHLE]) {
    sperre(x, y);
    kahl(x, y, 1);
  }
  kahl(TURM[0], TURM[1], 3);
  for (let x = MAUER.x0; x <= MAUER.x1; x++)
    for (let y = MAUER.y0; y <= MAUER.y1; y++) {
      kahl(x, y, 0);
      const rand = x === MAUER.x0 || x === MAUER.x1 || y === MAUER.y0 || y === MAUER.y1;
      if (rand && !(x === MAUER.x0 && y === MAUER.tor)) sperre(x, y);
      if (x >= KLAUSUR.x0 && x <= KLAUSUR.x1 && y >= KLAUSUR.y0 && y <= KLAUSUR.y1) sperre(x, y);
    }
  for (const [x, y] of [...OBST, ...BEETE]) sperre(x, y);
  for (const [x, y] of Object.values(MARK_ORTE)) kahl(x, y, 1);
  return (feld = f);
}

/** Kachel des Grundrisses, in Abständen von der Nordwestecke; außerhalb null. */
export const markLocal = (i: number, j: number): Readonly<Kachel> | null =>
  i >= 0 && j >= 0 && i < MARK_W && j < MARK_H ? grundriss()[j * MARK_W + i]! : null;
const an = (x: number, y: number) => {
  if (!inMark(x, y)) return null;
  const [cx, cy] = markCorner()!;
  return markLocal(x - cx, y - cy);
};

/** Hier steht oder fließt etwas: Niemand geht hindurch. */
export const markSolid = (x: number, y: number): boolean => an(x, y)?.fest ?? false;
/** Hier wächst kein wilder Baum und liegt kein Findling (nur Darstellung). */
export const markBare = (x: number, y: number): boolean => an(x, y)?.kahl ?? false;
/** Kartenkachel eines Orts der Geschichte; null auf einer Karte ohne Mark. */
export function markPlace(ort: MarkOrt): [number, number] | null {
  const c = markCorner();
  return c ? [c[0] + MARK_ORTE[ort][0], c[1] + MARK_ORTE[ort][1]] : null;
}
