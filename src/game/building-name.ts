// Name of a building as the tile card, the tile strip and the goods chain show it — never a raw kind such as "spital1"
// or "pasture". A building with stages carries the stage in its name: "Spital: Krankensaal", "Dom: Chorbau &
// Hochaltar", "Gemeindebackhaus: Zweiter Ofen". Display only.
import { ausbauLevel, AUSBAU_BASES, type AusbauBase } from "./ausbau";
import { isCivicStage } from "./civic";
import { DICT, type Lang } from "./i18n";
import { AUSBAU } from "./lang/ausbau";
import { CIVIC_T } from "./lang/civic";
import { MONUMENT_STAGE } from "./lang/monument-stages";
import { MONUMENT_BY_KIND, monumentChain, type Seed } from "./world";

type Names = {
  kind: Record<string, string>;
  kinds: Record<string, string>;
  monuments: Record<string, { steps: string[] }>;
};

/** "Spital: Krankensaal" → "Spital" and the separator of that language (": ", " : ", "："), taken from the stage names
 *  the Gemeindebauten already carry, so every staged name reads alike. */
const split = (lang: Lang, stage1: "spital1" | "waage1") => {
  const full = CIVIC_T[lang].stages[stage1][0],
    m = /\s*[:：]\s*/.exec(full);
  return { base: m ? full.slice(0, m.index) : full, sep: m ? m[0] : ": " };
};

/** Index of the monument step this moment belongs to: the step under construction, else the last one that stands. */
function monumentStepAt(seed: Seed, kind: string, now: number): { key: string; i: number } | null {
  const key = MONUMENT_BY_KIND.get(kind as never);
  if (!key) return null;
  const chain = monumentChain(seed, key, now);
  if (!chain.length) return null;
  const running = chain.findIndex((c) => c.done > now);
  return { key, i: running >= 0 ? running : chain.length - 1 };
}

/**
 * Display name of the building of `kind`. With the village and the time given, a building with stages names its stage:
 *  - Gemeindebauten: the kind is the stage ("spital2" → "Spital: Kapelle"), no village needed;
 *  - Prestigebauten: the step under construction, else the last finished one ("Dom: Chorbau & Hochaltar"), named as
 *    a thing ("Stadtturm: Fundament", lang/monument-stages.ts) where the build menu names the work ("Fundament legen");
 *  - Ausbaustufen (Backhaus, Herberge, Speicher): the highest paid step; the plain building has no stage name.
 * Without a stage (or without the village) it is the plain name; an unknown kind is returned as it is.
 */
export function buildingName(lang: Lang, kind: string, seed?: Seed | null, now = Infinity): string {
  const t = DICT[lang] as unknown as Names;
  if (isCivicStage(kind)) return CIVIC_T[lang].stages[kind][0];
  // a later stage without its own text yet: the building's name
  const later = /^(spital|waage)[1-9][0-9]*$/.exec(kind);
  if (later) return split(lang, `${later[1] as "spital" | "waage"}1`).base;
  const base = t.kind[kind] ?? t.kinds[kind] ?? kind;
  if (!seed) return base;
  const { sep } = split(lang, "spital1");
  const step = monumentStepAt(seed, kind, now),
    stepName = step
      ? (MONUMENT_STAGE[lang][step.key]?.[step.i] ?? t.monuments[step.key]?.steps[step.i])
      : undefined;
  if (stepName) return `${base}${sep}${stepName}`;
  if ((AUSBAU_BASES as readonly string[]).includes(kind)) {
    const level = ausbauLevel(seed, kind as AusbauBase, now),
      name = level >= 2 ? AUSBAU[lang].steps[`${kind}${level}`]?.[0] : undefined;
    if (name) return `${base}${sep}${name}`;
  }
  return base;
}
