/** RP5: Regeln, Dienst und Speicher im Arbeitsspeicher. Belegt nichts über Datenbank, Sperren oder Rechte. */
import { describe, expect, it } from "vitest";
import { worldDayStart } from "../time";
import type { FactShape } from "./condition";
import { APPLIED_MAX, memoryStore } from "./memory-store";
import { RITTER } from "./regeln/ritter";
import {
  advance,
  anyRule,
  CHECKS,
  defineStory,
  permitted,
  resolve,
  type AnyRule,
  type Check,
} from "./rules";
import { parseRequest, storyService, type ActionRequest } from "./service";
import type { StoreCommand, StoryRow } from "./store";
import { checkRule, explore } from "./validate";

const ritter = anyRule(RITTER);
const V = "dorf",
  ICH = "ich";
const DAY = 864e5;

const row = (step: string, facts: FactShape = {}, more: Partial<StoryRow> = {}): StoryRow => ({
  story: "ritter",
  version: 1,
  step,
  facts,
  events: [],
  rev: 7,
  applied: [],
  taskDay: null,
  done: false,
  ...more,
});
/** Aufbau mit stellbarer Uhr; der Kartentag beginnt hier um Mitternacht UTC. */
function welt(start: StoryRow | null, o: { knights?: string[]; rules?: AnyRule[] } = {}) {
  const uhr = { t: Date.UTC(2027, 0, 10, 12) };
  let n = 0;
  const store = memoryStore({
    clock: { now: () => uhr.t, dayStart: () => Math.floor(uhr.t / DAY) * DAY },
    villages: { [V]: ICH, fremd: "andere" },
    knights: o.knights ?? [V],
    rows: start ? { [V]: [start] } : {},
  });
  const rules = o.rules ?? [ritter];
  const service = storyService(rules, store);
  const story = rules[0]!.story;
  const stand = () => service.load(ICH, V, story);
  const act = async (action: string, outcome = "done", q: Partial<ActionRequest> = {}) =>
    service.act(ICH, {
      village: V,
      story,
      version: rules[0]!.version,
      action,
      outcome,
      actionId: `id${++n}`,
      rev: (await stand())?.rev ?? 0,
      ...q,
    });
  return { uhr, store, service, stand, act };
}
const A5 = () => row("r05_start", { radnagel: true });

describe("Regeldefinition", () => {
  it("Ritterausschnitt ist in sich gültig", () => expect(checkRule(ritter)).toEqual([]));
  it("jeder Weg durch Aufgabe 5 endet vor Aufgabe 6, mit verbrauchtem Radnagel", () => {
    const x = explore(ritter, "r05_start", { radnagel: true });
    expect(x.stuck).toEqual([]);
    expect(x.ends).toHaveLength(2);
    for (const e of x.ends) expect(e.step).toBe("r06_start");
    expect(
      x.ends
        .map((e) => e.facts)
        .sort((a, b) => (String(a["kraemer"]) < String(b["kraemer"]) ? -1 : 1)),
    ).toEqual([{ kraemer: "busse" }, { kraemer: "zeuge" }]);
    expect([...x.outcomes].sort()).toEqual([
      "r05_auftakt/done",
      "r05_urteilen/busse",
      "r05_urteilen/zeuge",
      "r05_vorlegen/done",
    ]);
  });
  it("ohne Radnagel bliebe Aufgabe 5 stehen; die Prüfung findet das", () => {
    expect(explore(ritter, "r05_start", {}).stuck).toEqual([{ step: "r05_nagel", facts: {} }]);
  });
  it("jeder Weg durch Aufgabe 23 endet gleich", () => {
    const x = explore(ritter, "r23_start", {});
    expect(x.stuck).toEqual([]);
    expect(x.ends).toEqual([
      {
        step: "r24_start",
        facts: { baubrief: true, marke_hinrich: true, marke_tideke: true, abt_willigt: true },
      },
    ]);
  });
  it("die Prüfung findet jeden Definitionsfehler", () => {
    const kaputt = anyRule({
      story: "Kaputt",
      version: 0,
      access: "owner",
      pace: "none",
      first: "nirgends",
      outside: ["s1"],
      facts: { ding: { kind: "item" }, wahl: { kind: "choice", values: ["ja"] } },
      steps: {
        s1: {
          task: "t",
          actions: {
            a: {
              startsTask: true,
              outcomes: {
                x: { check: "weak", set: { ding: true }, next: "fehlt" },
                y: { check: "weak", drop: ["wahl"], next: "stay" },
                z: { check: "weak", requires: { wahl: "nein", geist: true }, next: "end" },
              },
            },
          },
        },
        s2: { task: "t", actions: { a: { startsTask: true, outcomes: {} } } },
        s3: { task: "u", actions: {} },
      },
    });
    const m = checkRule(kaputt).join("\n");
    for (const teil of [
      "Schlüssel „Kaputt“ ungültig",
      "Version ungültig",
      "erster Schritt nirgends fehlt",
      "zugleich außen und innen",
      "set ding ohne absent",
      "Folgeschritt fehlt fehlt",
      "wahl ist kein Gegenstand",
      "drop wahl ohne requires",
      "Wert nein für wahl unzulässig",
      "Fakt geist unbekannt",
      "„stay“ und complete gehören zusammen",
      "Aktion a doppelt",
      "kein Ausgang",
      "s3: Schritt ohne Aktion",
      "t: 2 Anfänge",
      "u: 0 Anfänge",
    ])
      expect(m).toContain(teil);
  });
});

describe("requires, absent, drop, set", () => {
  const t = (o: object) =>
    resolve(
      anyRule({
        ...ritter,
        steps: {
          s: {
            task: "t",
            actions: { a: { outcomes: { done: { check: "weak", next: "end", ...o } } } },
          },
        },
      }),
      "a",
      "done",
    )!;
  it("requires verlangt Vorhandensein und genauen Wert", () => {
    const x = t({ requires: { kraemer: "busse" } });
    expect(permitted(x, { kraemer: "busse" })).toBe(true);
    expect(permitted(x, { kraemer: "zeuge" })).toBe(false);
    expect(permitted(x, {})).toBe(false);
  });
  it("absent schließt jeden Wert aus", () => {
    const x = t({ absent: ["kraemer"] });
    expect(permitted(x, {})).toBe(true);
    expect(permitted(x, { kraemer: "zeuge" })).toBe(false);
  });
  it("geerbte Eigenschaften gelten nicht als Fakten", () => {
    expect(permitted(t({ absent: ["toString"] }), {})).toBe(true);
    expect(resolve(ritter, "toString", "done")).toBeNull();
    expect(resolve(ritter, "r05_auftakt", "constructor")).toBeNull();
  });
  it("drop und set schreiben in ein neues Objekt", () => {
    const vorher = Object.freeze({ radnagel: true as const, abt_willigt: true as const });
    const x = t({
      requires: { radnagel: true },
      drop: ["radnagel"],
      absent: ["kraemer"],
      set: { kraemer: "busse" },
    });
    expect(advance(x, vorher).facts).toEqual({ abt_willigt: true, kraemer: "busse" });
    expect(vorher).toEqual({ radnagel: true, abt_willigt: true });
  });
});

describe("sechs Ergebnisse", () => {
  it("ok: ganze Aufgabe 5 an einem Kartentag", async () => {
    const w = welt(A5());
    expect((await w.act("r05_auftakt")).code).toBe("ok");
    expect((await w.stand())!.facts).toEqual({ radnagel: true });
    expect((await w.act("r05_vorlegen")).code).toBe("ok");
    expect((await w.stand())!.facts).toEqual({});
    const r = await w.act("r05_urteilen", "zeuge");
    expect(r).toMatchObject({
      code: "ok",
      row: { step: "r06_start", rev: 10, facts: { kraemer: "zeuge" }, events: [] },
    });
  });
  it("already: dieselbe action_id, auch mit anderer Aktion und nach weiteren Aktionen", async () => {
    const w = welt(A5());
    await w.act("r05_auftakt", "done", { actionId: "x", rev: 7 });
    await w.act("r05_vorlegen");
    const vorher = await w.stand();
    for (const [a, o] of [
      ["r05_auftakt", "done"],
      ["r05_urteilen", "busse"],
    ] as const) {
      expect(await w.act(a, o, { actionId: "x", rev: 7 })).toEqual({
        code: "already",
        row: vorher,
      });
    }
    expect(await w.stand()).toBe(vorher);
  });
  it("already: Doppelklick und verlorene Antwort verbuchen einmal", async () => {
    const w = welt(A5());
    const q = { actionId: "klick", rev: 7 };
    const r = await Promise.all([w.act("r05_auftakt", "done", q), w.act("r05_auftakt", "done", q)]);
    expect(r.map((x) => x.code)).toEqual(["ok", "already"]);
    expect((await w.stand())!.rev).toBe(8);
  });
  it("stale: zwei verschiedene Aktionen auf demselben Stand", async () => {
    const w = welt(row("r05_urteil"));
    const r = await Promise.all([
      w.act("r05_urteilen", "busse", { rev: 7 }),
      w.act("r05_urteilen", "zeuge", { rev: 7 }),
    ]);
    expect(r.map((x) => x.code)).toEqual(["ok", "stale"]);
    expect((await w.stand())!.facts).toEqual({ kraemer: "busse" });
  });
  it("stale: alte Revision, neuere Revision, falscher Schritt, fehlende Zeile", async () => {
    const w = welt(A5());
    expect((await w.act("r05_auftakt", "done", { rev: 6 })).code).toBe("stale");
    expect((await w.act("r05_auftakt", "done", { rev: 8 })).code).toBe("stale");
    expect((await w.act("r05_urteilen", "busse")).code).toBe("stale");
    expect(await w.stand()).toEqual(A5());
    expect(await welt(null).act("r05_auftakt")).toEqual({ code: "stale", row: null });
  });
  it("denied: unbekannte Aktion, unbekannter Ausgang, unbekannte Geschichte", async () => {
    const w = welt(A5());
    expect((await w.act("r99_nichts")).code).toBe("denied");
    expect((await w.act("r05_auftakt", "anders")).code).toBe("denied");
    expect((await w.act("r05_auftakt", "done", { story: "andere" })).code).toBe("denied");
    expect(await w.stand()).toEqual(A5());
  });
  it("denied: fehlender Gegenstand und fehlende Voraussetzung", async () => {
    const ohne = welt(row("r05_nagel"));
    expect((await ohne.act("r05_vorlegen")).code).toBe("denied");
    expect(await ohne.stand()).toEqual(row("r05_nagel"));
    const brief = welt(row("r23_marken"));
    expect((await brief.act("r23_abt")).code).toBe("denied");
    expect((await brief.stand())!.facts).toEqual({});
  });
  it("denied: kein Ritter, fremdes Dorf, fremder Nutzer; die fremde Zeile wird nicht gezeigt", async () => {
    expect((await welt(A5(), { knights: [] }).act("r05_auftakt")).code).toBe("denied");
    const w = welt(A5());
    expect(await w.act("r05_auftakt", "done", { village: "fremd" })).toEqual({
      code: "denied",
      row: null,
    });
    const q = {
      village: V,
      story: "ritter",
      version: 1,
      action: "r05_auftakt",
      outcome: "done",
      actionId: "f",
      rev: 7,
    };
    expect(await w.service.act("andere", q)).toEqual({ code: "denied", row: null });
    expect(await w.service.load("andere", V, "ritter")).toBeNull();
  });
  it("reload: Client älter oder neuer als der Dienst, Zeile anderer Version", async () => {
    const w = welt(A5());
    expect((await w.act("r05_auftakt", "done", { version: 2 })).code).toBe("reload");
    for (const version of [1, 3]) {
      const zwei = anyRule({ ...ritter, version: 2 });
      const x = welt(row("r05_start", { radnagel: true }, { version }), { rules: [zwei] });
      expect((await x.act("r05_auftakt")).code).toBe("reload");
      expect((await x.stand())!.rev).toBe(7);
    }
    expect(await w.stand()).toEqual(A5());
  });
  it("wait: zweite neue Aufgabe am selben Kartentag, ohne Spur", async () => {
    const heute = Date.UTC(2027, 0, 10);
    const w = welt(row("r23_start", {}, { taskDay: heute }));
    const vorher = await w.stand();
    expect(await w.act("r23_auftakt")).toEqual({ code: "wait", row: vorher });
    expect(await w.stand()).toBe(vorher);
    w.uhr.t += DAY;
    expect((await w.act("r23_auftakt")).code).toBe("ok");
  });
});

describe("Kartentag", () => {
  /** Zwei Aufgaben hintereinander; der Ritterausschnitt hat keine benachbarten. */
  const PROBE = anyRule(
    defineStory(
      "s1",
      "s2",
      "s3",
    )({
      story: "probe",
      version: 1,
      access: "owner",
      pace: "one_task_per_realm_day",
      first: "s1",
      outside: [],
      facts: {},
      steps: {
        s1: {
          task: "t1",
          actions: { a1: { startsTask: true, outcomes: { done: { check: "weak", next: "s2" } } } },
        },
        s2: { task: "t1", actions: { a2: { outcomes: { done: { check: "weak", next: "s3" } } } } },
        s3: {
          task: "t2",
          actions: { a3: { startsTask: true, outcomes: { done: { check: "weak", next: "end" } } } },
        },
      },
    }),
  );
  it("Probegeschichte ist gültig", () => expect(checkRule(PROBE)).toEqual([]));
  it("begonnene Aufgabe am selben Tag beenden, nächste erst am folgenden beginnen", async () => {
    const w = welt(null, { rules: [PROBE] });
    expect((await w.act("a1")).code).toBe("ok");
    expect((await w.act("a2")).code).toBe("ok");
    expect((await w.act("a3")).code).toBe("wait");
    w.uhr.t = Date.UTC(2027, 0, 11) - 1;
    expect((await w.act("a3")).code).toBe("wait");
    w.uhr.t = Date.UTC(2027, 0, 11);
    expect(await w.act("a3")).toMatchObject({ code: "ok", row: { step: "end", done: true } });
    expect((await w.act("a3")).code).toBe("stale");
  });
  it("wer eine Aufgabe liegen lässt, beendet sie und beginnt am selben Tag die nächste", async () => {
    const w = welt(null, { rules: [PROBE] });
    await w.act("a1");
    w.uhr.t += 3 * DAY;
    expect((await w.act("a2")).code).toBe("ok");
    expect((await w.act("a3")).code).toBe("ok");
  });
  it("ohne Takt gilt keine Grenze", async () => {
    const w = welt(null, { rules: [anyRule({ ...PROBE, pace: "none" })] });
    for (const a of ["a1", "a2", "a3"]) expect((await w.act(a)).code).toBe("ok");
  });
  it("die Tagesgrenze ist die der Karte, nicht UTC: mit worldDayStart des Spiels", async () => {
    // Karte Europa (Vorgabe von time.ts): Mitternacht am 11.01.2027 ist 23:00 UTC am 10.01.
    let t = Date.UTC(2027, 0, 10, 22, 0);
    const store = memoryStore({
      clock: { now: () => t, dayStart: () => worldDayStart(t) },
      villages: { [V]: ICH },
    });
    const s = storyService([PROBE], store);
    const act = async (action: string, rev: number) =>
      (
        await s.act(ICH, {
          village: V,
          story: "probe",
          version: 1,
          action,
          outcome: "done",
          actionId: `${action}${t}`,
          rev,
        })
      ).code;
    expect([await act("a1", 0), await act("a2", 1)]).toEqual(["ok", "ok"]);
    t = Date.UTC(2027, 0, 10, 22, 59, 59, 999);
    expect(await act("a3", 2)).toBe("wait");
    t = Date.UTC(2027, 0, 10, 23);
    expect(await act("a3", 2)).toBe("ok");
  });
});

describe("Aufgabe 23: unabhängige Teilschritte", () => {
  const BESUCHE = ["r23_hinrich", "r23_tideke", "r23_abt"] as const;
  const reihen = BESUCHE.flatMap((a) =>
    BESUCHE.filter((b) => b !== a).map(
      (b) => [a, b, BESUCHE.find((c) => c !== a && c !== b)!] as const,
    ),
  );
  it("sechs Reihenfolgen", () => expect(new Set(reihen.map(String)).size).toBe(6));
  it.each(reihen)("%s, %s, %s", async (...folge) => {
    const w = welt(row("r23_start"));
    await w.act("r23_auftakt");
    for (const [i, a] of folge.entries()) {
      const r = await w.act(a);
      expect(r.code).toBe("ok");
      expect(r.row!.step).toBe(i < 2 ? "r23_marken" : "r24_start");
      expect(r.row!.events.map((e) => e.key)).toEqual(i < 2 ? [] : ["mark_willigt_ein"]);
    }
    expect((await w.stand())!.facts).toEqual({
      baubrief: true,
      marke_hinrich: true,
      marke_tideke: true,
      abt_willigt: true,
    });
  });
  it("der Baubrief allein genügt nicht: Vor Aufgabe 24 liegen alle drei Zustände in der Zeile", async () => {
    const ZUSTAND = {
      r23_hinrich: "marke_hinrich",
      r23_tideke: "marke_tideke",
      r23_abt: "abt_willigt",
    };
    const w = welt(row("r23_start"));
    expect((await w.act("r23_auftakt")).row).toMatchObject({
      step: "r23_marken",
      facts: { baubrief: true },
    });
    for (let m = 0; m < 8; m++) {
      const da = BESUCHE.filter((_, i) => m & (1 << i));
      const facts: FactShape = { baubrief: true };
      for (const b of da) facts[ZUSTAND[b]] = true;
      const x = explore(ritter, "r23_marken", facts);
      for (const e of x.ends)
        expect(Object.keys(e.facts)).toEqual(expect.arrayContaining(Object.values(ZUSTAND)));
      // Ein weiterer Besuch schließt nur ab, wenn er der letzte fehlende ist.
      for (const b of BESUCHE.filter((y) => !da.includes(y))) {
        const r = await welt(row("r23_marken", facts)).act(b);
        expect(r.row!.step).toBe(da.length === 2 ? "r24_start" : "r23_marken");
      }
    }
  });
  it("derselbe Besuch zweimal zählt nicht für einen anderen", async () => {
    const w = welt(row("r23_start"));
    await w.act("r23_auftakt");
    await w.act("r23_hinrich");
    const vorher = await w.stand();
    expect((await w.act("r23_hinrich")).code).toBe("denied");
    expect(await w.stand()).toBe(vorher);
  });
  it("Besuche dürfen auf mehrere Tage fallen", async () => {
    const w = welt(row("r23_start"));
    await w.act("r23_auftakt");
    for (const a of BESUCHE) {
      w.uhr.t += DAY;
      expect((await w.act(a)).code).toBe("ok");
    }
  });
  it("zwei Besuche zugleich auf demselben Stand: einer ok, einer stale und danach wiederholbar", async () => {
    const w = welt(row("r23_marken", { baubrief: true }));
    const r = await Promise.all([
      w.act("r23_hinrich", "done", { rev: 7 }),
      w.act("r23_abt", "done", { rev: 7 }),
    ]);
    expect(r.map((x) => x.code)).toEqual(["ok", "stale"]);
    expect((await w.act("r23_abt")).code).toBe("ok");
  });
});

describe("ganz oder gar nicht", () => {
  it("bricht die Uhr nach allen Prüfungen ab, bleibt der Stand unberührt", async () => {
    let kaputt = true;
    const store = memoryStore({
      clock: {
        now: () => {
          if (kaputt) throw new Error("Uhr");
          return 1;
        },
        dayStart: () => 0,
      },
      villages: { [V]: ICH },
      knights: [V],
      rows: { [V]: [row("r05_nagel", { radnagel: true })] },
    });
    const s = storyService([ritter], store);
    const q = {
      village: V,
      story: "ritter",
      version: 1,
      action: "r05_vorlegen",
      outcome: "done",
      actionId: "u",
      rev: 7,
    };
    await expect(s.act(ICH, q)).rejects.toThrow("Uhr");
    expect(await s.load(ICH, V, "ritter")).toEqual(row("r05_nagel", { radnagel: true }));
    kaputt = false;
    expect((await s.act(ICH, q)).code).toBe("ok");
  });
  it("ausgegebene Zeilen lassen sich nicht verändern", async () => {
    const r = (await welt(A5()).stand())!;
    expect(() => ((r.facts as FactShape)["kraemer"] = "busse")).toThrow();
    expect(() => (r.applied as string[]).push("x")).toThrow();
  });
  it(`merkt ${APPLIED_MAX} Kennungen; eine noch ältere Wiederholung ist stale und schreibt nichts`, async () => {
    const voll = Array.from({ length: APPLIED_MAX }, (_, i) => `alt${i}`);
    const w = welt(row("r05_start", { radnagel: true }, { applied: voll }));
    await w.act("r05_auftakt", "done", { actionId: "neu" });
    const s = (await w.stand())!;
    expect(s.applied).toEqual(["neu", ...voll.slice(0, -1)]);
    expect((await w.act("r05_auftakt", "done", { actionId: voll.at(-1)!, rev: 7 })).code).toBe(
      "stale",
    );
    expect(await w.stand()).toBe(s);
  });
});

describe("Grenze zum Client", () => {
  const q = {
    village: V,
    story: "ritter",
    version: 1,
    action: "r05_auftakt",
    outcome: "done",
    actionId: "m",
    rev: 7,
  };
  it("nimmt genau die sieben vorgesehenen Felder an", () => {
    expect(parseRequest(q)).toEqual(q);
    for (const k of Object.keys(q)) {
      const { [k as "rev"]: _weg, ...rest } = q;
      expect(parseRequest(rest)).toBeNull();
    }
  });
  it.each([
    ["Fakten", { ...q, facts: { kraemer: "zeuge" } }],
    ["Folgeschritt", { ...q, next: "r24_start" }],
    ["Schritt", { ...q, step: "r05_urteil" }],
    ["Kartentag", { ...q, taskDay: 0 }],
    ["Text als Revision", { ...q, rev: "7" }],
    ["gebrochene Revision", { ...q, rev: 7.5 }],
    ["leere Kennung", { ...q, actionId: "" }],
    ["Liste", [q]],
    ["nichts", null],
  ])("lehnt ab: %s", async (_name, raw) => {
    const w = welt(A5());
    expect(await w.service.act(ICH, raw)).toEqual({ code: "denied", row: null });
    expect(await w.stand()).toEqual(A5());
  });
});

describe("Berechtigung gilt für Lesen und Schreiben", () => {
  const q = {
    village: V,
    story: "ritter",
    version: 1,
    action: "r05_auftakt",
    outcome: "done",
    actionId: "b",
    rev: 7,
  };
  const lies = (w: ReturnType<typeof welt>, user: string) => w.service.load(user, V, "ritter");
  const nichts = { code: "denied", row: null };

  it("berechtigter Ritter liest und schreibt", async () => {
    const w = welt(A5());
    expect(await lies(w, ICH)).toEqual(A5());
    expect(await w.service.act(ICH, q)).toMatchObject({ code: "ok", row: { step: "r05_nagel" } });
  });
  it.each([
    ["Dorfeigentümer ohne Ritterschlag", ICH, []],
    ["Eigentümer, nur ein anderes Dorf hat den Ritterschlag", ICH, ["fremd"]],
    ["fremder Nutzer, Dorf mit Ritterschlag", "andere", [V]],
    ["fremder Nutzer, Dorf ohne Ritterschlag", "andere", []],
    ["leerer Nutzer", "", [V]],
  ])("%s: liest nichts, schreibt nichts, erfährt nichts", async (_n, user, knights) => {
    const w = welt(row("r05_start", { radnagel: true }, { applied: ["alt"] }), { knights });
    expect(await lies(w, user)).toBeNull();
    // auch dort keine Zeile, wo ein Berechtigter already, stale, reload oder denied samt Zeile bekäme
    for (const x of [
      q,
      { ...q, actionId: "alt" },
      { ...q, rev: 3 },
      { ...q, action: "r99_nichts" },
    ])
      expect(await w.service.act(user, x)).toEqual(nichts);
    expect((await w.service.act(user, { ...q, version: 2 })).row).toBeNull();
    // unverändert, gelesen mit der Berechtigung, die im Test nur der Speicher selbst vergibt
    expect(await w.store.load({ user: ICH, village: V, story: "ritter", access: "owner" })).toEqual(
      row("r05_start", { radnagel: true }, { applied: ["alt"] }),
    );
  });
  it("ohne Berechtigung sieht eine vorhandene Zeile aus wie keine", async () => {
    const mit = welt(A5(), { knights: [] }),
      ohne = welt(null, { knights: [] });
    expect(await lies(mit, ICH)).toEqual(await lies(ohne, ICH));
    expect(await mit.service.act(ICH, q)).toEqual(await ohne.service.act(ICH, q));
  });
  it("eine Geschichte für jeden Dorfbesitzer braucht keinen Ritterschlag, aber den Besitz", async () => {
    const w = welt(A5(), { knights: [], rules: [anyRule({ ...ritter, access: "owner" })] });
    expect(await lies(w, ICH)).toEqual(A5());
    expect(await lies(w, "andere")).toBeNull();
    expect((await w.service.act(ICH, q)).code).toBe("ok");
  });
  it("eine unbekannte Zugriffsart öffnet nichts, unbekannte Geschichten auch nicht", async () => {
    const w = welt(A5(), { rules: [anyRule({ ...ritter, access: "alle" })] });
    expect(await lies(w, ICH)).toBeNull();
    expect(await w.service.act(ICH, q)).toEqual(nichts);
    expect(await w.service.load(ICH, V, "andere")).toBeNull();
    expect(checkRule(anyRule({ ...ritter, access: "alle" }))).toContain(
      "ritter: Zugriffsart alle unbekannt",
    );
  });
  it("Nutzer und Zugriffsart in der Anfrage werden abgelehnt", async () => {
    const w = welt(A5());
    for (const x of [{ user: ICH }, { access: "owner" }])
      expect(await w.service.act("andere", { ...q, ...x })).toEqual(nichts);
    expect(await w.stand()).toEqual(A5());
  });
});

describe("Prüfklassen", () => {
  /** Bewusste Einstufung jedes Ausgangs. Ein neuer Ausgang ohne Eintrag hier lässt den Test scheitern. */
  const EINSTUFUNG: Record<string, Check> = {
    "r05_auftakt/done": "weak",
    "r05_vorlegen/done": "strong",
    "r05_urteilen/busse": "strong",
    "r05_urteilen/zeuge": "strong",
    "r23_auftakt/done": "weak",
    "r23_hinrich/done": "weak",
    "r23_tideke/done": "weak",
    "r23_abt/done": "weak",
  };
  const alle = Object.values(ritter.steps).flatMap((s) =>
    Object.entries(s.actions).flatMap(([a, r]) =>
      Object.keys(r.outcomes).map((o) => [a, o] as const),
    ),
  );
  it("jeder Ausgang ist eingestuft, wie vorgesehen", () => {
    expect(
      Object.fromEntries(alle.map(([a, o]) => [`${a}/${o}`, resolve(ritter, a, o)!.check])),
    ).toEqual(EINSTUFUNG);
  });
  it("strong steht nur, wo ein Gegenstand verbraucht oder eine Entscheidung gespeichert wird", () => {
    for (const [a, o] of alle) {
      const t = resolve(ritter, a, o)!;
      const uebergabe = t.drop.some((k) => t.requires[k] === true);
      const entscheidung = Object.keys(t.set).some((k) => ritter.facts[k]!.kind === "choice");
      if (t.check === "strong") expect(uebergabe || entscheidung, `${a}/${o}`).toBe(true);
    }
  });
  const mitKlasse = (check: unknown) =>
    anyRule({
      ...ritter,
      outside: ["r01_start", "r05_nagel"],
      steps: {
        r05_start: {
          task: "a05",
          actions: {
            r05_auftakt: { startsTask: true, outcomes: { done: { check, next: "r05_nagel" } } },
          },
        },
      },
    });
  it.each(CHECKS)("%s kommt unverändert im Speicher an", async (check) => {
    const rule = mitKlasse(check);
    expect(checkRule(rule)).toEqual([]);
    const gesehen: StoreCommand[] = [];
    const s = storyService([rule], {
      load: async () => null,
      apply: async (c) => {
        gesehen.push(c);
        return { code: "ok", row: null };
      },
    });
    const q = {
      village: V,
      story: "ritter",
      version: 1,
      action: "r05_auftakt",
      outcome: "done",
      actionId: "k",
      rev: 0,
    };
    await s.act(ICH, q);
    expect(gesehen.map((c) => c.transition.check)).toEqual([check]);
    // der Client kann die Klasse nicht nennen
    expect((await s.act(ICH, { ...q, check: "strong" })).code).toBe("denied");
    expect(gesehen).toHaveLength(1);
  });
  it.each([undefined, null, "", "stark", "STRONG", "toString", 1])(
    "unbekannte Prüfklasse %s: Regelprüfung meldet sie, die Aktion wird abgelehnt",
    async (check) => {
      const rule = mitKlasse(check);
      expect(checkRule(rule)).toEqual([
        `ritter: r05_auftakt/done: Prüfklasse ${String(check)} unbekannt`,
      ]);
      expect(resolve(rule, "r05_auftakt", "done")).toBeNull();
      const w = welt(A5(), { rules: [rule] });
      expect((await w.act("r05_auftakt")).code).toBe("denied");
      expect(await w.stand()).toEqual(A5());
    },
  );
});
