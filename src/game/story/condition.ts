/** Rollenspiel: Bedingungen an Einstiege, Textvarianten und Antworten. Reine Daten, reine Auswertung, kein Code im Inhalt. */
import type { BoolContext, BuildingContext, Context, EnumContext, NumberContext } from "./context";
import { allOf, anyOf, known, notOf, test, unknown, type Known, type Tri } from "./known";
import type { Memory, MemoryKey, MemoryShape } from "./memory";

export type NonEmpty<T> = readonly [T, ...T[]];
export type FactShape = Record<string, string | true>;
export type NoFacts = Record<never, never>;

type BoolCond = { [K in keyof BoolContext]: { ctx: K; is: boolean } }[keyof BoolContext];
type EnumCond = {
  [K in keyof EnumContext]: { ctx: K; in: NonEmpty<EnumContext[K]> };
}[keyof EnumContext];
/** Halboffen: from <= Wert < to. Ist from größer als to, läuft der Bereich über den Nullpunkt (22 bis 6 Uhr). */
type NumberCond = {
  [K in keyof NumberContext]: { ctx: K; from: number; to: number };
}[keyof NumberContext];
/** Mindestens ein fertiger Bau dieser Art steht (is: true) oder bekanntermaßen keiner (is: false). */
type BuildingCond = {
  [K in keyof BuildingContext]: { building: K; kind: BuildingContext[K][number]; is: boolean };
}[keyof BuildingContext];
type MemoryCond = {
  [K in MemoryKey]: { memory: K; is: MemoryShape[K] | null };
}[MemoryKey];
/** Persönliche Fakten: `is: null` heißt „geladen und nicht gesetzt“. */
type FactCond<F> = { [K in keyof F]: { fact: K; is: F[K] | null } }[keyof F];

export type Cond<F = NoFacts> =
  | BoolCond
  | EnumCond
  | NumberCond
  | BuildingCond
  | MemoryCond
  | FactCond<F>
  | { step: string }
  /** In diesem Besuch der Seite schon gelesen: „szene.knoten“. Nur für Erkundungen im Client, nie ein Nachweis. */
  | { seen: string }
  | { all: NonEmpty<Cond<F>> }
  | { any: NonEmpty<Cond<F>> }
  | { not: Cond<F> };

/** Der geladene Stand der eigenen Geschichte, soweit Szenen ihn sehen. */
export type StoryView = {
  readonly step: string;
  readonly rev: number;
  readonly facts: Readonly<FactShape>;
};
export type Env = {
  readonly context: Context;
  readonly memory: Memory;
  readonly story: Known<StoryView>;
  /** Gelesene Knoten; fehlt die Liste, wurde noch nichts gelesen. */
  readonly seen?: ReadonlySet<string>;
};

type AnyCond = Record<string, unknown>;
const conds = (v: unknown): AnyCond[] => (Array.isArray(v) ? (v as AnyCond[]) : []);

function evalAny(c: AnyCond, env: Env): Tri {
  if ("all" in c || "any" in c) {
    const list = conds(c["all"] ?? c["any"]).map((x) => evalAny(x, env));
    if (!list.length) return unknown("invalid");
    return "all" in c ? allOf(list) : anyOf(list);
  }
  if ("not" in c) return notOf(evalAny(c["not"] as AnyCond, env));
  if ("step" in c) return test(env.story, (s) => s.step === c["step"]);
  if ("seen" in c) return known(env.seen?.has(String(c["seen"])) ?? false);
  if ("fact" in c) {
    const key = String(c["fact"]);
    return test(env.story, (s) => (Object.hasOwn(s.facts, key) ? s.facts[key] : null) === c["is"]);
  }
  if ("memory" in c) {
    const key = String(c["memory"]);
    return Object.hasOwn(env.memory, key)
      ? test(env.memory[key as MemoryKey], (v) => v === c["is"])
      : unknown("invalid");
  }
  const key = String(c["building"] ?? c["ctx"]);
  if (!Object.hasOwn(env.context, key)) return unknown("invalid");
  const value = env.context[key as keyof Context] as Known<unknown>;
  if ("building" in c)
    return test(value, (v) => (v as readonly unknown[]).includes(c["kind"]) === c["is"]);
  if ("in" in c) return test(value, (v) => (c["in"] as readonly unknown[]).includes(v));
  if ("from" in c) {
    const from = c["from"] as number,
      to = c["to"] as number;
    return test(value as Known<number>, (v) =>
      from <= to ? v >= from && v < to : v >= from || v < to,
    );
  }
  return "is" in c ? test(value, (v) => v === c["is"]) : unknown("invalid");
}

/** Wertet eine Bedingung aus. Ein nicht erkannter Schlüssel ergibt unbekannt, nie falsch. */
export const evaluate = <F>(c: Cond<F>, env: Env): Tri => evalAny(c as AnyCond, env);
export const noStory: Known<StoryView> = unknown("missing");
export const storyView = (v: StoryView): Known<StoryView> => known(v);
