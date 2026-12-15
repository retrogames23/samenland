// Realm isolation and server rendering. A COMPONENT test, not an end-to-end SSR test: it calls renderToString(<Game>)
// directly — no router, no route loader, no server entry, no HTTP request. Router hooks in Game therefore warn
// ("useRouter must be used inside a <RouterProvider>") on stderr; that is expected here (docs/realm-isolation.md, 7a).
// The start page renders <Game> on the server after its loader (routes/index.tsx).
// That render must not set a player's map (the tab does that itself, in an effect), and it must not see the map of an
// earlier request's computation. It does read the realm clock — with the process's start state (Europe) — which is why
// the strict guard (time.ts realmGuard) cannot simply be armed in production.
import { describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";

const calls = vi.hoisted(() => ({ setRealm: [] as string[], inRealm: [] as string[] }));
vi.mock("@/game/time", async (orig) => {
  const real = await orig<typeof import("@/game/time")>();
  return { ...real,
    setRealm: (r: Parameters<typeof real.setRealm>[0]) => { calls.setRealm.push(r); return real.setRealm(r); },
    inRealm: ((r: Parameters<typeof real.inRealm>[0], f: () => unknown) => { calls.inRealm.push(r); return (real.inRealm as (r: unknown, f: () => unknown) => unknown)(r, f); }) as typeof real.inRealm };
});

const time = await import("@/game/time");
const world = await import("@/game/world");
const { Game } = await import("./Game");

const T = Date.parse("2026-12-07T12:00:00Z");
const render = () => renderToString(<Game serverTime={T} />);

describe("server rendering of <Game> and the active map", () => {
  it("renders on the server without setting any map: the tab's setRealm runs in an effect, and effects do not run here", () => {
    calls.setRealm.length = 0; calls.inRealm.length = 0;
    const html = render();
    expect(html.length).toBeGreaterThan(200);
    expect(calls.setRealm).toEqual([]);
    expect(calls.inRealm).toEqual([]);
    expect(time.worldTz()).toBe("Europe/Berlin");
    expect(time.realmDepth()).toBe(0);
  });

  it("reads the realm clock while rendering — under the strict guard the render fails, so the guard is not for production", () => {
    time.realmGuard.strict = true;
    try { expect(() => render()).toThrow(/outside inRealm/); }
    finally { time.realmGuard.strict = false; }
    expect(render().length).toBeGreaterThan(200);                           // and it works again right after
  });

  it("no map state is left between requests: a render after another map's server computation equals the render before it", () => {
    // The top bar shows the wall clock's minute (Game reads clock() while rendering; serverTime only takes hold in an
    // effect). Frozen here: a minute turning between the two renders is not map state — it failed CI repeatedly (12/2026).
    vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(T);
    try {
      const before = render(), europe = world.terrain(304, 405);
      // a trusted computation of another request, for a map with another clock and another island
      const asia = time.inRealm("asia", () => ({ tz: time.worldTz(), tile: world.terrain(304, 405), hour: time.worldHour(T) }));
      expect(asia.tz).toBe("Asia/Tokyo");
      time.inRealm("lab", () => expect(time.isLab()).toBe(true));
      const after = render();
      expect(after).toBe(before);
      expect(calls.setRealm).toEqual([]);
      expect({ tz: time.worldTz(), lab: time.isLab(), tile: world.terrain(304, 405) }).toEqual({ tz: "Europe/Berlin", lab: false, tile: europe });
      expect(time.worldHour(T)).not.toBe(asia.hour);
    } finally { vi.useRealTimers(); }
  });

  it("the wall clock is the only thing two renders may differ in: a minute later, only the top bar's date and time change", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(Date.parse("2026-12-14T23:12:59.900Z")); const a = render(), again = render();
      vi.setSystemTime(Date.parse("2026-12-14T23:13:00.100Z")); const b = render();
      expect(again).toBe(a);
      expect(b).not.toBe(a);
      const DATE = /(<div class="u-date u-mut"><div>)[^<]*(<\/div><div>)[^<]*(<\/div>)/;
      expect(a).toMatch(DATE);
      expect(b.replace(DATE, "$1$2$3")).toBe(a.replace(DATE, "$1$2$3"));
    } finally { vi.useRealTimers(); }
  });
});
