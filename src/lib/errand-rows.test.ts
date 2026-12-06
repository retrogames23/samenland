// loadErrands (Game.tsx) asks for the Hofdienst rows only when a player is signed in and never fails the map load.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { readErrands } from "./errand-rows";

const rows = [
  { task_id: "t1", errand: "gardener" },
  { task_id: "t1", errand: "groom" },
];

describe("Hofdienst rows: only for a signed-in player, never an unhandled error", () => {
  it("a guest asks nothing and gets no rows", async () => {
    const read = vi.fn(async () => rows);
    expect([
      await readErrands(null, ["a", "b"], read),
      await readErrands(undefined, ["a"], read),
      await readErrands("", ["a"], read),
    ]).toEqual([[], [], []]);
    expect(read).not.toHaveBeenCalled();
  });
  it("a signed-in player gets the rows of the loaded map, asked once with its village ids", async () => {
    const read = vi.fn(async () => rows);
    expect(await readErrands("user-1", ["a", "b"], read)).toEqual(rows);
    expect(read.mock.calls).toEqual([[["a", "b"]]]);
  });
  it("a failed read (permission denied, network) yields null and does not throw — synchronous throw included", async () => {
    expect(
      await readErrands("user-1", ["a"], async () => {
        throw new Error("rows: read failed after 0 rows");
      }),
    ).toBeNull();
    expect(
      await readErrands("user-1", ["a"], () => {
        throw new Error("sync");
      }),
    ).toBeNull();
    expect(
      await readErrands("user-1", ["a"], () =>
        Promise.reject("permission denied for table princely_errands"),
      ),
    ).toBeNull();
  });
  it("Game.tsx reads princely_errands at exactly one place, through readErrands with the signed-in user, and keeps the state on null", () => {
    const src = readFileSync(join(__dirname, "..", "components", "Game.tsx"), "utf8");
    expect((src.match(/from\("princely_errands"\)/g) ?? []).length).toBe(1);
    const fn =
      /const loadErrands = \(epoch: number, uid: string \| null\) => \{([\s\S]*?)\n {2}\};/.exec(
        src,
      )?.[1] ?? "";
    expect(fn).toContain("readErrands<ErrandRow>(uid, mapIds.current,");
    expect(fn).toContain('from("princely_errands")');
    expect(fn).toMatch(/if \(!data \|\| !rtGate\.current\.isCurrent\(epoch\)\) return;/);
    // the only call passes the user of the map load (null for a guest)
    expect(src.match(/loadErrands\([^)]*\)/g)).toEqual(["loadErrands(epoch, uid)"]);
    // no direct write: Hofdienst is written only through the function princely_errand
    expect(src).not.toMatch(/from\("princely_errands"\)\s*\.(insert|update|upsert|delete)/);
  });
});
