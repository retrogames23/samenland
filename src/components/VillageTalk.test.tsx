// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { VILLAGE_TALK } from "@/game/lang/village-talk";
import { CORE_URLS } from "@/game/assets";
import { TRADES } from "@/game/village-talk";
import { TALK_PICTURE } from "@/game/village-talk-pictures";
import { VillageTalk } from "./VillageTalk";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
it("offers three answers, tells the one given and then only the farewell", async () => {
  const box = document.createElement("div"), root = createRoot(box), said = vi.fn(), left = vi.fn(), T = VILLAGE_TALK.de.wirt;
  await act(async () => root.render(<VillageTalk uid={null} place="v:1" lang="de" trade="wirt" sex="f" start="start" onAnswer={said} onLeave={left} />));
  expect(box.textContent).toContain("Die Wirtin"); expect(box.querySelector("img")?.getAttribute("src")).toBe(TALK_PICTURE.wirt); expect(new Set(TRADES.map((t) => TALK_PICTURE[t])).size).toBe(4); const b = () => [...box.querySelectorAll("button")]; expect(b()).toHaveLength(4);
  await act(async () => b()[1]!.click());
  expect(said).toHaveBeenCalledWith("b"); expect(box.textContent).toContain(T.say.b); expect(b()).toHaveLength(1);
  await act(async () => b()[0]!.click()); expect(left).toHaveBeenCalledOnce();
  await act(async () => root.unmount());
});
it("fetches the rooms only when a conversation opens, never on every first visit", () => {
  for (const t of TRADES) expect(CORE_URLS).not.toContain(TALK_PICTURE[t]);
});
