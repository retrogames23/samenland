import { anyScene, type AnyScene } from "../scene";
import { AUFGABE_5 } from "./aufgabe5";
import { ABT, BAUBRIEF, HINRICH, TIDEKE } from "./aufgabe23";
import { MUELLER } from "./mueller";
import { QUACKSALBER } from "./quacksalber";

export const SCENES: readonly AnyScene[] = [
  MUELLER,
  QUACKSALBER,
  AUFGABE_5,
  BAUBRIEF,
  HINRICH,
  TIDEKE,
  ABT,
].map(anyScene);
export const sceneOf = (id: string): AnyScene => {
  const s = SCENES.find((x) => x.id === id);
  if (!s) throw new Error(`Szene ${id} gibt es nicht`);
  return s;
};
