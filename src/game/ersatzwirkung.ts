/**
 * Ersatzwirkungen (docs/ersatzwirkungen.md, Auftrag Stephan 01.01.2027): what the 44 answers of encounters that bring growth hours
 * today give instead, once move-in is coupled to the food supply. SWITCHED OFF: ERSATZ_SINCE = null.
 *
 * Why: bought growth lets families move in earlier; they eat earlier, the store is smaller and the next family comes later. On single
 * days the village then has fewer households than without the purchase, which the daily limit of zero forbids.
 * The new effects touch neither growth nor households nor food: wood and stone, more Wohlstand for some days (tax), or days on which
 * nobody falls ill (tax). Prices stay as they are.
 *
 * From ersatzSince(realm) on: an answer of this table given from the instant on has its effect here and no growth. An answer given
 * before keeps every growth hour it was paid for: the rest still running is credited at the instant at once (encounters.ts boonHours).
 * Mirrored by the template docs/sql/ersatzwirkungen (ersatz_answer, ersatz_since); keep both equal (ersatzwirkung.pg.test.ts).
 *
 * Rules every row keeps (ersatzwirkung.test.ts): what an answer that costs Mark gives is worth more than its price, and the gain is
 * larger than that of every other answer to the same encounter – at the Kontor base price of 4 Mark for wood and 6 for stone.
 */
/** One instant for every map; null = off. It belongs to the coupling of move-in and food and needs Stephan's release. */
export const ERSATZ_SINCE: number | null = null;
/** Only for tests and tools: an instant per map. Production never writes here. */
export const ERSATZ_TEST: Record<string, number> = {};
export const ersatzSince = (realm: string | null | undefined): number | null => (realm ? (ERSATZ_TEST[realm] ?? ERSATZ_SINCE) : null);
export const ersatzActive = (realm: string | null | undefined, at: number): boolean => { const t = ersatzSince(realm); return t !== null && at >= t; };

/** Wohlstand points while a feast or a pious work is remembered (`freude`); never more than once at a time, and never past 100. */
export const FREUDE_PUNKTE = 5;
/** Days between two paid gifts of visitors (`besucher`): they come up to four times a day and must not become a second woodcamp. */
export const ERSATZ_PAUSE_DAYS = 7;
export type ErsatzAnswer = {
  cost: number; res?: { wood: number; stone: number };
  /** hours with FREUDE_PUNKTE more Wohlstand */ freude?: number;
  /** hours in which nobody falls ill */ gesund?: number;
  /** a visitor: shares the pause ERSATZ_PAUSE_DAYS */ besucher?: true;
};
const holz = (wood: number, stone = 0) => ({ wood, stone });
export const ERSATZ: Readonly<Record<string, Readonly<Record<string, ErsatzAnswer>>>> = {
  journeyman: { host: { cost: 30, res: holz(6, 3), besucher: true }, settle: { cost: 80, res: holz(16, 8), besucher: true } },
  ruin: { shrine: { cost: 60, res: holz(6, 10), freude: 120, besucher: true } },
  widow: { shelter: { cost: 40, res: holz(14), gesund: 168, besucher: true } },
  monk: { copy: { cost: 45, res: holz(9, 5), freude: 120, besucher: true } },
  wedding: { feast: { cost: 60, res: holz(21), freude: 120 } },
  surveyor: { map: { cost: 40, res: holz(5, 6), besucher: true } },
  orphan: { adopt: { cost: 20, res: holz(7), gesund: 168, besucher: true } },
  merchant: { inn: { cost: 15, res: holz(6), besucher: true } },
  fair: { visit: { cost: 20, res: holz(7), freude: 72, besucher: true } },
  harvest: { feast: { cost: 20, res: holz(7), freude: 72, besucher: true } },
  // the questions of the village (dorffragen.ts), at most one in seven days
  hutewald: { mast: { cost: 0, gesund: 72 } },
  backtag: { bake: { cost: 20, res: holz(7) } },
  steg: { carpenter: { cost: 50, res: holz(13, 3) } },
  zaun: { buss: { cost: 0, res: holz(2) }, holz: { cost: 15, res: holz(7) } },
  flur: { hilfe: { cost: 15, res: holz(7) } },
  plaggen: { mass: { cost: 0, res: holz(3) } },
  schelte: { widerruf: { cost: 0, res: holz(3) } },
  scharwerk: { dingen: { cost: 40, res: holz(10, 4) } },
  pfingsten: { preis: { cost: 25, res: holz(9), freude: 96 } },
  lichtstube: { reigen: { cost: 0, res: holz(2), freude: 72 } },
  besthaupt: { loesen: { cost: 30, res: holz(13) }, bitte: { cost: 0, res: holz(0, 2) } },
  schwarm: { teilen: { cost: 0, res: holz(2) }, korb: { cost: 10, res: holz(5) } },
  funken: { helfer: { cost: 0, res: holz(2) }, lehm: { cost: 20, res: holz(2, 4) } },
  rotte: { kuhle: { cost: 15, res: holz(7) }, unten: { cost: 0, res: holz(2) } },
  wolfspur: { stall: { cost: 0, res: holz(2) }, fallen: { cost: 20, res: holz(9) } },
  frevel: { warn: { cost: 0, res: holz(2) } },
  miete: { arbeit: { cost: 0, res: holz(2) }, korn: { cost: 20, res: holz(9) } },
  brot: { spital: { cost: 30, res: holz(14), gesund: 120 } },
  stoerer: { dulden: { cost: -10, res: holz(3) } },
  bier: { frei: { cost: 0, res: holz(8) } },
  torschluss: { zu: { cost: 0, res: holz(6) } },
  wache: { pflicht: { cost: 0, res: holz(8) } },
  kaper: { geleit: { cost: 120, res: holz(24, 12) } },
  gast: { frei: { cost: 0, res: holz(7) } },
  hansetag: { gefolge: { cost: 150, res: holz(30, 15), freude: 120 } },
  seuche: { absondern: { cost: 100, res: holz(20, 10), gesund: 120 } },
};
/** The answer's price and effect when it is (or was) given at `at` on this map; undefined before the instant and for every other answer. */
export const ersatzAt = (event: string, choice: string, realm: string | null | undefined, at: number): ErsatzAnswer | undefined => (ersatzActive(realm, at) ? ERSATZ[event]?.[choice] : undefined);

type Dorf = { realm?: string | null; decisions?: readonly { event: string; choice: string; at: number }[] };
/** Until when an effect runs at `at` (null: none). Two answers never add up; the later end counts. */
function laeuft(s: Dorf, at: number, was: "freude" | "gesund"): number | null {
  if (!ersatzActive(s.realm, at)) return null;
  let bis = -Infinity;
  for (const d of s.decisions ?? []) { const h = d.at <= at ? ersatzAt(d.event, d.choice, s.realm, d.at)?.[was] : undefined; if (h) bis = Math.max(bis, d.at + h * 36e5); }
  return bis > at ? bis : null;
}
export const freudeBis = (s: Dorf, at: number) => laeuft(s, at, "freude");
export const gesundBis = (s: Dorf, at: number) => laeuft(s, at, "gesund");
/** Extra Wohlstand points at `at` (prosperity.ts). */
export const freudePunkte = (s: Dorf, at: number): number => (freudeBis(s, at) !== null ? FREUDE_PUNKTE : 0);
/** The moment the next paid gift of a visitor is possible (null: at once). */
export function besucherPauseBis(decisions: readonly { event: string; choice: string; at: number }[], realm: string | null | undefined, now: number): number | null {
  let last = -Infinity; for (const d of decisions) if (d.at <= now && ersatzAt(d.event, d.choice, realm, d.at)?.besucher) last = Math.max(last, d.at);
  const bis = last + ERSATZ_PAUSE_DAYS * 864e5; return bis > now ? bis : null;
}
