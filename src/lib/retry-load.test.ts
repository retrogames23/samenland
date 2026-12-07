import { describe, it, expect } from "vitest";
import { loadWithRetry, RETRY_DELAYS } from "./retry-load";

const noWait = (log: number[]) => (ms: number) => {
  log.push(ms);
  return Promise.resolve();
};

describe("loadWithRetry: a failed background read is read again, not dropped", () => {
  it("a read that succeeds is applied once, without a pause", async () => {
    const waits: number[] = [],
      got: string[] = [];
    const r = await loadWithRetry({
      read: async () => "rows",
      isCurrent: () => true,
      apply: (v) => got.push(v),
      wait: noWait(waits),
    });
    expect(r).toBe("applied");
    expect(got).toEqual(["rows"]);
    expect(waits).toEqual([]);
  });

  it("the evening of the report: the first read fails, the second one brings the finds", async () => {
    const waits: number[] = [],
      got: number[][] = [];
    let n = 0;
    const r = await loadWithRetry({
      read: async () => {
        if (++n === 1) throw new Error("rows: read failed after 0 rows");
        return [1, 2, 3];
      },
      isCurrent: () => true,
      apply: (v) => got.push(v),
      wait: noWait(waits),
    });
    expect(r).toBe("applied");
    expect(n).toBe(2);
    expect(got).toEqual([[1, 2, 3]]);
    expect(waits).toEqual([RETRY_DELAYS[0]]);
  });

  it("nothing is applied while the read keeps failing — an unread list never becomes an empty one", async () => {
    const waits: number[] = [],
      got: unknown[] = [];
    let n = 0,
      live = true;
    const r = await loadWithRetry({
      read: async () => {
        if (++n >= 7) live = false;
        throw new Error("down");
      },
      isCurrent: () => live,
      apply: (v) => got.push(v),
      wait: noWait(waits),
    });
    expect(r).toBe("superseded");
    expect(got).toEqual([]);
    // pauses grow and then stay at the last one
    expect(waits).toEqual([2000, 5000, 15000, 30000, 30000, 30000, 30000]);
  });

  it("another map was loaded meanwhile: the late answer is not applied and nothing is read again", async () => {
    const got: unknown[] = [];
    let live = true,
      n = 0;
    const r = await loadWithRetry({
      read: async () => {
        n++;
        live = false;
        return "map A";
      },
      isCurrent: () => live,
      apply: (v) => got.push(v),
      wait: noWait([]),
    });
    expect(r).toBe("superseded");
    expect(got).toEqual([]);
    expect(n).toBe(1);
  });

  it("a superseded load does not even start a read", async () => {
    let n = 0;
    expect(
      await loadWithRetry({
        read: async () => {
          n++;
          return 1;
        },
        isCurrent: () => false,
        apply: () => {},
        wait: noWait([]),
      }),
    ).toBe("superseded");
    expect(n).toBe(0);
  });

  it("every failure is reported with its attempt number; a throwing reporter does not stop the retry", async () => {
    const seen: number[] = [];
    let n = 0;
    const r = await loadWithRetry({
      read: async () => {
        if (++n < 3) throw new Error("x");
        return "ok";
      },
      isCurrent: () => true,
      apply: () => {},
      wait: noWait([]),
      onFail: (a) => {
        seen.push(a);
        throw new Error("reporter broke");
      },
    });
    expect(r).toBe("applied");
    expect(seen).toEqual([1, 2]);
  });

  it("a fault while applying is not retried and never rejects", async () => {
    let n = 0;
    const r = await loadWithRetry({
      read: async () => {
        n++;
        return 1;
      },
      isCurrent: () => true,
      apply: () => {
        throw new Error("apply");
      },
      wait: noWait([]),
    });
    expect(r).toBe("failed");
    expect(n).toBe(1);
  });
});
