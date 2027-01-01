// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { keepTalk } from "@/game/village-talk";

const db = vi.hoisted(() => ({ load: vi.fn(), rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: db.load }) }) }), rpc: db.rpc } }));
const { useStrollMemory } = await import("./useStrollMemory");
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const Probe = ({ uid, walk }: { uid: string | null; walk: boolean }) => { useStrollMemory(uid, walk); return null; };
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); db.load.mockReset().mockResolvedValue({ data: null, error: null }); db.rpc.mockReset().mockResolvedValue({ data: 1, error: null }); });
afterEach(() => vi.useRealTimers());

it("asks nothing without a stroll, reads once at its start, writes once after several answers and once more on the way home", async () => {
  const root = createRoot(document.createElement("div"));
  const show = (uid: string | null, walk: boolean) => act(async () => { root.render(<Probe uid={uid} walk={walk} />); await vi.advanceTimersByTimeAsync(0); });
  await show("me", false); await show(null, true); expect(db.load).not.toHaveBeenCalled();
  await show("me", true); expect(db.load).toHaveBeenCalledTimes(1); expect(db.rpc).not.toHaveBeenCalled();
  keepTalk("me", "v", "wirt", 1, "a", 5); keepTalk("me", "v", "baecker", 2, "b", 6);
  await act(() => vi.advanceTimersByTimeAsync(2000));
  expect(db.rpc).toHaveBeenCalledTimes(1); expect(db.rpc.mock.calls[0]![0]).toBe("stroll_memory_keep"); expect(Object.keys(db.rpc.mock.calls[0]![1]._data.talk)).toHaveLength(2);
  keepTalk("me", "w", "wirt", 1, "a", 9); await show("me", false); expect(db.rpc).toHaveBeenCalledTimes(2);
  await act(() => vi.advanceTimersByTimeAsync(9000)); expect(db.rpc).toHaveBeenCalledTimes(2);
  await act(async () => root.unmount());
});
