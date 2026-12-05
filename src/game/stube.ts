import { poseOf, townOf, BABY_AGE, type Person, type Pose } from "./people";
import type { Seed } from "./world";

/** Where a resident shows up in the farmhouse diorama (Schaukasten), or "out" when not at home. */
export type StubeSpot = "bed" | "table" | "hearth" | "fire" | "desk" | "out";
export type StubePlace = { p: Person; spot: StubeSpot; slot: number };

/** Semantic painted figure; age, sex and household dress never depend on the seat overflow. */
export function stubeFigureKey({ p, spot }: StubePlace, patrician = false): string {
  const female = p.sex === "f", kid = p.age < 14;
  const who = kid ? (female ? "girl" : "boy") : (female ? "woman" : "man");
  if (spot === "hearth") return female ? "stir" : "stir-man";
  if (spot === "desk") return `pat-write-${female ? "woman" : "man"}`;
  if (spot === "fire") {
    if (p.age >= 60) return patrician ? `pat-elder-${female ? "woman" : "man"}` : female ? "elder-woman" : "warm-elder";
    return `${patrician ? "pat-" : ""}warm-${who}`;
  }
  return `${patrician ? "pat-" : ""}eat-${who}`;
}

/** Seats per spot in the painted room: two box beds, four table places, one cook, one fireside stool. */
export type StubeSlots = Record<Exclude<StubeSpot, "out">, number>;
export const STUBE_SLOTS: StubeSlots = { bed: 2, table: 4, hearth: 1, fire: 1, desk: 0 };
/** Merchant's town house: bedchamber, Dornse and Diele with one counting desk for an awake adult at home. */
export const PATRICIAN_SLOTS: StubeSlots = { ...STUBE_SLOTS, desk: 1 };

const home = (q: Pose) => !q.visible && Math.hypot(q.x - q.p.home[0], q.y - q.p.home[1]) < 1.5;

/** Only infants are swaddled in bed all day; toddlers (1–2) sit with the family. */
export const SWADDLE_AGE = 1;

/** Pure from the derived routine: only people really at home appear; nothing is stored. */
export function stubePlaces(poses: Pose[], slots: StubeSlots = STUBE_SLOTS): StubePlace[] {
  const used: Record<string, number> = { bed: 0, table: 0, hearth: 0, fire: 0, desk: 0 };
  const out: StubePlace[] = [];
  const put = (p: Person, want: StubeSpot[]) => {
    for (const s of want) {
      if (s === "out") break;
      if (used[s]! < slots[s]) { out.push({ p, spot: s, slot: used[s]!++ }); return; }
    }
    out.push({ p, spot: "out", slot: 0 });
  };
  // sleepers and the sick first (beds), then the cook, the old by the fire, then the table
  const order = [...poses].sort((a, b) => rank(a) - rank(b));
  for (const q of order) {
    const p = q.p;
    if (!home(q)) { out.push({ p, spot: "out", slot: 0 }); continue; }
    if (q.act === "sleep" || q.act === "sick" || p.age < SWADDLE_AGE) put(p, ["bed"]);
    else if (p.age < BABY_AGE) put(p, ["table", "bed"]); // toddlers sit at the table by day
    else if (q.act === "lunch") put(p, ["table", "fire"]);
    else if (p.job === "homemaker" || q.act === "care") put(p, ["hearth", "table"]);
    else if (p.job === "retired" || p.age >= 60) put(p, ["fire", "table"]);
    else put(p, p.age >= 14 ? ["desk", "table", "fire"] : ["table", "fire"]);
  }
  return out;
}
const rank = (q: Pose) => (q.act === "sleep" || q.act === "sick" ? 0 : q.p.job === "homemaker" ? 1 : q.p.age >= 60 ? 2 : 3);

/** Residents of one house with their exact current pose. */
export function stubeOf(residents: Person[], seed: Seed, seeds: Seed[], now: number, slots: StubeSlots = STUBE_SLOTS): StubePlace[] {
  const t = townOf(seed, seeds, now);
  return stubePlaces(residents.map((p) => poseOf(p, t, seeds, now)), slots);
}

// ---------- Body-contact and furniture anchors (Schaukasten) ----------
/** Where a painted figure touches its support, measured from the sprite's bottom edge as a share of its height:
 *  "seat" = buttocks on the seat board, "feet" = soles on the floor (standing, or a stool painted into the figure),
 *  "bed" = body lying on the mattress (sprite bottom). Every figure key must be listed here. */
/** dx: horizontal offset of the seat contact from the sprite centre (share of sprite height, unflipped art). */
export type BodyAnchor = { on: "seat" | "feet" | "bed"; at: number; dx?: number };
export const BODY_ANCHORS: Record<string, BodyAnchor> = {
  "eat-man": { on: "seat", at: 0.37, dx: -0.107 }, "eat-woman": { on: "seat", at: 0.36, dx: 0.095 }, "eat-girl": { on: "seat", at: 0.37, dx: 0.079 },
  "eat-boy": { on: "seat", at: 0.4, dx: -0.08 },
  "pat-eat-man": { on: "seat", at: 0.38, dx: -0.117 }, "pat-eat-woman": { on: "seat", at: 0.35, dx: 0.071 }, "pat-eat-boy": { on: "seat", at: 0.4, dx: -0.124 }, "pat-eat-girl": { on: "seat", at: 0.37, dx: 0.074 },
  "warm-man": { on: "seat", at: 0.31, dx: 0.169 }, "warm-woman": { on: "seat", at: 0.3, dx: 0.091 }, "warm-boy": { on: "seat", at: 0.3, dx: 0.165 }, "warm-girl": { on: "seat", at: 0.3, dx: 0.052 }, "warm-elder": { on: "seat", at: 0.29, dx: 0.176 },
  "elder-woman": { on: "feet", at: 0 }, // painted on her own stool
  "pat-warm-man": { on: "seat", at: 0.33, dx: 0.169 }, "pat-warm-woman": { on: "seat", at: 0.33, dx: 0.178 }, "pat-warm-boy": { on: "seat", at: 0.33, dx: 0.152 }, "pat-warm-girl": { on: "seat", at: 0.31, dx: 0.101 },
  "pat-elder-man": { on: "seat", at: 0.3, dx: 0.177 }, "pat-elder-woman": { on: "seat", at: 0.3, dx: 0.125 },
  "pat-write-man": { on: "seat", at: 0.36, dx: -0.124 }, "pat-write-woman": { on: "seat", at: 0.35, dx: -0.100 },
  "stir": { on: "feet", at: 0 }, "stir-man": { on: "feet", at: 0 },
  "sleep": { on: "bed", at: 0 }, "sleep-child": { on: "bed", at: 0 },
};
/** One place in a room picture (fractions of its width/height): floor line, and the seat top for seats.
 *  bench/chair are painted into the room; stool is the separate stool sprite standing on the floor. */
export type Furniture = { x: number; floor: number; kind: "bench" | "stool" | "chair" | "floor" | "bed"; seat?: number };
export type StubeLayoutKey = "wide" | "tall" | "coast" | "pat";
const stool = (x: number, floor: number, seatH: number): Furniture => ({ x, floor, kind: "stool", seat: floor - seatH });
export const FURNITURE: Record<StubeLayoutKey, Partial<Record<Exclude<StubeSpot, "out">, Furniture[]>>> = {
  wide: {
    bed: [{ x: 0.12, floor: 0.677, kind: "bed" }, { x: 0.12, floor: 0.497, kind: "bed" }],
    hearth: [{ x: 0.35, floor: 0.82, kind: "floor" }],
    fire: [stool(0.455, 0.82, 0.0814)],
    table: [0.54, 0.675, 0.575, 0.71].map((x): Furniture => ({ x, floor: 0.8, kind: "bench", seat: 0.7038 })),
  },
  tall: {
    bed: [{ x: 0.235, floor: 0.398, kind: "bed" }, { x: 0.405, floor: 0.398, kind: "bed" }],
    hearth: [{ x: 0.27, floor: 0.885, kind: "floor" }], // in front of the painted cauldron,
    fire: [stool(0.31, 0.655, 0.0333)],
    desk: [{ x: 0.6, floor: 0.895, kind: "chair", seat: 0.859 }],
    // painted benches of the Dornse: front bench (0.61–0.80), short side bench left of the table
    table: [0.66, 0.76, 0.55, 0.71].map((x, i): Furniture => ({ x, floor: i === 2 ? 0.652 : 0.656, kind: "bench", seat: i === 2 ? 0.618 : 0.622 })),
  },
  // merchant's house, cross-section seen from the courtyard (patrician-room.webp, measured on the picture):
  // Diele with hearth and Dornse on the ground floor, living room and bedchamber on the first storage floor
  pat: {
    bed: [{ x: 0.63, floor: 0.5814, kind: "bed" }, { x: 0.659, floor: 0.62, kind: "bed" }], // box bed (Butze), bedstead in front of it
    hearth: [{ x: 0.21, floor: 0.93, kind: "floor" }], // beside the raised hearth, facing the cauldron
    fire: [stool(0.288, 0.94, 0.0333)], // stool right beside the raised hearth, turned towards the fire
    desk: [{ x: 0.345, floor: 0.901, kind: "bench", seat: 0.8704 }], // painted bench at the desk in the Dornse
    // in front of the family table: seat height chosen so the painted figures' feet stand on the floor line
    // four seats 82 px apart so no two figures cover each other; the inner pair is filled first and faces each other
    table: [0.24, 0.32, 0.16, 0.4].map((x): Furniture => ({ x, floor: 0.6302, kind: "bench", seat: 0.5976 })),
  },
  coast: {
    bed: [{ x: 0.415, floor: 0.47, kind: "bed" }, { x: 0.455, floor: 0.47, kind: "bed" }],
    hearth: [{ x: 0.495, floor: 0.86, kind: "floor" }],
    fire: [stool(0.67, 0.88, 0.0592)],
    table: [stool(0.44, 0.88, 0.0703), stool(0.6, 0.88, 0.0703), stool(0.41, 0.9, 0.0703), stool(0.63, 0.9, 0.0703)],
  },
};
/** Bottom edge (fraction of room height) for a figure of height h (fraction of room height) so its body anchor meets the furniture anchor. */
export function anchorBottom(furn: Furniture, body: BodyAnchor, h: number): number {
  if (body.on === "seat") return (furn.seat ?? furn.floor) + body.at * h;
  return furn.floor; // feet and lying bodies rest on the floor / mattress line
}
/** Furniture anchor point y for the debug overlay and tests. */
export const furnitureY = (furn: Furniture, body: BodyAnchor) => (body.on === "seat" ? furn.seat ?? furn.floor : furn.floor);
/** Sprite centre x so a seated body lands on a stool anchor (benches are long, so table sitters keep the bench place).
 *  aspect = room height / room width. */
export function anchorX(furn: Furniture, body: BodyAnchor, h: number, flip: boolean, aspect: number): number {
  if (furn.kind !== "stool" || body.on !== "seat") return furn.x;
  return furn.x - (body.dx ?? 0) * h * aspect * (flip ? -1 : 1);
}
