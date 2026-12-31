/**
 * Dorffragen: price and effect of the 27 questions the villagers bring (commons.ts), migration 0237, docs/dorffragen.md.
 * From dorffragenSince(realm) ↔ DB dorffragen_since every answer does something: growth for some days, wood and stone, or
 * Mark; a few are the plain refusal. Fixed prices (Stephan, 2026-12-31, after two simulations: prices tied to the daily tax
 * never pay back). Before the instant every question is as it always was, and nothing acts backwards: a stored answer counts
 * only when it was given from the instant on. Keep DORFFRAGEN and the lists in the migration equal (dorffragen.pg.test.ts).
 *
 * Rules every row keeps (dorffragen.test.ts): each question has an answer that is never closed (no price, no growth — six
 * boons may run), and an answer that costs Mark gives more than every answer that costs nothing.
 */
export const DORFFRAGEN_LAB_SINCE = Date.UTC(2027, 0, 16);
export const DORFFRAGEN_SINCE = Date.UTC(2027, 0, 19);
/** Start on this map; null without a map (never). */
export const dorffragenSince = (realm: string | null | undefined): number | null => (realm === "lab" ? DORFFRAGEN_LAB_SINCE : realm ? DORFFRAGEN_SINCE : null);
export const dorffragenActive = (realm: string | null | undefined, at: number): boolean => { const t = dorffragenSince(realm); return t !== null && at >= t; };

export type FrageAnswer = { cost: number; fx?: { h: number; growth: number }; res?: { wood: number; stone: number } };
/** cost > 0 costs, < 0 brings Mark. Wood and stone go into the store as far as they fit; a free gift is never refused for a full store. */
export const DORFFRAGEN: Readonly<Record<string, Readonly<Record<string, FrageAnswer>>>> = {
  hutewald: { mast: { cost: 0, fx: { h: 72, growth: 0.04 } }, wild: { cost: 0, res: { wood: 4, stone: 0 } } },
  backtag: { bake: { cost: 20, fx: { h: 120, growth: 0.05 } }, home: { cost: 0 } },
  steg: { together: { cost: 0, res: { wood: 4, stone: 0 } }, carpenter: { cost: 50, fx: { h: 168, growth: 0.08 } } },
  zaun: { buss: { cost: 0, fx: { h: 72, growth: 0.03 } }, holz: { cost: 15, fx: { h: 96, growth: 0.05 } }, pfand: { cost: -10 } },
  flur: { schau: { cost: -10 }, hilfe: { cost: 15, fx: { h: 96, growth: 0.05 } } },
  plaggen: { mass: { cost: 0, fx: { h: 96, growth: 0.03 } }, laub: { cost: -8 } },
  schelte: { widerruf: { cost: 0, fx: { h: 72, growth: 0.03 } }, spende: { cost: -10 } },
  scharwerk: { aufgebot: { cost: 0, res: { wood: 4, stone: 0 } }, dingen: { cost: 40, fx: { h: 120, growth: 0.08 } } },
  pfingsten: { preis: { cost: 25, fx: { h: 96, growth: 0.08 } }, reigen: { cost: -10 } },
  lichtstube: { reigen: { cost: 0, fx: { h: 120, growth: 0.05 } }, andacht: { cost: -15 } },
  besthaupt: { loesen: { cost: 30, fx: { h: 96, growth: 0.08 } }, bitte: { cost: 0, fx: { h: 72, growth: 0.03 } }, geben: { cost: 0, res: { wood: 5, stone: 0 } } },
  schwarm: { teilen: { cost: 0, fx: { h: 72, growth: 0.03 } }, korb: { cost: 10, fx: { h: 72, growth: 0.05 } }, pfarrer: { cost: -8 } },
  funken: { kalt: { cost: -8 }, helfer: { cost: 0, fx: { h: 72, growth: 0.03 } }, lehm: { cost: 20, fx: { h: 120, growth: 0.06 } } },
  rotte: { kuhle: { cost: 15, fx: { h: 96, growth: 0.05 } }, unten: { cost: 0, fx: { h: 72, growth: 0.03 } }, bier: { cost: -10 } },
  wolfspur: { treib: { cost: -12 }, stall: { cost: 0, fx: { h: 72, growth: 0.03 } }, fallen: { cost: 20, fx: { h: 120, growth: 0.06 } } },
  frevel: { pflanz: { cost: 15, res: { wood: 8, stone: 0 } }, pfand: { cost: 0, res: { wood: 3, stone: 0 } }, warn: { cost: 0, fx: { h: 72, growth: 0.03 } } },
  miete: { arbeit: { cost: 0, fx: { h: 72, growth: 0.03 } }, korn: { cost: 20, fx: { h: 120, growth: 0.06 } }, stein: { cost: -12 } },
  brot: { busse: { cost: -25 }, spital: { cost: 30, fx: { h: 120, growth: 0.06 } } },
  stoerer: { zunft: { cost: 0, res: { wood: 5, stone: 2 } }, dulden: { cost: -10, fx: { h: 96, growth: 0.03 } } },
  bier: { zoll: { cost: -30 }, frei: { cost: 0, fx: { h: 96, growth: 0.04 } } },
  torschluss: { zu: { cost: 0, fx: { h: 72, growth: 0.03 } }, nachzoll: { cost: -20 } },
  wache: { pflicht: { cost: 0, fx: { h: 96, growth: 0.03 } }, loskauf: { cost: -30 } },
  kaper: { geleit: { cost: 120, fx: { h: 120, growth: 0.1 } }, selbst: { cost: 0 } },
  gast: { streng: { cost: -25 }, frei: { cost: 0, fx: { h: 96, growth: 0.04 } } },
  hansetag: { gefolge: { cost: 150, fx: { h: 120, growth: 0.12 } }, vollmacht: { cost: 0 } },
  strand: { berge: { cost: 25, res: { wood: 10, stone: 0 } }, fischer: { cost: 0, res: { wood: 3, stone: 0 } } },
  seuche: { absondern: { cost: 100, fx: { h: 120, growth: 0.08 } }, offen: { cost: -30 } },
};
/** The answer's price and effect when it is (or was) given at `at` on this map; undefined before the instant and for every other encounter. */
export const frageAt = (event: string, choice: string, realm: string | null | undefined, at: number): FrageAnswer | undefined =>
  dorffragenActive(realm, at) ? DORFFRAGEN[event]?.[choice] : undefined;
