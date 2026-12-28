/**
 * Rittergeschichte Ende zu Ende: gespielt wird nur, was der Spieler sieht (Regie → Szene → Antwort), über Dienst und
 * Speicher. Datenbank, Rechte und Gleichzeitigkeit prüft src/lib/story.pg.test.ts.
 */
import { describe, expect, it } from "vitest";
import { storyView, type Env } from "./condition";
import { MEASURERS, snapshot } from "./context";
import { inMemoryPort, readMemory } from "./memory";
import { memoryStore } from "./memory-store";
import { ORTE } from "./orte";
import { cast, mustWait, type Auftritt } from "./regie";
import { RITTER } from "./regeln/ritter";
import { anyRule } from "./rules";
import { storyService } from "./service";
import type { StoryRow } from "./store";
import { RITTER_SZENEN } from "./szenen/ritter";
import { choose, open, perform, view, type Talk } from "./talk";
import { RITTER_TEXTE } from "./texte/ritter";
import { checkRule, checkScene, explore } from "./validate";

const R = anyRule(RITTER);
const de = RITTER_TEXTE.de! as Record<string, string>;
const en = RITTER_TEXTE.en! as Record<string, string>;
const DAY = 864e5;

describe("Regeln", () => {
  it("24 Aufgaben mit je einem Auftakt, 74 Aktionen, 23 Entscheidungen, 11 Gegenstände, 7 Chronikeinträge", () => {
    expect(checkRule(R)).toEqual([]);
    const steps = Object.values(R.steps);
    expect(new Set(steps.map((s) => s.task)).size).toBe(24);
    expect(steps.flatMap((s) => Object.keys(s.actions))).toHaveLength(74);
    const art = (k: string) => Object.values(R.facts).filter((f) => f.kind === k).length;
    expect([art("choice"), art("item")]).toEqual([23, 11]);
    const events = steps.flatMap((s) => [
      s.complete?.event,
      ...Object.values(s.actions).flatMap((a) => Object.values(a.outcomes).map((o) => o.event)),
    ]);
    expect(new Set(events.filter(Boolean)).size).toBe(7);
  });
  it("jeder Weg erreicht das Ende, jeder Ausgang kommt vor, nichts bleibt stecken", () => {
    const e = explore(R, R.first, {});
    expect(e.stuck).toEqual([]);
    expect(new Set(e.ends.map((x) => x.step))).toEqual(new Set(["end"]));
    for (const s of Object.values(R.steps))
      for (const [a, x] of Object.entries(s.actions))
        for (const o of Object.keys(x.outcomes)) expect(e.outcomes).toContain(`${a}/${o}`);
  });
});

describe("Szenen und Texte", () => {
  it("jede Szene ist gültig, hat einen Ort und in beiden Sprachen jeden Text", () => {
    for (const c of [de, en])
      expect(RITTER_SZENEN.flatMap((s) => checkScene(s, [R], (k) => !!c[k]))).toEqual([]);
    for (const s of RITTER_SZENEN) expect(ORTE as readonly string[], s.id).toContain(s.place);
    expect(new Set(RITTER_SZENEN.map((s) => s.id)).size).toBe(RITTER_SZENEN.length);
  });
  it("Tagebuch, Namen und Chronik sind vollständig", () => {
    const braucht = [
      ...[...Object.keys(R.steps), "end"].map((k) => `ziel.${k}`),
      ...new Set(Object.values(R.steps).map((s) => `titel.${s.task}`)),
      ...ORTE.map((o) => `ort.${o}`),
      ...Object.entries(R.facts).flatMap(([k, f]) => (f.kind === "item" ? [`ding.${k}`] : [])),
      ...RITTER_SZENEN.flatMap((s) => [
        "id" in s.speaker ? s.speaker.id : "",
        s.standIn?.id,
        ...Object.values(s.nodes).map((n) => n.who),
      ]).flatMap((f) => (f ? [`figur.${f}`] : [])),
    ];
    for (const c of [de, en]) for (const k of braucht) expect(typeof c[k], k).toBe("string");
  });
  it("beide Sprachen haben dieselben Schlüssel, Absätze und bekannte Platzhalter", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(de).sort());
    for (const k of Object.keys(de)) {
      expect(en[k]!.split("\n").length, k).toBe(de[k]!.split("\n").length);
      for (const c of [de, en])
        for (const p of c[k]!.match(/\{\w*\}/g) ?? [])
          expect(["{herr}", "{name}", "{dorf}", "{schulze}"], k).toContain(p);
      // die Anrede steht immer hinter einem Komma, damit sie ohne Geschlecht entfallen kann
      for (const c of [de, en]) expect(c[k]!.replaceAll(", {herr}", ""), k).not.toContain("{herr}");
    }
  });
  it("kein Text nennt eine Karte, verspricht Lohn oder benutzt verworfene Wörter", () => {
    for (const [k, v] of [...Object.entries(de), ...Object.entries(en)])
      expect(v, k).not.toMatch(
        /Depesche|Bauermeister|Messkette|Furtgeld|Vorwerk|Prälatenkrieg|Amerika|America|Europa\b|Asien|Lüneburg|Belohnung|\bMark verdien/,
      );
  });
});

/** Ein Spiel mit stellbarer Uhr und Kartenstunde. */
function spiel(stunde = 10, pruefer: string = "elder") {
  const uhr = { t: Date.UTC(2027, 0, 10, 12) };
  const service = storyService(
    [R],
    memoryStore({
      clock: { now: () => uhr.t, dayStart: () => Math.floor(uhr.t / DAY) * DAY },
      villages: { dorf: "ich" },
      knights: ["dorf"],
    }),
  );
  let n = 0;
  let seen: ReadonlySet<string> = new Set();
  const stand = () => service.load("ich", "dorf", "ritter");
  const env = (r: StoryRow | null): Env => ({
    context: snapshot({
      knight: { state: "ready", value: true },
      hour: { state: "ready", value: stunde },
      measurer: { state: "ready", value: pruefer },
    }),
    memory: readMemory(inMemoryPort(), { account: "ich", village: "dorf" }),
    story: storyView({ step: r?.step ?? R.first, rev: r?.rev ?? 0, facts: r?.facts ?? {} }),
    seen,
  });
  const regie = async () => {
    const r = await stand();
    return cast(R, RITTER_SZENEN, env(r), mustWait(R, r, Math.floor(uhr.t / DAY) * DAY));
  };
  const antworte = async (t: Talk, id: string): Promise<Talk | null> => {
    const c = choose(t, id, () => `id${++n}`);
    if (c.kind === "end") return null;
    if (c.kind === "talk") return ((seen = c.talk.env.seen!), c.talk);
    if (c.kind !== "act") throw new Error(`${t.scene.id}.${t.node}.${id}: ${c.kind}`);
    const s = await perform(c.talk, { village: "dorf", version: 1 }, (q) => service.act("ich", q));
    if (s.kind !== "talk" || s.notice)
      throw new Error(`${t.scene.id}.${t.node}.${id}: ${JSON.stringify(s).slice(0, 200)}`);
    return ((seen = s.talk.env.seen!), s.talk);
  };
  const oeffne = async (a: Auftritt): Promise<Talk> => {
    const t = open(a.scene, env(await stand()))!;
    seen = t.env.seen!;
    return t;
  };
  return { uhr, stand, oeffne, regie, antworte, vergiss: () => void (seen = new Set()) };
}
/** Kleiner fester Zufall, damit jeder Lauf wiederholbar ist. */
const wuerfel = (n: number) => {
  let x = (n * 2654435761) >>> 0 || 1;
  return (k: number) => ((x ^= x << 13), (x ^= x >>> 17), (x ^= x << 5), (x >>>= 0), x % k);
};

describe("Durchspielen", () => {
  it("300 zufällige Spieler erreichen allein über sichtbare Figuren und Antworten das Ende", async () => {
    const texte = new Set<string>();
    const antworten = new Set<string>();
    const orte = new Set<string>();
    /** Jede Figur steht höchstens einmal da, und die Geschichte geht an genau einem Ort weiter (Aufgabe 23: an dreien). */
    const pruefe = (da: readonly Auftritt[], r: StoryRow | null) => {
      const wer = da.map((a) => (a.figure === "umgebung" ? a.place : a.figure));
      expect(new Set(wer).size).toBe(wer.length);
      const ziele = da.filter((a) => a.important);
      for (const z of ziele) orte.add(z.place);
      const fehlt = ["marke_hinrich", "marke_tideke", "abt_willigt"].filter((k) => !r?.facts[k]);
      const soll = r?.step === "r23_marken" ? fehlt.length : ziele.length ? 1 : 0;
      expect(ziele.length, `${r?.step}: ${ziele.map((z) => z.scene.id)}`).toBe(soll);
    };
    for (let lauf = 1; lauf <= 300; lauf++) {
      const w = wuerfel(lauf);
      const s = spiel([10, 20, 2][lauf % 3], MEASURERS[lauf % 3]);
      let zuege = 0;
      while (!(await s.stand())?.done) {
        expect(++zuege, `Lauf ${lauf} hängt bei ${(await s.stand())?.step}`).toBeLessThan(3000);
        const da = await s.regie();
        pruefe(da, await s.stand());
        if (!da.some((a) => a.important)) {
          // nur eine wartende Aufgabe lässt den Spieler ohne Ziel; am nächsten Kartentag geht es weiter
          expect(mustWait(R, await s.stand(), Math.floor(s.uhr.t / DAY) * DAY)).toBe(true);
          s.uhr.t += DAY;
          continue;
        }
        // meist zum Ziel, manchmal erst zu jemand anderem; manchmal lädt der Spieler die Seite neu
        const ziel = w(4) ? da.filter((a) => a.important) : da;
        if (!w(12)) s.vergiss();
        const wahl = ziel[w(ziel.length)]!;
        let t: Talk | null = await s.oeffne(wahl);
        for (let i = 0; t && i < 60; i++) {
          const v = view(t);
          for (const k of [v.text, ...v.plus]) texte.add(k);
          if (!v.answers.length || !w(25)) break;
          const a = v.answers[w(v.answers.length)]!;
          antworten.add(a.text);
          t = await s.antworte(t, a.id);
        }
      }
      const r = (await s.stand())!;
      // danach geht nichts mehr weiter, aber die Leute reden noch
      const nachher = await s.regie();
      expect(nachher.length).toBeGreaterThan(8);
      expect(nachher.some((a) => a.important)).toBe(false);
      for (const a of nachher) texte.add(view(await s.oeffne(a)).text);
      expect(r.events.map((e) => e.key)).toEqual([
        "brief_des_fuersten",
        "grenzbrief_gefunden",
        "furt_bestimmt",
        "spruch_des_fuersten",
        "friede_an_der_furt",
        "mark_willigt_ein",
        "recht_zum_rittersitz",
      ]);
      const dinge = Object.keys(r.facts)
        .filter((k) => R.facts[k]!.kind === "item")
        .sort();
      expect(dinge).toEqual(
        r.facts["rute_hut"] === "ritter"
          ? ["baubrief", "geleitbrief", "turmrute"]
          : ["baubrief", "geleitbrief"],
      );
      expect(Object.keys(r.facts).filter((k) => R.facts[k]!.kind === "choice")).toHaveLength(23);
      expect(JSON.stringify(r.facts).length).toBeLessThan(8192);
    }
    // jeder Ort aus Fassung 2 wird gebraucht; Feuerstelle und Gleise liegen am Weg
    expect(ORTE.filter((o) => !orte.has(o))).toEqual(["feuerstelle", "gleise"]);
    // jede Antwort ist erreichbar, und fast jeder Text wurde gelesen; ungelesen dürfen nur neutrale Rückfälle bleiben
    const alleAntworten = RITTER_SZENEN.flatMap((x) =>
      Object.values(x.nodes).flatMap((k) => k.answers.map((a) => a.text)),
    );
    expect(alleAntworten.filter((k) => !antworten.has(k))).toEqual([]);
    const varianten = RITTER_SZENEN.flatMap((x) =>
      Object.values(x.nodes).flatMap((k) =>
        [...(k.say.variants ?? []), ...(k.say.plus ?? [])].map((v) => v.text),
      ),
    );
    expect(varianten.filter((k) => !texte.has(k))).toEqual([]);
  }, 120_000);
});
