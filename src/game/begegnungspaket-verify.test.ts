// Begegnungspaket: the trusted server's own refusal (encounter-verify.ts) before anything is booked — six running boons
// close every answer with a growth boon, the shared pause closes both resource answers; refusals stay open. The open
// encounter itself is given here (its draw is tested elsewhere); everything else is the real rule code.
import { describe, expect, it, vi } from "vitest";

const open = vi.hoisted(() => ({ event: "merchant" as string }));
vi.mock("./commons", async (orig) => ({ ...(await orig<typeof import("./commons")>()), pendingAll: () => open.event }));
vi.mock("./rank", async (orig) => ({ ...(await orig<typeof import("./rank")>()), townRank: () => 5 }));

import { verifyEncounterChoice } from "./encounter-verify";
import { ENCOUNTER_PACK_SINCE, choiceOf, type Decision } from "./encounters";
import type { Seed } from "./world";

const H = 3.6e6, DAY = 24 * H, T = ENCOUNTER_PACK_SINCE + 20 * DAY;   // far enough behind the instant that a deal 13 days back is a deal of the pack
const d = (event: string, choice: string, at: number, cost = choiceOf(event, choice)!.cost): Decision => ({ event, choice, at, cost });
const six = (t: number) => [d("journeyman", "settle", t - 5 * H), d("widow", "shelter", t - 4 * H), d("surveyor", "map", t - 3 * H), d("orphan", "adopt", t - 2 * H), d("lichtstube", "reigen", t - H), d("gast", "frei", t - H / 2)];
const seed = (decisions: Decision[], realm: string | null = "europe"): Seed => ({ id: "v", name: "V", owner: "o", x: 500, y: 500, hue: 0, realm, created_at: new Date(T - 200 * DAY).toISOString(), decisions }) as Seed;
const ask = (s: Seed, event: string, choice: string, now = T) => { open.event = event; return verifyEncounterChoice(s, [s], now, event, choice); };

describe("Begegnungspaket: Ablehnung durch den Server", () => {
  it("sechs laufende Boni: jede Antwort mit Wachstumsbonus ist gesperrt – bezahlt, kostenlos, mit Geldzahlung, alt und neu", () => {
    const s = seed(six(T));
    for (const [e, c] of [["journeyman", "host"], ["journeyman", "settle"], ["ruin", "shrine"], ["widow", "shelter"], ["monk", "copy"], ["wedding", "feast"], ["surveyor", "map"], ["orphan", "adopt"],
      ["lichtstube", "reigen"], ["stoerer", "dulden"], ["gast", "frei"], ["merchant", "inn"], ["fair", "visit"], ["harvest", "feast"]] as const)
      expect(ask(s, e, c), `${e}:${c}`).toBe("full");
  });
  it("sechs laufende Boni: Ablehnungen, erzählerische Antworten und Rohstoffgeschäfte bleiben offen", () => {
    const s = seed(six(T));
    for (const [e, c] of [["journeyman", "pass"], ["merchant", "pass"], ["fair", "stay"], ["harvest", "store"], ["lichtstube", "andacht"], ["stoerer", "zunft"], ["gast", "streng"], ["healer", "invite"], ["storm", "together"],
      ["merchant", "market"], ["fair", "stall"]] as const)
      expect(ask(s, e, c), `${e}:${c}`).toBeNull();
  });
  it("fünf laufende Boni sperren nichts; vor dem Stichtag sperren auch sechs nichts; ein Dorf ohne Karte nie", () => {
    expect(ask(seed(six(T).slice(0, 5)), "journeyman", "host")).toBeNull();
    const before = ENCOUNTER_PACK_SINCE - DAY;
    expect(ask(seed(six(before)), "journeyman", "host", before)).toBeNull();
    expect(ask(seed(six(before)), "gast", "frei", before)).toBeNull();
    expect(ask(seed(six(T), null), "journeyman", "host")).toBeNull();
  });
  it("gemeinsame Pause: nach einem bezahlten Geschäft sind Markt und Stand 14 Tage gesperrt, die Wachstumsantworten nicht", () => {
    for (const first of [d("merchant", "market", T - 3 * DAY, 60), d("fair", "stall", T - 13 * DAY, 50)]) {
      const s = seed([first]);
      expect(ask(s, "merchant", "market")).toBe("pause");
      expect(ask(s, "fair", "stall")).toBe("pause");
      expect(ask(s, "merchant", "inn")).toBeNull();
      expect(ask(s, "fair", "visit")).toBeNull();
      expect(ask(s, "merchant", "pass")).toBeNull();
    }
    expect(ask(seed([d("merchant", "market", T - 14 * DAY, 60)]), "fair", "stall")).toBeNull();   // the pause is over
  });
  it("Altbestand: bezahlte Markt- und Standantworten aus der Zeit vor dem Paketstart lösen keine Pause aus und zählen nicht zur Obergrenze", () => {
    const now = ENCOUNTER_PACK_SINCE + 2 * DAY, before = ENCOUNTER_PACK_SINCE - 1;
    const s = seed([d("merchant", "market", before, 60), d("fair", "stall", before - DAY, 500), d("merchant", "inn", before, 400), d("fair", "visit", before, 20), d("harvest", "feast", before, 250),
      d("merchant", "inn", before - H, 15), d("fair", "visit", before - H, 300), d("harvest", "feast", before - H, 20)]);
    expect(ask(s, "merchant", "market", now)).toBeNull();
    expect(ask(s, "fair", "stall", now)).toBeNull();
    expect(ask(s, "merchant", "inn", now)).toBeNull();
    expect(ask(s, "journeyman", "host", now)).toBeNull();
    // the same deal given at the instant closes both
    const p = seed([d("merchant", "market", ENCOUNTER_PACK_SINCE, 60)]);
    expect(ask(p, "fair", "stall", now)).toBe("pause");
  });
  it("nur ein bezahltes Geschäft löst die Pause aus: Ablehnung, Wachstumsantwort und frühere kostenlose Antworten nicht", () => {
    const s = seed([d("merchant", "pass", T - DAY), d("merchant", "inn", T - 2 * DAY, 15), d("fair", "visit", T - 2 * DAY, 20), d("fair", "stay", T - DAY), d("merchant", "market", T - 5 * DAY, 0), d("fair", "stall", T - 6 * DAY, 0)]);
    expect(ask(s, "merchant", "market")).toBeNull();
    expect(ask(s, "fair", "stall")).toBeNull();
  });
  it("eine unbekannte Antwort bleibt 'fail', eine nicht offene Begegnung 'stale' – wie bisher", () => {
    const s = seed(six(T));
    expect(ask(s, "merchant", "nonsense")).toBe("fail");
    open.event = "fair";
    expect(verifyEncounterChoice(s, [s], T, "merchant", "inn")).toBe("stale");
  });
});
