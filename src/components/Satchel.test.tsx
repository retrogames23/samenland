// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, it, vi } from "vitest";
import { SATCHEL } from "@/game/lang/satchel";
import { VILLAGE_TALK } from "@/game/lang/village-talk";
import { EMPTY_SATCHEL, ITEMS, keepSatchel, readSatchel, thingsIn } from "@/game/satchel";
import { ITEM_PICTURE } from "@/game/satchel-pictures";
import { clock } from "@/game/time";
import { SatchelBag } from "./Satchel";
import { VillageTalk } from "./VillageTalk";
import { WaysideTalk } from "./WaysideTalk";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const T = SATCHEL.de, D = 864e5;
beforeEach(() => localStorage.clear());
async function show(ui: ReactNode) {
  const box = document.createElement("div"), root = createRoot(box);
  await act(async () => root.render(ui));
  return { box, draw: (u: ReactNode) => act(async () => root.render(u)), tap: (text: string) => act(async () => { const b = [...box.querySelectorAll("button")].find((x) => x.textContent?.includes(text)); if (!b) throw new Error(`no button: ${text}`); b.click(); }), end: () => act(async () => root.unmount()) };
}
it("bread from the baker lies in the satchel and can be given to the fiddler", async () => {
  const a = await show(<VillageTalk uid="me" place="v:1" lang="de" trade="baecker" sex="f" start="start" onAnswer={vi.fn()} onLeave={vi.fn()} />);
  expect(a.box.textContent).not.toContain(T.items.brot.ask);
  await a.tap(VILLAGE_TALK.de.baecker.ask.b); await a.tap(T.items.brot.ask);
  expect(a.box.textContent).toContain(T.items.brot.say); expect(a.box.textContent).not.toContain(T.items.brot.ask); await a.end();
  const bag = await show(<SatchelBag uid="me" lang="de" />); await bag.tap(T.title);
  expect(bag.box.textContent).toContain(T.items.brot.note); expect(bag.box.textContent!.split(T.empty).length - 1).toBe(3); await bag.end();
  const way = (node: string) => <WaysideTalk uid="me" lang="de" way={{ key: "spielmann", x: 0, y: 0, id: "s" }} node={node} path={[]} onNode={vi.fn()} onLeave={vi.fn()} />;
  const s = await show(way("start")); await s.tap(T.items.brot.give);
  expect(s.box.textContent).toContain(T.gifts["spielmann:brot"].say); expect(thingsIn(readSatchel("me"))).toEqual([]); await s.end();
});
it("the innkeeper first tells what became of the gift, then greets as ever", async () => {
  keepSatchel("me", { ...EMPTY_SATCHEL, gave: { "wirt:v:1/theriak": clock() - 8 * D } });
  const ui = <VillageTalk uid="me" place="v:1" lang="de" trade="wirt" sex="m" start="ra" onAnswer={vi.fn()} onLeave={vi.fn()} />;
  const a = await show(ui); expect(a.box.textContent).toContain(T.gifts["wirt:theriak"].thanks); await a.tap(T.more);
  expect(a.box.textContent).toContain(VILLAGE_TALK.de.wirt.say.ra); await a.end();
  const b = await show(ui); expect(b.box.textContent).not.toContain(T.gifts["wirt:theriak"].thanks); await b.end();
});
it("a bowl filled two weeks ago is found empty in the hut", async () => {
  keepSatchel("me", { ...EMPTY_SATCHEL, gave: { "huette:1:2/brot": clock() - 14 * D } });
  const a = await show(<WaysideTalk uid="me" lang="de" way={{ key: "huette", x: 0, y: 0, id: "h", place: "1:2" }} node="r1a" path={[]} onNode={vi.fn()} onLeave={vi.fn()} />);
  await a.tap(T.look); expect(a.box.textContent).toContain("Haselnuss"); await a.end();
});
it("every thing in the satchel shows its own picture, an empty place none", async () => {
  expect(new Set(ITEMS.map((i) => ITEM_PICTURE[i])).size).toBe(ITEMS.length);
  const shown = async () => { const bag = await show(<SatchelBag uid="me" lang="de" />); await bag.tap(T.title); const p = [...bag.box.querySelectorAll("li")].map((li) => [li.querySelector("img")?.getAttribute("src") ?? null, li.textContent]); await bag.end(); return p; };
  expect((await shown()).map(([src]) => src)).toEqual([null, null, null, null]);
  keepSatchel("me", { ...EMPTY_SATCHEL, got: Object.fromEntries(ITEMS.map((i, n) => [i, clock() - (9 - n)])) });
  const full = await shown();
  ITEMS.forEach((i, n) => { expect(full[n]![0]).toBe(ITEM_PICTURE[i]); expect(full[n]![1]).toContain(T.items[i].name); });
});
