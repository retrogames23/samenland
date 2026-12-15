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
  });

  // The top bar prints date and time. Read from the wall clock, the server's page and the browser's take-over of it
  // printed different minutes whenever a minute turned in between (or the visitor's clock was off) — React 19 then
  // discards the server-rendered page and builds it again. It also failed the comparison above in CI (12/2026).
  it("the first render prints the page load's server time, whatever the wall clock says", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(Date.parse("2026-12-14T23:12:59.900Z")); const a = render();
      vi.setSystemTime(Date.parse("2026-12-14T23:13:00.100Z")); const b = render();
      vi.setSystemTime(Date.parse("2027-03-02T04:30:00Z")); const c = render();          // a visitor's clock far off
      expect(b).toBe(a);
      expect(c).toBe(a);
      // 7 Dec 2026 12:00 UTC is 13:00 on the Europe map
      expect(a).toMatch(/<div class="u-date u-mut"><div>7\. Dezember 1500<\/div><div>Winter · 13:00<\/div><\/div>/);
      // another page load, another time
      expect(renderToString(<Game serverTime={T + 61e3} />)).toContain("Winter · 13:01");
    } finally { vi.useRealTimers(); }
  });

  it("without a server time (no loader data) the render falls back to the wall clock", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try { vi.setSystemTime(Date.parse("2026-12-14T23:13:00Z")); expect(renderToString(<Game />)).toContain("Winter · 00:13"); }
    finally { vi.useRealTimers(); }
  });
});
