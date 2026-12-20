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
 * Anteil des Fensters [von, bis), in dem eine Kachel überflutet ist oder sich davon erholt (C1): vom Beginn der Flut
 * bis zu ihrem Ende plus `erholungsTage`. Nur Kacheln, die die Flut tatsächlich überflutet (Flood.tiles, dieselben wie
 * bei den Häusern). Mehrere Fluten im Fenster addieren sich bis höchstens 1.
 */
export function betroffenheit(s: Seed, kacheln: readonly number[], von: number, bis: number, p: Parameter): Map<number, number> {
  if (!(bis > von)) throw new Error("Versorgung: leeres Zeitfenster");
  const erholung = wert(p, "erholungsTage") * TAG_MS;
  const out = new Map<number, number>(kacheln.map((k) => [k, 0]));
  for (const f of floods(s, bis)) {
    const a = Math.max(von, f.at), b = Math.min(bis, f.end + erholung);
    if (b <= a) continue;
    const anteil = (b - a) / (bis - von);
    for (const t of f.tiles) if (out.has(t)) out.set(t, Math.min(1, out.get(t)! + anteil));
  }
  return out;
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
