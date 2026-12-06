import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { VISIT_REACH, visitCounts, screenArrow, visitTargets, visitList } from "./visit-reach";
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
      'hint: r.task === "visit" && !r.done_at ? reachLine(my) : undefined });',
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
  it("arrival in a village out of reach: the note names the decree and the villages in reach, and comes again on every arrival", () => {
    expect(game).toContain("if (Math.hypot(my.x - o.x, my.y - o.y) > VISIT_REACH) {");
    expect(game).not.toContain("> 200) { setVisitNote");
    expect(game).toContain(
      "setVisitNote(l === null ? t.visit.far(o.name) : l ? VISIT_REACH_TEXT[lang].far(o.name, l) : VISIT_REACH_TEXT[lang].farNone(o.name));",
    );
    expect(game).toContain(
      "if (visitFar.current.has(o.id) && d > 45) { visitFar.current.delete(o.id); visitSeen.current.delete(o.id); }",
    );
  });
  it("arrival is noticed in the whole grown village, not only in the circle of its plain age", () => {
    expect(game).toContain(
      "if (d <= radiusOf((nw - Date.parse(o.created_at)) / 36e5) || (d <= 40 && d <= radiusOf(effAge(o, S.seeds, nw)))) { visitSeen.current.add(o.id); visitFn.current(o, my); }",
    );
  });
});
