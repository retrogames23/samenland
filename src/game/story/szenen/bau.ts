/**
 * Kurzschreibweise für Szenen der Rittergeschichte. Textschlüssel entstehen aus dem Ort im Gespräch und stehen nie frei
 * im Inhalt: „szene.knoten“, Variante „szene.knoten:name“, Zusatz „szene.knoten+name“, Antwort „szene.knoten.antwort“.
 */
import type { Cond } from "../condition";
import type { RitterFacts } from "../regeln/ritter";
import type { StoryScene } from "../scene";

export type C = Cond<RitterFacts>;
type Antwort = {
  id: string;
  to: string;
  when?: C;
  act?: { action: string; outcome: string };
  /** Gemeinsamer Text statt eines eigenen. */
  allg?: string;
};
type Knoten = {
  answers: Antwort[];
  v?: Record<string, C> | undefined;
  plus?: Record<string, C> | undefined;
  who?: string | undefined;
};

/** Antwort, die nur weiterführt. */
export const sag = (id: string, to: string, when?: C): Antwort => ({
  id,
  to,
  ...(when ? { when } : {}),
});
/** Antwort, die eine Aufgabenaktion auslöst. */
export const tu = (
  id: string,
  to: string,
  action: string,
  outcome = "done",
  when?: C,
): Antwort => ({
  id,
  to,
  act: { action, outcome },
  ...(when ? { when } : {}),
});
export const weiter = (to: string): Antwort => ({ id: "weiter", to, allg: "allg.weiter" });
export const zurueck = (to: string): Antwort => ({ id: "zurueck", to, allg: "allg.zurueck" });
export const k = (answers: Antwort[], o: Omit<Knoten, "answers"> = {}): Knoten => ({
  answers,
  ...o,
});

export const schritt = (step: string): C => ({ step });
export const ist = <K extends keyof RitterFacts>(fact: K, is: RitterFacts[K]): C =>
  ({ fact, is }) as C;
export const offen = (fact: keyof RitterFacts): C => ({ fact, is: null }) as C;
export const da = (fact: keyof RitterFacts): C => ({ not: offen(fact) });
export const und = (...all: [C, ...C[]]): C => ({ all });
export const oder = (...any: [C, ...C[]]): C => ({ any });
export const nicht = (not: C): C => ({ not });
export const sah = (seen: string): C => ({ seen });
/** Jeder Ausgang einer Entscheidung als gleichnamige Variante. */
export const je = <K extends keyof RitterFacts>(
  fact: K,
  ...werte: (RitterFacts[K] & string)[]
): Record<string, C> => Object.fromEntries(werte.map((w) => [w, ist(fact, w)]));

export function szene(
  id: string,
  figur: string,
  ort: string,
  entry: [C, string][],
  nodes: Record<string, Knoten>,
  mehr: { standIn?: { when: C; id: string } } = {},
): StoryScene<RitterFacts> {
  const text = (n: string, zusatz = "") => `${id}.${n}${zusatz}`;
  const liste = (n: string, zeichen: string, r: Record<string, C>) =>
    Object.entries(r).map(([name, when]) => ({ when, text: text(n, zeichen + name) }));
  return {
    id,
    kind: "story",
    story: "ritter",
    place: ort,
    speaker: { kind: "cast", id: figur },
    entry: entry.map(([when, node]) => ({ when, node })),
    ...mehr,
    nodes: Object.fromEntries(
      Object.entries(nodes).map(([n, x]) => [
        n,
        {
          say: {
            neutral: text(n),
            ...(x.v ? { variants: liste(n, ":", x.v) } : {}),
            ...(x.plus ? { plus: liste(n, "+", x.plus) } : {}),
          },
          ...(x.who ? { who: x.who } : {}),
          answers: x.answers.map(({ allg, ...a }) => ({ ...a, text: allg ?? text(n, `.${a.id}`) })),
        },
      ]),
    ),
  };
}
