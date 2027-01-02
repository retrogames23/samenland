/** Festive greenery at the house doors, display only: a bunch of holly, pine and ivy from Christmas Eve to Epiphany (a lintel
 *  bough over wide gates), young cut birches ("Maien") on both sides of the door at Whitsun. Painted art, pinned to the door of
 *  each house painting. No fir tree: a village around 1500 had none. */
import bunch1 from "@/assets/sprites/doorgreen/bunch-1.webp";
import bunch2 from "@/assets/sprites/doorgreen/bunch-2.webp";
import lintel from "@/assets/sprites/doorgreen/lintel.webp";
import maien1 from "@/assets/sprites/doorgreen/maien-1.webp";
import maien2 from "@/assets/sprites/doorgreen/maien-2.webp";
import { paintingFrame, type HouseStyle } from "./building-sprites";
import type { DoorGreen } from "./feasts";
import type { Kind } from "./world";

/** One door in pixels of the unmirrored painting: left edge, right edge, top and foot at its middle, slope of the wall (dy/dx). */
export type Door = readonly [x0: number, x1: number, top: number, foot: number, slope: number];
/** Doors per painting; keys as in paintingKey (building-sprites.ts). A repainted house needs its door measured again. */
export const DOORS: Record<string, readonly Door[]> = {
  hut: [[152, 210, 235, 328, 0.42]],
  farmhouse: [[82, 144, 257, 406, 0.5]],
  cottage: [[102, 140, 292, 419, 0.5]],
  townhouse: [[57, 119, 285, 407, 0.5]],
  townhouse2: [[125, 149, 375, 461, 0.48]],
  fachwerk: [[128, 166, 290, 370, 0.25]],
  steinhaus: [[62, 108, 322, 410, 0.42]],
  handwerker: [[138, 173, 311, 427, 0.48]],
  patrician: [[70, 108, 360, 445, 0.42]],
  suburb: [[70, 108, 360, 445, 0.42]], // same art as the patrician house
  villa: [[103, 145, 272, 318, 0.4]],
  tenement: [[150, 180, 332, 388, -0.2], [268, 300, 308, 368, -0.2], [380, 412, 280, 336, -0.2]],
  seat1: [[312, 345, 245, 310, -0.3]],
  seat2: [[153, 200, 295, 378, 0.35]],
  seat3: [[235, 295, 322, 440, -0.2]],
  "workshop-cottage": [[95, 131, 311, 432, 0.5]],
  "workshop-fachwerk": [[130, 162, 385, 452, 0.25]],
  "workshop-patrician": [[177, 205, 370, 430, -0.2]],
  "workshop-hut": [[97, 145, 298, 395, 0.2]],
  "workshop-handwerker": [[60, 147, 240, 400, 0.5]],
  "workshop-farmhouse": [[73, 150, 258, 415, 0.5]],
  "workshop-steinhaus": [[63, 110, 302, 395, 0.38]],
  "workshop-villa": [[103, 143, 270, 320, 0.4]],
  "workshop-townhouse": [[102, 121, 327, 413, 0.5]],
  "workshop-townhouse2": [[105, 121, 370, 459, 0.48]],
  "gateway-cottage": [[99, 132, 291, 408, 0.5]],
  "gateway-fachwerk": [[120, 158, 388, 452, 0.25]],
  "gateway-patrician": [[175, 205, 370, 430, -0.15]],
  "gateway-hut": [[105, 150, 278, 392, 0.4]],
  "gateway-handwerker": [[57, 163, 264, 418, 0.5]],
  "gateway-farmhouse": [[80, 143, 261, 411, 0.5]],
  "gateway-steinhaus": [[60, 108, 315, 407, 0.4]],
  "gateway-villa": [[103, 148, 268, 318, 0.4]],
  "gateway-townhouse": [[74, 101, 360, 453, 0.5]],
  "gateway-townhouse2": [[92, 117, 321, 407, 0.48]],
  "grain-farmhouse-2": [[138, 167, 288, 376, 0.5]],
  "workshop-farmhouse-2": [[103, 136, 281, 383, 0.5]],
  "gateway-farmhouse-2": [[77, 160, 282, 420, 0.5]],
  "grain-cottage-2": [[146, 183, 293, 399, 0.5]],
  "workshop-cottage-2": [[129, 166, 264, 397, 0.5]],
  "gateway-cottage-2": [[143, 178, 276, 391, 0.5]],
  "grain-handwerker-2": [[57, 159, 262, 419, 0.48]],
  "workshop-handwerker-2": [[200, 235, 297, 393, 0.5]],
  "gateway-handwerker-2": [[167, 205, 303, 410, 0.48]],
  "grain-patrician-2": [[72, 120, 360, 445, 0.35]],
  "workshop-patrician-2": [[160, 208, 380, 460, -0.15]],
  "gateway-patrician-2": [[160, 205, 380, 462, -0.15]],
  "grain-farmhouse-3": [[80, 142, 259, 411, 0.5]],
  "workshop-farmhouse-3": [[75, 150, 257, 411, 0.5]],
  "gateway-farmhouse-3": [[149, 179, 294, 385, 0.5]],
  "grain-cottage-3": [[120, 157, 298, 421, 0.5]],
  "workshop-cottage-3": [[113, 152, 312, 434, 0.5]],
  "gateway-cottage-3": [[175, 207, 294, 392, 0.5]],
  "grain-handwerker-3": [[173, 207, 300, 408, 0.48]],
  "workshop-handwerker-3": [[110, 142, 316, 429, 0.5]],
  "gateway-handwerker-3": [[138, 172, 314, 426, 0.47]],
  "grain-patrician-3": [[82, 127, 353, 440, 0.3]],
  "workshop-patrician-3": [[177, 205, 330, 398, -0.2]],
  "gateway-patrician-3": [[168, 210, 360, 448, -0.15]],
};
/** From this width on it is a gate or shop front: the bough goes over the lintel instead of a bunch on the leaf. */
const GATE = 60;
/** Where the trunk stands in each birch picture (fraction of its width). */
const TRUNK = [0.5, 0.4] as const;

const images = new Map<string, HTMLImageElement>();
function art(url: string): HTMLImageElement | null {
  let im = images.get(url);
  if (!im) { im = new Image(); im.decoding = "async"; im.src = url; images.set(url, im); }
  return im.complete && im.naturalWidth ? im : null;
}

/** Draws the greenery on the house painted at (x, y); same arguments as drawBuildingSprite. `sd` picks the bunch. */
export function drawDoorGreen(c: CanvasRenderingContext2D, green: DoorGreen, kind: Kind, x: number, y: number, variant: number, flip: boolean, style: HouseStyle | undefined, sd: number) {
  if (typeof Image === "undefined") return;
  const f = paintingFrame(kind, x, y, variant, flip, style), doors = f && DOORS[f.key];
  if (!f || !doors) return;
  c.save();
  if (f.flip) { c.translate(x * 2, 0); c.scale(-1, 1); }
  c.translate(f.left, f.top); c.scale(f.scale, f.scale); // from here on: pixels of the painting
  for (const [x0, x1, top, foot, slope] of doors) {
    const w = x1 - x0, h = foot - top, m = (x0 + x1) / 2;
    if (green === "winter") {
      const gate = w >= GATE, im = art(gate ? lintel : sd % 2 ? bunch2 : bunch1); if (!im) continue;
      const gw = gate ? w * 1.2 : Math.max(30, Math.min(w, 46)), gh = (gw * im.naturalHeight) / im.naturalWidth;
      c.save(); c.transform(1, gate ? slope : slope * 0.6, 0, 1, m, gate ? top + 2 : top + h * 0.08 + gh / 2);
      c.drawImage(im, -gw / 2, -gh / 2, gw, gh); c.restore();
    } else if (doors.length === 1) { // the tenement's doors open onto stairs: no room for birches
      const gh = Math.max(74, Math.min(h * 1.35, 125));
      for (const [i, bx] of [x0 - 11, x1 + 11].entries()) {
        const im = art(i ? maien2 : maien1); if (!im) continue;
        const gw = (gh * im.naturalWidth) / im.naturalHeight;
        c.drawImage(im, bx - gw * TRUNK[i]!, foot + slope * (bx - m) + 7 - gh, gw, gh);
      }
    }
  }
  c.restore();
}
