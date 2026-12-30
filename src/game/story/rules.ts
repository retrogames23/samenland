/**
 * Rollenspiel: Regeldefinition einer Geschichte. Diese Schicht kennt weder Szenen noch Texte und ist die einzige, die
 * Browser und Server gemeinsam laden.
 *
 * Bedeutung der vier Listen eines Ausgangs. Alle beziehen sich auf den Stand VOR der Aktion, geschrieben wird erst,
 * wenn alle Prüfungen bestanden sind:
 *   requires  Fakt liegt vor UND hat genau diesen Wert. Fehlt er oder hat er einen anderen Wert: abgelehnt.
 *   absent    Fakt liegt nicht vor, mit keinem Wert. Liegt er vor: abgelehnt.
 *   drop      entfernt einen Gegenstand. Er muss in requires stehen; es wird nie „vorsorglich“ entfernt.
 *   set       schreibt einen Fakt zum ersten Mal. Er muss in absent stehen; überschrieben wird nie.
 * checkRule (validate.ts) erzwingt die beiden „muss“. Reihenfolge beim Schreiben: drop, set, Ereignis, Schritt, complete.
 */
import type { FactShape } from "./condition";

/** item: Gegenstand, kann verbraucht werden. flag: eingetreten. choice: Entscheidung mit festen Ausgängen. */
export type FactDef =
  | { readonly kind: "item" }
  | { readonly kind: "flag" }
  | { readonly kind: "choice"; readonly values: readonly [string, ...string[]] };
export type FactDefs = Readonly<Record<string, FactDef>>;
export type FactsOf<D extends FactDefs> = {
  -readonly [K in keyof D]: D[K] extends { readonly values: readonly (infer V extends string)[] }
    ? V
    : true;
};

/**
 * Prüfklasse: Was eine spätere Serverumsetzung für diesen Ausgang belegen kann (Fassung 3, Teil D).
 *   strong  Die Antwort selbst ist der Inhalt oder ein gespeicherter Zustand belegt die Handlung.
 *   medium  Die Kartenuhr ist eine tatsächliche Bedingung für die Erfüllung einer Handlung oder den Abschluss eines
 *           Schrittes. Eine Reihenfolge allein genügt nicht.
 *   weak    Belegt ist nur, dass der Schritt offen und die Aktion zulässig ist.
 * Der Prototyp reicht die Klasse nur durch. Sie ist eine Einstufung und ersetzt keine Prüfung.
 */
export const CHECKS = ["strong", "medium", "weak"] as const;
export type Check = (typeof CHECKS)[number];
export const isCheck = (v: unknown): v is Check => (CHECKS as readonly unknown[]).includes(v);
/** Wer eine Geschichte lesen und spielen darf: der Besitzer des Dorfs, oder nur, wenn es den Ritterschlag hat. */
export type Access = "owner" | "knight";

export type Outcome<F = FactShape, S extends string = string> = {
  readonly check: Check;
  readonly requires?: Readonly<Partial<F>>;
  readonly absent?: readonly (keyof F & string)[];
  readonly set?: Readonly<Partial<F>>;
  readonly drop?: readonly (keyof F & string)[];
  readonly event?: string;
  /** „stay“: Der Schritt bleibt offen, bis complete erfüllt ist. „end“: Die Geschichte ist abgeschlossen. */
  readonly next: S | "stay" | "end";
};
export type ActionRule<F = FactShape, S extends string = string> = {
  /** Genau eine Aktion je Aufgabe: die erste eigentliche. Nur sie unterliegt dem Kartentag. */
  readonly startsTask?: true;
  /** Aktionen ohne Wahl haben den einen Ausgang „done“. */
  readonly outcomes: Readonly<Record<string, Outcome<F, S>>>;
};
/** Schritt mit unabhängigen Teilen: Liegen nach einer Aktion alle Fakten vor, folgt `next`. */
export type Complete<F = FactShape, S extends string = string> = {
  readonly when: Readonly<Partial<F>>;
  readonly event?: string;
  readonly next: S | "end";
};
export type StepRule<F = FactShape, S extends string = string> = {
  readonly task: string;
  readonly actions: Readonly<Record<string, ActionRule<F, S>>>;
  readonly complete?: Complete<F, S>;
};

export type StoryPosition = { readonly step: string; readonly facts: Readonly<FactShape> };
export type Upgrades = Readonly<Record<number, (old: StoryPosition) => StoryPosition>>;

export type StoryRule<D extends FactDefs = FactDefs, S extends string = string> = {
  readonly story: string;
  readonly version: number;
  readonly access: Access;
  readonly pace: "none" | "one_task_per_realm_day";
  readonly first: S;
  readonly facts: D;
  readonly steps: Readonly<Partial<Record<S, StepRule<FactsOf<D>, S>>>>;
  /** Nur für Ausschnitte in Tests: Schritte vor und nach dem modellierten Teil. Sie haben keine Aktionen. */
  readonly outside: readonly S[];
  /**
   * Ändert sich die Schrittfolge, steigt `version`, und unter der Nummer der alten Fassung steht hier, wie deren Stände in
   * die nächste übergehen. Fehlt der Übergang, bleibt ein alter Stand unberührt und jede Aktion ergibt „reload“.
   */
  readonly upgrades?: Upgrades;
};
/** Regel ohne ihre genauen Schlüsseltypen, für Dienst, Prüfung und Speicher. */
export type AnyRule = {
  readonly story: string;
  readonly version: number;
  readonly access: Access;
  readonly pace: "none" | "one_task_per_realm_day";
  readonly first: string;
  readonly facts: FactDefs;
  readonly steps: Readonly<Record<string, StepRule>>;
  readonly outside: readonly string[];
  readonly upgrades?: Upgrades;
};

/** Prüft die Schlüssel beim Schreiben: Fakten, Werte und Folgeschritte müssen in derselben Definition stehen. */
export const defineStory =
  <const S extends readonly string[]>(..._steps: S) =>
  <const D extends FactDefs>(rule: StoryRule<D, S[number]>): StoryRule<D, S[number]> =>
    rule;
export const anyRule = (rule: unknown): AnyRule => rule as AnyRule;

/** Was der Server aus Aktion und Ausgang ableitet. Nichts davon kommt vom Client. */
export type Transition = {
  readonly step: string;
  readonly task: string;
  readonly startsTask: boolean;
  /** Prüfklasse des Ausgangs, für die spätere serverseitige Prüfung. */
  readonly check: Check;
  readonly requires: Readonly<FactShape>;
  readonly absent: readonly string[];
  readonly set: Readonly<FactShape>;
  readonly drop: readonly string[];
  readonly event: string | null;
  readonly next: string;
  readonly complete: Complete | null;
};

/** Schlägt nur in der Definition nach; unbekannte Aktion, unbekannter Ausgang oder unbekannte Prüfklasse ergibt null. */
export function resolve(rule: AnyRule, action: string, outcome: string): Transition | null {
  for (const [step, s] of Object.entries(rule.steps)) {
    if (!Object.hasOwn(s.actions, action)) continue;
    const a = s.actions[action]!;
    if (!Object.hasOwn(a.outcomes, outcome)) return null;
    const o = a.outcomes[outcome]!;
    if (!isCheck(o.check)) return null;
    return {
      step,
      task: s.task,
      startsTask: a.startsTask === true,
      check: o.check,
      requires: (o.requires ?? {}) as FactShape,
      absent: o.absent ?? [],
      set: (o.set ?? {}) as FactShape,
      drop: o.drop ?? [],
      event: o.event ?? null,
      next: o.next,
      complete: s.complete ?? null,
    };
  }
  return null;
}

/** Überführt einen älteren Stand Fassung um Fassung; null, wenn er nicht älter ist oder ein Übergang fehlt. */
export function uplift(rule: AnyRule, version: number, at: StoryPosition): StoryPosition | null {
  if (version >= rule.version) return null;
  let p = at;
  for (let v = version; v < rule.version; v++) {
    const up = rule.upgrades?.[v];
    if (!up) return null;
    p = up(p);
  }
  return p;
}

const has = (facts: Readonly<FactShape>, k: string, v: string | true) =>
  Object.hasOwn(facts, k) && facts[k] === v;
export const allFacts = (facts: Readonly<FactShape>, want: Readonly<FactShape>): boolean =>
  Object.entries(want).every(([k, v]) => has(facts, k, v));

/** requires und absent gegen den Stand vor der Aktion. */
export const permitted = (t: Transition, facts: Readonly<FactShape>): boolean =>
  allFacts(facts, t.requires) && t.absent.every((k) => !Object.hasOwn(facts, k));

/** Folgestand als neues Objekt; der übergebene Stand bleibt unberührt. */
export function advance(
  t: Transition,
  facts: Readonly<FactShape>,
): { step: string; facts: FactShape; events: string[] } {
  const out: FactShape = { ...facts };
  for (const k of t.drop) delete out[k];
  Object.assign(out, t.set);
  const events = t.event ? [t.event] : [];
  if (t.next !== "stay") return { step: t.next, facts: out, events };
  const c = t.complete;
  if (!c || !allFacts(out, c.when as FactShape)) return { step: t.step, facts: out, events };
  if (c.event) events.push(c.event);
  return { step: c.next, facts: out, events };
}
