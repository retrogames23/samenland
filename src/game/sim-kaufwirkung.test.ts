import { expect, it } from "vitest";
import { kaufwirkung } from "./simulation/kaufwirkung";

it("misst je Kauf Steuer, Haushalte und Krankheit gegen dasselbe Dorf ohne ihn; ein Bau ohne Rechenwirkung misst null", () => {
  const r = kaufwirkung("grain", "farm", 60, 60, 20), z = Object.fromEntries(r.zeilen.map((x) => [x.item, x]));
  expect(z["hunter"]!.steuerTag).toBeGreaterThan(0); expect(z["herbs"]!.gesuender).toBeGreaterThan(0); expect(z["spital1"]!.gesuender).toBeGreaterThan(0);
  expect(z["waage1"]).toMatchObject({ steuerTag: 0, haushalte: 0, gesuender: 0, kontor: 15, materialHolz: 60, materialStein: 40 }); expect(z["granary2"]).toMatchObject({ holzlager: 150, steinlager: 150 }); expect(z["hunter"]!.wohlstand).toBeGreaterThan(0); expect(z["rank2"]).toMatchObject({ steuerTag: 0, wohlstand: 0, vorratTage: 0 }); expect(z["granary3"]).toBeUndefined(); expect(z["harvest1"]).toBeUndefined();
}, 300000);
