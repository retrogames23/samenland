/**
 * Die festen Orte der Rittergeschichte (Fassung 2, Teil B). Zwanzig liegen in der Mark, als Abstand von der Nordwestecke
 * des freigegebenen Felds (mark-field.ts); zwei liegen außerhalb. Hier steht nur Geometrie: Server und Regeln kennen keine
 * Orte, und eine Zahl zu ändern ändert keinen Fortschritt.
 */
export const AUSSEN = ["dorf", "hof"] as const;
export const MARK_ORTE = {
  gabelung: [5, 22],
  waldrand: [16, 9],
  feuerstelle: [20, 13],
  gleise: [12, 29],
  oldenhorst: [19, 22],
  eggert: [22, 26],
  mette: [14, 26],
  moorrand: [11, 32],
  kate: [13, 35],
  turm: [35, 46],
  stein: [36, 9],
  furt: [27, 22],
  altbett: [36, 22],
  kamp: [32, 31],
  wendhagen: [47, 22],
  tor: [51, 10],
  wirtschaftshof: [55, 13],
  kreuzgang: [58, 10],
  kapitelsaal: [58, 9],
  abtshaus: [62, 12],
} as const satisfies Record<string, readonly [number, number]>;
export type MarkOrt = keyof typeof MARK_ORTE;
export type Ort = MarkOrt | (typeof AUSSEN)[number];
export const ORTE = [...AUSSEN, ...(Object.keys(MARK_ORTE) as MarkOrt[])] as readonly Ort[];
export const inDerMark = (o: string): o is MarkOrt => Object.hasOwn(MARK_ORTE, o);
