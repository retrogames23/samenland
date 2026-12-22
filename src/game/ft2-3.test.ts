// FT2-3 Ortstag: the booking day of the market sale as the client shows it (ft2-3.ts) and the delivered values of migration 0217.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FT2_3_DAY, FT2_3_FIRST, marketDate, realmDate } from "./ft2-3";
import { REALM_TZ, type Realm } from "./time";

const src = (p: string) => readFileSync(new globalThis.URL(`../../${p}`, import.meta.url), "utf8");
const iso = (s: string) => Date.parse(s);
/** each map's own midnight of the 4th of January 2027 (Stephan, 22.12.2026) */
const SWITCH: Record<Realm, number> = {
  asia: iso("2027-01-03T15:00:00Z"), "asia-2": iso("2027-01-03T15:00:00Z"),
  europe: iso("2027-01-03T23:00:00Z"), "europe-2": iso("2027-01-03T23:00:00Z"), "europe-3": iso("2027-01-03T23:00:00Z"),
  "europe-4": iso("2027-01-03T23:00:00Z"), "europe-5": iso("2027-01-03T23:00:00Z"), lab: iso("2027-01-03T23:00:00Z"),
  "us-east": iso("2027-01-04T05:00:00Z"), "us-east-2": iso("2027-01-04T05:00:00Z"),
  "us-west": iso("2027-01-04T08:00:00Z"), "us-west-2": iso("2027-01-04T08:00:00Z"),
};
const ALL = Object.keys(REALM_TZ) as Realm[];

describe("FT2-3 switch", () => {
  it("is Monday, 2027-01-04, and every map switches at its own midnight", () => {
    expect(FT2_3_DAY).toBe("2027-01-04");
    expect(new Date(`${FT2_3_DAY}T12:00:00Z`).getUTCDay()).toBe(1);
    expect(Object.keys(SWITCH).sort()).toEqual([...ALL].sort());
    for (const r of ALL) {
      const at = SWITCH[r];
      expect([realmDate(r, at - 1), realmDate(r, at)], r).toEqual(["2027-01-03", "2027-01-04"]);
      expect(marketDate(r, at), r).toBe("2027-01-04");
      expect(marketDate(r, at - 1), r).toBe(new Date(at - 1).toISOString().slice(0, 10)); // before: the UTC day
    }
    expect(FT2_3_FIRST).toBe(Math.min(...Object.values(SWITCH)));
  });
  it("the evening before in the US still carries the UTC day of the 4th (accepted, no exception)", () => {
    expect(marketDate("us-west", iso("2027-01-04T01:00:00Z"))).toBe("2027-01-04"); // Sunday 17:00 in Los Angeles
    expect(realmDate("us-west", iso("2027-01-04T01:00:00Z"))).toBe("2027-01-03");
    expect(marketDate("us-east", iso("2027-01-04T00:00:00Z"))).toBe("2027-01-04"); // Sunday 19:00 in New York
    expect(marketDate("us-east", iso("2027-01-03T23:59:59Z"))).toBe("2027-01-03");
  });
  it("US west, the exact edge: 15:59:59 on Sunday books the 3rd, 16:00:00 already the 4th, and local midnight meets that same 4th", () => {
    const wall = (t: number) => new Intl.DateTimeFormat("en-GB", { timeZone: "America/Los_Angeles", weekday: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).format(new Date(t));
    const before = iso("2027-01-03T23:59:59Z"), edge = iso("2027-01-04T00:00:00Z"), last = iso("2027-01-04T07:59:59Z"), midnight = iso("2027-01-04T08:00:00Z");
    expect([before, edge, last, midnight].map(wall)).toEqual(["Sun 15:59:59", "Sun 16:00:00", "Sun 23:59:59", "Mon 00:00:00"]);
    for (const r of ["us-west", "us-west-2"] as Realm[]) {
      expect([before, edge, last].map((t) => realmDate(r, t)), r).toEqual(["2027-01-03", "2027-01-03", "2027-01-03"]);
      expect([before, edge, last, midnight].map((t) => marketDate(r, t)), r).toEqual(["2027-01-03", "2027-01-04", "2027-01-04", "2027-01-04"]);
      // the lost day ends at the next local midnight
      expect([marketDate(r, midnight + 864e5 - 1000), marketDate(r, midnight + 864e5)], r).toEqual(["2027-01-04", "2027-01-05"]);
    }
  });
  it("without a date it stays the UTC day for ever", () => {
    for (const r of ALL) expect(marketDate(r, iso("2027-06-01T23:30:00Z"), null)).toBe("2027-06-01");
  });
  it("follows the map's calendar over daylight saving (23 and 25 hour days)", () => {
    expect(marketDate("europe", iso("2027-03-28T21:59:59Z"))).toBe("2027-03-28");
    expect(marketDate("europe", iso("2027-03-28T22:00:00Z"))).toBe("2027-03-29");
    expect(marketDate("europe", iso("2027-10-31T22:59:59Z"))).toBe("2027-10-31");
    expect(marketDate("europe", iso("2027-10-31T23:00:00Z"))).toBe("2027-11-01");
    expect(marketDate("us-west", iso("2027-03-15T06:59:59Z"))).toBe("2027-03-14");
    expect(marketDate("us-west", iso("2027-03-15T07:00:00Z"))).toBe("2027-03-15");
  });
});

describe("FT2-3 one value for code and database", () => {
  const m = src("drizzle/migrations/0217_ft2_3_ortstag.sql");
  it("the migration carries the code's day and its first midnight, and keeps 48 hours before it", () => {
    expect([...new Set([...m.matchAll(/DATE '([0-9-]+)'/g)].map((x) => x[1]))]).toEqual([FT2_3_DAY]);
    const first = [...m.matchAll(/timestamptz '([^']+)'/g)].map((x) => Date.parse(x[1]!.replace(" ", "T").replace("+00", "Z")));
    expect(first).toEqual([FT2_3_FIRST]);
    expect(m).toContain("clock_timestamp() > erste - interval '48 hours'");
    expect(new Date(FT2_3_FIRST! - 48 * 3600e3).toISOString()).toBe("2027-01-01T15:00:00.000Z");
    expect(m).toContain("2027-01-01 15:00 UTC (16:00 Berliner Zeit)");
  });
  it("the check scripts name the same values and only read", () => {
    const z = src("docs/sql/0217/zustand.sql"), n = src("docs/sql/0217/nachpruefung.sql");
    expect(z).toContain(`stichtag = '${FT2_3_DAY}' AS passt`);
    expect(z).toContain("timestamptz '2027-01-03 15:00:00+00' - interval '48 hours' AS frist_offen");
    expect(n).toContain(`ortstag >= DATE '${FT2_3_DAY}'`);
    for (const t of [z, n]) { expect(t).toMatch(/^BEGIN TRANSACTION READ ONLY;$/m); expect(t.trimEnd().endsWith("ROLLBACK;")).toBe(true); }
  });
});

describe("FT2-3 client and server path", () => {
  it("the button reads the map's booking day and no UTC date of its own; the day is never sent", () => {
    const game = src("src/components/Game.tsx"), server = src("src/lib/market.server.ts");
    expect(game).toContain("marketDate(my.realm as Realm, clock())");
    expect(game).not.toMatch(/const today = new Date\(clock\(\)\)\.toISOString/);
    expect(game).toMatch(/res\?\.code === "today" \? t\.goods\.marketDone : t\.goods\.marketFail/);
    expect(server).toContain(".insert({ seed_id: id, user_id: userId, small: !big })");
  });
});
