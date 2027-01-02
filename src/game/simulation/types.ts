/** Economy simulation types (offline analysis tool, never imported by the live game). */
import type { CharterPath } from "../world";
import type { BuiltOptions, BuiltResult } from "./built";

export type ProfileKey = "gelegenheit" | "regelmaessig" | "optimierer" | "vielspieler" | "sparsam";
export type LocationKey = string;

/** Behaviour assumptions of one player type — these are MODEL ASSUMPTIONS, not game rules. */
export type Profile = {
  key: ProfileKey;
  label: string;
  /** Logs in every n days (purchases, quests, decrees only happen on login days). */
  loginEvery: number;
  /** Mark kept back after every purchase. */
  reserve: number;
  chest: boolean; civic: boolean; titles: boolean; guildRanks: boolean; way: boolean;
  /** Monuments only from this day on (null = never). */
  monumentsFrom: number | null;
  /** Fraction of the quest chain claimed when due (1 = every quest as soon as possible). */
  quests: boolean;
  /** Decrees handed in every n login days (null = never). */
  princeEvery: number | null;
  /** Wonder finds per week (50 Mark each) and visits per week (assumed 60 Mark gift). */
  wondersPerWeek: number; visitsPerWeek: number;
  /** Pays repeatable Gemeindevorhaben (vorhaben.ts) when due (default false = baseline behaviour). */
  repeat?: boolean;
  /** Buys permanent Ausbaustufen (ausbau.ts) once the base building stands (default false = baseline). */
  ausbau?: boolean;
};

export type SimConfig = {
  profile: Profile;
  charter: CharterPath;
  location: LocationKey;
  days?: number;
  /** Rank is recounted every n days until Hansestadt (townRank is expensive). */
  rankEvery?: number;
  start?: string;
  /** Validation set-ups (Masterplan V1–V4) — all optional, default = the run as always:
   *  no Freibrief; no login at all; logins only up to this day; number of neighbour towns with a trade road (0–2,
   *  default 2); record the true settlement rank and the counted trade ways every `rankEvery` days; stop this many
   *  days after Hansestadt. */
  noCharter?: boolean; passive?: boolean; loginUntil?: number; neighbours?: 0 | 1 | 2; track?: boolean; stopAfterHanse?: number;
  /** Neighbour towns and trade roads set apart (`neighbours` sets both): how many neighbour towns stand, how many of
   *  them get a road (never more than towns), and how far away they stand (default 15 tiles — NOTE: the game itself
   *  allows no founding closer than MIN_SEED_DISTANCE = 40). */
  neighbourTowns?: 0 | 1 | 2; roads?: 0 | 1 | 2; neighbourDistance?: number;
  /** Force the coastal shape rule for this run: "legacy" = land-share stretch, "area" = equal-area stretch; absent =
   *  by founding date (COAST_AREA_SINCE), as in the game. */
  coastRule?: "legacy" | "area";
  /** D15 (monument-price.ts, in the game from 2026-12-01): monument step prices for this run (item → Mark; missing =
   *  catalogue price) and whether a step is paid in instalments at every login. Absent = the catalogue prices in one
   *  payment, as always. NOTE: the D15 effects themselves follow the game rules by date and map, with or without this. */
  monumentPlan?: { prices: Record<string, number>; instalments: boolean };
  /** Growth diagnosis (diagnose.ts) on these days and on the last day. */
  diagnoseAt?: number[];
  /** FT3-2: Momentaufnahme als Eingabe des Versorgungs-Rechenkerns (versorgung-probe.ts) an diesen Tagen. */
  versorgungAt?: number[];
  /** FT4 E1: couples the move-in of families to the food supply (versorgung/zuzug.ts) from village day `ab` on (default:
   *  the rule of the game, the day after the Schonfrist, 31 at the earliest; given = E9 is booked on that day, e.g. a village older than the reference date). `ertrag`: yields of a village day for bad years. */
  zuzug?: { ab?: number; ertrag?: (day: number) => import("../versorgung/parameter").Parameter };
  /** Modell der gebauten Regeln (built.ts: wood/stone, Kontor, Ankauf, Gemeindebauten, Marktbrunnen-Material, Stiftungen).
   *  Absent = the money-only model as before; true = default behaviour assumptions. */
  built?: BuiltOptions | true;
  /** Rules in force since 21.12.2026 that the older set-ups do not know: free honorary titles and retired Herberge steps
   *  (FT2-1) and one market sale per login day (Markttag Variante G). Needs `start` after that date. Absent = as before. */
  heute?: true;
  /** One row per day: open offers, what the chest could still pay, income from Stiftungen (simulation/angebot.ts). */
  angebot?: true;
};

export type Booking = {
  day: number; kind: "credit" | "debit"; source: string;
  amount: number; booked: number; lost: number; balance: number; cap: number;
};

export type DayRow = { day: number; rank: number; population: number; households: number; balance: number; cap: number; income: number; tax: number; booked: number; lost: number; spent: number; raid: number;
  /** Cumulative Mark invested so far (wealth = balance + invested). */ invested: number;
  /** Legal purchases still open / open among those unlocked at the current rank. */ open: number; openUnlocked: number };

export type SimResult = {
  profile: ProfileKey; charter: CharterPath; location: LocationKey; way: string;
  days: number;
  /** FIRST day Hansestadt was counted (null = never) — not whether it is held; see rankMetrics. */
  hansestadtDay: number | null;
  /** rank → FIRST day it was counted; see rankMetrics for held / lost. */
  rankDays: Record<number, number>;
  /** State 1: last day the profile bought anything (its strategy buys nothing more afterwards). */
  strategyDoneDay: number | null;
  /** State 2: first day every purchase unlocked at the current rank was made (may be lost again on a rank-up). */
  unlockedDoneDay: number | null;
  /** State 3: first day every legally available investment of this town is made (null = never). */
  saturationDay: number | null;
  /** Days from state 3 to the end of the run without any purchase option. */
  idleDays: number;
  /** Total legal investment volume of this town (charter + town way), optional twin works excluded. */
  volume: number;
  overflowDays: number;
  population: number; households: number;
  /** Final day: physical dwellings, households per building kind, dwellings by number of families ("1"…"4"). */
  housing: { houses: number; byKind: Record<string, number>; occupancy: Record<string, number> };
  firstOverflowDay: number | null;
  /** First day from which ≥ 50 % of the following 30 days overflowed. */
  regularOverflowDay: number | null;
  gross: number; booked: number; lost: number; spent: number; finalBalance: number;
  taxShare: number; lostShare: number;
  bySource: Record<string, number>;
  bought: { item: string; day: number; cost: number }[];
  /** The village's purchase rows as the rule functions saw them at the end — the purchases above plus the rows the model
   *  of the built rules marks (Gemeindebau stages, Stiftungen). For checking a run against a fresh computation. */
  finalBought?: { item: string; at: number }[];
  remaining: string[];
  /** Averages per phase: before Hansestadt, Hansestadt → saturation, after saturation. */
  phases: { name: string; from: number; to: number; incomePerDay: number; spentPerDay: number; lostShare: number; balanceEnd: number }[];
  daily: DayRow[];
  ledger: Booking[];
  /** only with SimConfig.track: the settlement rank as counted that day (0 = below Weiler; may fall) and the trade ways (roads + sea ways) */
  track?: { day: number; rank: number; ways: number }[];
  /** only with SimConfig.track: per target rank 2–5, reached once vs. held (rank-metrics.ts). `hansestadtDay` and `rankDays`
   *  stay what they always were: the FIRST day the rank was counted — they do not notice a later fall. */
  rankMetrics?: Record<number, import("./rank-metrics").RankMetrics>;
  /** only with SimConfig.built */
  built?: BuiltResult;
  /** only with SimConfig.diagnoseAt */
  diagnosis?: import("./diagnose").Diagnosis[];
  versorgung?: import("./versorgung-probe").VersorgungsProbe[];
  /** only with SimConfig.angebot */
  angebot?: import("./angebot").Angebotstag[];
  /** only with SimConfig.zuzug: one row per village day, goods in hundredths */
  zuzug?: { day: number; haushalte: number; kurve: number; bau: number; grenze: import("../versorgung/zuzug").Grenze; esser: number; bedarf: number; ungedeckt: number; getreide: number }[];
};
