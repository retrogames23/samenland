import bread from "@/assets/sprites/satchel/bread.webp";
import theriac from "@/assets/sprites/satchel/theriac.webp";
import bark from "@/assets/sprites/satchel/willow-bark.webp";
import badge from "@/assets/sprites/satchel/pilgrim-badge.webp";
import type { Item } from "./satchel";
/** The painted things in the satchel (display only, 192 × 192); loaded when the satchel is opened. */
export const ITEM_PICTURE: Record<Item, string> = { brot: bread, theriak: theriac, rinde: bark, zeichen: badge };
