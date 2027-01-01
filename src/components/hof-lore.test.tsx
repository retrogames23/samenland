// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Hof } from "./ui2/World";

const text = { now: "n", none: "-", past: "p", count: () => "", fulfilled: "f", lore: "Aus der Geschichte" };
describe("history notes under Welt › Hof", () => {
  afterEach(cleanup);
  it("stand at the open and at every fulfilled decree", () => {
    render(<Hof open={{ step: 2, text: "Brief", reward: "40", lore: "Wissen B" }} done={[{ step: 1, text: "Wunder", reward: "40", lore: "Wissen A" }]} total={12} text={text} />);
    expect(screen.getAllByTestId("edict-lore").map((x) => x.textContent)).toEqual(["Aus der Geschichte: Wissen B", "Aus der Geschichte: Wissen A"]);
  });
  it("without a note nothing is shown", () => {
    render(<Hof open={{ step: 2, text: "Brief", reward: "40" }} done={[]} total={12} text={text} />);
    expect(screen.queryByTestId("edict-lore")).toBeNull();
  });
});
