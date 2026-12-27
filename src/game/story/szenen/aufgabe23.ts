/**
 * RP5: Rittergeschichte, Aufgabe 23 „Der Baubrief“ (Fassung 2). Vier Szenen an vier Orten; die drei Besuche sind
 * voneinander unabhängig. Fassung 2 sieht keine Entscheidung vor („Diese Aufgabe gehört den anderen“).
 */
import type { Cond } from "../condition";
import type { RitterFacts } from "../regeln/ritter";
import type { StoryScene } from "../scene";

export const BAUBRIEF: StoryScene<RitterFacts> = {
  id: "a23_herold",
  kind: "story",
  story: "ritter",
  speaker: { kind: "cast", id: "herold" },
  entry: [
    { when: { step: "r23_start" }, node: "k_brief" },
    { when: { step: "r23_marken" }, node: "k_unterwegs" },
  ],
  nodes: {
    k_brief: {
      say: { neutral: "a23.herold.k_brief" },
      answers: [
        {
          id: "annehmen",
          text: "a23.herold.a.annehmen",
          to: "k_unterwegs",
          act: { action: "r23_auftakt", outcome: "done" },
        },
      ],
    },
    k_unterwegs: { say: { neutral: "a23.herold.k_unterwegs" }, answers: [] },
  },
};

/** `offen`: Der Fakt dieses Besuchs ist geladen und noch nicht gesetzt. */
const besuch = (
  wer: "hinrich" | "tideke" | "abt",
  offen: Cond<RitterFacts>,
): StoryScene<RitterFacts> => {
  return {
    id: `a23_${wer}`,
    kind: "story",
    story: "ritter",
    speaker: { kind: "cast", id: wer },
    entry: [
      { when: { all: [{ step: "r23_marken" }, offen] }, node: "k_bitte" },
      { when: { all: [{ step: "r23_marken" }, { not: offen }] }, node: "k_danach" },
      { when: { step: "r24_start" }, node: "k_danach" },
    ],
    nodes: {
      k_bitte: {
        say: { neutral: `a23.${wer}.k_bitte` },
        answers: [
          {
            id: "vorlegen",
            text: `a23.${wer}.a.vorlegen`,
            when: { fact: "baubrief", is: true },
            to: "k_danach",
            act: { action: `r23_${wer}`, outcome: "done" },
          },
        ],
      },
      k_danach: { say: { neutral: `a23.${wer}.k_danach` }, answers: [] },
    },
  };
};
export const HINRICH = besuch("hinrich", { fact: "marke_hinrich", is: null });
export const TIDEKE = besuch("tideke", { fact: "marke_tideke", is: null });
export const ABT = besuch("abt", { fact: "abt_willigt", is: null });
