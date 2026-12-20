/**
 * FT3-1b Kalenderintegration (docs/ft3-1-rechenkern.md): die Tageseingaben des Rechenkerns aus den bestehenden
 * Kalendern. Keine eigene Kalenderlogik:
 *   - Saisongewichte: season.ts `seasonAt` – dieselbe Quelle wie Wetter, Schnee und die alte Vorratskammer.
 *   - Hochwasser: disasters.ts `floods` – derselbe Kalender, dieselben Uferkacheln wie die Hausüberflutung (tileHits).
 *   - Gebäude: Kaufzeilen und fertige Monumentstufen wie im übrigen Spiel (stepsDone, lighthouseDone).
 * Die Tagesgrenze legt dieses Modul nicht fest: der Aufrufer übergibt das Zeitfenster [von, bis) und den Zeitpunkt der
 * Saison. Welche Grenze gilt (Ortstag, UTC-Tag, Steuertag), klärt V0 am AP2-Original.
 * Wie alle Ableitungen aus der Welt läuft das im Server nur innerhalb von inRealm (time.ts).
 */
import { seasonAt } from "../season";
import { floods } from "../disasters";
import { stepsDone, lighthouseDone, type Seed } from "../world";
import { wert, type Parameter } from "./parameter";
import type { Feld, Feldart, Gebaeude, Saison } from "./dorftag";

/** Millisekunden eines Tages (Umrechnung der Erholungsphase von Tagen in die Zeitachse der Kalender). */
const TAG_MS = 86_400_000;

/** Saisongewichte des Kerns aus season.ts am übergebenen Zeitpunkt. */
export function saisonAn(zeitpunkt: number): Saison {
  const w = seasonAt(zeitpunkt);
  return { winter: w.winter, fruehling: w.spring, sommer: w.summer, herbst: w.autumn };
}

/**
 * Anteil des Fensters [von, bis), den die Vereinigung der Zeiträume abdeckt: Zeiträume werden auf das Fenster
 * beschnitten, nach Beginn sortiert und verschmolzen, wenn sie sich überlappen oder aneinandergrenzen. Jede Zeitspanne
 * zählt so höchstens einmal; das Ergebnis liegt von selbst zwischen 0 und 1.
 */
export function ueberdeckterAnteil(zeitraeume: readonly (readonly [number, number])[], von: number, bis: number): number {
  if (!(bis > von)) throw new Error("Versorgung: leeres Zeitfenster");
  const teile = zeitraeume
    .map(([a, b]) => [Math.max(von, a), Math.min(bis, b)] as const)
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  let summe = 0, anfang = 0, ende = 0, offen = false;
  for (const [a, b] of teile) {
    if (offen && a <= ende) { ende = Math.max(ende, b); continue; }
    if (offen) summe += ende - anfang;
    anfang = a; ende = b; offen = true;
  }
  if (offen) summe += ende - anfang;
  return summe / (bis - von);
}

/**
 * Anteil des Fensters [von, bis), in dem eine Kachel überflutet ist oder sich davon erholt (C1): vom Beginn der Flut
 * bis zu ihrem Ende plus `erholungsTage`. Nur Kacheln, die die Flut tatsächlich überflutet (Flood.tiles, dieselben wie
 * bei den Häusern). Überlappen sich Flut- oder Erholungszeiträume mehrerer Fluten auf einer Kachel, zählt ihre zeitliche
 * Vereinigung (ueberdeckterAnteil) – keine Zeitspanne doppelt.
 */
export function betroffenheit(s: Seed, kacheln: readonly number[], von: number, bis: number, p: Parameter): Map<number, number> {
  if (!(bis > von)) throw new Error("Versorgung: leeres Zeitfenster");
  const erholung = wert(p, "erholungsTage") * TAG_MS;
  const zeitraeume = new Map<number, [number, number][]>(kacheln.map((k) => [k, []]));
  for (const f of floods(s, bis)) {
    const zeitraum: [number, number] = [f.at, f.end + erholung];
    for (const t of f.tiles) zeitraeume.get(t)?.push(zeitraum);
  }
  return new Map([...zeitraeume].map(([k, z]) => [k, ueberdeckterAnteil(z, von, bis)]));
}

/** Feldkacheln mit ihrer Betroffenheit im Fenster. */
export function felderAn(s: Seed, kacheln: readonly { kachel: number; art: Feldart }[], von: number, bis: number, p: Parameter): Feld[] {
  const b = betroffenheit(s, kacheln.map((k) => k.kachel), von, bis, p);
  return kacheln.map((k) => ({ kachel: k.kachel, art: k.art, betroffen: b.get(k.kachel) ?? 0 }));
}

/** Gekauft und zum Zeitpunkt vorhanden. */
const hat = (s: Seed, item: string, t: number) => (s.bought ?? []).some((b) => b.item === item && b.at <= t);

/**
 * Gebäudeseite der Eingabe zum Zeitpunkt `t`: fertige Stufen von Erntedankhalle 3 und Leuchtturm 1, die vier Bausteine
 * des Getreidelagerbonus (Bauernmark-Geselle = Zunftrang 2 unter der Bauernmark-Satzung, wie bisher) und die Molkerei.
 * Die Arbeitsplätze kommen vom Aufrufer (Roster); hier wird nichts geschätzt.
 */
export function gebaeudeAn(s: Seed, t: number, stellen: Pick<Gebaeude, "fischer" | "jaeger" | "muehle" | "baecker" | "kaeser">): Gebaeude {
  return {
    ...stellen,
    molkerei: hat(s, "dairy", t),
    erntedankhalle3: stepsDone(s, "harvest", t) >= 3,
    leuchtturm1: lighthouseDone(s, t) >= 1,
    kornspeicher: hat(s, "granary", t),
    speicher2: hat(s, "granary2", t),
    speicher3: hat(s, "granary3", t),
    bauernmarkGeselle: s.charter?.path === "farm" && hat(s, "rank2", t),
  };
}
