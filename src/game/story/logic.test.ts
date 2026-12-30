/** Rollenspiel: dreiwertige Logik, Kontext, Erinnerung und Bedingungen. */
import { describe, expect, it } from "vitest";
import { evaluate, noStory, storyView, type Cond, type Env } from "./condition";
import { CONTEXT_KEYS, MILLS, SEASONS, snapshot, WEATHERS, type RawContext } from "./context";
import { allOf, anyOf, holds, known, NO, notOf, unknown, YES, type Tri } from "./known";
import { inMemoryPort, readMemory, writeMemory, type MemoryPort } from "./memory";
import type { RitterFacts } from "./regeln/ritter";
import { seasonAt } from "../season";
import { worldHour } from "../time";
import { weatherAt } from "../weather";

const U: Tri = unknown("missing");
const WHO = { account: "konto", village: "dorf" };
const ready = (value: unknown) => ({ state: "ready" as const, value });
const env = (raw: RawContext = {}, story: Env["story"] = noStory): Env => ({
  context: snapshot(raw),
  memory: readMemory(inMemoryPort(), WHO),
  story,
});
const says = (t: Tri) => (t.known ? (t.value ? "wahr" : "falsch") : "unbekannt");

describe("dreiwertige Logik", () => {
  const T = { W: YES, F: NO, U } as const;
  // vollständige Wahrheitstafel für zwei Werte: [a, b, all, any]
  it.each([
    ["W", "W", "wahr", "wahr"],
    ["W", "F", "falsch", "wahr"],
    ["W", "U", "unbekannt", "wahr"],
    ["F", "W", "falsch", "wahr"],
    ["F", "F", "falsch", "falsch"],
    ["F", "U", "falsch", "unbekannt"],
    ["U", "W", "unbekannt", "wahr"],
    ["U", "F", "falsch", "unbekannt"],
    ["U", "U", "unbekannt", "unbekannt"],
  ] as const)("%s, %s → all %s, any %s", (a, b, all, any) => {
    expect(says(allOf([T[a], T[b]]))).toBe(all);
    expect(says(anyOf([T[a], T[b]]))).toBe(any);
  });
  it("gilt auch für drei Werte in jeder Reihenfolge", () => {
    for (const l of [
      [YES, U, NO],
      [NO, YES, U],
      [U, NO, YES],
    ]) {
      expect(says(allOf(l))).toBe("falsch");
      expect(says(anyOf(l))).toBe("wahr");
    }
  });
  it("not kehrt nur Bekanntes um", () => {
    expect(says(notOf(YES))).toBe("falsch");
    expect(says(notOf(NO))).toBe("wahr");
    expect(notOf(unknown("stale"))).toEqual(unknown("stale"));
  });
  it("nur ein bekanntes Wahr öffnet etwas", () => {
    expect([YES, NO, U].map(holds)).toEqual([true, false, false]);
  });
  it("ein unbekannter Wert hat im Typ kein value", () => {
    const v: Tri = U;
    // @ts-expect-error ohne Prüfung von `known` ist `value` nicht lesbar
    expect(v.value).toBeUndefined();
  });
});

describe("Kontext", () => {
  it("fehlend, ladend, veraltet und gescheitert ist unbekannt, nie falsch", () => {
    expect(CONTEXT_KEYS.every((k) => !snapshot({})[k].known)).toBe(true);
    for (const state of ["loading", "stale", "failed"] as const)
      expect(snapshot({ flood_now: { state } }).flood_now).toEqual(unknown(state));
    expect(snapshot({ flood_now: ready(false) }).flood_now).toEqual(NO);
  });
  it.each([
    ["flood_now", 1],
    ["silt_visible", null],
    ["knight", "ja"],
    ["season", "regenzeit"],
    ["weather", "hail"],
    ["speaker_mill", "bakery"],
    ["hour", 24],
    ["hour", -1],
    ["hour", Number.NaN],
    ["hour", "12"],
    ["finished_mills", "mill"],
    ["finished_mills", ["mill", "bakery"]],
  ] as const)("ungültiger Wert für %s (%s) ist unbekannt", (k, v) => {
    expect(snapshot({ [k]: ready(v) })[k]).toEqual(unknown("invalid"));
  });
  it("Ritterschlag: nicht vorhanden und nicht geladen sind verschieden", () => {
    const kein = env({ knight: ready(false) }),
      offen = env({ knight: { state: "loading" } });
    const nein: Cond = { ctx: "knight", is: false };
    expect(says(evaluate(nein, kein))).toBe("wahr");
    expect(says(evaluate(nein, offen))).toBe("unbekannt");
    expect(says(evaluate({ ctx: "knight", is: true }, offen))).toBe("unbekannt");
  });
  it("die Momentaufnahme ist eingefroren und folgt der Quelle nicht", () => {
    const list = ["mill"];
    const c = snapshot({ finished_mills: ready(list) });
    list.push("watermill");
    expect(c.finished_mills).toEqual(known(["mill"]));
    expect(Object.isFrozen(c)).toBe(true);
  });
  it("die Werte der vorhandenen Quellen passen ohne Umdeutung", () => {
    for (let m = 0; m < 12; m++) {
      const t = Date.UTC(2027, m, 15, 11, 30);
      const w = seasonAt(t);
      const season = SEASONS.reduce((a, b) => (w[b] > w[a] ? b : a));
      const c = snapshot({
        season: ready(season),
        weather: ready(weatherAt(t).kind),
        hour: ready(worldHour(t)),
      });
      expect([c.season.known, c.weather.known, c.hour.known]).toEqual([true, true, true]);
    }
  });
});

describe("Bedingungen", () => {
  it("Aufzählung: jede Jahreszeit und jedes Wetter trifft genau sich selbst", () => {
    for (const s of SEASONS)
      for (const x of SEASONS)
        expect(holds(evaluate({ ctx: "season", in: [x] }, env({ season: ready(s) })))).toBe(
          s === x,
        );
    for (const s of WEATHERS)
      for (const x of WEATHERS)
        expect(holds(evaluate({ ctx: "weather", in: [x] }, env({ weather: ready(s) })))).toBe(
          s === x,
        );
    expect(says(evaluate({ ctx: "season", in: ["winter", "spring"] }, env()))).toBe("unbekannt");
  });
  it("Zahl: halboffener Bereich, auch über Mitternacht", () => {
    const tag: Cond = { ctx: "hour", from: 6, to: 22 },
      nacht: Cond = { ctx: "hour", from: 22, to: 6 };
    for (const [h, istTag] of [
      [0, false],
      [5.99, false],
      [6, true],
      [21.99, true],
      [22, false],
    ] as const) {
      expect(holds(evaluate(tag, env({ hour: ready(h) })))).toBe(istTag);
      expect(holds(evaluate(nacht, env({ hour: ready(h) })))).toBe(!istTag);
    }
    expect(says(evaluate(nacht, env()))).toBe("unbekannt");
  });
  it("Bau: fertige Mühle je Art, bekannte Leere und Unbekanntes", () => {
    const fertig = (kind: (typeof MILLS)[number], is = true): Cond => ({
      building: "finished_mills",
      kind,
      is,
    });
    const e = env({ finished_mills: ready(["watermill"]) });
    expect(says(evaluate(fertig("watermill"), e))).toBe("wahr");
    expect(says(evaluate(fertig("mill"), e))).toBe("falsch");
    expect(says(evaluate(fertig("mill", false), env({ finished_mills: ready([]) })))).toBe("wahr");
    expect(says(evaluate(fertig("mill", false), env()))).toBe("unbekannt");
  });
  it("Fakt: gesetzt, geladen und leer, nicht geladen", () => {
    const busse: Cond<RitterFacts> = { fact: "kraemer", is: "busse" },
      leer: Cond<RitterFacts> = { fact: "kraemer", is: null };
    const mit = (facts: Record<string, string | true>) =>
      env({}, storyView({ step: "r06_start", rev: 3, facts }));
    expect(says(evaluate(busse, mit({ kraemer: "busse" })))).toBe("wahr");
    expect(says(evaluate(busse, mit({ kraemer: "zeuge" })))).toBe("falsch");
    expect(says(evaluate(busse, mit({})))).toBe("falsch");
    expect(says(evaluate(leer, mit({})))).toBe("wahr");
    expect(says(evaluate(busse, env()))).toBe("unbekannt");
    expect(says(evaluate({ not: busse }, env()))).toBe("unbekannt");
    expect(says(evaluate({ step: "r06_start" }, mit({})))).toBe("wahr");
    expect(says(evaluate({ step: "r06_start" }, env()))).toBe("unbekannt");
  });
  it("verschachtelt: all, any und not reichen Unbekanntes durch", () => {
    const flut: Cond = { ctx: "flood_now", is: true },
      winter: Cond = { ctx: "season", in: ["winter"] };
    const e = env({ season: ready("winter") });
    expect(says(evaluate({ all: [winter, flut] }, e))).toBe("unbekannt");
    expect(says(evaluate({ any: [flut, winter] }, e))).toBe("wahr");
    expect(says(evaluate({ all: [{ not: winter }, flut] }, e))).toBe("falsch");
    expect(says(evaluate({ not: { any: [flut, { not: winter }] } }, e))).toBe("unbekannt");
  });
  it("nicht erkannte Schlüssel ergeben unbekannt, auch hinter not", () => {
    for (const c of [
      { ctx: "nahrung", from: 0, to: 20 },
      { ctx: "toString", is: true },
      { memory: "constructor", is: null },
      { all: [] },
      { any: [] },
      {},
    ] as unknown as Cond[]) {
      expect(says(evaluate(c, env()))).toBe("unbekannt");
      expect(says(evaluate({ not: c }, env()))).toBe("unbekannt");
    }
  });
  it("falsche Arten und gesperrte Werte sind schon im Typ unmöglich", () => {
    const list: Cond<RitterFacts>[] = [
      // @ts-expect-error Jahreszeit ist kein Wahrheitswert
      { ctx: "season", is: true },
      // @ts-expect-error kein Wetter des Spiels
      { ctx: "weather", in: ["hail"] },
      // @ts-expect-error Bäckerei ist keine Mühle
      { building: "finished_mills", kind: "bakery", is: true },
      // @ts-expect-error Kategorie B: Nahrung ist nicht freigegeben
      { ctx: "food", from: 0, to: 20 },
      // @ts-expect-error kein Ausgang dieser Entscheidung
      { fact: "kraemer", is: "gnade" },
      // @ts-expect-error leere Liste
      { all: [] },
    ];
    expect(list).toHaveLength(6);
  });
});

describe("lokale Erinnerung", () => {
  it("nichts gemerkt ist bekannt, unlesbar und ungültig ist unbekannt", () => {
    const port = inMemoryPort();
    expect(readMemory(port, WHO).quacksalber).toEqual(known(null));
    writeMemory(port, WHO, { key: "quacksalber", value: "geduldet" });
    expect(readMemory(port, WHO).quacksalber).toEqual(known("geduldet"));
    const kaputt: MemoryPort = {
      get: () => {
        throw new Error("gesperrt");
      },
      set: () => {
        throw new Error("gesperrt");
      },
    };
    expect(readMemory(kaputt, WHO).quacksalber).toEqual(unknown("failed"));
    expect(() => writeMemory(kaputt, WHO, { key: "quacksalber", value: "geduldet" })).not.toThrow();
    const alt: MemoryPort = { get: () => "geheilt", set: () => {} };
    expect(readMemory(alt, WHO).quacksalber).toEqual(unknown("invalid"));
  });
  it("gilt je Konto und Dorf", () => {
    const port = inMemoryPort();
    writeMemory(port, WHO, { key: "quacksalber", value: "fortgeschickt" });
    expect(readMemory(port, { ...WHO, village: "anderes" }).quacksalber).toEqual(known(null));
    expect(readMemory(port, { ...WHO, account: "anderes" }).quacksalber).toEqual(known(null));
  });
});
