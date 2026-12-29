// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DICT } from "@/game/i18n";
import { PROFILE } from "@/game/lang/profile";
import type { Seed } from "@/game/world";
import { TownProfile } from "./TownProfile";

const t0 = Date.UTC(2026, 10, 20);
const mk = (id: string, x: number): Seed => ({ id, name: id, owner: id, x, y: 512, hue: 0, realm: "europe", user_id: `u-${id}`, created_at: new Date(t0).toISOString(), roads: [] }) as Seed;
const text = (a: Seed, b: Seed) => { render(<TownProfile t={DICT.de} lang="de" town={b} me={a} seeds={[a, b]} now={t0 + 9e8} onLook={() => {}} onClose={() => {}} />); return document.body.textContent!; };
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver; // jsdom has none
afterEach(cleanup);

describe("TownProfile", () => {
  it("nennt den Grund, wenn keine direkte Straße möglich ist, sonst „noch keine Straße“", () => {
    const d = PROFILE.de;
    expect(text(mk("a", 400), mk("c", 530))).toContain(d.far(130, 120)); cleanup();
    const near = text(mk("a", 400), mk("b", 460));
    expect(near).toContain(d.noRoad); expect(near).not.toContain("Reichweite");
  });
});
