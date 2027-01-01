// @vitest-environment jsdom
// Kassenabgleich: a failed sync never leaves an earlier answer counting as confirmed.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { Seed } from "@/game/world";
import { confirmedBalance } from "@/lib/treasury-confirmed";

const settle = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-start", () => ({ useServerFn: (f: unknown) => f }));
vi.mock("@/lib/treasury.functions", () => ({ settleTreasury: settle }));
vi.mock("@/lib/fresh-auth", () => ({
  fresh: <A extends unknown[], R>(f: (...a: A) => Promise<R>) => f,
}));

const { useTreasurySync } = await import("./useTreasurySync");
const my = { id: "village-a", user_id: "user-1" } as Seed;
const answer = (o: Record<string, unknown> = {}) => ({
  seed: "village-a",
  balance: 120,
  daily: 0,
  population: 0,
  earned: 0,
  active: true,
  settled: true,
  pending: false,
  receipts: {},
  ...o,
});

afterEach(() => {
  cleanup();
  settle.mockReset();
});

describe("useTreasurySync", () => {
  it("a confirmed, settled answer is spendable", async () => {
    settle.mockResolvedValue(answer());
    const { result } = renderHook(() => useTreasurySync(my, "user-1", []));
    await waitFor(() => expect(confirmedBalance(result.current.accounting, "village-a")).toBe(120));
  });

  it("no server answer at all: no money and no purchase release", async () => {
    settle.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useTreasurySync(my, "user-1", []));
    let refreshed: unknown;
    await act(async () => {
      refreshed = await result.current.refreshAccounting();
    });
    expect(refreshed).toBeNull();
    expect(confirmedBalance(result.current.accounting, "village-a")).toBeNull();
    expect(await result.current.refreshTreasury()).toBe(false);
  });

  it("a failed sync after a confirmed one drops the old answer", async () => {
    settle.mockResolvedValueOnce(answer());
    const { result } = renderHook(() => useTreasurySync(my, "user-1", []));
    await waitFor(() => expect(confirmedBalance(result.current.accounting, "village-a")).toBe(120));
    settle.mockRejectedValueOnce(new Error("timeout"));
    await act(async () => {
      await result.current.refreshAccounting();
    });
    expect(result.current.accounting).toBeNull();
    expect(confirmedBalance(result.current.accounting, "village-a")).toBeNull();
  });

  it("an unfinished settlement is reported as not settled and not spendable", async () => {
    settle.mockResolvedValue(answer({ settled: false, pending: true }));
    const { result } = renderHook(() => useTreasurySync(my, "user-1", []));
    await waitFor(() => expect(result.current.accounting).not.toBeNull());
    expect(await result.current.refreshTreasury()).toBe(false);
    expect(confirmedBalance(result.current.accounting, "village-a")).toBeNull();
  });
});

describe("useTreasurySync, Dorfwechsel und parallele Abgleiche", () => {
  it("an answer that arrives after switching to another village never confirms the new one", async () => {
    let release!: (v: unknown) => void;
    settle.mockReturnValueOnce(
      new Promise((r) => {
        release = r;
      }),
    );
    const { result, rerender } = renderHook(
      ({ v }: { v: Seed }) => useTreasurySync(v, "user-1", []),
      { initialProps: { v: my } },
    );
    const other = { id: "village-b", user_id: "user-1" } as Seed;
    rerender({ v: other });
    await act(async () => {
      release(answer({ seed: "village-a" }));
    });
    expect(confirmedBalance(result.current.accounting, "village-b")).toBeNull();
    expect(confirmedBalance(result.current.accounting, "village-a")).toBeNull();
  });

  it("a purchase waiting behind a failing refresh gets no confirmed money", async () => {
    settle.mockResolvedValueOnce(answer()); // mount
    const { result } = renderHook(() => useTreasurySync(my, "user-1", []));
    await waitFor(() => expect(confirmedBalance(result.current.accounting, "village-a")).toBe(120));
    let release!: (v: unknown) => void;
    settle.mockReturnValueOnce(
      new Promise((r) => {
        release = r;
      }),
    ); // running refresh
    settle.mockRejectedValueOnce(new Error("timeout")); // the coalesced follow-up that a purchase waits for
    let running: Promise<unknown> | undefined, waiting: Promise<unknown> | undefined;
    await act(async () => {
      running = result.current.refreshAccounting();
      waiting = result.current.refreshAccounting();
      release(answer());
      expect(await waiting).toBeNull();
    });
    expect(await running).toMatchObject({ seed: "village-a" });
    expect(confirmedBalance(result.current.accounting, "village-a")).toBeNull();
  });
});

describe("spent: a booked payment leaves the shown chest at once", () => {
  const held = () => {
    let done!: (v: unknown) => void;
    return { p: new Promise((r) => (done = r)), done: (v: unknown) => done(v) };
  };
  const chest = (r: { current: ReturnType<typeof useTreasurySync> }) =>
    confirmedBalance(r.current.accounting, "village-a");
  const start = async () => {
    settle.mockResolvedValueOnce(answer({ balance: 4000 }));
    const { result } = renderHook(() => useTreasurySync(my, "user-1", []));
    await waitFor(() => expect(chest(result)).toBe(4000));
    return result;
  };

  it("lowers the balance without waiting for a sync, and the next answer replaces it", async () => {
    const result = await start();
    let left: number | null = null;
    act(() => {
      left = result.current.spent(150);
    });
    expect(left).toBe(3850);
    expect(chest(result)).toBe(3850);
    expect(settle).toHaveBeenCalledTimes(1); // no sync of its own: the new row's signature starts it
    settle.mockResolvedValueOnce(answer({ balance: 3860 }));
    await act(async () => {
      await result.current.refreshAccounting();
    });
    expect(chest(result)).toBe(3860);
  });

  it("two payments in a row are both taken off, and the chest never shows less than nothing", async () => {
    const result = await start();
    act(() => {
      result.current.spent(150);
      result.current.spent(200);
    });
    expect(chest(result)).toBe(3650);
    act(() => {
      result.current.spent(9999);
    });
    expect(chest(result)).toBe(0);
  });

  it("an answer whose sync began before the payment never brings the old balance back; one more sync follows", async () => {
    const result = await start(),
      old = held();
    settle.mockReturnValueOnce(old.p).mockResolvedValueOnce(answer({ balance: 3850 }));
    let sync!: Promise<unknown>;
    act(() => {
      sync = result.current.refreshAccounting();
    });
    act(() => {
      result.current.spent(150);
    });
    const seen: (number | null)[] = [];
    await act(async () => {
      old.done(answer({ balance: 4000 }));
      await sync;
      seen.push(chest(result));
    });
    await waitFor(() => expect(settle).toHaveBeenCalledTimes(3));
    await act(async () => {});
    seen.push(chest(result));
    expect(seen).not.toContain(4000);
    expect(chest(result)).toBe(3850);
  });

  it("free and gaining answers change nothing, and an unknown chest stays unknown", async () => {
    const result = await start();
    act(() => {
      result.current.spent(0);
      result.current.spent(-20);
    });
    expect(chest(result)).toBe(4000);
    settle.mockRejectedValueOnce(new Error("timeout"));
    await act(async () => {
      await result.current.refreshAccounting();
    });
    let left: number | null = 1;
    act(() => {
      left = result.current.spent(150);
    });
    expect(left).toBeNull();
    expect(chest(result)).toBeNull();
  });
});

describe("early: the map load asks before the village is drawn", () => {
  type P = { my: Seed | undefined };
  const load = () =>
    renderHook(({ my }: P) => useTreasurySync(my, "user-1", []), {
      initialProps: { my: undefined } as P,
    });
  const chest = (r: { current: { accounting: unknown } }) =>
    confirmedBalance(r.current.accounting as never, "village-a");

  it("one question for both: the first sync takes the early answer", async () => {
    settle.mockResolvedValue(answer());
    const { result, rerender } = load();
    act(() => result.current.early("village-a"));
    expect(settle).toHaveBeenCalledTimes(1);
    expect(chest(result)).toBeNull();
    rerender({ my });
    await waitFor(() => expect(chest(result)).toBe(120));
    expect(settle).toHaveBeenCalledTimes(1);
    // taken once: the next sync asks again
    settle.mockResolvedValue(answer({ balance: 130 }));
    await act(async () => void (await result.current.refreshAccounting()));
    expect(chest(result)).toBe(130);
  });

  it("a failed early question leaves the chest unknown, and the next sync asks again", async () => {
    settle.mockRejectedValueOnce(new Error("offline")).mockResolvedValue(answer());
    const { result, rerender } = load();
    act(() => result.current.early("village-a"));
    rerender({ my });
    await act(async () => {});
    expect(chest(result)).toBeNull();
    await act(async () => void (await result.current.refreshAccounting()));
    expect(chest(result)).toBe(120);
  });

  it("another village's or an old answer is not taken", async () => {
    settle.mockResolvedValue(answer());
    const other = load();
    act(() => other.result.current.early("village-b"));
    other.rerender({ my });
    await waitFor(() => expect(settle).toHaveBeenCalledTimes(2));
    settle.mockClear();
    const old = load();
    act(() => old.result.current.early("village-a"));
    const now = vi.spyOn(Date, "now").mockReturnValue(Date.now() + 61_000);
    old.rerender({ my });
    await waitFor(() => expect(settle).toHaveBeenCalledTimes(2));
    now.mockRestore();
  });

  it("nothing for a village already shown, nothing in a hidden tab", async () => {
    settle.mockResolvedValue(answer());
    const { result, rerender } = load();
    const hidden = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    act(() => result.current.early("village-a"));
    expect(settle).not.toHaveBeenCalled();
    hidden.mockRestore();
    rerender({ my });
    await waitFor(() => expect(chest(result)).toBe(120));
    settle.mockClear();
    act(() => result.current.early("village-a"));
    expect(settle).not.toHaveBeenCalled();
  });

  it("Game.tsx asks as soon as the list of villages is there, before the rest of the map", () => {
    const src = readFileSync(new globalThis.URL("../Game.tsx", import.meta.url), "utf8");
    const at = (s: string) => (expect(src, s).toContain(s), src.indexOf(s));
    expect(at("earlyRef.current(me.id)")).toBeGreaterThan(at('perfMark("seeds-end")'));
    expect(at("earlyRef.current(me.id)")).toBeLessThan(at("const [[b, bl, sg, pu, chq, frq]"));
    expect(src).toContain("earlyRef.current = early;");
  });
});

// Game.tsx is mounted by no component test: every place that stores a paid row must also take its price off the chest.
describe("wiring in Game.tsx", () => {
  it("every confirmed payment calls spent, and no purchase waits for a second sync before its message", () => {
    const src = readFileSync(new globalThis.URL("../Game.tsx", import.meta.url), "utf8");
    const body = (name: string) => {
      const i = src.search(new RegExp(`\n  const ${name} = `)),
        next = src.slice(i + 1).search(/\n  const \w+ = /);
      expect(i, name).toBeGreaterThan(0);
      return src.slice(i, i + 1 + next);
    };
    for (const n of [
      "payWork",
      "sendGift",
      "decide",
      "civicPay",
      "monPay",
      "stiftPay",
      "stiftCloseNow",
      "relocate",
      "buy",
      "callAid",
    ]) {
      const at = src.search(new RegExp(`\n  const ${n} = `)),
        end = src.indexOf("\n  }", at);
      expect(src.slice(at, end), n).toMatch(/\bspent\(/);
      expect(src.slice(at, end), n).not.toMatch(/const fresh = .*refreshAccounting/);
    }
    expect(body("prepareSpend")).toContain("await refreshAccounting()");
  });
});
