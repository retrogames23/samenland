import type { Person, Pose } from "./people";
import type { Seed } from "./world";
import { stubePlaces, type StubePlace, type StubeSlots, type StubeSpot } from "./stube";

/**
 * Development-only check aid for the Schaukasten: fills the painted places with synthetic residents so every
 * furniture and body anchor can be inspected without a matching household in the game. Pure functions, no state:
 * nothing is stored, no clock is set, no real resident is touched. Stube.tsx calls this only behind
 * import.meta.env.DEV, so the production bundle contains none of it (stube-dev-build.test.ts proves that).
 *
 * URL (dev server only): ?fill=full|empty|half|single|adults|kids|elders|swap|rule
 *   &round=N  rotates the cast so every figure reaches every place it may take
 *   &spots=bed,table  restricts the fill to these place types
 *   &kind=patrician &way=grain|workshop|gateway  shows that Schaukasten whatever house was opened
 *   &light=day|dusk|night  lighting inside the Schaukasten only
 */
export const STUBE_DEV_MARK = "stubeDevFill";

export const DEV_FILLS = [
  "full",
  "empty",
  "half",
  "single",
  "adults",
  "kids",
  "elders",
  "swap",
  "rule",
] as const;
export type DevFill = (typeof DEV_FILLS)[number];
export const DEV_LIGHTS = { day: 0, dusk: 0.5, night: 1 } as const;
export type DevLight = keyof typeof DEV_LIGHTS;
export type StubeDev = {
  fill: DevFill | null;
  round: number;
  spots: string[] | null;
  kind: string | null;
  way: "grain" | "workshop" | "gateway" | null;
  light: DevLight | null;
};

/** Parses the dev query; null when no Schaukasten check parameter is present. */
export function parseStubeDev(search: string): StubeDev | null {
  const q = new URLSearchParams(search);
  const fill = q.get("fill"),
    light = q.get("light"),
    kind = q.get("kind"),
    way = q.get("way");
  const d: StubeDev = {
    fill: (DEV_FILLS as readonly string[]).includes(fill ?? "") ? (fill as DevFill) : null,
    round: Math.max(0, Math.floor(Number(q.get("round") ?? 0)) || 0),
    spots:
      q
        .get("spots")
        ?.split(",")
        .map((s) => s.trim())
        .filter(Boolean) ?? null,
    kind: kind || null,
    way: way === "grain" || way === "workshop" || way === "gateway" ? way : null,
    light: light === "day" || light === "dusk" || light === "night" ? light : null,
  };
  return d.fill || d.kind || d.way || d.light ? d : null;
}

type Cast = { sex: "m" | "f"; age: number; job: string };
/** Mixed household: every age band and both sexes, so sizes, seat heights and mirroring all show up. */
const CAST: readonly Cast[] = [
  { sex: "m", age: 36, job: "farmer" },
  { sex: "f", age: 33, job: "homemaker" },
  { sex: "m", age: 10, job: "child" },
  { sex: "f", age: 8, job: "child" },
  { sex: "m", age: 68, job: "retired" },
  { sex: "f", age: 66, job: "retired" },
  { sex: "f", age: 2, job: "child" },
  { sex: "m", age: 0, job: "child" },
];
const castOf = (fill: DevFill): Cast[] => {
  if (fill === "adults") return CAST.filter((c) => c.age >= 14 && c.age < 60);
  if (fill === "kids") return CAST.filter((c) => c.age < 14);
  if (fill === "elders") return CAST.filter((c) => c.age >= 60);
  if (fill === "swap") return CAST.map((c) => ({ ...c, sex: c.sex === "m" ? "f" : "m" }));
  return [...CAST];
};

const DEV_SEED = {
  id: STUBE_DEV_MARK,
  name: STUBE_DEV_MARK,
  owner: "",
  x: 0,
  y: 0,
  hue: 0,
  created_at: "2000-01-01T00:00:00Z",
} as Seed;
/** Synthetic resident; negative ids never collide with derived villagers. */
export function devPerson(i: number, c: Cast): Person {
  return {
    id: -1 - i,
    seed: DEV_SEED,
    first: `Dev${i}`,
    last: STUBE_DEV_MARK,
    sex: c.sex,
    age: c.age,
    job: c.job,
    home: [0, 0],
    work: null,
    workIndoor: false,
    speed: 1,
    looks: { skin: 0, hair: 0, shirt: 0, pants: 0, hat: false, stick: false },
    haul: null,
  } as unknown as Person;
}

/** Who may take a place type. Unknown (future) place types accept everyone, so new work places are covered without a change here. */
const MAY: Record<string, (c: Cast) => boolean> = {
  desk: (c) => c.age >= 14,
  hearth: (c) => c.age >= 14,
};
const may = (spot: string, c: Cast) => (MAY[spot] ?? (() => true))(c);

/** All (spot, slot) pairs of a layout in a stable order, optionally restricted to some place types. */
export function devSlots(
  slots: Record<string, number>,
  spots: string[] | null = null,
): [string, number][] {
  const out: [string, number][] = [];
  for (const [spot, n] of Object.entries(slots))
    if (!spots || spots.includes(spot)) for (let i = 0; i < n; i++) out.push([spot, i]);
  return out;
}

/** Rounds needed until every cast member has stood on every place it may take. */
export const devRounds = (
  slots: Record<string, number>,
  fill: DevFill,
  spots: string[] | null = null,
) =>
  fill === "empty"
    ? 1
    : fill === "single"
      ? devSlots(slots, spots).length * castOf(fill).length
      : castOf(fill).length;

/**
 * Places for one check picture. full/adults/kids/elders/swap: every place taken, the cast rotated by `round`.
 * half: every second place. single: exactly one place and one figure per round. empty: nobody home.
 * rule: the synthetic household runs through the real stubePlaces rule (tests the allocation, not only the anchors).
 */
export function devPlaces(
  slots: Record<string, number>,
  fill: DevFill,
  round = 0,
  spots: string[] | null = null,
): StubePlace[] {
  if (fill === "empty") return [];
  const cast = castOf(fill),
    all = devSlots(slots, spots);
  if (fill === "rule") {
    const acts = ["idle", "lunch", "sleep", "care"] as const;
    const poses = cast.map(
      (c, i) =>
        ({
          p: devPerson(i, c),
          x: 0,
          y: 0,
          visible: false,
          act: acts[(round + (i % 2 ? 1 : 0)) % acts.length],
        }) as unknown as Pose,
    );
    return stubePlaces(poses, slots as StubeSlots).filter(
      (pl) => pl.spot !== "out" && (!spots || spots.includes(pl.spot)),
    );
  }
  const pick = (spot: string, k: number): Cast => {
    for (let j = 0; j < cast.length; j++) {
      const c = cast[(k + j) % cast.length]!;
      if (may(spot, c)) return c;
    }
    return cast[k % cast.length]!;
  };
  if (fill === "single") {
    if (!all.length) return [];
    const [spot, slot] = all[round % all.length]!;
    return [
      {
        p: devPerson(0, pick(spot, Math.floor(round / all.length))),
        spot: spot as StubeSpot,
        slot,
      },
    ];
  }
  return all
    .filter((_, i) => fill !== "half" || (i + round) % 2 === 0)
    .map(([spot, slot], i) => ({
      p: devPerson(i, pick(spot, i + round)),
      spot: spot as StubeSpot,
      slot,
    }));
}
