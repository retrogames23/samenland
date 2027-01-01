/** FT5: Versorgungslage des eigenen Dorfs (docs/ft5-nahrung-sichtbar.md). Liest nur; bucht nie. Aufrufer prüft den Besitz. */
import { economyWorldAt } from "@/game/economy-world";
import { inRealm, type Realm } from "@/game/time";
import { versorgungslage, type Versorgungslage } from "@/game/versorgung/lage";
import { ersterTag, vollendeteTage } from "@/game/versorgung/versorgungstag";
import { loadEconomyInput } from "./treasury.server";
import { grundstand, letzterStand, versorgungStichtag } from "./versorgung.server";

/** schonfrist: das Dorf ist noch ausgenommen, `tage` volle Dorftage lang; null: nichts gebucht, es gibt nichts zu zeigen. */
export type Lage =
  | Readonly<{ art: "lage" } & Versorgungslage>
  | Readonly<{ art: "schonfrist"; tage: number }>
  | null;

export async function ladeVersorgungslage(
  id: string,
  karte: Realm,
  jetzt = Date.now(),
): Promise<Lage> {
  const stichtag = await versorgungStichtag(karte);
  if (stichtag === null || jetzt < stichtag) return null;
  const input = await loadEconomyInput(karte),
    dorf = input.seeds.find((s) => s.id === id);
  if (!dorf) return null;
  const stand = await letzterStand(id);
  if (!stand) {
    const tage = ersterTag(dorf, stichtag) - 1 - vollendeteTage(dorf, jetzt);
    return tage > 0 ? { art: "schonfrist", tage } : null;
  }
  // Stand und Zulassungen kommen aus zwei Abfragen: Bucht ein Lauf dazwischen, zeigt erst der nächste Aufruf etwas
  if (input.gebuchtBis?.[id] !== stand.tag) return null;
  const grund = await grundstand(dorf, stand);
  if (grund && grund.tag !== stand.tag) return null;
  return {
    art: "lage",
    ...inRealm(karte, () =>
      versorgungslage({ dorf, stand, grund, weltAm: (t) => economyWorldAt(input, t) }),
    ),
  };
}
