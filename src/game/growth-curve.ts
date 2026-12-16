/**
 * Wachstumskurve B (Beschluss P2-B01): Haushalte eines Ortes nach Wachstumsstunden. Stützstellen unverändert aus der
 * freigegebenen Datei kurve_b.json (Entscheidungsgrundlage Phase 2); dazwischen linear, davor und danach konstant.
 * Hier nur als Bedarfsgröße der Dorfplanung (AP3-3) verwendet — keine Einzugs-, Nahrungs- oder Wohlstandsregel.
 */
export const KURVE_B: readonly (readonly [number, number])[] = [[0, 2], [12, 8.3], [24, 13.17], [48, 20.9], [100, 34.07], [168, 48.13], [240, 61.04], [300, 70.82], [360, 79.96], [420, 88.61], [500, 99.52], [560, 107.32], [640, 117.3], [720, 126.88], [800, 136.1], [900, 147.2], [1000, 157.9], [1500, 326.9], [2160, 393.8], [3200, 574.8], [4380, 664.7], [6377, 1461.1], [6400, 1464.4], [8760, 1645.4], [10000, 2208.1], [20000, 4416.3]];
/** Haushalte nach Kurve B bei `h` Wachstumsstunden. */
export function kurveB(h: number): number {
  const B = KURVE_B;
  if (!(h > 0)) return B[0]![1];
  for (let i = 1; i < B.length; i++) if (h <= B[i]![0]) { const [a, x] = B[i - 1]!, [b, y] = B[i]!; return x + (y - x) * (h - a) / (b - a); }
  return B[B.length - 1]![1];
}
/** Früheste Wachstumsstunde, zu der Kurve B den Wert `n` erreicht (Infinity, wenn sie ihn nie erreicht). */
export function kurveBSince(n: number): number {
  const B = KURVE_B;
  if (n <= B[0]![1]) return 0;
  for (let i = 1; i < B.length; i++) if (n <= B[i]![1]) { const [a, x] = B[i - 1]!, [b, y] = B[i]!; return a + (b - a) * (n - x) / (y - x); }
  return Infinity;
}
