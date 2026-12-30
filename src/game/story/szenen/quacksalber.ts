/**
 * Entwurf aus RP5: Quacksalber am Dorfplatz. Kein Auftrag, kein Geld. Er ist kein Gast der Versorgung (encounters.ts
 * guestNow). Wann und wie oft er kommt, ist nicht entschieden und deshalb hier nicht geregelt.
 */
import type { TalkAnswer, TalkScene } from "../scene";

const DULDEN: TalkAnswer = {
  id: "dulden",
  text: "quacksalber.a.dulden",
  to: "k_dulden",
  remember: { key: "quacksalber", value: "geduldet" },
};
const FORT: TalkAnswer = {
  id: "fort",
  text: "quacksalber.a.fort",
  to: "k_fort",
  remember: { key: "quacksalber", value: "fortgeschickt" },
};

export const QUACKSALBER: TalkScene = {
  id: "quacksalber",
  kind: "talk",
  speaker: { kind: "stranger", id: "quacksalber" },
  entry: [{ node: "start" }],
  nodes: {
    start: {
      say: {
        variants: [
          {
            when: { memory: "quacksalber", is: "fortgeschickt" },
            text: "quacksalber.start.fortgeschickt",
          },
          { when: { memory: "quacksalber", is: "geduldet" }, text: "quacksalber.start.geduldet" },
        ],
        neutral: "quacksalber.start",
      },
      answers: [
        { id: "inhalt", text: "quacksalber.a.inhalt", to: "k_inhalt" },
        { id: "probe", text: "quacksalber.a.probe", to: "k_probe" },
        DULDEN,
        FORT,
      ],
    },
    k_inhalt: {
      say: { neutral: "quacksalber.k_inhalt" },
      answers: [{ id: "drei", text: "quacksalber.a.drei", to: "k_drei" }, DULDEN, FORT],
    },
    k_drei: { say: { neutral: "quacksalber.k_drei" }, answers: [DULDEN, FORT] },
    k_probe: { say: { neutral: "quacksalber.k_probe" }, answers: [DULDEN, FORT] },
    k_dulden: { say: { neutral: "quacksalber.k_dulden" }, answers: [] },
    k_fort: { say: { neutral: "quacksalber.k_fort" }, answers: [] },
  },
};
