// @vitest-environment jsdom
// Kassenabgleich: a failed sync never leaves an earlier answer counting as confirmed.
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
