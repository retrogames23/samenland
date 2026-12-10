// refresh-gate.ts: one request at a time, with "must" (data changed → one follow-up) and "fresh" (time passed → share).
import { describe, expect, it } from "vitest";
import { refreshGate } from "./refresh-gate";

/** A read whose answers the test releases by hand; `open` counts the reads running at the same moment. */
function source() {
  const waiting: ((v: number) => void)[] = [];
  let started = 0,
    open = 0,
    most = 0;
  const run = () =>
    new Promise<number>((res) => {
      started++;
      open++;
      most = Math.max(most, open);
      waiting.push((v) => {
        open--;
        res(v);
      });
    });
  return {
    run,
    answer: (v: number) => waiting.shift()!(v),
    get started() {
      return started;
    },
    get most() {
      return most;
    },
    get pending() {
      return waiting.length;
    },
  };
}
const tick = () => new Promise<void>((r) => setTimeout(r, 0));

describe("refreshGate", () => {
  it("must: a call during a running read leads to exactly one follow-up, however many callers wait", async () => {
    const s = source(),
      g = refreshGate(s.run);
    const a = g.must(),
      b = g.must(),
      c = g.must(),
      d = g.must();
    expect(s.started).toBe(1);
    expect(b).toBe(c);
    expect(c).toBe(d); // every waiting caller shares the one follow-up
    s.answer(1);
    await expect(a).resolves.toBe(1);
    await tick();
    expect(s.started).toBe(2); // the follow-up, started only after the first answer
    s.answer(2);
    await expect(b).resolves.toBe(2); // callers that came during read 1 get the read that began after them
    await tick();
    expect(s.started).toBe(2);
    expect(s.most).toBe(1); // never two reads side by side
  });

  it("fresh: a running read is shared — no second read", async () => {
    const s = source(),
      g = refreshGate(s.run);
    const a = g.must(),
      b = g.fresh(),
      c = g.fresh();
    expect(b).toBe(a);
    expect(c).toBe(a);
    s.answer(7);
    await expect(c).resolves.toBe(7);
    await tick();
    expect(s.started).toBe(1);
  });

  it("fresh with nothing running starts one read; two fresh calls at the same moment still make one", async () => {
    const s = source(),
      g = refreshGate(s.run);
    const a = g.fresh(),
      b = g.fresh();
    expect(a).toBe(b);
    expect(s.started).toBe(1);
    s.answer(3);
    await a;
    expect(g.busy()).toBe(false);
    void g.fresh();
    expect(s.started).toBe(2); // afterwards a new occasion reads again
    s.answer(4);
  });

  it("fresh while a follow-up is already waiting joins the follow-up (the newest answer), must joins it too", async () => {
    const s = source(),
      g = refreshGate(s.run);
    void g.must();
    const follow = g.must();
    expect(g.fresh()).toBe(follow);
    expect(g.must()).toBe(follow);
    s.answer(1);
    await tick();
    s.answer(2);
    await expect(follow).resolves.toBe(2);
    await tick();
    expect(s.started).toBe(2);
    expect(s.most).toBe(1);
  });

  it("a failed read does not block the gate: the follow-up still runs, later calls start fresh", async () => {
    let n = 0;
    const g = refreshGate(async () => {
      if (++n === 1) throw new Error("offline");
      return n;
    });
    const a = g.must(),
      b = g.must();
    await expect(a).rejects.toThrow("offline");
    await expect(b).resolves.toBe(2);
    await expect(g.must()).resolves.toBe(3);
    expect(g.busy()).toBe(false);
  });

  it("answers can never arrive out of order: the second read starts only when the first has answered", async () => {
    const s = source(),
      g = refreshGate(s.run),
      seen: number[] = [];
    void g.must().then((v) => seen.push(v));
    void g.must().then((v) => seen.push(v));
    void g.fresh().then((v) => seen.push(v));
    expect(s.pending).toBe(1); // only one answer is outstanding at all
    s.answer(1);
    await tick();
    expect(s.pending).toBe(1);
    s.answer(2);
    await tick();
    expect(seen).toEqual([1, 2, 2]);
  });
});
