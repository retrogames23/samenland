/** RP5: die Szenen durchgespielt, Texte, und dass Gespräche von sich aus nichts senden. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LANGS } from "../i18n";
import { noStory, storyView, type Env, type FactShape } from "./condition";
import { snapshot, type RawContext } from "./context";
import { inMemoryPort, readMemory, writeMemory, type MemoryPort } from "./memory";
import { memoryStore } from "./memory-store";
import { RITTER } from "./regeln/ritter";
import { anyRule } from "./rules";
import { anyScene, type AnyScene, type StoryScene, type TalkScene } from "./scene";
import { storyService, type ActionRequest } from "./service";
import type { StoryResult, StoryRow } from "./store";
import { SCENES, sceneOf } from "./szenen";
import { choose, open, perform, settle, view, type PendingTalk, type Talk } from "./talk";
import { TEXTS } from "./texte";
import { pickText, render, type Catalogs } from "./texte/text";
import { checkScene } from "./validate";

const ritter = anyRule(RITTER);
const WHO = { account: "ich", village: "dorf" };
const ready = (value: unknown) => ({ state: "ready" as const, value });
const env = (raw: RawContext = {}, port: MemoryPort = inMemoryPort(), story = noStory): Env => ({
  context: snapshot(raw),
  memory: readMemory(port, WHO),
  story,
});
const textDe = (t: Talk) => {
  const v = view(t);
  return render(pickText(TEXTS, "de", v.text, v.neutral));
};
const ids = (t: Talk) => view(t).answers.map((a) => a.id);
let nr = 0;
const newId = () => `id${++nr}`;

// Jeder Netzweg des Browsers schlägt in dieser Datei fehl und wird gezählt.
const netz = vi.fn(() => {
  throw new Error("Netzaufruf");
});
beforeEach(() => {
  netz.mockClear();
  vi.stubGlobal("fetch", netz);
  vi.stubGlobal("XMLHttpRequest", netz);
  vi.stubGlobal("WebSocket", netz);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

/** Alle Wege eines Alltagsgesprächs: Folge der Knoten, gewählte Antworten, gemerkte Werte. */
function wege(scene: AnyScene, e: Env) {
  const out: { knoten: string[]; antworten: string[]; merkt: string[] }[] = [];
  const geh = (t: Talk, knoten: string[], antworten: string[], merkt: string[]) => {
    if (!ids(t).length) return void out.push({ knoten, antworten, merkt });
    for (const id of ids(t)) {
      const c = choose(t, id, newId);
      if (c.kind !== "talk" && c.kind !== "end") throw new Error(`${id}: ${c.kind}`);
      const m = c.remember ? [...merkt, c.remember.value] : merkt;
      if (c.kind === "end")
        out.push({ knoten: [...knoten, "end"], antworten: [...antworten, id], merkt: m });
      else geh(c.talk, [...knoten, c.talk.node], [...antworten, id], m);
    }
  };
  const t = open(scene, e)!;
  geh(t, [t.node], [], []);
  return out;
}

describe("Szenen als Daten", () => {
  it("alle Szenen sind gültig, jeder Text steht im deutschen Katalog", () => {
    for (const s of SCENES)
      expect(checkScene(s, [ritter], (k) => Object.hasOwn(TEXTS.de!, k))).toEqual([]);
    expect(new Set(SCENES.map((s) => s.id)).size).toBe(SCENES.length);
  });
  it("jeder Text wird benutzt, und jede Aktion der Regeln hat eine Antwort", () => {
    const alles = JSON.stringify(SCENES);
    for (const k of Object.keys(TEXTS.de!)) expect(alles).toContain(`"${k}"`);
    for (const s of Object.values(ritter.steps))
      for (const [a, r] of Object.entries(s.actions))
        for (const o of Object.keys(r.outcomes))
          expect(alles).toContain(`"action":"${a}","outcome":"${o}"`);
  });
  it("die Prüfung findet ungültige Szenen-, Text- und Aktionsschlüssel", () => {
    const m = checkScene(
      anyScene({
        id: "Schlecht",
        kind: "talk",
        speaker: { kind: "stranger", id: "x" },
        entry: [{ when: { step: "r99" }, node: "a" }, { node: "weg" }],
        nodes: {
          a: {
            say: { neutral: "fehlt" },
            answers: [
              { id: "eins", text: "fehlt", to: "a", when: { fact: "geist", is: true } },
              { id: "eins", text: "fehlt", to: "b", act: { action: "r05_auftakt", outcome: "x" } },
            ],
          },
          b: { say: { neutral: "fehlt" }, answers: [] },
          c: { say: { neutral: "fehlt" }, answers: [] },
        },
      }),
      [ritter],
      () => false,
    ).join("\n");
    for (const teil of [
      "Kennung ungültig",
      "Knoten weg fehlt",
      "Knoten c unerreichbar",
      "Antwort doppelt",
      "Text fehlt fehlt",
      "Aufgabenaktion im Alltagsgespräch",
      "Aktion r05_auftakt/x unbekannt",
      "Schritt r99 unbekannt",
      "Fakt geist unbekannt",
    ])
      expect(m).toContain(teil);
  });
  it("ein Alltagsgespräch mit Aufgabenaktion ist schon im Typ unmöglich", () => {
    const basis = {
      id: "x",
      speaker: { kind: "stranger", id: "x" },
      entry: [{ node: "a" }],
    } as const;
    const act = { action: "r05_auftakt", outcome: "done" };
    const talk: TalkScene = {
      ...basis,
      kind: "talk",
      nodes: {
        // @ts-expect-error `act` gibt es nur in StoryScene
        a: { say: { neutral: "t" }, answers: [{ id: "a", text: "t", to: "end", act }] },
      },
    };
    const story: StoryScene<Record<never, never>> = {
      ...basis,
      kind: "story",
      story: "ritter",
      nodes: { a: { say: { neutral: "t" }, answers: [{ id: "a", text: "t", to: "end", act }] } },
    };
    expect([talk.kind, story.kind]).toEqual(["talk", "story"]);
  });
});

describe("Müller", () => {
  const start = (raw: RawContext) => view(open(sceneOf("mueller"), env(raw))!).text;
  it("wählt die erste bekanntermaßen wahre Variante, sonst neutral", () => {
    const flut = { flood_now: ready(true) },
      schlamm = { silt_visible: ready(true) },
      winter = { season: ready("winter") };
    expect(start({ ...flut, ...schlamm, ...winter })).toBe("mueller.start.flut");
    expect(start({ flood_now: ready(false), ...schlamm, ...winter })).toBe("mueller.start.schlamm");
    expect(start(winter)).toBe("mueller.start.winter");
    expect(start({ season: ready("summer") })).toBe("mueller.start");
  });
  it("fehlende, veraltete oder ungültige Daten: neutraler Text, keine Flutantwort", () => {
    for (const raw of [
      {},
      { flood_now: { state: "stale" }, season: { state: "loading" } },
      { flood_now: ready("ja"), silt_visible: ready(1), season: ready("eiszeit") },
    ] as RawContext[]) {
      const t = open(sceneOf("mueller"), env(raw))!;
      expect(view(t).text).toBe("mueller.start");
      expect(ids(t)).toEqual(["mass", "muehle", "gruss"]);
    }
  });
  it("die Flutantwort erscheint nur bei bekannter Flut; verborgene Antworten sind nicht wählbar", () => {
    const mit = open(sceneOf("mueller"), env({ flood_now: ready(true) }))!;
    const ohne = open(sceneOf("mueller"), env({ flood_now: ready(false) }))!;
    expect(ids(mit)).toEqual(["mass", "flut", "muehle", "gruss"]);
    expect(choose(ohne, "flut", newId)).toEqual({ kind: "ignored" });
    expect(choose(ohne, "gibtsnicht", newId)).toEqual({ kind: "ignored" });
  });
  it.each([
    ["mill", "mueller.k_muehle.wind"],
    ["watermill", "mueller.k_muehle.wasser"],
    ["millrow", "mueller.k_muehle"],
    [undefined, "mueller.k_muehle"],
  ])("Mühlenart %s → %s", (kind, text) => {
    const t = open(sceneOf("mueller"), env(kind ? { speaker_mill: ready(kind) } : {}))!;
    const c = choose(t, "muehle", newId);
    expect(c.kind === "talk" && view(c.talk).text).toBe(text);
  });
  it("alle Wege: vier bei Flut, drei sonst, keiner merkt etwas", () => {
    const flut = wege(sceneOf("mueller"), env({ flood_now: ready(true) }));
    expect(flut.map((w) => w.antworten.join(">"))).toEqual([
      "mass>gruss",
      "flut>gruss",
      "muehle>gruss",
      "gruss",
    ]);
    const sonst = wege(sceneOf("mueller"), env());
    expect(sonst.map((w) => w.antworten.join(">"))).toEqual([
      "mass>gruss",
      "muehle>gruss",
      "gruss",
    ]);
    for (const w of [...flut, ...sonst]) expect(w.merkt).toEqual([]);
    expect(netz).not.toHaveBeenCalled();
  });
  it("die Schlammtexte sagen nichts über Ertrag, Ernte oder Boden", () => {
    for (const c of Object.values(TEXTS))
      for (const [k, v] of Object.entries(c))
        if (k.startsWith("mueller.") && typeof v === "string")
          expect(v).not.toMatch(
            /ernte|ertrag|fruchtbar|acker|äcker|feld|harvest|yield|fertil|field|crop/i,
          );
  });
});

describe("Quacksalber", () => {
  it("alle Wege enden mit genau einer gemerkten Haltung", () => {
    const w = wege(sceneOf("quacksalber"), env());
    expect(w.map((x) => x.antworten.join(">"))).toEqual([
      "inhalt>drei>dulden",
      "inhalt>drei>fort",
      "inhalt>dulden",
      "inhalt>fort",
      "probe>dulden",
      "probe>fort",
      "dulden",
      "fort",
    ]);
    for (const x of w) {
      expect(x.merkt).toEqual([x.antworten.at(-1) === "dulden" ? "geduldet" : "fortgeschickt"]);
      expect(x.knoten.at(-1)).toBe(x.antworten.at(-1) === "dulden" ? "k_dulden" : "k_fort");
    }
    expect(netz).not.toHaveBeenCalled();
  });
  it("grüßt nach der gemerkten Haltung; Schließen ohne Wahl merkt nichts", () => {
    const port = inMemoryPort(),
      text = () => view(open(sceneOf("quacksalber"), env({}, port))!).text;
    expect(text()).toBe("quacksalber.start");
    choose(open(sceneOf("quacksalber"), env({}, port))!, "inhalt", newId);
    expect(text()).toBe("quacksalber.start");
    for (const [id, erwartet] of [
      ["fort", "fortgeschickt"],
      ["dulden", "geduldet"],
    ] as const) {
      const c = choose(open(sceneOf("quacksalber"), env({}, port))!, id, newId);
      if (c.kind !== "talk" || !c.remember) throw new Error("merkt nichts");
      writeMemory(port, WHO, c.remember);
      expect(text()).toBe(`quacksalber.start.${erwartet}`);
    }
  });
  it("unlesbare Erinnerung: neutraler Gruß", () => {
    const port: MemoryPort = {
      get: () => {
        throw new Error("gesperrt");
      },
      set: () => {},
    };
    expect(view(open(sceneOf("quacksalber"), env({}, port))!).text).toBe("quacksalber.start");
  });
});

/** Rittergeschichte mit Dienst und Speicher; zählt jede gesendete Anfrage. */
function ritt(step: string, facts: FactShape, more: Partial<StoryRow> = {}) {
  const uhr = { t: Date.UTC(2027, 0, 10, 12) };
  const service = storyService(
    [ritter],
    memoryStore({
      clock: { now: () => uhr.t, dayStart: () => Math.floor(uhr.t / 864e5) * 864e5 },
      villages: { dorf: "ich" },
      knights: ["dorf"],
      rows: {
        dorf: [
          {
            story: "ritter",
            version: 1,
            step,
            facts,
            events: [],
            rev: 0,
            applied: [],
            taskDay: null,
            done: false,
            ...more,
          },
        ],
      },
    }),
  );
  const gesendet: ActionRequest[] = [];
  const send = async (q: ActionRequest): Promise<StoryResult> => {
    gesendet.push(q);
    return service.act("ich", q);
  };
  const oeffnen = async (id: string) => {
    const r = await service.load("ich", "dorf", "ritter");
    return open(sceneOf(id), env({}, inMemoryPort(), r ? storyView(r) : noStory));
  };
  const who = { village: "dorf", version: 1 };
  /** Wählt eine Antwort; Aufgabenaktionen gehen an den Dienst. */
  const waehle = async (t: Talk, id: string): Promise<Talk> => {
    const c = choose(t, id, newId);
    if (c.kind === "talk") return c.talk;
    if (c.kind !== "act") throw new Error(c.kind);
    const s = await perform(c.talk, who, send);
    if (s.kind !== "talk") throw new Error(s.kind);
    return s.talk;
  };
  return { uhr, service, gesendet, send, oeffnen, waehle, who };
}

describe("Aufgabe 5", () => {
  it.each(["busse", "zeuge"])(
    "ganz durchgespielt mit %s: drei Anfragen, je Aktion eine",
    async (urteil) => {
      const r = ritt("r05_start", { radnagel: true });
      let t = (await r.oeffnen("aufgabe5"))!;
      const knoten = [t.node];
      expect(r.gesendet).toHaveLength(0);
      for (const id of ["anhoeren", "vorlegen", urteil, "weiter"])
        knoten.push((t = await r.waehle(t, id)).node);
      expect(knoten).toEqual(["k_klage", "k_rad", "k_urteil", "k_folge", "k_bote"]);
      expect(textDe(t)).toContain("mit der Büchse des Fürsten zum Bruch hinunter");
      expect(ids(t)).toEqual([]);
      expect(r.gesendet.map((q) => `${q.action}/${q.outcome}`)).toEqual([
        "r05_auftakt/done",
        "r05_vorlegen/done",
        `r05_urteilen/${urteil}`,
      ]);
      expect((await r.service.load("ich", "dorf", "ritter"))!.facts).toEqual({ kraemer: urteil });
      expect(netz).not.toHaveBeenCalled();
    },
  );
  it("die Folge richtet sich nach dem gespeicherten Fakt", async () => {
    for (const u of ["busse", "zeuge"]) {
      const r = ritt("r05_urteil", {});
      const t = await r.waehle((await r.oeffnen("aufgabe5"))!, u);
      expect(view(t).text).toBe(`a5.k_folge.${u}`);
    }
  });
  it.each([
    ["r05_start", "k_klage"],
    ["r05_nagel", "k_rad"],
    ["r05_urteil", "k_urteil"],
    ["r06_start", "k_bote"],
  ])("Wiedereinstieg bei %s in %s", async (step, node) => {
    expect((await ritt(step, { radnagel: true }).oeffnen("aufgabe5"))!.node).toBe(node);
  });
  it("öffnet nicht, solange der eigene Stand unbekannt ist oder ein anderer Schritt offen ist", async () => {
    expect(open(sceneOf("aufgabe5"), env())).toBeNull();
    expect(await ritt("r23_start", {}).oeffnen("aufgabe5")).toBeNull();
  });
  it("ohne Radnagel fehlt die Antwort", async () => {
    expect(ids((await ritt("r05_nagel", {}).oeffnen("aufgabe5"))!)).toEqual([]);
  });
  it("fehlende Originaldialoge erscheinen als Platzhalter, nur der Botensatz ist Text", () => {
    for (const [k, v] of Object.entries(TEXTS.de!))
      if (k.startsWith("a5.")) expect(typeof v === "string", k).toBe(k === "a5.k_bote");
    expect(render(pickText(TEXTS, "de", "a5.k_klage"))).toMatch(/^\[TEXT FEHLT: /);
  });
});

describe("Aufgabe 23 im Gespräch", () => {
  it.each([
    ["hinrich", "tideke", "abt"],
    ["abt", "tideke", "hinrich"],
    ["tideke", "hinrich", "abt"],
  ])("Besuche %s, %s, %s", async (...folge) => {
    const r = ritt("r23_start", {});
    expect(await r.oeffnen("a23_abt")).toBeNull();
    const t = await r.waehle((await r.oeffnen("a23_herold"))!, "annehmen");
    expect(t.node).toBe("k_unterwegs");
    for (const wer of folge) {
      const b = (await r.oeffnen(`a23_${wer}`))!;
      expect(b.node).toBe("k_bitte");
      expect((await r.waehle(b, "vorlegen")).node).toBe("k_danach");
      expect((await r.oeffnen(`a23_${wer}`))!.node).toBe("k_danach");
    }
    expect((await r.service.load("ich", "dorf", "ritter"))!.step).toBe("r24_start");
    expect(r.gesendet).toHaveLength(4);
  });
});

describe("Serverantworten im Gespräch", () => {
  const offen = async (r: ReturnType<typeof ritt>): Promise<PendingTalk> => {
    const c = choose((await r.oeffnen("aufgabe5"))!, "anhoeren", newId);
    if (c.kind !== "act") throw new Error(c.kind);
    return c.talk;
  };
  it("Doppelklick: Während eine Aktion läuft, ist jede weitere Wahl wirkungslos", async () => {
    const t = await offen(ritt("r05_start", { radnagel: true }));
    expect(choose(t, "anhoeren", newId)).toEqual({ kind: "ignored" });
  });
  it("verlorene Antwort: Wiederholung mit derselben Kennung führt weiter und verbucht einmal", async () => {
    const r = ritt("r05_start", { radnagel: true });
    const t = await offen(r);
    const weg = await perform(t, r.who, async (q) => {
      await r.send(q);
      throw new TypeError("Failed to fetch");
    });
    if (weg.kind !== "retry") throw new Error(weg.kind);
    expect(weg.notice).toBe("unreachable");
    const s = await perform(weg.talk, r.who, r.send);
    expect(s.kind === "talk" && s.talk.node).toBe("k_rad");
    expect(new Set(r.gesendet.map((q) => q.actionId)).size).toBe(1);
    expect((await r.service.load("ich", "dorf", "ritter"))!.rev).toBe(1);
  });
  it("stale: anderes Gerät war weiter, das Gespräch springt zum gelieferten Schritt", async () => {
    const r = ritt("r05_start", { radnagel: true });
    const t = await offen(r);
    let b = (await r.oeffnen("aufgabe5"))!;
    for (const id of ["anhoeren", "vorlegen"]) b = await r.waehle(b, id);
    const s = await perform(t, r.who, r.send);
    expect(s).toMatchObject({
      kind: "talk",
      notice: "stale",
      talk: { node: "k_urteil", pending: null },
    });
  });
  it("already nach weiteren Aktionen: Einstieg beim gelieferten Schritt statt beim alten Ziel", async () => {
    const r = ritt("r05_start", { radnagel: true });
    const t = await offen(r);
    const erst = await perform(t, r.who, r.send);
    if (erst.kind !== "talk") throw new Error(erst.kind);
    await r.waehle(erst.talk, "vorlegen");
    const s = await perform(t, r.who, r.send);
    expect(s).toMatchObject({ kind: "talk", talk: { node: "k_urteil" } });
  });
  it("wait: bleibt am Knoten, mit Hinweis, und lässt sich am nächsten Kartentag wiederholen", async () => {
    const r = ritt("r05_start", { radnagel: true }, { taskDay: Date.UTC(2027, 0, 10) });
    const s = await perform(await offen(r), r.who, r.send);
    expect(s).toMatchObject({
      kind: "talk",
      notice: "wait",
      talk: { node: "k_klage", pending: null },
    });
    r.uhr.t += 864e5;
    expect((await r.waehle((s as { talk: Talk }).talk, "anhoeren")).node).toBe("k_rad");
  });
  it.each(["denied", "reload"] as const)("%s: bleibt am Knoten und ändert nichts", async (code) => {
    const t = await offen(ritt("r05_start", { radnagel: true }));
    const s = settle(t, { code, row: null });
    expect(s).toEqual({ kind: "talk", notice: code, talk: { ...t, pending: null } });
  });
  it("Anfragen enthalten nur die sieben erlaubten Felder", async () => {
    const r = ritt("r05_start", { radnagel: true });
    await perform(await offen(r), r.who, r.send);
    expect(Object.keys(r.gesendet[0]!).sort()).toEqual([
      "action",
      "actionId",
      "outcome",
      "rev",
      "story",
      "version",
      "village",
    ]);
  });
});

describe("Texte", () => {
  it("Englisch hat dieselben Schlüssel, und dieselben Texte fehlen", () => {
    const art = (c: object) => Object.entries(c).map(([k, v]) => `${k}:${typeof v}`);
    expect(art(TEXTS.en!)).toEqual(art(TEXTS.de!));
  });
  it("Rückfall: eigene Sprache, neutraler Text, dann Englisch, nie Deutsch", () => {
    const cats: Catalogs = {
      de: { "k.x": "de x", k: "de", nur_de: "de" },
      en: { "k.x": "en x", k: "en" },
      fr: { k: "fr" },
    };
    expect(pickText(cats, "fr", "k.x", "k")).toEqual({ kind: "text", text: "fr", lang: "fr" });
    expect(pickText(cats, "es", "k.x", "k")).toEqual({ kind: "text", text: "en x", lang: "en" });
    expect(pickText(cats, "es", "nur_de")).toEqual({ kind: "missing", note: "nur_de" });
  });
  it("keine Sprache blendet eine Szene aus oder zeigt Deutsch", () => {
    for (const l of LANGS)
      for (const s of SCENES)
        for (const n of Object.values(s.nodes)) {
          const x = pickText(TEXTS, l, n.say.neutral);
          if (x.kind === "text") expect(x.lang).toBe(l === "de" ? "de" : "en");
        }
  });
});
