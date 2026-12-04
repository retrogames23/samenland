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
