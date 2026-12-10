// M3: the supervisor of the map's realtime channel (T11, T47–T51) — against a scripted channel, so every order of
// reports can be played, also those no real connection produces on demand. The same rules against the real client of
// the pinned library: realtime-2118.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  REBUILD_FIRST_MS,
  REBUILD_MAX_MS,
  superviseChannel,
  type ChannelStatus,
} from "./realtime-supervisor";

type Fake = { no: number; say: (s: ChannelStatus, err?: unknown) => void; removed: boolean };
function rig(o: { openThrows?: (no: number) => boolean; close?: (c: Fake) => unknown } = {}) {
  const channels: Fake[] = [];
  const reloads: number[] = [];
  const closed: number[] = [];
  let live = 0,
    most = 0;
  const s = superviseChannel<Fake>({
    open: (onStatus) => {
      const no = channels.length + 1;
      const c: Fake = { no, say: onStatus, removed: false };
      channels.push(c);
      if (o.openThrows?.(no)) throw new Error("no socket");
      live++;
      most = Math.max(most, live);
      return c;
    },
    close: (c) => {
      if (!c.removed) {
        c.removed = true;
        live--;
        closed.push(c.no);
      }
      return o.close ? o.close(c) : Promise.resolve("ok");
    },
    onReconnect: () => reloads.push(Date.now()),
  });
  return {
    s,
    channels,
    reloads,
    closed,
    get live() {
      return live;
    },
    get most() {
      return most;
    },
    last: () => channels[channels.length - 1]!,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
});
afterEach(() => vi.useRealTimers());

describe("superviseChannel: Start und Wiederverbindung", () => {
  it("T11 das erste SUBSCRIBED eines Seitenaufrufs lädt nichts neu", () => {
    const r = rig();
    expect(r.channels).toHaveLength(1);
    r.last().say("SUBSCRIBED");
    expect(r.reloads).toHaveLength(0);
    expect(r.s.rebuildPending).toBe(false);
  });

  it("T47 CHANNEL_ERROR dreimal, dann SUBSCRIBED: genau ein Neuladen, kein neuer Kanal, kein Timer", () => {
    const r = rig();
    r.last().say("SUBSCRIBED");
    r.last().say("CHANNEL_ERROR", new Error("socket closed: 1006"));
    r.last().say("CHANNEL_ERROR");
    r.last().say("CHANNEL_ERROR");
    expect(r.reloads).toHaveLength(0); // errors alone do nothing — the library retries
    expect(r.s.rebuildPending).toBe(false);
    r.last().say("SUBSCRIBED");
    expect(r.reloads).toHaveLength(1);
    expect(r.channels).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("T48 TIMED_OUT zweimal, dann SUBSCRIBED: genau ein Neuladen", () => {
    const r = rig();
    r.last().say("SUBSCRIBED");
    r.last().say("TIMED_OUT");
    r.last().say("TIMED_OUT");
    expect(r.reloads).toHaveLength(0);
    r.last().say("SUBSCRIBED");
    expect(r.reloads).toHaveLength(1);
    expect(r.channels).toHaveLength(1);
  });

  it("jede weitere Wiederverbindung lädt wieder genau einmal", () => {
    const r = rig();
    r.last().say("SUBSCRIBED");
    for (let i = 0; i < 4; i++) {
      r.last().say("CHANNEL_ERROR");
      r.last().say("SUBSCRIBED");
    }
    expect(r.reloads).toHaveLength(4);
  });

  it("Fehler vor dem allerersten Beitritt: das erste SUBSCRIBED bleibt der Start, kein Neuladen", () => {
    const r = rig();
    r.last().say("TIMED_OUT");
    r.last().say("CHANNEL_ERROR");
    r.last().say("SUBSCRIBED");
    expect(r.reloads).toHaveLength(0);
  });
});

describe("superviseChannel: unerwartetes CLOSED", () => {
  it("T49 der Kanal wird nach 5 s neu aufgebaut, der alte vorher entfernt; der Beitritt des neuen lädt genau einmal neu", () => {
    const r = rig();
    r.last().say("SUBSCRIBED");
    r.last().say("CLOSED");
    expect(r.s.rebuildPending).toBe(true);
    expect(r.channels).toHaveLength(1);
    vi.advanceTimersByTime(REBUILD_FIRST_MS - 1);
    expect(r.channels).toHaveLength(1); // not before the pause is over
    vi.advanceTimersByTime(1);
    expect(r.channels).toHaveLength(2);
    expect(r.closed).toEqual([1]); // the dead channel left the client before the new one came
    expect(r.most).toBe(1); // never two channels side by side
    expect(r.reloads).toHaveLength(0); // building alone reloads nothing …
    r.last().say("SUBSCRIBED");
    expect(r.reloads).toHaveLength(1); // … its join does
    expect(r.s.rebuildPending).toBe(false);
  });

  it("schließt der erste Kanal, bevor er je beigetreten ist, zählt der Beitritt des neuen Kanals als Wiederverbindung", () => {
    const r = rig();
    r.last().say("CLOSED");
    vi.advanceTimersByTime(REBUILD_FIRST_MS);
    r.last().say("SUBSCRIBED");
    expect(r.reloads).toHaveLength(1);
  });

  it("T51 CLOSED in Folge: die Wartezeit wächst 5, 10, 20, 40, 60, 60 s – je Wartezeit ein Aufbau, nie zwei Timer", () => {
    const r = rig();
    r.last().say("SUBSCRIBED");
    const waits: number[] = [];
    for (let i = 0; i < 6; i++) {
      const before = r.channels.length,
        t0 = Date.now();
      r.last().say("CLOSED");
      r.last().say("CLOSED"); // said twice: still one timer
      expect(vi.getTimerCount()).toBe(1);
      while (r.channels.length === before) vi.advanceTimersByTime(1000);
      waits.push(Date.now() - t0);
      expect(r.channels.length).toBe(before + 1);
      expect(vi.getTimerCount()).toBe(0);
    }
    expect(waits).toEqual([5000, 10_000, 20_000, 40_000, 60_000, 60_000]);
    expect(REBUILD_MAX_MS).toBe(60_000);
    expect(r.most).toBe(1);
    expect(r.reloads).toHaveLength(0); // none of them ever joined
  });

  it("nach einem gelungenen Beitritt beginnt die Wartezeit wieder bei 5 s", () => {
    const r = rig();
    r.last().say("SUBSCRIBED");
    r.last().say("CLOSED");
    vi.advanceTimersByTime(5000);
    r.last().say("CLOSED");
    vi.advanceTimersByTime(10_000);
    expect(r.channels).toHaveLength(3);
    r.last().say("SUBSCRIBED");
    r.last().say("CLOSED");
    vi.advanceTimersByTime(4999);
    expect(r.channels).toHaveLength(3);
    vi.advanceTimersByTime(1);
    expect(r.channels).toHaveLength(4);
  });

  it("scheitert schon der Aufbau, wird mit derselben wachsenden Wartezeit erneut versucht", () => {
    const r = rig({ openThrows: (no) => no === 2 || no === 3 });
    r.last().say("SUBSCRIBED");
    r.last().say("CLOSED");
    vi.advanceTimersByTime(5000);
    expect(r.channels).toHaveLength(2); // attempt 2 threw
    expect(r.s.rebuildPending).toBe(true);
    vi.advanceTimersByTime(10_000);
    expect(r.channels).toHaveLength(3); // attempt 3 threw
    vi.advanceTimersByTime(20_000);
    expect(r.channels).toHaveLength(4);
    r.last().say("SUBSCRIBED");
    expect(r.reloads).toHaveLength(1);
  });

  it("ein Fehler beim Entfernen des alten Kanals (geworfen oder abgelehnt) hält den Neuaufbau nicht auf", async () => {
    const thrown = rig({
      close: () => {
        throw new Error("already gone");
      },
    });
    thrown.last().say("SUBSCRIBED");
    thrown.last().say("CLOSED");
    vi.advanceTimersByTime(5000);
    expect(thrown.channels).toHaveLength(2);
    const rejected = rig({ close: () => Promise.reject(new Error("timed out")) });
    rejected.last().say("SUBSCRIBED");
    rejected.last().say("CLOSED");
    vi.advanceTimersByTime(5000);
    await vi.advanceTimersByTimeAsync(0); // the rejection is swallowed, not an unhandled one
    expect(rejected.channels).toHaveLength(2);
  });
});

describe("superviseChannel: verspätete Rückrufe alter Kanäle (Generation)", () => {
  it("ein altes SUBSCRIBED nach dem Neuaufbau lädt nichts neu, ein altes CLOSED baut nichts neu", () => {
    const r = rig();
    const first = r.last();
    first.say("SUBSCRIBED");
    first.say("CLOSED");
    first.say("SUBSCRIBED"); // late word of the closed channel while the rebuild waits
    expect(r.reloads).toHaveLength(0);
    vi.advanceTimersByTime(5000);
    const second = r.last();
    second.say("SUBSCRIBED");
    expect(r.reloads).toHaveLength(1);
    first.say("SUBSCRIBED");
    first.say("CHANNEL_ERROR");
    first.say("CLOSED");
    first.say("TIMED_OUT");
    expect(r.reloads).toHaveLength(1);
    expect(r.s.rebuildPending).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(120_000);
    expect(r.channels).toHaveLength(2);
  });

  it("das CLOSED, das das Entfernen des alten Kanals auslöst, zählt nicht für den neuen", () => {
    const r = rig({
      close: (c) => {
        c.say("CLOSED");
        return Promise.resolve("ok");
      },
    }); // removeChannel reports CLOSED on the removed channel
    r.last().say("SUBSCRIBED");
    r.last().say("CLOSED");
    vi.advanceTimersByTime(5000);
    expect(r.channels).toHaveLength(2);
    expect(r.s.rebuildPending).toBe(false);
    r.last().say("SUBSCRIBED");
    expect(r.reloads).toHaveLength(1);
    vi.advanceTimersByTime(120_000);
    expect(r.channels).toHaveLength(2);
  });
});

describe("superviseChannel: eigener Abbau", () => {
  it("T50 stop entfernt den Kanal; sein CLOSED baut nichts neu und lädt nichts", () => {
    const r = rig({
      close: (c) => {
        c.say("CLOSED");
        return Promise.resolve("ok");
      },
    });
    r.last().say("SUBSCRIBED");
    r.s.stop();
    expect(r.closed).toEqual([1]);
    expect(r.s.rebuildPending).toBe(false);
    r.last().say("SUBSCRIBED");
    r.last().say("CLOSED");
    vi.advanceTimersByTime(300_000);
    expect(r.channels).toHaveLength(1);
    expect(r.reloads).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("stop während einer wartenden Neuerstellung: der Timer verschwindet, es entsteht kein Kanal mehr", () => {
    const r = rig();
    r.last().say("SUBSCRIBED");
    r.last().say("CLOSED");
    expect(vi.getTimerCount()).toBe(1);
    r.s.stop();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(300_000);
    expect(r.channels).toHaveLength(1);
    r.s.stop(); // a second stop is harmless
    expect(r.closed).toEqual([1]);
  });
});
