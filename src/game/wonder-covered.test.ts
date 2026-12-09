// A wonder whose tile a village has grown over: what the map paints, that the discovery does not depend on the tile,
// and how the discovery is worded (wonder-look.ts wonderLook / wonderPaint / wonderName). Display and text only.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { wonders, WONDER_KINDS, WONDER_REACH } from "./wonders";
import { wonderLook, wonderPaint, wonderName, type WonderLook } from "./wonder-look";
import { DECOR_GROUND } from "./supporter";
import { DICT, LANGS } from "./i18n";
import { structureAt, clearStructureCaches, type Seed } from "./world";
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
  it("render.ts paints through this rule: no wonder call left behind `if (!st)`, the sprite only where the rule allows it", () => {
    const r = src("./render.ts"), line = r.split("\n").find((l) => l.includes("wonderMap().get(y * MAP + x)"))!;
    expect(line).toBeTruthy();
    expect(line).not.toMatch(/if \(!st\)/);
    expect(line).toContain("wonderPaint(wonderLook(st), wonderReady && !wonderFound.has(");
    expect(line).toContain("if (wp.sprite || wp.glimmer) drawWonder(c, wk, cx, cy, t, wp.glimmer, L, wp.sprite)");
    // inside drawWonder the picture and its night light sit behind `sprite`, the glimmer behind `fresh` alone
    const fn = r.slice(r.indexOf("function drawWonder("), r.indexOf("// ---------------- the prince's seat"));
    expect(fn.indexOf("if (sprite) {")).toBeGreaterThan(0);
    expect(fn.indexOf("c.drawImage(im")).toBeGreaterThan(fn.indexOf("if (sprite) {"));
    expect(fn.indexOf("if (fresh) {")).toBeGreaterThan(fn.indexOf("L.push("));
    // the structure itself is painted before the wonder line in the tile pass and never skipped for a wonder
    expect(r.indexOf("drawStructure(c, st, cx, cy, x, y, t, L, front);")).toBeLessThan(r.indexOf(line));
  });
});

describe("the discovery does not depend on the tile", () => {
  it("Game.tsx: found by distance alone; the tile is read once, at that moment, and handed to the note", () => {
    const g = src("../components/Game.tsx"), line = g.split("\n").find((l) => l.includes("for (const w of wonders())"))!;
    expect(line).toContain("if (wonderReady.current && !wonderSeen.current.has(w.key) && Math.hypot(q.x - w.x, q.y - w.y) <= WONDER_REACH)");
    expect(line).toContain("wonderFn.current(w.key, w.kind, my, wonderLook(structureAt(w.x, w.y, S.seeds, nw)))");
    // the note is written after the database answered: it uses the look it was handed, never a second reading
    const fn = g.slice(g.indexOf("wonderFn.current = (key, kind, my, look) => {"), g.indexOf("const [seenGifts, setSeenGifts]"));
    expect(fn).toContain("const name = wonderName(t.wonder, kind, look);");
    expect(fn).not.toMatch(/structureAt|wonderLook\(/);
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
