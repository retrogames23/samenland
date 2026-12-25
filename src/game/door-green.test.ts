import { afterEach, describe, expect, it } from "vitest";
import { nightPairs } from "./building-sprites";
import { DOORS } from "./door-green";
import { doorGreen } from "./feasts";
import { HOME_SIZES } from "./households";
import { setRealm } from "./time";

describe("door greenery", () => {
  afterEach(() => setRealm("europe"));
  it("hangs from Christmas Eve 20:00 through Epiphany, birches only at Whitsun", () => {
    setRealm("europe"); // Europe/Berlin
    const at = (s: string) => doorGreen(Date.parse(s));
    expect(at("2026-12-24T18:30:00Z")).toBeNull();
    expect(at("2026-12-24T19:30:00Z")).toBe("winter");
    for (const d of ["2026-12-25", "2026-12-28", "2026-12-31", "2027-01-01", "2027-01-05", "2027-01-06"]) expect(at(`${d}T11:00:00Z`)).toBe("winter");
    expect(at("2027-01-07T11:00:00Z")).toBeNull();
    expect(at("2027-05-30T11:00:00Z")).toBe("birch");
    expect(at("2027-05-31T11:00:00Z")).toBeNull();
  });
  it("knows a door inside the picture for every house painting", () => {
    const homes = nightPairs().filter((p) => p.kind in HOME_SIZES && !["inn", "bakery"].includes(p.kind));
    expect(homes.length).toBeGreaterThan(45);
    for (const p of homes) {
      const key = p.slot > 0 ? `${p.style}-${p.kind}-${p.slot + 1}` : p.style === "grain" ? p.kind : `${p.style}-${p.kind}`, doors = DOORS[key];
      expect(doors, key).toBeDefined();
      for (const [x0, x1, top, foot] of doors!) { expect(x0 >= 0 && x1 > x0 && x1 <= p.crop[2], key).toBe(true); expect(top >= 0 && foot > top && foot <= p.crop[3], key).toBe(true); }
    }
  });
});
