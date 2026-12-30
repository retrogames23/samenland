// A wonder whose tile a village has grown over: what the map paints, that the discovery does not depend on the tile,
// and how the discovery is worded (wonder-look.ts wonderLook / wonderPaint / wonderName). Display and text only.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { wonders, WONDER_KINDS, WONDER_REACH } from "./wonders";
import { wonderLook, wonderPaint, wonderName, type WonderLook } from "./wonder-look";
import { DECOR_GROUND, REWARDS, decorMap } from "./supporter";
import { DICT, LANGS } from "./i18n";
import { MAP, structureAt, clearStructureCaches, type Seed } from "./world";
import { setRealm } from "./time";

const src = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

describe("what stands on the wonder's tile", () => {
  it("free tile, open ground (DECOR_GROUND, finished), everything else", () => {
    expect(wonderLook(null)).toBe("free");
    expect(wonderLook(undefined)).toBe("free");
    expect([...DECOR_GROUND].sort()).toEqual(["fence", "field", "garden", "hay", "pasture", "square"]);
    for (const kind of DECOR_GROUND) expect(wonderLook({ kind }), kind).toBe("ground");
    for (const kind of ["house", "cottage", "farm", "barn", "townhouse", "church", "mill", "factory", "quarry", "spital1", "street", "path", "avenue", "bridge", "well", "stall"])
      expect(wonderLook({ kind }), kind).toBe("covered");
  });
  it("a building site is covered, also on a ground kind — nothing is painted into the scaffolding", () => {
    expect(wonderLook({ kind: "field", build: 0.4 })).toBe("covered");
    expect(wonderLook({ kind: "house", build: 0 })).toBe("covered");
    expect(wonderLook({ kind: "square", build: 0 })).toBe("covered");                // progress 0 is still a site
  });
  it("the site rule is the map's own: a structure is painted as a site exactly while `build` is set, and decorations use the same test", () => {
    const r = src("./render.ts");
    expect(r).toContain("if (s.build !== undefined) { drawSite(c, s, cx, cy, t, true); return; }");
    expect(r).toContain("if (decor && (!st || (DECOR_GROUND.has(st.kind) && st.build === undefined)))");
    expect(src("./wonder-look.ts")).toContain('return DECOR_GROUND.has(st.kind) && st.build === undefined ? "ground" : "covered";');
  });
  it("other states of a finished structure do not change the look: upgrade in progress, fire, ruin, flood", () => {
    for (const extra of [{ next: { kind: "villa", p: 0.3 } }, { fire: true }, { burnt: true }, { flood: true }, { wet: 0.5 }]) {
      expect(wonderLook({ kind: "house", ...extra })).toBe("covered");
      expect(wonderLook({ kind: "field", ...extra })).toBe("ground");
    }
  });
});

describe("what the map paints (the table of the task)", () => {
  const rows: [string, WonderLook, [boolean, boolean], [boolean, boolean]][] = [
    // look,            unexplored [sprite, glimmer], explored [sprite, glimmer]
    ["free", "free", [true, true], [true, false]],
    ["ground decoration", "ground", [true, true], [true, false]],
    ["house / building", wonderLook({ kind: "house" }), [false, true], [false, false]],
    ["way / street", wonderLook({ kind: "street" }), [false, true], [false, false]],
    ["anything else occupied", wonderLook({ kind: "well" }), [false, true], [false, false]],
  ];
  for (const [name, look, fresh, found] of rows) it(name, () => {
    expect(wonderPaint(look, true)).toEqual({ sprite: fresh[0], glimmer: fresh[1] });
    expect(wonderPaint(look, false)).toEqual({ sprite: found[0], glimmer: found[1] });
  });
  it("render.ts paints through this rule: no wonder call left behind `if (!st)`, the picture only where the rule allows it", () => {
    const r = src("./render.ts"), line = r.split("\n").find((l) => l.includes("wonderMap().get(y * MAP + x)"))!;
    expect(line).toBeTruthy();
    expect(line).not.toMatch(/if \(!st\)/);
    expect(line).toContain("wonderPaint(wonderLook(st), wonderReady && !wonderFound.has(");
    expect(r).toContain("if (wk && wp!.sprite) drawWonder(c, wk, cx, cy, L);");
    expect(r).toContain("if (wp?.glimmer) drawWonderGlimmer(c, cx, cy, t);");
    // picture and glimmer are two functions: the picture (with its night light) never paints a glimmer, the glimmer no picture
    const pic = r.slice(r.indexOf("function drawWonder("), r.indexOf("function drawWonderGlimmer(")), glim = r.slice(r.indexOf("function drawWonderGlimmer("), r.indexOf("// ---------------- the prince's seat"));
    expect(pic).toContain("c.drawImage(im"); expect(pic).not.toContain("c.arc(");
    expect(glim).toContain("c.arc("); expect(glim).not.toMatch(/drawImage|L\.push/);
  });
  it("layer order inside the tile: structure → wonder picture → decoration → fountain → rare tree → glimmer; folk walk in front", () => {
    const r = src("./render.ts"), at = (t: string) => { const i = r.indexOf(t); expect(i, t).toBeGreaterThan(0); expect(r.indexOf(t, i + 1), `${t} once`).toBe(-1); return i; };
    const order = [
      at("drawStructure(c, st, cx, cy, x, y, t, L, front);"),
      at("if (wk && wp!.sprite) drawWonder(c, wk, cx, cy, L);"),
      at("if (dk) drawSupport(c, dk, cx, cy, L, decorNight);"),
      at("if (fk) drawMarketFountain(c, fk, cx, cy, L, decorNight, !!st);"),
      at("drawRareTree(c, cx, cy, pl.kind,"),
      at("if (wp?.glimmer) drawWonderGlimmer(c, cx, cy, t);"),
      at("for (const it of items) if (!behindSet.has(it)) drawItem(it);"),
    ];
    expect(order).toEqual([...order].sort((a, b) => a - b));
    // zoomed out (no detail) the tile pass leaves before any of this: wonders were never painted there, and still are not
    expect(r.indexOf("continue; // forests and crags are baked into the ground chunks")).toBeLessThan(order[1]!);
  });
  // One test per wonder: together their 960 villages, each derived from scratch, take over a minute on a slow CI machine.
  // Each wonder now has to be hit, not just one of the twelve.
  const WONDERS = 12, NEAR = 80;                                            // the 9 × 9 tiles around a wonder without its own
  it.each(Array.from({ length: WONDERS }, (_, i) => i))("what can share a wonder's tile: a supporter decoration can, so the glimmer must be painted after it (wonder %i)", (i) => {
    setRealm("europe"); clearStructureCaches();
    const now = Date.parse("2027-06-01T00:00:00Z"), keys = REWARDS.map((q) => q.key), w = wonders()[i]!;
    let hits = 0, n = i * NEAR;
    for (let dx = -4; dx <= 4; dx++) for (let dy = -4; dy <= 4; dy++) {
      if (!dx && !dy) continue;
      const s: Seed = { id: `d-${w.key}-${dx}-${dy}`, name: "D", owner: "d", x: w.x + dx, y: w.y + dy, hue: 0, realm: "europe", created_at: new Date(now - 30 * 864e5).toISOString() };
      if (decorMap([s], new Map([[s.id, new Set(keys)]]), now + ++n, MAP).has(w.y * MAP + w.x)) hits++;
    }
    expect(n, "every village around this wonder was tried").toBe((i + 1) * NEAR);
    expect(hits, `decorations do land on the tile of ${w.key}`).toBeGreaterThan(0);
  });
  it("what can share a wonder's tile: a market fountain cannot — its tile search refuses them", () => {
    expect(src("./render.ts")).toContain("const free = (x: number, y: number) => !isWater(terrain(x, y)) && !decor?.has(y * MAP + x) && !wonderMap().has(y * MAP + x);");
  });
});

describe("the discovery does not depend on the tile", () => {
  it("Game.tsx: found by distance alone; the tile is read once, at that moment, and handed to the note", () => {
    const g = src("../components/Game.tsx"), line = g.split("\n").find((l) => l.includes("for (const w of wonders())"))!;
    expect(line).toContain("if (wonderReady.current && !wonderSeen.current.has(w.key) && Math.hypot(q.x - w.x, q.y - w.y) <= WONDER_REACH)");
    expect(line).toContain("wonderFn.current(w.key, w.kind, my, wonderLook(structureView(w.x, w.y, S.seeds, nw)))");
    // the note is written after the database answered: it uses the look it was handed, never a second reading
    const fn = g.slice(g.indexOf("wonderFn.current = (key, kind, my, look) => {"), g.indexOf("const [seenGifts, setSeenGifts]"));
    expect(fn).toContain("const name = wonderName(t.wonder, kind, look);");
    expect(fn).not.toMatch(/structureAt|structureView|wonderLook\(/);
  });
  it("a real village over a wonder: the tile is occupied, the wonder is still within reach of a mayor standing there", () => {
    setRealm("europe"); clearStructureCaches();
    const now = Date.parse("2027-06-01T00:00:00Z"), all = wonders();
    let hit: { look: WonderLook; kind: string } | null = null;
    for (const w of all) {
      for (const [dx, dy] of [[3, 0], [0, 3], [-3, 0], [0, -3], [2, 2], [-2, -2]] as const) {
        const s: Seed = { id: "w-test", name: "W", owner: "w", x: w.x + dx, y: w.y + dy, hue: 0, realm: "europe", created_at: new Date(now - 400 * 864e5).toISOString() };
        const st = structureAt(w.x, w.y, [s], now);
        if (st) { hit = { look: wonderLook(st), kind: st.kind }; break; }
      }
      if (hit) break;
    }
    expect(hit, "some wonder gets built over by a village founded three tiles away").toBeTruthy();
    expect(hit!.look).toBe(DECOR_GROUND.has(hit!.kind) ? "ground" : "covered");
    expect(Math.hypot(0.5, 0.5)).toBeLessThanOrEqual(WONDER_REACH);            // standing on the tile is within reach, whatever stands there
  });
});

describe("the wording of the discovery", () => {
  it("every language names every wonder twice: as it stands, and as traces under a structure — and the two differ", () => {
    expect(LANGS.length).toBe(8);
    for (const l of LANGS) for (const k of WONDER_KINDS) {
      const t = DICT[l].wonder;
      expect(t.names[k], `${l} ${k} name`).toBeTruthy();
      expect(t.traces[k], `${l} ${k} traces`).toBeTruthy();
      expect(t.traces[k], `${l} ${k}`).not.toBe(t.names[k]);
    }
    for (const l of LANGS) expect(Object.keys(DICT[l].wonder.traces).sort(), l).toEqual([...WONDER_KINDS].sort());
  });
  it("free and open ground announce the wonder itself, a covered tile its traces — for first and later finders", () => {
    for (const l of LANGS) for (const k of WONDER_KINDS) {
      const t = DICT[l].wonder;
      expect(wonderName(t, k, "free")).toBe(t.names[k]);
      expect(wonderName(t, k, "ground")).toBe(t.names[k]);
      expect(wonderName(t, k, "covered")).toBe(t.traces[k]);
      const said = (look: WonderLook) => [t.first(wonderName(t, k, look), 60), t.later(wonderName(t, k, look), 50, "Ada (Lindau)", 3)];
      for (const [i, msg] of said("covered").entries()) {
        expect(msg, `${l} ${k}`).toContain(t.traces[k]!);
        expect(msg, `${l} ${k}`).not.toBe(said("free")[i]);                     // a covered wonder is never announced like a visible one
      }
    }
  });
  it("German and English say what was asked for: traces, remains, hints — not the sight of the thing itself", () => {
    const de = DICT.de.wonder, en = DICT.en.wonder;
    expect(de.first(wonderName(de, "ruin", "covered"), 60)).toMatch(/^Entdeckt: Letzte Mauerreste eines alten Wachturms!/);
    expect(de.first(wonderName(de, "wreck", "covered"), 60)).toContain("Spuren einer gestrandeten Kogge unter dem Boden");
    expect(de.first(wonderName(de, "spring", "covered"), 60)).toContain("Hinweise auf eine einstige Quelle");
    expect(de.first(wonderName(de, "ruin", "free"), 60)).toMatch(/^Entdeckt: Verfallener Wachturm!/);
    expect(en.first(wonderName(en, "wreck", "covered"), 60)).toContain("Traces of a stranded cog beneath the ground");
  });
  it("an unknown kind or a missing entry falls back to the plain name, never to an empty note", () => {
    const t = { names: { oak: "Eiche" } as Record<string, string>, traces: {} as Record<string, string> };
    expect(wonderName(t, "oak", "covered")).toBe("Eiche");
    expect(wonderName(t, "comet", "covered")).toBe("comet");
  });
});
