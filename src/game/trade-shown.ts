// How the effective trade bonus is written in the village list. Display only — no rule lives here.
import { TRADE_CAP } from "./world";
import type { Lang } from "./i18n";

const COMMA: ReadonlySet<string> = new Set(["de", "fr", "es"]);

/**
 * The effective trade bonus as a percent figure for the list: a whole number as before — except where rounding would
 * print the town's ceiling itself. Above TRADE_CAP the bonus only approaches the ceiling and never reaches it
 * (softTrade); "+40 % … ceiling +40 %" read as "more trade does nothing", which is wrong. There the figure keeps one
 * decimal, cut off (never rounded up), so it always stays below the ceiling printed next to it: "+39,6 %"
 * (at most ceiling − 0,1, also where floating point lets softTrade land on the ceiling for absurdly high road values).
 */
export function tradeShown(trade: number, cap: number, lang: Lang): string {
  const whole = Math.round(trade * 100),
    ceil = Math.round(cap * 100);
  if (!(trade > TRADE_CAP && whole >= ceil)) return String(whole);
  const tenths = Math.min(Math.floor(trade * 1000 + 1e-9), ceil * 10 - 1);
  return `${Math.floor(tenths / 10)}${COMMA.has(lang) ? "," : "."}${tenths % 10}`;
}
