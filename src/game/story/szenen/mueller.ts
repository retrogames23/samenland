/** Entwurf aus RP5: gewöhnliches Gespräch mit dem Müller. Keine Aufgabe, keine Erinnerung, keine Speicherung. */
import type { TalkScene } from "../scene";

const GRUSS = { id: "gruss", text: "mueller.a.gruss", to: "end" } as const;

export const MUELLER: TalkScene = {
  id: "mueller",
  kind: "talk",
  speaker: { kind: "resident", job: "miller" },
  entry: [{ node: "start" }],
  nodes: {
    start: {
      say: {
        variants: [
          { when: { ctx: "flood_now", is: true }, text: "mueller.start.flut" },
          { when: { ctx: "silt_visible", is: true }, text: "mueller.start.schlamm" },
          { when: { ctx: "season", in: ["winter"] }, text: "mueller.start.winter" },
        ],
        neutral: "mueller.start",
      },
      answers: [
        { id: "mass", text: "mueller.a.mass", to: "k_mass" },
        {
          id: "flut",
          text: "mueller.a.flut",
          when: { ctx: "flood_now", is: true },
          to: "k_flut",
        },
        { id: "muehle", text: "mueller.a.muehle", to: "k_muehle" },
        GRUSS,
      ],
    },
    k_mass: { say: { neutral: "mueller.k_mass" }, answers: [GRUSS] },
    k_flut: { say: { neutral: "mueller.k_flut" }, answers: [GRUSS] },
    k_muehle: {
      say: {
        variants: [
          { when: { ctx: "speaker_mill", in: ["mill"] }, text: "mueller.k_muehle.wind" },
          { when: { ctx: "speaker_mill", in: ["watermill"] }, text: "mueller.k_muehle.wasser" },
        ],
        neutral: "mueller.k_muehle",
      },
      answers: [GRUSS],
    },
  },
};
