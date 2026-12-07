import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { decreeMet, decreeMetBy, DECREE_STANDING, type DecreeFacts } from "./princely";
import { DECREE_STANDING_TEXT } from "./lang/edicts";

// Sellenthin, 7.12.2026: "wenn eine Erlassanfrage vom Hof kommt (… ein Gebäude zu bauen), ist sie laut Meldung gleich
// erfüllt. Werden auch Erledigungen in der Vergangenheit mit eingerechnet?" — yes, by design (DB princely_task_met);
// the game now says so under "✓ Erfüllt". The rule itself is unchanged.
const since = "2026-12-07T16:00:00Z",
  before = "2026-12-01T10:00:00Z",
  after = "2026-12-07T17:00:00Z";
const none: DecreeFacts = {
  purchases: [],
  letters: [],
  visits: [],
  gifts: [],
  wonders: [],
  roadsOwn: [],
  roadsAll: 0,
  errands: 0,
};
const n = (k: number, t = before) => Array.from({ length: k }, () => t);

describe("decreeMetBy: a deed after acceptance, or the standing of the village", () => {
  it("build: eight earlier buildings are enough; seven are not; one new building always is", () => {
    expect(decreeMetBy("build", since, { ...none, purchases: n(8) })).toBe("standing");
    expect(decreeMetBy("build", since, { ...none, purchases: n(7) })).toBeNull();
    expect(decreeMetBy("build", since, { ...none, purchases: [after] })).toBe("deed");
    // a new building wins over the standing: no hint needed then
    expect(decreeMetBy("build", since, { ...none, purchases: [...n(8), after] })).toBe("deed");
  });
  it("wonder from six finds, road from two roads (own or leading here)", () => {
    expect(decreeMetBy("wonder", since, { ...none, wonders: n(6) })).toBe("standing");
    expect(decreeMetBy("wonder", since, { ...none, wonders: n(5) })).toBeNull();
    expect(decreeMetBy("road", since, { ...none, roadsAll: 2 })).toBe("standing");
    expect(decreeMetBy("road", since, { ...none, roadsAll: 1 })).toBeNull();
    expect(decreeMetBy("road", since, { ...none, roadsOwn: [after], roadsAll: 1 })).toBe("deed");
  });
  it("letter, visit and gift never count from the past", () => {
    for (const [task, key] of [
      ["letter", "letters"],
      ["visit", "visits"],
      ["gift", "gifts"],
    ] as const) {
      expect(decreeMetBy(task, since, { ...none, [key]: n(50) }), task).toBeNull();
      expect(decreeMetBy(task, since, { ...none, [key]: [after] }), task).toBe("deed");
    }
    expect(decreeMetBy("court", since, { ...none, errands: 2 })).toBe("deed");
    expect(decreeMetBy("court", since, { ...none, errands: 1 })).toBeNull();
    expect(decreeMetBy("unknown", since, { ...none, purchases: n(99) })).toBeNull();
  });
  it("decreeMet decides exactly as before the split", () => {
    const old = (task: string, s0: string, f: DecreeFacts) => {
      const s = Date.parse(s0),
        aft = (l: string[]) => l.some((t) => Date.parse(t) > s);
      switch (task) {
        case "wonder":
          return aft(f.wonders) || f.wonders.length >= 6;
        case "letter":
          return aft(f.letters);
        case "visit":
          return aft(f.visits);
        case "build":
          return aft(f.purchases) || f.purchases.length >= 8;
        case "gift":
          return aft(f.gifts);
        case "road":
          return aft(f.roadsOwn) || f.roadsAll >= 2;
        case "court":
          return f.errands >= 2;
        default:
          return false;
      }
    };
    for (const task of ["wonder", "letter", "visit", "build", "gift", "road", "court", "x"])
      for (let k = 0; k <= 9; k++)
        for (const late of [false, true]) {
          const l = late ? [...n(k), after] : n(k);
          const f: DecreeFacts = {
            purchases: l,
            letters: l,
            visits: l,
            gifts: l,
            wonders: l,
            roadsOwn: late ? [after] : [],
            roadsAll: k,
            errands: k,
          };
          expect(decreeMet(task, since, f), `${task} ${k} ${late}`).toBe(old(task, since, f));
        }
  });
});

describe("the thresholds are the database's", () => {
  it("the latest princely_task_met uses the same totals", () => {
    const dir = "drizzle/migrations";
    const file = readdirSync(dir)
      .filter((f) => f.endsWith(".sql"))
      .sort()
      .filter((f) =>
        /CREATE OR REPLACE FUNCTION public\.princely_task_met/i.test(
          readFileSync(`${dir}/${f}`, "utf8"),
        ),
      )
      .pop()!;
    const sql = readFileSync(`${dir}/${file}`, "utf8"),
      body = sql.slice(sql.search(/CREATE OR REPLACE FUNCTION public\.princely_task_met/i));
    const total = (task: string) =>
      Number(new RegExp(`WHEN '${task}' THEN[\\s\\S]*?>=\\s*(\\d+)`).exec(body)![1]);
    expect({ build: total("build"), wonder: total("wonder"), road: total("road") }).toEqual(
      DECREE_STANDING,
    );
  });
});

describe('the hint under "fulfilled"', () => {
  it("every language explains all three decrees and names the number", () => {
    expect(Object.keys(DECREE_STANDING_TEXT)).toHaveLength(8);
    for (const [lang, t] of Object.entries(DECREE_STANDING_TEXT))
      for (const k of ["build", "wonder", "road"] as const) {
        const line = t[k](DECREE_STANDING[k]);
        expect(line, `${lang} ${k}`).toContain(String(DECREE_STANDING[k]));
        expect(line.length, `${lang} ${k}`).toBeGreaterThan(20);
      }
    expect(DECREE_STANDING_TEXT.de.build(8)).toBe(
      "Der Fürst rechnet dir deine bisherigen Bauten an: Ab 8 errichteten Gebäuden gilt dieser Erlass sofort als erfüllt.",
    );
  });
  it("Game.tsx shows it in both views, only when the decree is met by standing alone", () => {
    const src = readFileSync("src/components/Game.tsx", "utf8");
    expect(src).toContain('decreeWay(o, sid) === "standing" ? DECREE_STANDING_TEXT[lang]');
    // task card (classic) and Hof card (UI 2)
    expect(src).toContain(
      '{met === "standing" && standingLine(o, my.id) && <div data-testid="decree-standing"',
    );
    expect(src).toContain(
      'hint: r.task === "visit" && !r.done_at ? reachLine(my) : standingLine(r, my.id) });',
    );
  });
});
