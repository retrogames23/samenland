import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  VISIT_REACH,
  VISIT_NEAR,
  VISIT_LEAVE_MARGIN,
  visitCounts,
  screenArrow,
  visitTargets,
  visitList,
  visitZone,
  visitArrives,
  type VisitZone,
} from "./visit-reach";
import { radiusOf } from "./world";
import { VISIT_REACH_TEXT } from "./lang/visit-reach";

// Player question of 6.12.2026: Sellenthin walked to Antifanti for the Prince's "visit" decree and got no answer.
// The two villages lie 210 tiles apart; a visit is booked only up to 200. Players cannot see tile distances, so the
// game now names the villages in reach wherever the decree is shown.
const v = (id: string, x: number, y: number, realm = "europe-2", name = id) => ({
  id,
  name,
  x,
  y,
  realm: realm as never,
});
const sellenthin = v("Sellenthin", 752, 635),
  antifanti = v("Antifanti", 831, 830);

describe("which villages a visit counts in", () => {
  it("the limit is the database's: claim_visit refuses more than 200 tiles", () => {
    const sql = readFileSync("drizzle/migrations/0081_repeat_visits_for_decree.sql", "utf8");
    const fn = sql.slice(
      sql.indexOf("FUNCTION public.claim_visit"),
      sql.indexOf("FUNCTION public.princely_task_met"),
    );
    expect(fn).toContain(
      `sqrt(power(me.x - them.x, 2) + power(me.y - them.y, 2)) > ${VISIT_REACH} THEN RAISE EXCEPTION 'too far'`,
    );
    expect(fn).toContain("them.id = me.id OR them.realm <> me.realm");
    // and no later migration redefines the function
    const later = ["0163_hochzeit_rechte_gates.sql"].map((f) =>
      readFileSync(`drizzle/migrations/${f}`, "utf8"),
    );
    for (const s of later) expect(s).not.toMatch(/CREATE OR REPLACE FUNCTION public\.claim_visit/);
  });

  it("the reported case: Antifanti is 210 tiles from Sellenthin and does not count", () => {
    expect(Math.round(Math.hypot(sellenthin.x - antifanti.x, sellenthin.y - antifanti.y))).toBe(
      210,
    );
    expect(visitCounts(sellenthin, antifanti)).toBe(false);
  });

  it("exactly 200 counts, a hair more does not; the own village and another map never", () => {
    const me = v("me", 100, 100);
    expect(visitCounts(me, v("a", 300, 100))).toBe(true);
    expect(visitCounts(me, v("b", 300.5, 100))).toBe(false);
    expect(visitCounts(me, v("c", 220, 260))).toBe(true); // 120/160/200
    expect(visitCounts(me, me)).toBe(false);
    expect(visitCounts(me, v("d", 110, 100, "asia"))).toBe(false);
    expect(visitCounts({ id: "x", x: 1, y: 1 }, { id: "y", x: 2, y: 2 })).toBe(true); // no realm on either: the same default map
  });

  it("the nearest villages come first, at most three, and only those that count", () => {
    const me = v("me", 500, 500);
    const seeds = [
      me,
      v("fern", 500, 720),
      v("drei", 560, 500),
      v("eins", 510, 500),
      v("vier", 500, 600),
      v("zwei", 500, 470),
      v("andere Karte", 501, 500, "asia"),
    ];
    expect(visitTargets(me, seeds).map((s) => s.id)).toEqual(["eins", "zwei", "drei"]);
    expect(visitTargets(me, seeds, 9).map((s) => s.id)).toEqual(["eins", "zwei", "drei", "vier"]);
    expect(visitTargets(me, [me, v("fern", 500, 720)])).toEqual([]);
  });
});

describe("the arrow shows where the village lies on screen (isometric view)", () => {
  const me = v("me", 500, 500);
  it("larger x is down-right, larger y is down-left, both is straight down", () => {
    expect(screenArrow(me, v("a", 540, 500))).toBe("↘");
    expect(screenArrow(me, v("a", 500, 540))).toBe("↙");
    expect(screenArrow(me, v("a", 540, 540))).toBe("↓");
    expect(screenArrow(me, v("a", 460, 460))).toBe("↑");
    expect(screenArrow(me, v("a", 460, 500))).toBe("↖");
    expect(screenArrow(me, v("a", 500, 460))).toBe("↗");
    expect(screenArrow(me, v("a", 540, 460))).toBe("→");
    expect(screenArrow(me, v("a", 460, 540))).toBe("←");
  });
  it("matches the renderer's projection", () => {
    const render = readFileSync("src/game/render.ts", "utf8");
    expect(render).toContain("export const TW = 32, TH = 16;");
    expect(render).toContain(
      "export const iso = (x: number, y: number) => [(x - y) * (TW / 2), (x + y) * (TH / 2)] as const;",
    );
  });
  it("the list reads 'name arrow · name arrow'", () => {
    expect(
      visitList(me, [
        me,
        v("Schlehenburg", 540, 500),
        v("Eichengrund", 500, 460),
        v("fern", 900, 900),
      ]),
    ).toBe("Schlehenburg ↘ · Eichengrund ↗");
    expect(visitList(me, [me])).toBe("");
  });
});

describe("texts in all eight languages", () => {
  it("each language has the five texts, and they carry the names", () => {
    const langs = Object.keys(VISIT_REACH_TEXT);
    expect(langs.sort()).toEqual(["ar", "de", "en", "es", "fr", "hi", "ja", "zh"]);
    for (const l of langs) {
      const t = VISIT_REACH_TEXT[l as keyof typeof VISIT_REACH_TEXT];
      expect(t.inReach("A ↗ · B ↓"), l).toContain("A ↗ · B ↓");
      expect(t.far("Antifanti", "A ↗"), l).toContain("Antifanti");
      expect(t.far("Antifanti", "A ↗"), l).toContain("A ↗");
      expect(t.farNone("Antifanti"), l).toContain("Antifanti");
      expect(t.none.length, l).toBeGreaterThan(8);
      expect(t.mark.length, l).toBeGreaterThan(4);
    }
    expect(VISIT_REACH_TEXT.de.far("Antifanti", "Schlehenburg ↗")).toBe(
      "Antifanti liegt zu weit entfernt – der Besuch zählt nicht für den Erlass. In Besuchsweite: Schlehenburg ↗",
    );
  });
});

describe("built in wherever the decree is shown", () => {
  const game = readFileSync("src/components/Game.tsx", "utf8");
  it("decree card, court page, audience", () => {
    expect(game).toContain(
      '{k === "visit" && <div data-testid="visit-reach" className="text-xs">{reachLine(my)}</div>}',
    );
    expect(game).toContain(
      'hint: r.task === "visit" && !r.done_at ? reachLine(my) : standingLine(r, my.id) });',
    );
    expect(readFileSync("src/components/ui2/World.tsx", "utf8")).toContain(
      '{open.hint && <div data-testid="visit-reach" className="u-mut"',
    );
    expect(game).toContain('reach = open?.task === "visit" && me ? ` ${reachLine(me)}` : "";');
    expect(game).toContain("P.newTask(txt(open.task), open.reward) + reach");
    expect(game).toContain("P.open(txt(open.task)) + reach");
  });
  it("minimap rings and register badge, only while the visit decree is open", () => {
    expect(game).toContain(
      "marks={my && visitDecree(my.id) ? new Set(seeds.filter((o) => visitCounts(my, o)).map((o) => o.id)) : undefined}",
    );
    expect(game).toContain("visit: !!my && visitDecree(my.id) && visitCounts(my, s) };");
    expect(readFileSync("src/components/hud/Minimap.tsx", "utf8")).toContain(
      "if (marks?.has(s.id)) {",
    );
    expect(readFileSync("src/components/hud/IslandRegister.tsx", "utf8")).toContain(
      '{r.visit && visitMark && <span data-testid="visit-mark"',
    );
  });
  it("arrival in a village out of reach: the note names the decree and the villages in reach", () => {
    expect(game).toContain("if (Math.hypot(my.x - o.x, my.y - o.y) > VISIT_REACH) {");
    expect(game).not.toContain("> 200) { setVisitNote");
    expect(game).toContain(
      "setVisitNote(l === null ? t.visit.far(o.name) : l ? VISIT_REACH_TEXT[lang].far(o.name, l) : VISIT_REACH_TEXT[lang].farNone(o.name));",
    );
    expect(game).toContain("visitFar.current.add(o.id);");
  });
  it("the stroll loop uses the one arrival rule, with the grown radius asked lazily; no limit of its own", () => {
    expect(game).toContain(
      "const zone = visitZone(Math.hypot(q.x - o.x, q.y - o.y), radiusOf((nw - Date.parse(o.created_at)) / 36e5), () => radiusOf(effAge(o, S.seeds, nw)));",
    );
    expect(game).toContain(
      "if (visitArrives(visitSeen.current, visitFar.current, o.id, zone)) visitFn.current(o, my); }",
    );
    expect(game).not.toContain("d > 45");
    expect(game).not.toMatch(/visitSeen\.current\.add\(/); // only visitArrives marks a village as seen
  });
});

// Review finding on PR #138 (6.12.2026): leaving was decided by a fixed 45 tiles, arriving by the village's radius.
// A village older than about 2.3 years has a plain-age radius above 45, so standing in its outer part reset the state
// and arrived again every frame: the "too far" note was set over and over.
describe("arrival and leaving use one radius", () => {
  const HOURS = 24 * 365.25;
  const oldR = radiusOf(4 * HOURS),
    youngR = radiusOf(16 * 24);
  /** A stroll: per frame the distance to the village; the handler marks a village out of reach as far, as Game.tsx does. */
  const stroll = (
    dists: number[],
    plainR: number,
    grownR: number,
    far: boolean,
    arrives: (seen: Set<string>, farSet: Set<string>, zone: VisitZone, d: number) => boolean,
  ) => {
    const seen = new Set<string>(),
      farSet = new Set<string>();
    let notes = 0,
      grownAsked = 0;
    for (const d of dists) {
      const zone = visitZone(d, plainR, () => {
        grownAsked++;
        return grownR;
      });
      if (arrives(seen, farSet, zone, d)) {
        notes++;
        if (far) farSet.add("v");
      }
    }
    return { notes, grownAsked };
  };
  const now = (seen: Set<string>, farSet: Set<string>, zone: VisitZone) =>
    visitArrives(seen, farSet, "v", zone);
  // the rule as first shipped in PR #138, kept here only to show that the scenario catches the fault
  const before =
    (plainR: number, grownR: number) =>
    (seen: Set<string>, farSet: Set<string>, _z: VisitZone, d: number) => {
      if (seen.has("v")) {
        if (farSet.has("v") && d > 45) {
          farSet.delete("v");
          seen.delete("v");
        }
        return false;
      }
      if (d <= plainR || (d <= 40 && d <= grownR)) {
        seen.add("v");
        return true;
      }
      return false;
    };
  const stay = (d: number, frames: number) => Array.from({ length: frames }, () => d);
  const walk = (from: number, to: number, step = 0.25) => {
    const out: number[] = [];
    for (let d = from; from < to ? d <= to : d >= to; d += from < to ? step : -step) out.push(d);
    return out;
  };

  it("a four-year-old village really is wider than 45 tiles by its plain age; a young one is not", () => {
    expect(oldR).toBeGreaterThan(50);
    expect(youngR).toBeLessThan(15);
  });

  it("the fault: out of reach, standing 48 tiles from the centre of the old village, the first rule noted every other frame", () => {
    const frames = stay(48, 600);
    expect(stroll(frames, oldR, oldR, true, before(oldR, oldR)).notes).toBe(300);
    expect(stroll(frames, oldR, oldR, true, now).notes).toBe(1);
  });

  it("old village out of reach: one note per stay, anywhere inside it, also while walking about in the outer part", () => {
    const about = [
      ...walk(70, 46),
      ...stay(46, 200),
      ...walk(46, oldR - 0.5),
      ...walk(oldR - 0.5, 30),
      ...stay(30, 200),
      ...walk(30, oldR),
    ];
    expect(stroll(about, oldR, oldR, true, now).notes).toBe(1);
  });

  it("standing exactly on the edge, drifting a little in and out, is still one stay", () => {
    const edge = Array.from({ length: 400 }, (_, i) => oldR + (i % 2 ? 0.4 : -0.4));
    expect(stroll(edge, oldR, oldR, true, now).notes).toBe(1);
    const edgeYoung = Array.from(
      { length: 400 },
      (_, i) => youngR + (i % 2 ? VISIT_LEAVE_MARGIN - 0.1 : -0.1),
    );
    expect(stroll(edgeYoung, youngR, youngR, true, now).notes).toBe(1);
  });

  it("after really leaving and coming back the note comes again — old village and young village alike", () => {
    for (const r of [oldR, youngR]) {
      const there = [...walk(r + 20, r - 3), ...stay(r - 3, 50)],
        away = walk(r - 3, r + VISIT_LEAVE_MARGIN + 1);
      expect(stroll([...there, ...away, ...there], r, r, true, now).notes).toBe(2);
      expect(stroll([...there, ...away, ...there, ...away, ...there], r, r, true, now).notes).toBe(
        3,
      );
    }
  });

  it("a village within reach is unchanged: asked once per session, however often he comes and goes", () => {
    for (const r of [oldR, youngR]) {
      const there = [...walk(r + 20, r - 3), ...stay(r - 3, 50)],
        away = walk(r - 3, r + 30);
      expect(stroll([...there, ...away, ...there, ...away, ...there], r, r, false, now).notes).toBe(
        1,
      );
    }
  });

  it("a town grown beyond its plain age: arrival at its real edge, leaving beyond that same edge", () => {
    const plain = 12,
      grown = 26;
    expect(visitZone(25.9, plain, () => grown)).toBe("in");
    expect(visitZone(26.5, plain, () => grown)).toBe("edge");
    expect(visitZone(26 + VISIT_LEAVE_MARGIN + 0.1, plain, () => grown)).toBe("out");
    // standing at 20 tiles — outside the plain circle, inside the grown town — is one stay
    expect(stroll(stay(20, 300), plain, grown, true, now).notes).toBe(1);
    // the grown circle counts only close by (cap), and is not even computed far away
    expect(visitZone(VISIT_NEAR + 0.5, plain, () => 80)).toBe("edge");
    expect(visitZone(VISIT_NEAR + VISIT_LEAVE_MARGIN + 0.1, plain, () => 80)).toBe("out");
    expect(stroll(walk(200, 60), plain, 80, true, now).grownAsked).toBe(0);
    expect(stroll(stay(5, 100), plain, 80, true, now).grownAsked).toBe(0); // inside the plain circle it is not needed either
  });

  it("entry and exit are the same radius for every size: nothing between 'in' and 'out' but the margin", () => {
    for (const plain of [3, 11, 33, 44.9, 45.1, 59, 90])
      for (const grown of [plain, plain + 10, 200]) {
        const r = Math.max(plain, Math.min(VISIT_NEAR, grown));
        expect(visitZone(r, plain, () => grown)).toBe("in");
        expect(visitZone(r + VISIT_LEAVE_MARGIN, plain, () => grown)).toBe("edge");
        expect(visitZone(r + VISIT_LEAVE_MARGIN + 0.01, plain, () => grown)).toBe("out");
      }
  });
});
