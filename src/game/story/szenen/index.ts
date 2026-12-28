/** Alle Szenen. Das Spiel lädt nur szenen/ritter; Müller und Quacksalber sind Entwürfe aus RP5 und noch nicht eingebaut. */
import { anyScene, type AnyScene } from "../scene";
import { MUELLER } from "./mueller";
import { QUACKSALBER } from "./quacksalber";
import { RITTER_SZENEN } from "./ritter";

export const SCENES: readonly AnyScene[] = [
  anyScene(MUELLER),
  anyScene(QUACKSALBER),
  ...RITTER_SZENEN,
];
export const sceneOf = (id: string): AnyScene => {
  const s = SCENES.find((x) => x.id === id);
  if (!s) throw new Error(`Szene ${id} gibt es nicht`);
  return s;
};
