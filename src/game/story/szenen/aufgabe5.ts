/**
 * RP5, Szene 3: Rittergeschichte, Aufgabe 5 „Krämerbeschwerde“ (Fassung 2). Jeder Schritt hat einen eigenen Einstieg:
 * Wer das Gespräch mittendrin schließt, steigt dort wieder ein, und der Hinweis auf den Boten geht nicht verloren.
 */
import type { RitterFacts } from "../regeln/ritter";
import type { StoryScene } from "../scene";

export const AUFGABE_5: StoryScene<RitterFacts> = {
  id: "aufgabe5",
  kind: "story",
  story: "ritter",
  speaker: { kind: "cast", id: "ludeke" },
  entry: [
    { when: { step: "r05_start" }, node: "k_klage" },
    { when: { step: "r05_nagel" }, node: "k_rad" },
    { when: { step: "r05_urteil" }, node: "k_urteil" },
    { when: { step: "r06_start" }, node: "k_bote" },
  ],
  nodes: {
    k_klage: {
      say: { neutral: "a5.k_klage" },
      answers: [
        {
          id: "anhoeren",
          text: "a5.a.anhoeren",
          to: "k_rad",
          act: { action: "r05_auftakt", outcome: "done" },
        },
      ],
    },
    k_rad: {
      say: { neutral: "a5.k_rad" },
      answers: [
        {
          id: "vorlegen",
          text: "a5.a.vorlegen",
          when: { fact: "radnagel", is: true },
          to: "k_urteil",
          act: { action: "r05_vorlegen", outcome: "done" },
        },
      ],
    },
    k_urteil: {
      say: { neutral: "a5.k_urteil" },
      answers: [
        {
          id: "busse",
          text: "a5.a.busse",
          to: "k_folge",
          act: { action: "r05_urteilen", outcome: "busse" },
        },
        {
          id: "zeuge",
          text: "a5.a.zeuge",
          to: "k_folge",
          act: { action: "r05_urteilen", outcome: "zeuge" },
        },
      ],
    },
    k_folge: {
      say: {
        variants: [
          { when: { fact: "kraemer", is: "busse" }, text: "a5.k_folge.busse" },
          { when: { fact: "kraemer", is: "zeuge" }, text: "a5.k_folge.zeuge" },
        ],
        neutral: "a5.k_folge",
      },
      answers: [{ id: "weiter", text: "a5.a.weiter", to: "k_bote" }],
    },
    k_bote: { say: { neutral: "a5.k_bote" }, answers: [] },
  },
};
