/** Core sprite preloading with progress, used by the first-visit loading screen.
 * Night windows and hunting sheets are left out: they stream in afterwards. The rooms and figures of the opened houses
 * (sprites/stube/) are left out too: components/Stube.tsx fetches what a house shows when a player looks inside.
 *
 * The pattern takes every picture under sprites/ and terrain/ — whatever it matches is built into the page and, unless
 * LATE, downloaded on every cold visit. Pictures no module imports are therefore named in the exclusions below: they
 * stay in the repository (sources, replaced paintings kept for an undo) but are neither built nor preloaded.
 * assets.test.ts keeps both directions: nothing preloaded without an import, nothing excluded that a module imports.
 * A picture that gets wired up again only needs its exclusion removed. */
const all = import.meta.glob<string>([
  "@/assets/sprites/**/*.webp", "@/assets/sprites/**/*.png", "@/assets/terrain/**/*.webp", "@/assets/terrain/**/*.png",
  // replaced day paintings, kept so a swap can be undone (src/game/AGENTS.md, "Mills")
  "!@/assets/sprites/cohesive/legacy/{fence-2026-11-08,grain-fachwerk-2027-01-02,workshop-fachwerk-2027-01-02,gateway-fachwerk-2027-01-02,gateway-townhouse-2027-01-01,townhouse2-2027-01-01,grain-handwerker-2026-12-30,grain-handwerker-2-2026-12-31,grain-handwerker-3-2026-12-31,gateway-handwerker-2026-11-08,gateway-handwerker-2-2026-11-08,gateway-handwerker-3-2026-11-08,manufactory,station,steamworks,watermill-2026-11-08,workshop-handwerker-2026-11-08,workshop-handwerker-2-2026-11-08,workshop-handwerker-3-2026-11-08,grain-handwerker-2027-01-01,gateway-handwerker-2027-01-01,gateway-cottage-3-2027-01-01,gateway-farmhouse-2-2027-01-01,gateway-handwerker-2-2027-01-01,gateway-handwerker-3-2027-01-01,grain-handwerker-2-2027-01-01,grain-handwerker-3-2027-01-01,grain-cottage-2027-01-01,grain-cottage-2-2027-01-01,grain-cottage-3-2027-01-01,grain-farmhouse-2027-01-01,grain-farmhouse-2-2027-01-01,grain-farmhouse-3-2027-01-01,workshop-farmhouse-2026-12-31,workshop-farmhouse-2-2026-12-31,workshop-farmhouse-3-2026-12-31,workshop-handwerker-2026-12-31,workshop-handwerker-2-2026-12-31,workshop-handwerker-3-2026-12-31,gateway-handwerker-2026-12-31,gateway-handwerker-2-2026-12-31,gateway-handwerker-3-2026-12-31,gateway-cottage-2026-12-31,gateway-cottage-2-2026-12-31,gateway-farmhouse-2026-12-31,gateway-farmhouse-3-2026-12-31,workshop-cottage-2026-12-31,workshop-cottage-2-2026-12-31,workshop-cottage-3-2026-12-31}.webp",
  "!@/assets/sprites/legacy/pond.webp",
  // 1024 px (seat: 816 px) source paintings of the registered WebP crops of the same name
  "!@/assets/sprites/cohesive/{church,opera,well}.png", "!@/assets/sprites/stube/seat.png",
  // first-generation pictures directly under sprites/, superseded by sprites/cohesive/<name>.webp
  "!@/assets/sprites/{birch,boulder,bush,church,exchange,fir,harbor,herbhut,lodge,mill,oak,opera,sawmill,steamworks,tenement,townhouse,townhouse2,university,warehouse,watermill,well,woodcamp}.webp",
  // no longer wired to any drawing code
  "!@/assets/sprites/mill-body.webp", "!@/assets/sprites/court/parterre.webp",
], { eager: true, import: "default" });
const LATE = /\/night\/|\/vignette\/|\/doorgreen\/|\/stube\/|deer|boar|hunter|-night/;
/** Source paths of every picture the pattern builds (preloaded or late) — for assets.test.ts. */
export const BUNDLED_SPRITES: readonly string[] = Object.keys(all);
export const CORE_URLS = Object.entries(all).filter(([p]) => !LATE.test(p)).map(([, u]) => u);
/** File name without folder and ending of a building's day painting, by its URL (the production build hashes the names in it). */
const buildingNames = new Map(Object.entries(all).flatMap(([p, u]) => { const m = /\/sprites\/(?:cohesive\/)?([^/]+)\.webp$/.exec(p); return m ? [[u, m[1]!] as const] : []; }));
export const buildingPicture = (url: string) => buildingNames.get(url);

let loaded = 0, started = false;
export function startCoreLoad() {
  if (started || typeof Image === "undefined") return;
  started = true;
  for (const u of CORE_URLS) {
    const im = new Image();
    im.decoding = "async";
    im.onload = im.onerror = () => { loaded++; };
    im.src = u;
  }
}
export const coreProgress = () => ({ loaded, total: CORE_URLS.length });
