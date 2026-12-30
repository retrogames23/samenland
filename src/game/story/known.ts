/**
 * Rollenspiel: dreiwertige Logik des Rollenspiels. Ein Wert ist entweder bekannt oder ausdrücklich unbekannt; „unbekannt“ ist nie
 * dasselbe wie „falsch“ und lässt sich ohne Prüfung von `known` nicht lesen (der Typ hat dann kein `value`).
 */

/** Warum ein Wert unbekannt ist; nur für Anzeige im Prototyp und Fehlersuche, nie Teil einer Bedingung. */
export type UnknownReason = "missing" | "loading" | "stale" | "failed" | "invalid";
export type Known<T> =
  | { readonly known: true; readonly value: T }
  | { readonly known: false; readonly why: UnknownReason };
/** Ergebnis einer Bedingung: wahr, falsch oder unbekannt. */
export type Tri = Known<boolean>;

export const known = <T>(value: T): Known<T> => ({ known: true, value });
export const unknown = (why: UnknownReason): Known<never> => ({ known: false, why });
export const YES: Tri = known(true);
export const NO: Tri = known(false);

/** Prüft einen bekannten Wert; ein unbekannter bleibt unbekannt. */
export const test = <T>(v: Known<T>, is: (value: T) => boolean): Tri =>
  v.known ? known(is(v.value)) : v;

/** Wahr nur, wenn alle wahr sind. Ein Falsch entscheidet, auch neben Unbekanntem. Leer ist per Typ der Bedingungen ausgeschlossen. */
export function allOf(list: readonly Tri[]): Tri {
  if (list.some((t) => t.known && !t.value)) return NO;
  return list.find((t) => !t.known) ?? YES;
}
/** Wahr, sobald eines wahr ist, auch neben Unbekanntem. Falsch nur, wenn alle falsch sind. */
export function anyOf(list: readonly Tri[]): Tri {
  if (list.some((t) => t.known && t.value)) return YES;
  return list.find((t) => !t.known) ?? NO;
}
/** Unbekannt bleibt unbekannt. */
export const notOf = (t: Tri): Tri => (t.known ? known(!t.value) : t);

/** Die einzige Stelle, an der aus drei Werten zwei werden: Nur ein bekanntes Wahr öffnet etwas. */
export const holds = (t: Tri): boolean => t.known && t.value;
