import type * as Kopplung from "@/game/versorgung/kopplung";
/**
 * For tests of the uncoupled path (FT3-3 P3, FT4 E1 before the public date): only `lab` and what a test adds are coupled. Use it as
 *   vi.mock("@/game/versorgung/kopplung", async (echt) => (await import("./kopplung.testkit")).nurLab(await echt()));
 */
export const nurLab = (echt: typeof Kopplung): typeof Kopplung => ({
  ...echt, istGekoppelt: (karte) => karte === "lab" || (!!karte && echt.KOPPLUNG_TEST.has(karte)), gekoppelteKarten: () => [...new Set(["lab", ...echt.KOPPLUNG_TEST])],
});
