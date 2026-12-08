import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

// supabase.rpc loses `this` when assigned unbound — broke Spital/Waage placement on 2026-12-04.
describe("supabase.rpc binding", () => {
  it("Game.tsx never takes supabase.rpc unbound", () => {
    const src = readFileSync("src/components/Game.tsx", "utf8");
    expect(src.match(/supabase\.rpc\s+as\s+unknown/g) ?? []).toEqual([]);
    expect(src.match(/=\s*supabase\.rpc\s*;/g) ?? []).toEqual([]);
  });
});
