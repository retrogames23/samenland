/**
 * Rollenspiel: Szenenstruktur. Szenen nennen Textschlüssel, keine Texte, und Aktionsschlüssel, keine Folgen. Zwei Arten:
 *   TalkScene   Alltag und Begegnung. Kann höchstens lokal etwas merken; eine Aufgabenaktion ist nicht formulierbar.
 *   StoryScene  Teil einer Geschichte. Eine Antwort darf genau eine Aufgabenaktion auslösen.
 */
import type { Job } from "../people";
import type { Cond, NoFacts } from "./condition";
import type { Remember } from "./memory";

/** Woher die Figur kommt, nicht was für ein Mensch sie ist. */
export type Speaker =
  | { readonly kind: "resident"; readonly job: Job }
  | { readonly kind: "cast"; readonly id: string }
  | { readonly kind: "stranger"; readonly id: string };

/** Der neutrale Text ist Pflicht und hat keine Bedingung; die Varianten davor gelten der Reihe nach. */
export type Say<F> = {
  readonly variants?: readonly { readonly when: Cond<F>; readonly text: string }[];
  readonly neutral: string;
  /** Zusätze, die unabhängig voneinander an den gewählten Text angehängt werden. */
  readonly plus?: readonly { readonly when: Cond<F>; readonly text: string }[];
};
type AnswerBase<F> = {
  readonly id: string;
  readonly text: string;
  readonly when?: Cond<F>;
  readonly to: string;
};
export type TalkAnswer = AnswerBase<NoFacts> & {
  readonly remember?: Remember;
  readonly act?: never;
};
export type StoryAnswer<F> = AnswerBase<F> & {
  readonly remember?: never;
  readonly act?: { readonly action: string; readonly outcome: string };
};
/** Verabschieden ist an jedem Knoten möglich und steht deshalb nicht in den Antworten. */
export type SceneNode<F, A> = {
  readonly say: Say<F>;
  readonly answers: readonly A[];
  /** Spricht hier eine andere Figur als die der Szene. */
  readonly who?: string;
};
type SceneBase<F, A> = {
  readonly id: string;
  readonly speaker: Speaker;
  /** Der erste Einstieg mit bekanntem Wahr gilt. Trifft keiner zu, öffnet sich die Szene nicht. */
  readonly entry: readonly { readonly when?: Cond<F>; readonly node: string }[];
  readonly nodes: Readonly<Record<string, SceneNode<F, A>>>;
};
export type TalkScene = SceneBase<NoFacts, TalkAnswer> & {
  readonly kind: "talk";
  readonly story?: never;
};
export type StoryScene<F> = SceneBase<F, StoryAnswer<F>> & {
  readonly kind: "story";
  readonly story: string;
  /** Fester Ort, an dem die Figur steht (orte.ts). */
  readonly place?: string;
  /** Figur, die für die eigentliche einspringt, solange die Bedingung bekanntermaßen gilt. */
  readonly standIn?: { readonly when: Cond<F>; readonly id: string };
};
/** Ziel einer Antwort, die das Gespräch beendet. */
export const END = "end";

export type AnyAnswer = {
  readonly id: string;
  readonly text: string;
  readonly when?: Cond;
  readonly to: string;
  readonly remember?: Remember;
  readonly act?: { readonly action: string; readonly outcome: string };
};
export type AnyScene = {
  readonly id: string;
  readonly kind: "talk" | "story";
  readonly story?: string;
  readonly place?: string;
  readonly standIn?: { readonly when: Cond; readonly id: string };
  readonly speaker: Speaker;
  readonly entry: readonly { readonly when?: Cond; readonly node: string }[];
  readonly nodes: Readonly<Record<string, SceneNode<NoFacts, AnyAnswer>>>;
};
export const anyScene = (s: unknown): AnyScene => s as AnyScene;
