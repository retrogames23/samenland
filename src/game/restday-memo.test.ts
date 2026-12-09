import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setRealm, type Realm } from "./time";
import { setLabFeast } from "./lab-ctl";
import { isRestDay, restDayNow } from "./feasts";

/**
 * isRestDay keeps its last answer (feasts.ts). The answer may be reused only for the same moment, the same realm time
 * zone and the same lab feast; these tests hold the memo against the rule computed afresh (restDayNow) at every point
 * where one of the three changes while the others stay.
 */
const Z = (iso: string) => Date.parse(iso);
const REALMS: Realm[] = ["europe", "asia", "us-west", "us-east", "lab"];
/** Every answer checked twice against the fresh rule — the second call is the reused one. */
const same = (t: number) => { const ref = restDayNow(t); expect(isRestDay(t)).toBe(ref); expect(isRestDay(t)).toBe(ref); return ref; };

beforeEach(() => { setRealm("europe"); setLabFeast(null); });
afterEach(() => { setLabFeast(null); setRealm("europe"); vi.restoreAllMocks(); });

describe("isRestDay memo: Sunday and working day", () => {
  it("Sunday rests, Wednesday works", () => {
    expect(same(Z("2026-12-06T11:00:00Z"))).toBe(true);   // Sunday noon in Berlin
    expect(same(Z("2026-12-09T11:00:00Z"))).toBe(false);  // Wednesday
    expect(same(Z("2026-12-06T11:00:00Z"))).toBe(true);   // and back: the Wednesday answer is not kept for Sunday
  });
  it("the day begins and ends at the realm's midnight, to the millisecond", () => {
    const start = Z("2026-12-05T23:00:00Z"), end = Z("2026-12-06T23:00:00Z"); // Sunday 6 Dec in Berlin (UTC+1)
    expect(same(start - 1)).toBe(false);
    expect(same(start)).toBe(true);
    expect(same(end - 1)).toBe(true);
    expect(same(end)).toBe(false);
    setRealm("asia"); // Sunday 6 Dec in Tokyo (UTC+9)
    const jStart = Z("2026-12-05T15:00:00Z"), jEnd = Z("2026-12-06T15:00:00Z");
    expect(same(jStart - 1)).toBe(false);
    expect(same(jStart)).toBe(true);
    expect(same(jEnd - 1)).toBe(true);
    expect(same(jEnd)).toBe(false);
  });
});

describe("isRestDay memo: feasts", () => {
  it("a commanded feast on a weekday rests, the day after works, Shrovetide works", () => {
    expect(same(Z("2026-11-11T11:00:00Z"))).toBe(true);   // Martinmas, a Wednesday
    expect(same(Z("2026-11-12T11:00:00Z"))).toBe(false);
    expect(same(Z("2027-02-23T11:00:00Z"))).toBe(false);  // Shrovetide: a feast, but no rest
    expect(same(Z("2027-04-09T11:00:00Z"))).toBe(true);   // Good Friday (movable)
  });
  it("Christmas Eve turns into the feast at 20:00 realm time", () => {
    const eight = Z("2026-12-24T19:00:00Z"); // Thursday 20:00 in Berlin
    expect(same(eight - 1)).toBe(false);
    expect(same(eight)).toBe(true);
  });
  it("the lab feast is part of the answer: set, changed and cleared at one and the same moment", () => {
    const wed = Z("2026-12-09T11:00:00Z");
    setRealm("lab");
    expect(same(wed)).toBe(false);
    setLabFeast("easter");      expect(same(wed)).toBe(true);   // commanded rest
    setLabFeast("shrovetide");  expect(same(wed)).toBe(false);  // feast without rest
    setLabFeast("martinmas");   expect(same(wed)).toBe(true);
    setLabFeast(null);          expect(same(wed)).toBe(false);
  });
  it("a lab feast never reaches a public map, and is back on return to the lab", () => {
    const wed = Z("2026-12-09T11:00:00Z");
    setRealm("lab"); setLabFeast("easter");
    expect(same(wed)).toBe(true);
    setRealm("europe"); // same time zone as the lab, same moment: only the lab feast differs
    expect(same(wed)).toBe(false);
    setRealm("lab");
    expect(same(wed)).toBe(true);
  });
});

describe("isRestDay memo: map change", () => {
  it("identical timestamp, other time zone: no answer of the previous map", () => {
    const t = Z("2026-12-05T16:00:00Z"); // Saturday 17:00 in Berlin, Sunday 01:00 in Tokyo, Saturday 08:00 in Los Angeles
    expect(same(t)).toBe(false);
    setRealm("asia");    expect(same(t)).toBe(true);
    setRealm("us-west"); expect(same(t)).toBe(false);
    setRealm("asia");    expect(same(t)).toBe(true);
    setRealm("europe");  expect(same(t)).toBe(false);
    const u = Z("2026-12-06T07:00:00Z"); // Sunday 08:00 in Berlin, Saturday 23:00 in Los Angeles
    expect(same(u)).toBe(true);
    setRealm("us-west"); expect(same(u)).toBe(false);
    setRealm("europe");  expect(same(u)).toBe(true);
  });
  it("maps of one time zone share the answer (Europe I and II are the same calendar)", () => {
    const t = Z("2026-12-06T11:00:00Z");
    expect(same(t)).toBe(true);
    setRealm("europe-2"); expect(same(t)).toBe(true);
  });
});

describe("isRestDay memo: equal to the rule everywhere", () => {
  it("sweeps Christmas, Easter and both clock changes on every map", () => {
    const spans: [string, string, number][] = [
      ["2026-12-19T00:00:00Z", "2027-01-08T00:00:00Z", 47],  // Christmas Eve 20:00, Christmas, Epiphany, three Sundays
      ["2027-03-12T00:00:00Z", "2027-03-16T00:00:00Z", 31],  // US clock change (14 March)
      ["2027-03-26T00:00:00Z", "2027-04-14T00:00:00Z", 53],  // EU clock change (28 March), Palm Sunday, Good Friday, Easter
    ];
    let checked = 0, rests = 0;
    for (const r of REALMS) {
      setRealm(r);
      for (const [a, b, step] of spans) for (let t = Z(a); t < Z(b); t += step * 60000) { if (same(t)) rests++; checked++; }
    }
    expect(checked).toBeGreaterThan(5000);
    expect(rests).toBeGreaterThan(500); // the sweep really crosses rest days
    expect(rests).toBeLessThan(checked);
  });
  it("the same timestamps asked map after map", () => {
    for (let t = Z("2026-12-05T00:00:00Z"); t < Z("2026-12-07T12:00:00Z"); t += 61 * 60000)
      for (const r of REALMS) { setRealm(r); same(t); }
  });
});

describe("isRestDay memo: it is actually used", () => {
  it("a repeated question runs no formatter; another moment, map or lab feast does", () => {
    // `format` is an accessor on the prototype: every `.format(…)` call reads it once
    const proto = Intl.DateTimeFormat.prototype, desc = Object.getOwnPropertyDescriptor(proto, "format")!;
    let reads = 0;
    Object.defineProperty(proto, "format", { ...desc, get(this: Intl.DateTimeFormat) { reads++; return desc.get!.call(this) as unknown; } });
    const parts = vi.spyOn(proto, "formatToParts");
    const runs = () => reads + parts.mock.calls.length;
    try {
      const t = Z("2026-12-09T11:00:00Z");
      isRestDay(t);
      const first = runs();
      expect(first).toBeGreaterThan(0);
      for (let i = 0; i < 100; i++) isRestDay(t);
      expect(runs()).toBe(first);
      isRestDay(t + 1);                       const second = runs(); expect(second).toBeGreaterThan(first);
      setRealm("asia"); isRestDay(t + 1);     const third = runs();  expect(third).toBeGreaterThan(second);
      setRealm("lab"); isRestDay(t + 1);      const fourth = runs(); // Berlin time again, but another key than Tokyo's
      expect(fourth).toBeGreaterThan(third);
      // the lab feast decides without any formatter — the proof that it is part of the key is the changed answer
      expect(isRestDay(t + 1)).toBe(false);
      setLabFeast("easter");
      expect(isRestDay(t + 1)).toBe(true);
    } finally { Object.defineProperty(proto, "format", desc); }
  });
});
