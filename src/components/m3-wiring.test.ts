// M3: Game.tsx is mounted whole by no test. This reads its source, so the wiring of the map refresh and of the realtime
// channel — tested piece by piece in lib/map-refresh.test.ts, lib/realtime-supervisor.test.ts and
// lib/realtime-2118.test.ts — cannot be lost unnoticed.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const src = readFileSync(new URL("./Game.tsx", import.meta.url), "utf8");
const between = (from: string, to: string) => {
  const a = src.indexOf(from);
  expect(a, from).toBeGreaterThanOrEqual(0);
  const b = src.indexOf(to, a);
  expect(b, to).toBeGreaterThan(a);
  return src.slice(a, b);
};

describe("M3 Verdrahtung in Game.tsx", () => {
  it("kein Browser-Ereignis lädt die Karte mehr direkt: die drei Lauscher hängen an wireWake, die Entscheidung trifft MapRefresher", () => {
    expect(src).not.toMatch(/addEventListener\("(visibilitychange|pageshow|focus)", onVis\)/);
    expect(src).not.toContain("const onVis = ");
    expect(src).not.toMatch(/if \(mapIds\.current\.length\) refreshPop\.current\(\)/);
    const refresher = between("const refresher = new MapRefresher({", "}).start();");
    expect(refresher).toContain("load: () => refreshPop.current()");
    expect(refresher).toContain("ready: () => mapIds.current.length > 0");
    expect(refresher).toContain("busy: () => rtGate.current.busy");
    expect(refresher).toContain('visible: () => document.visibilityState === "visible"');
    // refreshPop is called from nowhere else
    expect(src.match(/refreshPop\.current\(/g)).toHaveLength(1);
  });

  it("T14 Aufwachen: Token-Erneuerung, Zeitsynchronisation und Sitzungsprüfung stehen unverändert im wake, das Ruhen der Token-Erneuerung im rest", () => {
    const wiring = between("const unwire = wireWake({", "refresher,\n    });");
    expect(wiring).toContain("supabase.auth.startAutoRefresh();");
    expect(wiring).toContain("void wakeSync(() => getServerTime());");
    expect(wiring).toContain(
      "supabase.auth.getSession().then(({ data }) => { if (data.session) setUserId(data.session.user.id); });",
    );
    expect(wiring).toContain("rest: () => supabase.auth.stopAutoRefresh(),");
  });

  it("refreshPop meldet, ob die frischen Zeilen übernommen wurden (das Ergebnis von refreshMap)", () => {
    const pop = between(
      "const refreshPop = useRef((): Promise<boolean> => {",
      "  // swaps the map in place",
    );
    expect(pop).toContain("return refreshMap(rtGate.current, async () => {");
    expect(pop).not.toContain("void refreshMap(");
  });

  it("eine Kartenladung (loadRealm) meldet sich beim Entscheider an und ab – nur eine bis zum Ende gelaufene gilt als gelungen", () => {
    const load = between(
      "const loadRealm = async (r: Realm) => {",
      "loadRealmRef.current = loadRealm;",
    );
    expect(load).toContain("const loadStart = refresher.begin(); let loaded = false;");
    expect(load).toMatch(
      /loaded = true;\s*\} finally \{ setBakeHold\(false\); rtGate\.current\.end\(epoch\); refresher\.end\(loadStart, loaded\); \}/,
    );
    expect(load.indexOf("refresher.begin()")).toBeLessThan(load.indexOf("rtGate.current.begin()"));
  });

  it("der Kanal entsteht in einer Funktion, meldet seinen Zustand und wird überwacht; eine Wiederverbindung geht an den Entscheider", () => {
    const open = between(
      "const openWorldChannel = (onStatus: (status: string, err?: unknown) => void) => mitZwillingskanal(supabase",
      "const world = superviseChannel({",
    );
    expect(open).toContain(".channel(`world-${Math.random().toString(36).slice(2)}`)");
    expect(open).toContain(".subscribe(onStatus);");
    expect(src).not.toMatch(/\.subscribe\(\);/);
    // every table of the map is still bound on the channel
    for (const table of [
      "seeds",
      "plantings",
      "building_moves",
      "civic_sites",
      "purchases",
      "letters",
      "charters",
      "encounters",
      "first_roads",
      "gifts",
      "blessings",
      "signposts",
    ])
      expect(open, table).toContain(`table: "${table}"`);
    const sup = between("const world = superviseChannel({", "const iv = setInterval(");
    expect(sup).toContain("open: openWorldChannel,");
    expect(sup).toContain("close: (c) => supabase.removeChannel(c),");
    expect(sup).toContain("onReconnect: () => refresher.reconnected(),");
  });

  it("der Abbau stoppt den Wächter, den Entscheider und die Lauscher; der Kanal wird nur noch über den Wächter entfernt", () => {
    const cleanup = between("    return () => {\n      world.stop();", "  }, []);");
    expect(cleanup).toContain("refresher.dispose();");
    expect(cleanup).toContain("unwire();");
    expect(src).not.toContain("supabase.removeChannel(ch)");
    expect(src.match(/supabase\.removeChannel\(/g)).toHaveLength(1);
  });
});
