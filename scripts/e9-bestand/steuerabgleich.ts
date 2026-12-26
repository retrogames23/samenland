/**
 * Stufe 3, Schritt 1: Die aus dem Export gebaute Welt muss die gebuchten Steuerquittungen ergeben. Vorgabe: jede Quittung exakt.
 * Quittungen sind unveränderlich und zum Teil mit älterem Spielcode gebucht; ein späterer Beginn (`ab`) und benannte Ausnahmen
 * sind deshalb möglich, aber nur als ausdrückliche Angabe und nur nach Stephans Entscheidung (sie stehen im Bericht).
 * Beschluss Stephan 26.12.2026: exakt ab QUITTUNGEN_AB, ohne Ausnahme. Ältere Abweichungen sind historische Diagnose: sichtbar, ohne Wirkung auf den
 * aktuellen Abgleich. Ein Dorf ohne Quittung seitdem ist nicht aktuell bestätigt; das belegt weder Mangel noch Mangelfreiheit.
 */
import { economyWorldAt } from "@/game/economy-world";
import { residentTax } from "@/game/resident-tax";
import { inRealm } from "@/game/time";
import type { Welt } from "./einlesen";

export type Abgleichregel = Readonly<{ /** Quittungen davor werden nur protokolliert (Millisekunden) */ ab?: number; /** Pseudonyme, deren ältere Quittungen abweichen dürfen; die jüngste nie */ ausnahmen?: readonly string[] }>;
export const QUITTUNGEN_AB = Date.UTC(2026, 11, 18);
/** Weicher als der Beschluss: späterer Beginn oder eine Ausnahme. */
export const gelockert = (r: Abgleichregel | undefined) => (r?.ab ?? -Infinity) > QUITTUNGEN_AB || !!r?.ausnahmen?.length;
export type Quittungspruefung = Readonly<{ dorf: string; tag: number; zeit: number; gebucht: number; berechnet: number; zaehlt: boolean }>;
export type Abgleich = Readonly<{ zeilen: Quittungspruefung[]; /** Dörfer, deren jüngste Quittung im Prüfzeitraum liegt und stimmt */ bestaetigt: ReadonlySet<string>; verstoesse: string[] }>;

export class Steuerabweichung extends Error {
  constructor(readonly abgleich: Abgleich) { super(`Steuerabgleich nicht bestanden: ${abgleich.verstoesse.slice(0, 5).join("; ")}`); }
}

export function steuerabgleich(welten: readonly Welt[], regel: Abgleichregel = {}): Abgleich {
  const zeilen: Quittungspruefung[] = [], verstoesse: string[] = [], bestaetigt = new Set<string>(), ab = regel.ab ?? -Infinity, ausnahmen = new Set(regel.ausnahmen ?? []);
  for (const w of welten) {
    const juengste = new Map<string, Quittungspruefung>();
    for (const q of [...w.steuer].sort((a, b) => Date.parse(a.assessed_at) - Date.parse(b.assessed_at) || (a.seed_id < b.seed_id ? -1 : 1))) {
      const zeit = Date.parse(q.assessed_at), dorf = w.name.get(q.seed_id)!;
      const berechnet = inRealm(w.karte, () => { const welt = economyWorldAt(w.input, zeit); return residentTax(welt.find((s) => s.id === q.seed_id)!, welt, zeit).population; });
      const z = { dorf, tag: q.day, zeit, gebucht: q.population, berechnet, zaehlt: zeit >= ab };
      zeilen.push(z); juengste.set(dorf, z);
      if (z.zaehlt && berechnet !== q.population && !ausnahmen.has(dorf)) verstoesse.push(`${dorf} Tag ${q.day}: gebucht ${q.population}, berechnet ${berechnet}`);
    }
    for (const [dorf, z] of juengste) if (z.zaehlt) {
      if (z.berechnet === z.gebucht) bestaetigt.add(dorf);
      else if (ausnahmen.has(dorf)) verstoesse.push(`${dorf}: jüngste Quittung weicht ab, trotz Ausnahme unzulässig`);
    }
    const da = new Set(w.name.values());
    for (const a of ausnahmen) if (a.startsWith(`${w.karte} #`) && !da.has(a)) verstoesse.push(`Ausnahme ${a} gibt es nicht`);
  }
  if (!zeilen.some((z) => z.zaehlt)) verstoesse.push("keine Quittung im Prüfzeitraum: die Rekonstruktion ist durch nichts bestätigt");
  return { zeilen, bestaetigt, verstoesse };
}
