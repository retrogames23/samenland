import type { Catalogs } from "./text";
import { de } from "./de";
import { en } from "./en";

export type TextKey = keyof typeof de;
/** Deutsch und Englisch. Die übrigen sechs Sprachen folgen mit abgenommenen Texten, bevor etwas ins Spiel kommt. */
export const TEXTS: Catalogs = { de, en };
