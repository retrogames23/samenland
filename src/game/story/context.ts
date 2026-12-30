/**
 * Rollenspiel: Dorfkontext als Momentaufnahme. Der Aufrufer übergibt, was er schon im Speicher hat; dieses Modul liest selbst
 * nichts, rechnet nichts nach und kennt keine Datenbank. Fehlendes, Ladendes, Veraltetes und Ungültiges wird unbekannt.
 *
 * Bewusst nicht vorhanden: Nahrung, Mangel, Gesundheit, Wohlstand, Haushalte, Zuzug, Rang, Kasse, Holz, Stein
 * (Kategorie B aus RP4). Weil es keinen Typ dafür gibt, lässt sich keine Bedingung darauf schreiben.
 */
import type { Season } from "../season";
import type { WeatherKind } from "../weather";
import type { Kind } from "../world";
import { known, unknown, type Known } from "./known";

/** Bauten mit dem Beruf „miller“ (people.ts SLOTS); die Windmühlenreihe ist weder „mill“ noch „watermill“. */
export type MillKind = Extract<Kind, "mill" | "watermill" | "millrow">;

export const MEASURERS = ["carpenter", "smith", "elder"] as const;
export type Measurer = (typeof MEASURERS)[number];

export type BoolContext = {
  /** Wasser steht gerade auf mindestens einer Kachel des Dorfs. Sagt nichts über Felder oder Schäden. */
  flood_now: boolean;
  /** Schlamm ist gerade zu sehen. Sagt ausdrücklich nichts über Erträge. */
  silt_visible: boolean;
  /** Ritterschlag. Falsch heißt: geladen und nicht vorhanden. Noch nicht geladen ist unbekannt. */
  knight: boolean;
};
export type EnumContext = {
  season: Season;
  weather: WeatherKind;
  /** Mühle, in der die angesprochene Person arbeitet. */
  speaker_mill: MillKind;
  /** Wer im eigenen Dorf eine Rute nachmessen kann: nach Beruf, ohne Namen. */
  measurer: Measurer;
};
/** Kartenstunde (time.ts worldHour): 0 bis unter 24. */
export type NumberContext = { hour: number };
/** Mühlenarten, von denen mindestens eine fertig steht. Leere Liste = bekannt, dass keine steht. */
export type BuildingContext = { finished_mills: readonly MillKind[] };

export type ContextValues = BoolContext & EnumContext & NumberContext & BuildingContext;
export type ContextKey = keyof ContextValues;
export type Context = { readonly [K in ContextKey]: Known<ContextValues[K]> };

export type RawValue =
  { state: "ready"; value: unknown } | { state: "loading" | "stale" | "failed" };
export type RawContext = { readonly [K in ContextKey]?: RawValue };

const listOf =
  <T extends string>() =>
  <const L extends readonly T[]>(list: Exclude<T, L[number]> extends never ? L : never): L =>
    list;
/** Vollständig gegen die Typen des Spiels: Kommt dort eine Art hinzu, bricht hier die Typprüfung. */
export const SEASONS = listOf<Season>()(["winter", "spring", "summer", "autumn"]);
export const WEATHERS = listOf<WeatherKind>()(["clear", "drizzle", "mist", "snow", "storm"]);
export const MILLS = listOf<MillKind>()(["mill", "watermill", "millrow"]);

const bool = (v: unknown): v is boolean => typeof v === "boolean";
const oneOf =
  <T extends string>(list: readonly T[]) =>
  (v: unknown): v is T =>
    typeof v === "string" && (list as readonly string[]).includes(v);
const isMill = oneOf<MillKind>(MILLS);

const VALID: { readonly [K in ContextKey]: (v: unknown) => v is ContextValues[K] } = {
  flood_now: bool,
  silt_visible: bool,
  knight: bool,
  season: oneOf<Season>(SEASONS),
  weather: oneOf<WeatherKind>(WEATHERS),
  speaker_mill: isMill,
  measurer: oneOf<Measurer>(MEASURERS),
  hour: (v): v is number => typeof v === "number" && v >= 0 && v < 24,
  finished_mills: (v): v is readonly MillKind[] => Array.isArray(v) && v.every(isMill),
};
export const CONTEXT_KEYS = Object.keys(VALID) as ContextKey[];

function read<K extends ContextKey>(key: K, raw: RawValue | undefined): Known<ContextValues[K]> {
  if (!raw) return unknown("missing");
  if (raw.state !== "ready") return unknown(raw.state);
  const v = raw.value;
  if (!VALID[key](v)) return unknown("invalid");
  return known(Array.isArray(v) ? (Object.freeze([...v]) as unknown as ContextValues[K]) : v);
}

/** Eingefrorene Momentaufnahme beim Öffnen eines Gesprächs. */
export const snapshot = (raw: RawContext): Context =>
  Object.freeze(
    Object.fromEntries(CONTEXT_KEYS.map((k) => [k, read(k, raw[k])])),
  ) as unknown as Context;
