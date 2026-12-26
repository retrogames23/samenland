/**
 * E9 ein zweites Mal, unabhängig vom Spielcode in versorgungstag.ts und parameter.ts: Zahlen aus dem Beschluss abgeschrieben
 * (docs/ft3-2-kalibrierung.md 4.6; Stephan 21.12.2026, Bemessung A), Esser über die Steuer und die rohen Begegnungszeilen statt über den
 * Roster. Weicht das Spiel davon ab, hält die Auswertung an (P4, docs/ft3-3-p1-buchung.md Abschnitt 5).
 */
import type { EconomyWorld } from "@/game/economy-world";
import { residentTax } from "@/game/resident-tax";
import type { Seed } from "@/game/world";

/** Verbrauchstage Januar bis Dezember; die Reserve von 20 % ist darin enthalten. */
export const BESCHLUSS_TAGE = [88, 61, 35, 23, 11, 0, 0, 0, 0, 17, 66, 112] as const;
/** Breibedarf: 2 Garben je Esser und Tag. */
export const BESCHLUSS_GARBEN = 2;
const STUNDE = 3_600_000;
/** Aufenthalt einer aufgenommenen Waise: Pflegefamilie 7 Tage, Lehre 4 Tage. */
const WAISE_STUNDEN: Record<string, number> = { adopt: 168, apprentice: 96 };

/** Esser des Dorftags [bis − 24 h, bis): Einwohner der Steuer und Waisen, deren Aufenthalt den Tag berührt; ohne Gäste. */
export function beschlussEsser(input: EconomyWorld, dorf: Seed, welt: Seed[], bis: number): number {
  const waisen = input.encounters.filter((e) => e.seed_id === dorf.id && e.event === "orphan" && e.choice in WAISE_STUNDEN)
    .filter((e) => { const an = Date.parse(e.created_at); return an < bis && an + WAISE_STUNDEN[e.choice]! * STUNDE > bis - 24 * STUNDE; }).length;
  return residentTax(dorf, welt, bis).population + waisen;
}
/** Schonfrist, abgeschrieben aus dem Beschluss vom 26.12.2026: 30 Tage ab Gründung. */
export const BESCHLUSS_SCHONFRIST = 30;
/** Anfangsbestand in Garben. `monat` 1 bis 12: Monat, in dem die Versorgung beginnt – Stichtag oder Ende der Schonfrist (UTC). */
export const beschlussGarben = (esser: number, monat: number) => BESCHLUSS_TAGE[monat - 1]! * BESCHLUSS_GARBEN * esser;
export const beschlussMonat = (gruendung: number, stichtag: number) => Number(new Date(Math.max(gruendung + BESCHLUSS_SCHONFRIST * 24 * STUNDE, stichtag)).toISOString().slice(5, 7));
