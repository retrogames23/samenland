// M3: when the loaded map is read again (T5–T10, T13, T14) — lib/map-refresh.ts.
// The refresher runs with a clock the test moves and a load the test answers; the last block puts it on the real
// LoadGate / refreshMap of game/realtime.ts, the way Game.tsx does.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FOCUS_RELOAD_MS,
  HIDDEN_RELOAD_MS,
  MapRefresher,
  RETRY_MS,
  WAKE_LATE_MS,
  WATCH_TICK_MS,
  wireWake,
  type MapRefreshReason,
} from "./map-refresh";
import { LoadGate, refreshMap, snapRows } from "@/game/realtime";

const MIN = 60_000;
/** A refresher with a hand-moved clock and loads the test answers one by one. */
function rig(o: { visible?: boolean; ready?: boolean } = {}) {
  const st = { t: 1_000_000, visible: o.visible ?? true, ready: o.ready ?? true, busy: false };
  const loads: {
    reason: MapRefreshReason;
    at: number;
    answer: (ok: boolean) => void;
    fail: () => void;
  }[] = [];
  const reasons: MapRefreshReason[] = [];
  const r = new MapRefresher({
    load: () =>
      new Promise<boolean>((res, rej) => {
        loads[loads.length - 1]!.answer = res;
        loads[loads.length - 1]!.fail = () => rej(new Error("network"));
      }),
    ready: () => st.ready,
    busy: () => st.busy,
    visible: () => st.visible,
    now: () => st.t,
    onLoad: (reason) => {
      reasons.push(reason);
      loads.push({ reason, at: st.t, answer: () => {}, fail: () => {} });
    },
  });
  const settle = async () => {
    for (let i = 0; i < 6; i++) await Promise.resolve();
  };
  return {
    r,
    st,
    loads,
    reasons,
    settle,
    pass: (ms: number) => {
      st.t += ms;
    },
    /** the newest load answers */
    answer: async (ok = true) => {
      loads[loads.length - 1]!.answer(ok);
      await settle();
    },
    /** a first good map load, as loadRealm reports it */
    loaded: () => {
      const s = r.begin();
      r.end(s, true);
    },
    hide: () => {
      st.visible = false;
      r.hidden();
    },
    show: () => {
      st.visible = true;
      r.shown();
    },
    /** n regular watch ticks */
    ticks: (n: number) => {
      for (let i = 0; i < n; i++) {
        st.t += WATCH_TICK_MS;
        r.tick();
      }
    },
  };
}

describe("MapRefresher: nach dem Hintergrund", () => {
  it("bis 30 s verborgen: keine Ladung; mehr als 30 s: genau eine", async () => {
    const g = rig();
    g.loaded();
    g.hide();
    g.pass(20_000);
    g.show();
    expect(g.loads).toHaveLength(0);
    g.hide();
    g.pass(HIDDEN_RELOAD_MS);
    g.show(); // exactly 30 s is not "more than"
    expect(g.loads).toHaveLength(0);
    g.hide();
    g.pass(HIDDEN_RELOAD_MS + 1);
    g.show();
    expect(g.reasons).toEqual(["hidden"]);
    await g.answer();
    expect(g.r.owed).toBe(false);
  });

  it("schneller Wechsel zwischen Tab, Fenster und Browser: viele kurze Wechsel und Fokus-Ereignisse laden nichts", async () => {
    const g = rig();
    g.loaded();
    for (let i = 0; i < 40; i++) {
      g.hide();
      g.pass(3000);
      g.show();
      g.r.focused();
      g.r.pageShown(false);
      g.pass(2000);
      g.r.focused();
    }
    expect(g.loads).toHaveLength(0); // 200 s in all, never more than 30 s away, last load < 10 min ago
  });

  it("in einem Hintergrund-Tab geöffnet: der erste Blick nach mehr als 30 s lädt neu", async () => {
    const g = rig({ visible: false });
    g.loaded();
    g.pass(5 * MIN);
    g.show();
    expect(g.reasons).toEqual(["hidden"]);
  });
});

describe("MapRefresher: T5 gleichzeitige Ereignisse", () => {
  it("visibilitychange, focus und pageshow im selben Augenblick: eine Ladung – auch wenn jede Regel für sich zuträfe", async () => {
    const g = rig();
    g.loaded();
    g.hide();
    g.pass(20 * MIN);
    g.show();
    g.r.focused();
    g.r.pageShown(true);
    g.r.focused(); // hidden > 30 s, last load > 10 min ago, bfcache: all at once
    expect(g.loads).toHaveLength(1);
    await g.answer();
    expect(g.loads).toHaveLength(1); // the one load began at that instant: it covers all of them
    expect(g.r.owed).toBe(false);
  });
});

describe("MapRefresher: T6/T7 pageshow", () => {
  it("T6 der erste Seitenaufruf (persisted falsch) löst keine zweite Ladung aus", async () => {
    const g = rig();
    g.loaded();
    g.r.pageShown(false);
    g.pass(20 * MIN);
    g.r.pageShown(false); // not even long after: pageshow without bfcache is no occasion
    expect(g.loads).toHaveLength(0);
  });
  it("T7 Wiederherstellung aus dem Back-Forward-Cache (persisted wahr): Ladung, unabhängig von den Schwellen", async () => {
    const g = rig();
    g.loaded();
    g.pass(1000);
    g.r.pageShown(true);
    expect(g.reasons).toEqual(["bfcache"]);
  });
});

describe("MapRefresher: T8/T9 reiner Fensterfokus", () => {
  it("T8 letzte Ladung vor 2 Minuten: keine Ladung; genau 10 Minuten: keine", async () => {
    const g = rig();
    g.loaded();
    g.pass(2 * MIN);
    g.r.focused();
    g.pass(8 * MIN);
    g.r.focused();
    expect(g.loads).toHaveLength(0);
  });
  it("T9 letzte Ladung vor 11 Minuten: eine Ladung; die nächsten Fokus-Ereignisse zählen wieder ab dieser Ladung", async () => {
    const g = rig();
    g.loaded();
    g.pass(11 * MIN);
    g.r.focused();
    expect(g.reasons).toEqual(["focus"]);
    await g.answer();
    for (let i = 0; i < 9; i++) {
      g.pass(MIN);
      g.r.focused();
    }
    expect(g.loads).toHaveLength(1);
    g.pass(MIN + 1);
    g.r.focused();
    expect(g.loads).toHaveLength(2);
    expect(FOCUS_RELOAD_MS).toBe(10 * MIN);
  });
  it("bevor je eine Karte geladen war, lädt ein Fokus nichts neu", () => {
    const g = rig({ ready: false });
    g.pass(60 * MIN);
    g.r.focused();
    expect(g.loads).toHaveLength(0);
  });
});

describe("MapRefresher: T10 Rechner-Schlaf bei sichtbarem Tab", () => {
  it("ein Takt, der mehr als 30 s zu spät kommt, lädt neu; pünktliche Takte nie", async () => {
    const g = rig();
    g.loaded();
    g.ticks(20); // five minutes of regular ticks
    expect(g.loads).toHaveLength(0);
    g.pass(WATCH_TICK_MS + WAKE_LATE_MS);
    g.r.tick(); // exactly 30 s late: not yet
    expect(g.loads).toHaveLength(0);
    g.pass(5 * MIN);
    g.r.tick(); // the computer slept five minutes
    expect(g.reasons).toEqual(["sleep"]);
    await g.answer();
    g.ticks(4);
    expect(g.loads).toHaveLength(1);
  });
  it("im verborgenen Tab sind späte Takte normal (Drosselung): nichts; nach der Rückkehr zählt der Takt neu", async () => {
    const g = rig();
    g.loaded();
    g.hide();
    g.pass(10 * MIN);
    g.r.tick();
    g.pass(10 * MIN);
    g.r.tick();
    expect(g.loads).toHaveLength(0);
    g.pass(1000);
    g.show(); // hidden for 20 min: one load, for "hidden"
    expect(g.reasons).toEqual(["hidden"]);
    await g.answer();
    g.pass(WATCH_TICK_MS);
    g.r.tick(); // the first tick after the return is not "late"
    expect(g.loads).toHaveLength(1);
  });
  it("start() stellt den Takt, dispose() nimmt ihn wieder weg", () => {
    vi.useFakeTimers();
    try {
      const d = {
        load: vi.fn(async () => true),
        ready: () => true,
        busy: () => false,
        visible: () => true,
      };
      const r = new MapRefresher(d).start();
      expect(vi.getTimerCount()).toBe(1);
      r.start();
      expect(vi.getTimerCount()).toBe(1);
      r.dispose();
      expect(vi.getTimerCount()).toBe(0);
      r.reconnected();
      expect(d.load).not.toHaveBeenCalled(); // nothing after the component is gone
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("MapRefresher: T13 Wiederverbindung – darf nie verloren gehen", () => {
  it("unabhängig von den Schwellen: sofort eine Ladung, auch Sekunden nach der letzten", async () => {
    const g = rig();
    g.loaded();
    g.pass(2000);
    g.r.reconnected();
    expect(g.reasons).toEqual(["reconnect"]);
  });
  it("während einer laufenden Ladung gemeldet: genau eine Folgeladung, wie oft sie auch gemeldet wird", async () => {
    const g = rig();
    g.loaded();
    g.hide();
    g.pass(MIN);
    g.show();
    expect(g.loads).toHaveLength(1);
    g.pass(500);
    g.r.reconnected();
    g.pass(100);
    g.r.reconnected();
    g.pass(100);
    g.r.reconnected();
    expect(g.loads).toHaveLength(1); // nothing starts beside the running load
    await g.answer();
    expect(g.loads).toHaveLength(2); // the load began before the reconnect: one more follows
    expect(g.reasons[1]).toBe("reconnect");
    await g.answer();
    expect(g.loads).toHaveLength(2);
    expect(g.r.owed).toBe(false);
  });
  it("im selben Augenblick wie der Beginn einer Ladung gemeldet: diese Ladung deckt sie, keine zweite", async () => {
    const g = rig();
    g.loaded();
    g.pass(MIN);
    g.r.reconnected();
    g.r.reconnected();
    await g.answer();
    expect(g.loads).toHaveLength(1);
  });
  it("während einer Kartenladung (loadRealm) gemeldet: nach ihr folgt genau eine Ladung", async () => {
    const g = rig({ ready: false });
    const start = g.r.begin(); // the first map load is on its way
    g.pass(800);
    g.r.reconnected();
    expect(g.loads).toHaveLength(0);
    g.pass(700);
    g.st.ready = true;
    g.r.end(start, true);
    expect(g.reasons).toEqual(["reconnect"]);
    await g.answer();
    expect(g.loads).toHaveLength(1);
  });
  it("eine Kartenladung, die NACH dem Anlass begonnen hat, deckt ihn: keine zusätzliche Ladung", async () => {
    const g = rig();
    g.loaded();
    g.st.busy = true; // a partial refresh holds the gate, so the reconnect has to wait …
    g.pass(1000);
    g.r.reconnected();
    expect(g.loads).toHaveLength(0);
    g.pass(1000);
    const start = g.r.begin(); // … and meanwhile a full map load starts (admin switches the map)
    g.pass(1000);
    g.st.busy = false;
    g.r.end(start, true);
    expect(g.loads).toHaveLength(0);
    expect(g.r.owed).toBe(false);
  });
  it("im verborgenen Tab gemeldet: es wird nichts geladen, aber vorgemerkt – die Rückkehr lädt, auch nach nur 5 s", async () => {
    const g = rig();
    g.loaded();
    g.hide();
    g.pass(2000);
    g.r.reconnected();
    expect(g.loads).toHaveLength(0);
    expect(g.r.owed).toBe(true);
    g.pass(3000);
    g.show();
    expect(g.reasons).toEqual(["reconnect"]);
    await g.answer();
    expect(g.r.owed).toBe(false);
  });
});

describe("MapRefresher: eine Drosselung darf den Stand nie dauerhaft veralten lassen", () => {
  it("scheitert die Ladung, bleibt sie geschuldet: neuer Versuch frühestens nach 30 s, dann bei jedem Takt bis zum Erfolg", async () => {
    const g = rig();
    g.loaded();
    g.ticks(4);
    g.r.reconnected();
    await g.answer(false);
    expect(g.r.owed).toBe(true);
    g.ticks(1); // 15 s later: too early
    expect(g.loads).toHaveLength(1);
    g.ticks(1); // 30 s later
    expect(g.loads).toHaveLength(2);
    g.loads[1]!.fail();
    await g.settle(); // this time the load even throws
    expect(g.r.owed).toBe(true);
    g.ticks(2);
    expect(g.loads).toHaveLength(3);
    await g.answer(true);
    expect(g.r.owed).toBe(false);
    g.ticks(10);
    expect(g.loads).toHaveLength(3);
    expect(RETRY_MS).toBe(30_000);
  });
  it("hält ein Teilabgleich die Ladesperre, wartet die Ladung auf den nächsten Takt statt zu entfallen", async () => {
    const g = rig();
    g.loaded();
    g.st.busy = true;
    g.ticks(4);
    g.r.reconnected();
    expect(g.loads).toHaveLength(0);
    g.ticks(1);
    expect(g.loads).toHaveLength(0);
    g.st.busy = false;
    g.ticks(1);
    expect(g.reasons).toEqual(["reconnect"]);
  });
  it("auch ein nächster Anlass holt eine gescheiterte Ladung nach, sobald die Pause um ist", async () => {
    const g = rig();
    g.loaded();
    g.pass(MIN);
    g.r.reconnected();
    await g.answer(false);
    g.pass(RETRY_MS);
    g.r.focused(); // a plain focus, long before the ten minutes
    expect(g.loads).toHaveLength(2);
  });
  it("eine erfolgreiche Ladung setzt den Zeitpunkt der letzten guten Ladung, eine gescheiterte nicht", async () => {
    const g = rig();
    g.loaded();
    const first = g.r.lastGoodLoad;
    g.ticks(4);
    g.r.reconnected();
    g.pass(400);
    await g.answer(false);
    expect(g.r.lastGoodLoad).toBe(first);
    g.ticks(2);
    g.pass(250);
    await g.answer(true);
    expect(g.r.lastGoodLoad).toBe(g.st.t);
  });
});

describe("T14 wireWake: Token-Erneuerung, Zeitsynchronisation und Sitzungsprüfung laufen bei jedem Aufwach-Ereignis weiter", () => {
  /** Document and window as far as the wiring needs them. */
  const page = () => {
    const doc = Object.assign(new EventTarget(), {
      visibilityState: "visible" as DocumentVisibilityState,
    });
    const win = new EventTarget();
    const calls: string[] = [];
    const refresher = {
      hidden: () => calls.push("hidden"),
      shown: () => calls.push("shown"),
      pageShown: (p: boolean) => calls.push(`pageshow:${p}`),
      focused: () => calls.push("focus"),
    };
    const wake = vi.fn(),
      rest = vi.fn();
    const off = wireWake({
      wake,
      rest,
      refresher,
      doc: doc as unknown as Document,
      win: win as unknown as Window,
    });
    const fire = (target: EventTarget, type: string, extra: object = {}) =>
      target.dispatchEvent(Object.assign(new Event(type), extra));
    return { doc, win, calls, wake, rest, off, fire };
  };

  it("sichtbar: jedes der drei Ereignisse weckt (auch wenn nichts neu geladen wird) und meldet sich mit seiner eigenen Regel", () => {
    const p = page();
    p.fire(p.doc, "visibilitychange");
    p.fire(p.win, "pageshow", { persisted: false });
    p.fire(p.win, "pageshow", { persisted: true });
    p.fire(p.win, "focus");
    expect(p.wake).toHaveBeenCalledTimes(4);
    expect(p.rest).not.toHaveBeenCalled();
    expect(p.calls).toEqual(["shown", "pageshow:false", "pageshow:true", "focus"]);
  });

  it("verborgen: die Token-Erneuerung ruht bei jedem der drei Ereignisse, geweckt wird nicht; nur visibilitychange meldet das Verbergen", () => {
    const p = page();
    p.doc.visibilityState = "hidden";
    p.fire(p.doc, "visibilitychange");
    p.fire(p.win, "pageshow", { persisted: true });
    p.fire(p.win, "focus");
    expect(p.rest).toHaveBeenCalledTimes(3);
    expect(p.wake).not.toHaveBeenCalled();
    expect(p.calls).toEqual(["hidden"]);
  });

  it("der Abbau nimmt alle drei Lauscher weg", () => {
    const p = page();
    p.off();
    p.fire(p.doc, "visibilitychange");
    p.fire(p.win, "pageshow", { persisted: true });
    p.fire(p.win, "focus");
    expect(p.wake).not.toHaveBeenCalled();
    expect(p.calls).toEqual([]);
  });

  it("zusammen mit dem echten Entscheider: 40 Fokus-Ereignisse wecken 40-mal und laden nie; die Rückkehr nach 5 Minuten weckt einmal und lädt einmal", async () => {
    const g = rig();
    g.loaded();
    const doc = Object.assign(new EventTarget(), {
        visibilityState: "visible" as DocumentVisibilityState,
      }),
      win = new EventTarget();
    const wake = vi.fn(),
      rest = vi.fn();
    wireWake({
      wake,
      rest,
      refresher: g.r,
      doc: doc as unknown as Document,
      win: win as unknown as Window,
    });
    for (let i = 0; i < 40; i++) {
      g.pass(5000);
      win.dispatchEvent(new Event("focus"));
    }
    expect(wake).toHaveBeenCalledTimes(40);
    expect(g.loads).toHaveLength(0);
    doc.visibilityState = "hidden";
    g.st.visible = false;
    doc.dispatchEvent(new Event("visibilitychange"));
    g.pass(5 * MIN);
    doc.visibilityState = "visible";
    g.st.visible = true;
    doc.dispatchEvent(new Event("visibilitychange"));
    win.dispatchEvent(new Event("focus"));
    win.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: false }));
    expect(rest).toHaveBeenCalledTimes(1);
    expect(wake).toHaveBeenCalledTimes(43); // woken by each event of the return …
    expect(g.loads).toHaveLength(1); // … loaded once
  });
});

describe("Zusammenspiel mit LoadGate und refreshMap (game/realtime.ts), wie Game.tsx sie verdrahtet", () => {
  type Row = { id: string; v: number };
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** The map state of Game.tsx in small: a gate, a list, a re-read through refreshMap. */
  function game() {
    const gate = new LoadGate();
    const server: Row[] = [{ id: "a", v: 1 }];
    let rows: Row[] = [];
    let reads = 0,
      online = true;
    const ids = () => rows.map((r) => r.id);
    const refreshPop = () =>
      refreshMap(
        gate,
        async () => {
          reads++;
          await new Promise((r) => setTimeout(r, 200));
          if (!online) throw new Error("offline");
          return server.map((r) => ({ ...r }));
        },
        (fresh) => {
          rows = snapRows(fresh, () => true);
        },
      );
    const vis = { visible: true };
    const refresher = new MapRefresher({
      load: refreshPop,
      ready: () => ids().length > 0,
      busy: () => gate.busy,
      visible: () => vis.visible,
    });
    /** loadRealm: gate.begin … gate.end, reported to the refresher */
    const loadRealm = async () => {
      const start = refresher.begin(),
        epoch = gate.begin();
      let loaded = false;
      try {
        reads++;
        await new Promise((r) => setTimeout(r, 300));
        rows = server.map((r) => ({ ...r }));
        loaded = true;
      } finally {
        gate.end(epoch);
        refresher.end(start, loaded);
      }
    };
    /** a realtime INSERT, held by the gate while a load runs */
    const event = (row: Row) =>
      gate.run(() => {
        if (!rows.some((r) => r.id === row.id)) rows = [...rows, row];
      });
    return {
      gate,
      server,
      refresher,
      loadRealm,
      event,
      vis,
      get rows() {
        return rows;
      },
      get reads() {
        return reads;
      },
      offline: (v: boolean) => {
        online = !v;
      },
    };
  }

  it("Wiederverbindung nach einem Abriss: was in der Lücke geschah, steht nach genau einer Ladung auf der Karte", async () => {
    const g = game();
    void g.loadRealm();
    await vi.advanceTimersByTimeAsync(300);
    expect(g.rows.map((r) => r.id)).toEqual(["a"]);
    g.server.push({ id: "b", v: 1 }); // inserted while realtime was down: no event ever comes
    await vi.advanceTimersByTimeAsync(4000);
    g.refresher.reconnected();
    await vi.advanceTimersByTimeAsync(200);
    expect(g.rows.map((r) => r.id)).toEqual(["a", "b"]);
    expect(g.reads).toBe(2);
    expect(g.refresher.owed).toBe(false);
  });

  it("Wiederverbindung während der ersten Kartenladung: eine Folgeladung; ein Ereignis während dieser Ladung wird gehalten und danach eingespielt", async () => {
    const g = game();
    void g.loadRealm();
    await vi.advanceTimersByTimeAsync(100);
    g.refresher.reconnected(); // realtime rejoined while the map still loads
    g.server.push({ id: "b", v: 1 });
    await vi.advanceTimersByTimeAsync(200); // loadRealm ends → the follow-up starts through refreshMap
    expect(g.gate.busy).toBe(true);
    g.server.push({ id: "c", v: 1 });
    g.event({ id: "c", v: 1 }); // an insert during the follow-up: held by the gate
    await vi.advanceTimersByTimeAsync(200);
    expect(g.rows.map((r) => r.id).sort()).toEqual(["a", "b", "c"]);
    expect(g.reads).toBe(2);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(g.reads).toBe(2);
  });

  it("offline bei der Wiederverbindung: der alte Stand bleibt, die Ladung wird mit dem Takt nachgeholt, bis sie gelingt", async () => {
    const g = game();
    g.refresher.start();
    void g.loadRealm();
    await vi.advanceTimersByTimeAsync(300);
    g.server.push({ id: "b", v: 1 });
    g.offline(true);
    g.refresher.reconnected();
    await vi.advanceTimersByTimeAsync(200);
    expect(g.rows.map((r) => r.id)).toEqual(["a"]); // a failed read keeps what is shown
    expect(g.refresher.owed).toBe(true);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(g.reads).toBe(2); // not retried before 30 s
    g.offline(false);
    await vi.advanceTimersByTimeAsync(40_000);
    expect(g.rows.map((r) => r.id)).toEqual(["a", "b"]);
    expect(g.refresher.owed).toBe(false);
    const reads = g.reads;
    await vi.advanceTimersByTimeAsync(10 * MIN);
    expect(g.reads).toBe(reads); // and then it is quiet again
    g.refresher.dispose();
  });
});
