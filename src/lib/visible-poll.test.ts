// M1 (Hintergrund-Polling): die eine Stelle, die über „jetzt abfragen oder warten“ entscheidet (visible-poll.ts).
// Reine Logik mit eigener Uhr und eigenen Timern – ohne React, ohne Browser. Die Nummern T1–T11 folgen dem Testplan
// des Konzepts (docs/hintergrund-polling-m1.md).
import { describe, expect, it } from "vitest";
import { VisiblePoll, sameKey, type PollReason } from "./visible-poll";

const MIN = 60_000,
  H = 3_600_000;

/** A clock and timers of our own. `pass` lets time run and fires what is due; `sleep` jumps the clock without firing
 *  anything (the computer slept) — the overdue timers then fire once with the next `pass`. */
function world() {
  let t = Date.parse("2026-12-10T10:00:00Z");
  let serial = 0;
  const timers = new Map<number, { at: number; run: () => void }>();
  const fireDue = () => {
    for (;;) {
      const due = [...timers.entries()]
        .filter(([, v]) => v.at <= t)
        .sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
      if (!due) return;
      timers.delete(due[0]);
      due[1].run();
    }
  };
  return {
    now: () => t,
    setTimer: (run: () => void, ms: number) => {
      const id = ++serial;
      timers.set(id, { at: t + Math.max(0, ms), run });
      return id;
    },
    clearTimer: (h: unknown) => {
      timers.delete(h as number);
    },
    /** Time runs: every timer fires at its own instant, in order. */
    pass: (ms: number) => {
      const end = t + ms;
      for (;;) {
        const next = [...timers.values()].filter((v) => v.at <= end).sort((a, b) => a.at - b.at)[0];
        if (!next) break;
        t = Math.max(t, next.at);
        fireDue();
      }
      t = end;
    },
    sleep: (ms: number) => {
      t += ms;
    },
    pending: () => timers.size,
  };
}

function setup(every: number | null = MIN) {
  const w = world();
  const runs: { reason: PollReason; at: number; key: readonly unknown[] }[] = [];
  const state = { enabled: true, visible: true, key: ["village", "sig-1"] as readonly unknown[] };
  const poll = new VisiblePoll({
    every,
    onDue: (reason) => runs.push({ reason, at: w.now(), key: state.key }),
    now: w.now,
    setTimer: w.setTimer,
    clearTimer: w.clearTimer,
  });
  const apply = () => poll.set({ ...state });
  return {
    w,
    runs,
    poll,
    state,
    apply,
    start: () => apply(),
    hide: () => {
      state.visible = false;
      apply();
    },
    show: () => {
      state.visible = true;
      apply();
    },
    key: (...k: unknown[]) => {
      state.key = k;
      apply();
    },
    enable: (on: boolean) => {
      state.enabled = on;
      apply();
    },
    reasons: () => runs.map((r) => r.reason),
  };
}

describe("sameKey", () => {
  it("vergleicht Eintrag für Eintrag mit Object.is", () => {
    const o = {};
    expect(sameKey([1, "a", o, null], [1, "a", o, null])).toBe(true);
    expect(sameKey([1, "a", {}], [1, "a", {}])).toBe(false);
    expect(sameKey([1], [1, 2])).toBe(false);
    expect(sameKey([NaN], [NaN])).toBe(true);
    expect(sameKey([], [])).toBe(true);
  });
});

describe("T1 sichtbarer Tab: der Takt ist derselbe wie vor M1", () => {
  it("beim Start sofort ein Lauf, danach genau einer je Minute – zehn Minuten ergeben elf Läufe", () => {
    const s = setup();
    s.start();
    expect(s.reasons()).toEqual(["change"]);
    s.w.pass(10 * MIN);
    expect(s.runs).toHaveLength(11);
    expect(
      s
        .reasons()
        .slice(1)
        .every((r) => r === "time"),
    ).toBe(true);
    // exactly a minute apart
    for (let i = 1; i < s.runs.length; i++) expect(s.runs[i]!.at - s.runs[i - 1]!.at).toBe(MIN);
    expect(s.poll.timers).toBe(1);
    expect(s.w.pending()).toBe(1);
  });

  it("eine geänderte Abhängigkeit liest sofort und zählt die Minute neu – wie der frühere Effekt", () => {
    const s = setup();
    s.start();
    s.w.pass(40_000);
    s.key("village", "sig-2");
    expect(s.reasons()).toEqual(["change", "change"]);
    s.w.pass(59_999);
    expect(s.runs).toHaveLength(2);
    s.w.pass(1);
    expect(s.reasons()).toEqual(["change", "change", "time"]);
    expect(s.w.pending()).toBe(1);
  });

  it("ein erneutes Rendern mit gleichem Schlüssel startet nichts und verschiebt den Takt nicht", () => {
    const s = setup();
    s.start();
    for (let i = 0; i < 50; i++) {
      s.w.pass(1000);
      s.apply();
    }
    expect(s.runs).toHaveLength(1);
    s.w.pass(10_000);
    expect(s.runs).toHaveLength(2);
    expect(s.runs[1]!.at - s.runs[0]!.at).toBe(MIN);
    expect(s.w.pending()).toBe(1);
  });
});

describe("T2/T3 verborgener Tab: kein Timer, kein Aufruf", () => {
  it("T2 beim Verbergen wird der Timer gelöscht und nichts aufgerufen", () => {
    const s = setup();
    s.start();
    s.w.pass(20_000);
    s.hide();
    expect(s.runs).toHaveLength(1);
    expect(s.poll.timers).toBe(0);
    expect(s.w.pending()).toBe(0);
  });

  it("T3 dreißig Minuten und acht Stunden verborgen: kein einziger Lauf, auch nicht bei geänderten Abhängigkeiten", () => {
    const s = setup();
    s.start();
    s.hide();
    s.w.pass(30 * MIN);
    for (let i = 0; i < 25; i++) {
      s.key("village", `sig-hidden-${i}`);
      s.w.pass(MIN);
    }
    s.w.pass(8 * H);
    expect(s.runs).toHaveLength(1);
    expect(s.w.pending()).toBe(0);
  });

  it("Entscheidung 4: eine im Hintergrund geöffnete Seite liest erst beim ersten Sichtbarwerden", () => {
    const s = setup();
    s.state.visible = false;
    s.start();
    s.w.pass(2 * H);
    expect(s.runs).toHaveLength(0);
    expect(s.w.pending()).toBe(0);
    s.show();
    expect(s.reasons()).toEqual(["change"]);
    s.w.pass(MIN);
    expect(s.reasons()).toEqual(["change", "time"]);
  });
});

describe("T4 Rückkehr nach kurzer Abwesenheit", () => {
  it("unter 60 s ohne Änderung: kein sofortiger Lauf, der nächste genau zur vollen Minute seit dem letzten", () => {
    const s = setup();
    s.start();
    s.w.pass(20_000);
    s.hide();
    s.w.pass(25_000);
    s.show();
    expect(s.runs).toHaveLength(1);
    expect(s.w.pending()).toBe(1);
    s.w.pass(14_999);
    expect(s.runs).toHaveLength(1);
    s.w.pass(1);
    expect(s.reasons()).toEqual(["change", "time"]);
    expect(s.runs[1]!.at - s.runs[0]!.at).toBe(MIN);
  });

  it("sechs Tabwechsel in einer Minute: höchstens ein Zeittakt, nie zwei Timer", () => {
    const s = setup();
    s.start();
    for (let i = 0; i < 6; i++) {
      s.w.pass(5_000);
      s.hide();
      expect(s.w.pending()).toBe(0);
      s.w.pass(5_000);
      s.show();
      expect(s.w.pending()).toBeLessThanOrEqual(1);
    }
    // sixty seconds have passed: the tick fell due exactly at the last return
    expect(s.reasons()).toEqual(["change", "time"]);
    expect(s.runs[1]!.at - s.runs[0]!.at).toBe(MIN);
  });

  it("unter 60 s, aber mit geänderter eigener Zeile: genau ein sofortiger Lauf", () => {
    const s = setup();
    s.start();
    s.w.pass(10_000);
    s.hide();
    s.key("village", "sig-2");
    s.w.pass(10_000);
    expect(s.runs).toHaveLength(1);
    s.show();
    expect(s.reasons()).toEqual(["change", "change"]);
    s.w.pass(MIN - 1);
    expect(s.runs).toHaveLength(2);
    s.w.pass(1);
    expect(s.runs).toHaveLength(3);
  });
});

describe("T5 Rückkehr nach langer Abwesenheit", () => {
  for (const [name, away] of [
    ["30 Minuten", 30 * MIN],
    ["8 Stunden", 8 * H],
    ["3 Tage", 72 * H],
    ["10 Tage", 240 * H],
  ] as const)
    it(`${name}: genau ein Lauf sofort, danach wieder einer je Minute`, () => {
      const s = setup();
      s.start();
      s.w.pass(3 * MIN);
      const before = s.runs.length;
      s.hide();
      s.w.pass(away);
      expect(s.runs).toHaveLength(before);
      s.show();
      expect(s.runs).toHaveLength(before + 1);
      expect(s.runs.at(-1)!.reason).toBe("time");
      s.w.pass(5 * MIN);
      expect(s.runs).toHaveLength(before + 6);
    });
});

describe("T6 Ruhezustand und Aufwachen", () => {
  it("a) der Browser meldet vorher „verborgen“: ein Lauf bei der Rückkehr", () => {
    const s = setup();
    s.start();
    s.hide();
    s.w.sleep(8 * H);
    s.w.pass(0);
    expect(s.runs).toHaveLength(1);
    s.show();
    expect(s.runs).toHaveLength(2);
  });

  it("b) der Tab bleibt sichtbar, die Uhr springt acht Stunden: der überfällige Timer feuert einmal – ein Lauf, nicht 480", () => {
    const s = setup();
    s.start();
    s.w.pass(20_000);
    s.w.sleep(8 * H);
    s.w.pass(0);
    expect(s.runs).toHaveLength(2);
    expect(s.w.pending()).toBe(1);
    s.w.pass(MIN);
    expect(s.runs).toHaveLength(3);
  });

  it("b) mit zusätzlichem Sichtbarkeitswechsel beim Aufwachen: trotzdem nur ein Lauf", () => {
    const s = setup();
    s.start();
    s.w.sleep(8 * H);
    // the lid opens: the browser reports hidden and visible in one breath, then the overdue timer would fire
    s.hide();
    s.show();
    s.w.pass(0);
    expect(s.runs).toHaveLength(2);
  });
});

describe("T7 gleichzeitige Ereignisse", () => {
  it("mehrere Meldungen desselben Augenblicks (sichtbar, pageshow, focus → set mit demselben Zustand) ergeben einen Lauf", () => {
    const s = setup();
    s.start();
    s.hide();
    s.w.pass(5 * MIN);
    s.show();
    s.apply(); // pageshow
    s.apply(); // focus
    s.apply(); // a re-render after the realtime rejoin
    expect(s.runs).toHaveLength(2);
    expect(s.w.pending()).toBe(1);
  });
});

describe("T8 mehrere Tabs desselben Spielers", () => {
  it("A sichtbar, B verborgen: nur A liest; nach dem Wechsel holt B mit einem Lauf nach und A verstummt", () => {
    const a = setup(),
      b = setup();
    // one shared clock for both tabs
    const tick = (ms: number) => {
      a.w.pass(ms);
      b.w.pass(ms);
    };
    a.start();
    b.state.visible = false;
    b.start();
    tick(10 * MIN);
    expect(a.runs).toHaveLength(11);
    expect(b.runs).toHaveLength(0);
    // the player switches tabs
    a.hide();
    b.show();
    expect(b.runs).toHaveLength(1);
    tick(10 * MIN);
    expect(a.runs).toHaveLength(11);
    expect(b.runs).toHaveLength(11);
  });

  it("zwei gleichzeitig sichtbare Fenster lesen beide – dokumentiertes Verhalten, keine Abstimmung zwischen Tabs", () => {
    const a = setup(),
      b = setup();
    a.start();
    b.start();
    a.w.pass(5 * MIN);
    b.w.pass(5 * MIN);
    expect(a.runs).toHaveLength(6);
    expect(b.runs).toHaveLength(6);
  });
});

describe("T10 mehrere Änderungen während der Abwesenheit", () => {
  it("fünfundzwanzig Schlüsseländerungen im verborgenen Tab ergeben bei der Rückkehr einen Lauf", () => {
    const s = setup();
    s.start();
    s.hide();
    for (let i = 0; i < 25; i++) s.key("village", `sig-${i}`);
    s.show();
    expect(s.reasons()).toEqual(["change", "change"]);
  });

  it("eine Änderung, die im Verborgenen kam und wieder verschwand, zählt nicht: der Schlüssel ist wieder der des letzten Laufs", () => {
    const s = setup();
    s.start();
    s.w.pass(10_000);
    s.hide();
    s.key("village", "sig-2");
    s.key("village", "sig-1");
    s.show();
    expect(s.runs).toHaveLength(1);
  });
});

describe("ohne eigenes Dorf, ohne Zeittakt, Ende", () => {
  it("abgeschaltet: kein Timer, kein Lauf; wieder eingeschaltet liest sofort, auch mit demselben Schlüssel", () => {
    const s = setup();
    s.start();
    s.w.pass(10_000);
    s.enable(false);
    expect(s.w.pending()).toBe(0);
    s.w.pass(H);
    expect(s.runs).toHaveLength(1);
    s.enable(true);
    expect(s.reasons()).toEqual(["change", "change"]);
  });

  it("every: null liest nur bei Änderungen und stellt nie einen Timer", () => {
    const s = setup(null);
    s.start();
    expect(s.reasons()).toEqual(["change"]);
    expect(s.w.pending()).toBe(0);
    s.w.pass(24 * H);
    expect(s.runs).toHaveLength(1);
    s.hide();
    s.key("village", "sig-2");
    s.key("village", "sig-3");
    s.w.pass(H);
    expect(s.runs).toHaveLength(1);
    s.show();
    expect(s.reasons()).toEqual(["change", "change"]);
    expect(s.w.pending()).toBe(0);
    // back without a change: nothing
    s.hide();
    s.w.pass(H);
    s.show();
    expect(s.runs).toHaveLength(2);
  });

  it("dispose: kein Timer mehr, kein Lauf mehr, auch nicht durch ein spätes set", () => {
    const s = setup();
    s.start();
    s.poll.dispose();
    expect(s.w.pending()).toBe(0);
    s.w.pass(H);
    s.key("village", "sig-9");
    expect(s.runs).toHaveLength(1);
  });

  it("ein Aufruf, der wirft, lässt den sichtbaren Tab nicht ohne nächsten Takt", () => {
    const w = world();
    let n = 0;
    const poll = new VisiblePoll({
      every: MIN,
      onDue: () => {
        n++;
        throw new Error("boom");
      },
      now: w.now,
      setTimer: w.setTimer,
      clearTimer: w.clearTimer,
    });
    expect(() => poll.set({ enabled: true, visible: true, key: [1] })).toThrow("boom");
    expect(w.pending()).toBe(1);
    expect(() => w.pass(MIN)).toThrow("boom");
    expect(n).toBe(2);
    expect(w.pending()).toBe(1);
  });
});

describe("T11 Zufallsabläufe", () => {
  // a small deterministic generator, so a failing run can be repeated
  const rng = (seed: number) => () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  for (const every of [MIN, null] as const)
    it(`2000 Schritte aus Verbergen, Zeigen, Zeit, Schlüsseländerung, Uhrsprung, Ab- und Einschalten (every = ${every})`, () => {
      for (let run = 0; run < 20; run++) {
        const r = rng(1000 + run);
        const s = setup(every);
        let key = 0;
        const check = (step: string) => {
          expect(s.w.pending(), step).toBeLessThanOrEqual(1);
          expect(s.poll.timers, step).toBe(s.w.pending());
          const working = s.state.enabled && s.state.visible;
          if (!working) expect(s.w.pending(), step).toBe(0);
          if (working) {
            // whatever happened while nobody looked: the key of this moment has been read
            expect(sameKey(s.runs.at(-1)!.key, s.state.key), step).toBe(true);
            if (every !== null) {
              // never more than `every` without a run while the tab is visible, and the next tick is set
              expect(s.w.now() - s.runs.at(-1)!.at, step).toBeLessThanOrEqual(every);
              expect(s.w.pending(), step).toBe(1);
            }
          }
        };
        s.start();
        for (let i = 0; i < 100; i++) {
          const n = s.runs.length,
            x = r();
          let step: string;
          if (x < 0.2) {
            step = "hide";
            s.hide();
          } else if (x < 0.4) {
            step = "show";
            s.show();
          } else if (x < 0.6) {
            const ms = Math.floor(r() * 3 * MIN);
            step = `pass ${ms}`;
            s.w.pass(ms);
          } else if (x < 0.75) {
            step = "key";
            key++;
            s.key("village", key);
          } else if (x < 0.82) {
            step = "sleep";
            s.w.sleep(Math.floor(r() * 10 * H));
            s.w.pass(0);
          } else if (x < 0.88) {
            step = "disable";
            s.enable(false);
          } else if (x < 0.94) {
            step = "enable";
            s.enable(true);
          } else {
            step = "rerender";
            s.apply();
          }
          const working = s.state.enabled && s.state.visible;
          // a step that ends hidden or switched off has started nothing: no call ever leaves a hidden tab
          if (!working)
            expect(s.runs.length, `run ${run} step ${i} ${step}: run while hidden`).toBe(n);
          // a run is one call: a step never starts two at the same instant
          const fresh = s.runs.slice(n);
          for (let j = 1; j < fresh.length; j++)
            expect(fresh[j]!.at, `run ${run} step ${i} ${step}: two runs at once`).toBeGreaterThan(
              fresh[j - 1]!.at,
            );
          check(`run ${run} step ${i} ${step}`);
        }
        s.poll.dispose();
        expect(s.w.pending()).toBe(0);
      }
    });
});
