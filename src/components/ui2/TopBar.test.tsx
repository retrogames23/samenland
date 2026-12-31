// @vitest-environment jsdom
// "Anmelden" in the top bar asks for the sign-in, not for a village: a signed-in player on a map without an own village has no such button.
import { readFileSync } from "node:fs";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TopBar } from "./TopBar";

afterEach(cleanup);
const show = (guest: boolean, onSignIn?: () => void) =>
  render(
    <TopBar guest={guest} title="Samenland" sub="" progress={null} progressLabel="" date={["", ""]} onIdentity={() => {}} identityLabel="Dorf"
      onSignIn={onSignIn} signIn="Anmelden" onHelp={() => {}} help="Hilfe" onSettings={() => {}} settings="Einstellungen" settingsOpen={false} />,
  );
const button = () => screen.queryByRole("button", { name: "Anmelden" });

describe("TopBar: Anmelden", () => {
  it("signed out without a village: the button is there and works", () => {
    const click = vi.fn(); show(true, click); button()!.click();
    expect(click).toHaveBeenCalledTimes(1);
  });
  it("signed in on a map without an own village: no button, and the village button stays off", () => {
    show(true);
    expect(button()).toBeNull();
    expect((screen.getByRole("button", { name: "Dorf" }) as HTMLButtonElement).disabled).toBe(true);
  });
  it("Game.tsx offers the sign-in only without a signed-in player", () => {
    const src = readFileSync(new globalThis.URL("../Game.tsx", import.meta.url), "utf8");
    expect(src).toContain("onSignIn={userId ? undefined : () => setAuthOpen(true)}");
  });
});
