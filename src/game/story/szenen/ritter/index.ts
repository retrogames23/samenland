import { anyScene, type AnyScene } from "../../scene";
import { ALLTAG } from "./alltag";
import { KAPITEL_1 } from "./kapitel1";
import { KAPITEL_2 } from "./kapitel2";
import { KAPITEL_3 } from "./kapitel3";
import { KAPITEL_4 } from "./kapitel4";
import { KAPITEL_5 } from "./kapitel5";

/** Alle Szenen der Rittergeschichte; die Alltagsgespräche stehen am Schluss und weichen jeder anderen Szene. */
export const RITTER_SZENEN: readonly AnyScene[] = [
  ...KAPITEL_1,
  ...KAPITEL_2,
  ...KAPITEL_3,
  ...KAPITEL_4,
  ...KAPITEL_5,
  ...ALLTAG,
].map(anyScene);
