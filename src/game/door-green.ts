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
  farmhouse: [[78, 148, 175, 260, 0.38]],
  cottage: [[288, 334, 243, 325, -0.25]],
  townhouse: [[50, 82, 345, 420, 0.45]],
  townhouse2: [[48, 76, 322, 420, 0.4]],
  fachwerk: [[128, 166, 290, 370, 0.25]],
  steinhaus: [[62, 108, 322, 410, 0.42]],
  handwerker: [[131, 163, 313, 400, 0.48]],
  patrician: [[70, 108, 360, 445, 0.42]],
  suburb: [[70, 108, 360, 445, 0.42]], // same art as the patrician house
  villa: [[103, 145, 272, 318, 0.4]],
  tenement: [[150, 180, 332, 388, -0.2], [268, 300, 308, 368, -0.2], [380, 412, 280, 336, -0.2]],
  seat1: [[312, 345, 245, 310, -0.3]],
  seat2: [[153, 200, 295, 378, 0.35]],
  seat3: [[235, 295, 322, 440, -0.2]],
  "workshop-cottage": [[232, 268, 232, 315, -0.2]],
  "workshop-fachwerk": [[130, 162, 385, 452, 0.25]],
  "workshop-patrician": [[177, 205, 370, 430, -0.2]],
  "workshop-hut": [[97, 145, 298, 395, 0.2]],
  "workshop-handwerker": [[350, 377, 305, 398, -0.2]],
  "workshop-farmhouse": [[125, 148, 193, 236, 0.3]],
  "workshop-steinhaus": [[63, 110, 302, 395, 0.38]],
  "workshop-villa": [[103, 143, 270, 320, 0.4]],
  "gateway-cottage": [[230, 263, 233, 310, -0.2]],
  "gateway-fachwerk": [[120, 158, 388, 452, 0.25]],
  "gateway-patrician": [[175, 205, 370, 430, -0.15]],
  "gateway-hut": [[105, 150, 278, 392, 0.4]],
  "gateway-handwerker": [[50, 150, 318, 430, 0.35]],
  "gateway-farmhouse": [[118, 148, 190, 252, 0.3]],
  "gateway-steinhaus": [[60, 108, 315, 407, 0.4]],
  "gateway-villa": [[103, 148, 268, 318, 0.4]],
  "grain-farmhouse-2": [[42, 112, 222, 312, 0.35]],
  "workshop-farmhouse-2": [[95, 183, 298, 393, 0.3]],
  "gateway-farmhouse-2": [[95, 173, 178, 277, 0.2]],
  "grain-cottage-2": [[193, 245, 237, 312, 0.35]],
  "workshop-cottage-2": [[350, 398, 268, 365, -0.25]],
  "gateway-cottage-2": [[343, 403, 245, 362, -0.35]],
  "grain-handwerker-2": [[59, 161, 270, 382, 0.5]],
  "workshop-handwerker-2": [[67, 108, 302, 400, 0.2]],
  "gateway-handwerker-2": [[52, 145, 335, 430, 0.25]],
  "grain-patrician-2": [[72, 120, 360, 445, 0.35]],
  "workshop-patrician-2": [[160, 208, 380, 460, -0.15]],
  "gateway-patrician-2": [[160, 205, 380, 462, -0.15]],
  "grain-farmhouse-3": [[220, 267, 335, 447, -0.25]],
  "workshop-farmhouse-3": [[130, 155, 193, 243, 0.3]],
  "gateway-farmhouse-3": [[327, 400, 225, 315, -0.3]],
  "grain-cottage-3": [[83, 130, 205, 305, 0.35]],
  "workshop-cottage-3": [[175, 217, 306, 392, 0.3]],
  "gateway-cottage-3": [[190, 235, 248, 332, 0.35]],
  "grain-handwerker-3": [[199, 232, 311, 405, 0.48]],
  "workshop-handwerker-3": [[90, 210, 285, 410, 0.25]],
  "gateway-handwerker-3": [[62, 148, 312, 430, 0.3]],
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
