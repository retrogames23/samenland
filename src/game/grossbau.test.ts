/** Dom, Universität, Börse und Klostergarten ab Kleinstadt (grossbau-ab.ts, Beschluss B vom 02.01.2027): abgeschaltet; ab dem gemeinsamen Zeitpunkt nur der Rang dieser vier. */
import { afterEach, expect, it } from "vitest";
import { rankUnlocks, stageUnlocks } from "@/components/Outlook";
import { MONUMENT_PRICE, MONUMENT_RANK, monumentRank, needRankOf } from "./economy";
import { GROSSBAUTEN, grossbauSince } from "./grossbau-ab";
import { HANDELSABGABE_SINCE, HANDELSABGABE_TEST } from "./handelsabgabe-ab";
import { offerFor } from "./simulation/engine";
import { MONUMENT_KEYS } from "./world";

const AB = Date.UTC(2027, 4, 1), R = "europe";
afterEach(() => { delete HANDELSABGABE_TEST[R]; });

it("abgeschaltet: kein Zeitpunkt, jeder Rang wie bisher, auch weit in der Zukunft und ohne Karte", () => {
  expect(HANDELSABGABE_SINCE).toBeNull(); expect(grossbauSince(R)).toBeNull();
  for (const k of MONUMENT_KEYS) for (const at of [0, AB, 8e15]) { expect(monumentRank(k, R, at), k).toBe(MONUMENT_RANK[k]); expect(needRankOf(`${k}1`, { realm: R, at }), k).toBe(needRankOf(`${k}1`)); }
  for (const k of GROSSBAUTEN) expect(needRankOf(`${k}1`)).toBe(4);
});
it("ab dem gemeinsamen Zeitpunkt: genau die vier ab Kleinstadt, auf die Millisekunde; die Oper bleibt bei der Hansestadt, alles andere gleich; spätere Stufen brauchen weiter keinen Rang", () => {
  HANDELSABGABE_TEST[R] = AB;
  for (const k of MONUMENT_KEYS) { const gross = (GROSSBAUTEN as readonly string[]).includes(k); expect(monumentRank(k, R, AB - 1), k).toBe(MONUMENT_RANK[k]); expect(monumentRank(k, R, AB), k).toBe(gross ? 3 : MONUMENT_RANK[k]); expect(monumentRank(k, null, AB), k).toBe(MONUMENT_RANK[k]); expect(needRankOf(`${k}2`, { realm: R, at: AB })).toBe(0); }
  for (const it of ["school", "fountain1", "chest4", "rank3", "title3", "guard", "markethall"]) expect(needRankOf(it, { realm: R, at: AB }), it).toBe(needRankOf(it));
});
it("der Ausblick nennt sie bei der Kleinstadt, jede genau einmal über alle Ränge; das Angebot der Simulation folgt derselben Regel, Preise bleiben", () => {
  HANDELSABGABE_TEST[R] = AB; const wann = { realm: R, at: AB }; expect(rankUnlocks(3, null, "grain", wann).monuments).toEqual(expect.arrayContaining([...GROSSBAUTEN])); expect(rankUnlocks(4, null, "grain", wann).monuments).toEqual([]);
  expect([0, 1, 2, 3, 4, 5].flatMap((r) => rankUnlocks(r, null, "grain", wann).monuments).sort()).toEqual([0, 1, 2, 3, 4, 5].flatMap((r) => stageUnlocks(r, null, "grain").monuments).sort());
  const vor = offerFor("trade", "grain"), nach = offerFor("trade", "grain", AB); expect(nach.map(({ item, cost }) => [item, cost])).toEqual(vor.map(({ item, cost }) => [item, cost])); expect(nach.filter((o, i) => o.rank !== vor[i]!.rank).map((o) => o.item)).toEqual(vor.filter((o) => /^(cathedral|university|exchange|orangery)\d$/.test(o.item)).map((o) => o.item)); expect(MONUMENT_PRICE["cathedral1"]).toBe(800);
});
