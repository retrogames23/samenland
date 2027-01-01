import inn from "@/assets/sprites/wayside/vignette/inn-inside.webp";
import smithy from "@/assets/sprites/wayside/vignette/smithy-inside.webp";
import mill from "@/assets/sprites/wayside/vignette/mill-inside.webp";
import bakery from "@/assets/sprites/wayside/vignette/bakery-inside.webp";
import type { Trade } from "./village-talk";
/** The room shown atop each conversation (display only); nobody is in it, the resident may be a man or a woman. */
export const TALK_PICTURE: Record<Trade, string> = { wirt: inn, schmied: smithy, mueller: mill, baecker: bakery };
