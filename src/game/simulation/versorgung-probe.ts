/**
 * FT3-2 Kalibrierung (offline, docs/ft3-2-kalibrierung.md): Momentaufnahme eines simulierten Dorfs als Eingabe für den
 * FT3-1-Rechenkern (Ordner versorgung). Liest ausschließlich die Funktionen des Spiels (townTiles, townOf,
 * occupiedHomes, floods, stepsDone, lighthouseDone) – keine eigene Regel, keine Schätzung.
 *
 * Was hier steht, ist eine MESSUNG des heutigen Spiels; wie daraus Eingaben des Kerns werden (wer isst, wer arbeitet,
 * welche Stellen gelten), entscheidet die Auswertung (Ordner versorgung, Unterordner kalibrierung) und ist dort als Annahme benannt.
 */
import { townTiles, occupiedHomes } from "../households";
import { townOf, isCitizen, type Job } from "../people";
import { floods, nearRiver } from "../disasters";
import { effAge, radiusOf, structureAt, stepsDone, lighthouseDone, MAP, type Seed } from "../world";

const DAY = 864e5;
/** Horizont, für den die Hochwasser des Dorfs ab der Momentaufnahme mitgegeben werden (gut ein Jahr plus Erholung). */
const FLUT_HORIZONT_TAGE = 400;

export type VersorgungsProbe = ReturnType<typeof versorgungsprobe>;

export function versorgungsprobe(s: Seed, seeds: Seed[], now: number, day: number) {
  const r = radiusOf(effAge(s, seeds, now));
  const tt = townTiles(s, seeds, now);
  const hh = occupiedHomes(s, seeds, now, tt.byKind);
  const t = townOf(s, seeds, now);
  const leute = t.people.filter(isCitizen);
  const jobs: Partial<Record<Job, number>> = {};
  let kaeser = 0, erwachsene = 0, kinder = 0, alte = 0, gesinde = 0;
  for (const p of leute) {
    jobs[p.job] = (jobs[p.job] ?? 0) + 1;
    if (p.age >= 16 && p.age < 66) erwachsene++; else if (p.age < 16) kinder++; else alte++;
    if (p.role === "lodger") gesinde++;
    if (p.job === "farmer" && p.work && structureAt(p.work[0], p.work[1], seeds, now)?.kind === "dairy") kaeser++;
  }
  const felder: [number, "acker" | "garten" | "weide"][] = [];
  for (const [kind, art] of [["field", "acker"], ["garden", "garten"], ["pasture", "weide"]] as const)
    for (const [x, y] of tt.byKind.get(kind) ?? []) felder.push([y * MAP + x, art]);
  const feldSet = new Set(felder.map(([k]) => k));
  const fluten = nearRiver(s)
    ? floods(s, now + FLUT_HORIZONT_TAGE * DAY).filter((f) => f.end > now - 60 * DAY)
      .map((f) => ({ at: f.at, end: f.end, felder: f.tiles.filter((k) => feldSet.has(k)) }))
    : [];
  const hat = (item: string) => (s.bought ?? []).some((b) => b.item === item && b.at <= now);
  return {
    day, now, radius: +r.toFixed(2), haushalte: hh.length, buerger: hh.reduce((a, h) => a + h.size, 0),
    personen: leute.length, erwachsene, kinder, alte, gesinde, jobs, kaeser,
    felder, fluss: nearRiver(s), fluten,
    gekauft: { molkerei: hat("dairy"), kornspeicher: hat("granary"), speicher2: hat("granary2"), speicher3: hat("granary3"),
      erntedankhalle3: stepsDone(s, "harvest", now) >= 3, leuchtturm1: lighthouseDone(s, now) >= 1,
      fischer: hat("fisher"), jaeger: hat("hunter"), backhaus: hat("backhaus"), rank2: hat("rank2"), farm: s.charter?.path === "farm" },
    bauten: Object.fromEntries([...tt.byKind].filter(([k]) => ["mill", "watermill", "millrow", "bakery", "backhaus", "fishery", "smokehouse", "lodge", "dairy", "granary", "lighthouse", "harvesthall"].includes(k)).map(([k, v]) => [k, v.length])),
  };
}
