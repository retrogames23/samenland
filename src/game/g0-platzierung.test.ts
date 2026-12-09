// G0 – Gemeindebauten auf der Karte: the placement rule (canPlaceCivic, the same function in the browser and on the
// server), the stored tile in the world model (specialSites, structureAt), the stage shown on the tile and its build
// progress over time (civicView), and that a village without a Gemeindebau tile is exactly the village it was before.
import { describe, expect, it } from "vitest";
import { canPlaceCivic, civicChainOf, civicSiteOf, civicSitesAt, civicStagesOf, isCivicChain, nearWonder, opensChain, CIVIC_CERT_MINUTES, type CivicSiteRow } from "./civic-site";
import { canPlaceSpecial, civicView, isCivicKind, specialSites, structureAt, CIVIC_SITE_KIND, MAP, type CivicSite, type Seed } from "./world";
import { CIVIC_STAGES } from "./civic";
import { wonders } from "./wonders";
import { economyWorldAt, type EconomyWorld } from "./economy-world";
import { spriteUrl, hasNightSprite, civicPaintings } from "./building-sprites";

const H = 3.6e6, D = 24 * H;
const NOW = Date.parse("2026-12-01T12:00:00Z");
const T0 = NOW - 20 * D;
const mk = (id: string, x: number, y: number, extra: Partial<Seed> = {}): Seed => ({ id, x, y, name: id, created_at: new Date(T0).toISOString(), ...extra }) as Seed;
/** A free tile for a Gemeindebau near the village (searched, so the test does not depend on the terrain of one spot). */
const freeTile = (s: Seed, seeds: Seed[], skip: [number, number][] = []): [number, number] => {
  for (let r = 2; r < 9; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const x = s.x + dx, y = s.y + dy;
    if (skip.some(([a, b]) => a === x && b === y)) continue;
    if (canPlaceCivic("spital", x, y, s, seeds, NOW) === null) return [x, y];
  }
  throw new Error("no free tile");
};
const home = mk("a", 500, 500);
const site = (chain: "spital" | "waage", x: number, y: number, o: Partial<CivicSite> = {}): CivicSite => ({ chain, x, y, at: NOW - 5 * D, ...o });

describe("G0 Ketten und Stufen", () => {
  it("zwei Ketten, je eine Kachel; die erste Stufe einer Kette öffnet den Standort", () => {
    expect(CIVIC_STAGES.map(civicChainOf)).toEqual(["spital", "spital", "spital", "waage", "waage"]);
    expect(civicStagesOf("spital")).toEqual(["spital1", "spital2", "spital3"]);
    expect(civicStagesOf("waage")).toEqual(["waage1", "waage2"]);
    expect(CIVIC_STAGES.filter(opensChain)).toEqual(["spital1", "waage1"]);
    expect(CIVIC_SITE_KIND).toEqual({ spital: "spital1", waage: "waage1" });
    expect(isCivicChain("spital") && isCivicChain("waage") && !isCivicChain("spital1") && !isCivicChain("herbs")).toBe(true);
    for (const s of CIVIC_STAGES) expect(isCivicKind(s)).toBe(true);
    expect(isCivicKind("herbs" as never)).toBe(false);
    expect(CIVIC_CERT_MINUTES).toBe(15);
  });
  it("jede Stufe hat ihr Bild und ihre Nachtmaske als Kartenobjekt", () => {
    for (const s of CIVIC_STAGES) { expect(spriteUrl(s)).toBe(civicPaintings[s].url); expect(hasNightSprite(s)).toBe(true); }
  });
});

describe("G0 Platzierung (canPlaceCivic)", () => {
  it("gleiche Regeln wie jedes gekaufte 1×1-Gebäude: wo ein Kräutergarten stehen darf, darf der Gemeindebau stehen — außer am Naturwunder", () => {
    let free = 0;
    for (let dy = -9; dy <= 9; dy++) for (let dx = -9; dx <= 9; dx++) {
      const x = home.x + dx, y = home.y + dy;
      const a = canPlaceSpecial("herbs", x, y, home, [home], NOW), b = canPlaceCivic("spital", x, y, home, [home], NOW), c = canPlaceCivic("waage", x, y, home, [home], NOW);
      expect(c).toBe(b);
      if (nearWonder(x, y)) expect(b).not.toBeNull(); else expect(b).toBe(a);
      if (b === null) free++;
    }
    expect(free).toBeGreaterThan(10);
  });
  it("das Dorfzentrum und fremder Boden sind nicht frei; außerhalb der Karte ist kein Grund", () => {
    expect(canPlaceCivic("spital", home.x, home.y, home, [home], NOW)).toBe("taken");
    expect(canPlaceCivic("spital", home.x + 60, home.y, home, [home], NOW)).toBe("far");
    expect(canPlaceCivic("spital", -1, 5, home, [home], NOW)).toBe("ground");
    expect(canPlaceCivic("spital", 5, MAP, home, [home], NOW)).toBe("ground");
    expect(canPlaceCivic("spital", 500.5, 500, home, [home], NOW)).toBe("ground");
  });
  it("ein Naturwunder und die acht Kacheln darum bleiben frei von Gemeindebauten", () => {
    const w = wonders()[0]!;
    const s = mk("w", w.x + 3, w.y);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      expect(nearWonder(w.x + dx, w.y + dy)).toBe(true);
      expect(canPlaceCivic("spital", w.x + dx, w.y + dy, s, [s], NOW)).not.toBeNull();
    }
    expect(nearWonder(w.x + 2, w.y)).toBe(false);
  });
  it("ein gepflanzter Baum sperrt die Kachel wie bei jedem Gebäude", () => {
    const [x, y] = freeTile(home, [home]);
    expect(canPlaceCivic("spital", x, y, home, [home], NOW, [{ x, y }])).not.toBeNull();
    expect(canPlaceCivic("spital", x, y, home, [home], NOW, [{ x: x + 1, y }])).toBeNull();
  });
  it("je Kette ein Standort: steht die Kette, gibt es keinen zweiten Platz; die andere Kette nimmt eine andere Kachel", () => {
    const [x, y] = freeTile(home, [home]);
    const s = mk("a", 500, 500, { civic: [site("spital", x, y)] });
    const [x2, y2] = freeTile(home, [home], [[x, y]]);
    expect(canPlaceCivic("spital", x2, y2, s, [s], NOW)).toBe("placed");
    expect(canPlaceCivic("waage", x, y, s, [s], NOW)).toBe("taken");
    expect(canPlaceCivic("waage", x2, y2, s, [s], NOW)).toBeNull();
    expect(civicSiteOf(s, "spital")).toMatchObject({ x, y });
    expect(civicSiteOf(s, "waage")).toBeUndefined();
  });
  it("die Kachel ist ein echter Anspruch: kein eigenes und kein fremdes Gebäude kann mehr darauf", () => {
    const [x, y] = freeTile(home, [home]);
    const s = mk("a", 500, 500, { civic: [site("spital", x, y)] });
    const nb = mk("b", 506, 500);
    expect(canPlaceSpecial("herbs", x, y, home, [home, nb], NOW)).toBeNull();
    expect(canPlaceSpecial("herbs", x, y, s, [s, nb], NOW)).toBe("taken");
    const e = canPlaceSpecial("herbs", x, y, nb, [s, nb], NOW);
    expect(e).not.toBeNull();
    expect(canPlaceCivic("spital", x, y, nb, [s, nb], NOW)).not.toBeNull();
  });
  it("bestehende Gebäude werden nicht verdrängt: auf einer Kachel mit gekauftem Gebäude gibt es keinen Platz", () => {
    const [x, y] = freeTile(home, [home]);
    const s = mk("a", 500, 500, { bought: [{ item: "herbs", at: NOW - 3 * D, x, y }] } as Partial<Seed>);
    expect(canPlaceCivic("spital", x, y, s, [s], NOW)).toBe("taken");
    // and a stored claim never replaces a building in the world model
    const both = mk("a", 500, 500, { bought: [{ item: "herbs", at: NOW - 3 * D, x, y }], civic: [site("spital", x, y)] } as Partial<Seed>);
    expect(specialSites(both).get(y * MAP + x)!.kind).not.toBe("spital1");
  });
});

describe("G0 Kartenobjekt (specialSites, structureAt)", () => {
  const [x, y] = freeTile(home, [home]);
  it("der Standort ist ein Kartenobjekt der Kette; ohne Standort ändert sich an einem Dorf nichts", () => {
    const plain = mk("p", 500, 500, { bought: [{ item: "herbs", at: NOW - 3 * D }] } as Partial<Seed>);
    const same = mk("p", 500, 500, { bought: [{ item: "herbs", at: NOW - 3 * D }], civic: [] } as Partial<Seed>);
    expect([...specialSites(same)]).toEqual([...specialSites(plain)]);
    const s = mk("p", 500, 500, { bought: [{ item: "herbs", at: NOW - 3 * D }], civic: [site("waage", x, y)] } as Partial<Seed>);
    const m = specialSites(s);
    expect(m.get(y * MAP + x)).toMatchObject({ kind: "waage1" });
    expect(m.size).toBe(specialSites(plain).size + 1);
    for (const [k, v] of specialSites(plain)) expect(m.get(k)).toEqual(v);   // every other building stays where it was
  });
  it("ein Dorf nur mit Gemeindebau (ohne Käufe) zeigt ihn auch", () => {
    const s = mk("only", 500, 500, { civic: [site("spital", x, y)] });
    expect(structureAt(x, y, [s], NOW)).toMatchObject({ kind: "spital1", build: 0 });
    expect(structureAt(x, y, [mk("only", 500, 500)], NOW)?.kind).not.toBe("spital1");
  });
  it("vor dem Zeitpunkt der Platzwahl steht dort nichts von der Kette (Zeitreise der Karte)", () => {
    const s = mk("t", 500, 500, { civic: [site("spital", x, y, { at: NOW - D })] });
    expect(structureAt(x, y, [s], NOW - 2 * D)?.kind).not.toBe("spital1");
    expect(structureAt(x, y, [s], NOW)?.kind).toBe("spital1");
  });
});

describe("G0 Baufortschritt und Zeitverhalten (civicView, E7)", () => {
  const from = NOW - D, until = NOW + 3 * D;
  const seed = (bought: string[], c: Partial<CivicSite>) => mk("v", 500, 500, { bought: bought.map((item) => ({ item, at: NOW - 10 * D })), civic: [site("spital", 503, 503, c)] } as Partial<Seed>);
  const view = (bought: string[], c: Partial<CivicSite>, now = NOW) => { const s = seed(bought, c); return civicView(s, s.civic![0]!, now); };
  it("geöffnet, Material noch nicht vollständig: abgesteckter Bauplatz der ersten Stufe, Fortschritt 0", () => {
    expect(view([], {})).toEqual({ kind: "spital1", build: 0 });
    expect(view([], { stage: null, from: null, until: null })).toEqual({ kind: "spital1", build: 0 });
  });
  it("in der Bauzeit wächst die erste Stufe linear mit der Zeit von 0 auf 1", () => {
    expect(view([], { stage: "spital1", from, until }, from)).toMatchObject({ kind: "spital1", build: 0, doneAt: until });
    expect(view([], { stage: "spital1", from, until }).build).toBeCloseTo(0.25, 10);
    expect(view([], { stage: "spital1", from, until }, from + 2 * D).build).toBeCloseTo(0.5, 10);
    const ps = [0, 1, 2, 3, 3.99].map((k) => view([], { stage: "spital1", from, until }, from + k * D).build!);
    for (let i = 1; i < ps.length; i++) expect(ps[i]!).toBeGreaterThan(ps[i - 1]!);
    expect(ps.at(-1)!).toBeLessThan(1);
  });
  it("am Ende der Bauzeit steht die Stufe — auch bevor der Fertigstellungsbeleg gebucht ist — und bleibt stehen", () => {
    expect(view([], { stage: "spital1", from, until }, until)).toEqual({ kind: "spital1" });
    expect(view([], { stage: "spital1", from, until }, until + 30 * D)).toEqual({ kind: "spital1" });
    expect(view(["spital1"], { stage: "spital1", from, until }, until + D)).toEqual({ kind: "spital1" });
  });
  it("eine spätere Stufe wächst über der stehenden: das Bild der stehenden bleibt, die nächste blendet von unten ein", () => {
    expect(view(["spital1"], { stage: "spital1", from: NOW - 9 * D, until: NOW - 8 * D })).toEqual({ kind: "spital1" });
    const v = view(["spital1"], { stage: "spital2", from, until });
    expect(v.kind).toBe("spital1");
    expect(v.build).toBeUndefined();
    expect(v.next!.kind).toBe("spital2");
    expect(v.next!.p).toBeCloseTo(0.25, 10);
    expect(view(["spital1"], { stage: "spital2", from, until }, until)).toEqual({ kind: "spital2" });
    expect(view(["spital1", "spital2"], { stage: "spital3", from, until }, from + 2 * D)).toMatchObject({ kind: "spital2", next: { kind: "spital3" } });
    expect(view(["spital1", "spital2", "spital3"], { stage: "spital3", from, until }, until + D)).toEqual({ kind: "spital3" });
  });
  it("der Stand hängt nur an Zeit und Belegen: gleiche Eingaben, gleiches Bild; eine alte Stufenangabe wirft den Bau nie zurück", () => {
    const a = view(["spital1"], { stage: "spital2", from, until }), b = view(["spital1"], { stage: "spital2", from, until });
    expect(a).toEqual(b);
    // the site still names stage 1 while stage 2 already stands by its marker
    expect(view(["spital1", "spital2"], { stage: "spital1", from: NOW - 9 * D, until: NOW - 8 * D })).toEqual({ kind: "spital2" });
    // a marker dated in the future does not count yet
    const s = mk("v", 500, 500, { bought: [{ item: "spital1", at: NOW + D }], civic: [site("spital", 503, 503)] } as Partial<Seed>);
    expect(civicView(s, s.civic![0]!, NOW)).toEqual({ kind: "spital1", build: 0 });
  });
  it("die Waage wächst genauso (Waagehaus, dann Tretradkran)", () => {
    const s = mk("v", 500, 500, { bought: [{ item: "waage1", at: NOW - 10 * D }], civic: [site("waage", 503, 503, { stage: "waage2", from, until })] } as Partial<Seed>);
    expect(civicView(s, s.civic![0]!, NOW)).toMatchObject({ kind: "waage1", next: { kind: "waage2" }, doneAt: until });
    expect(civicView(s, s.civic![0]!, until)).toEqual({ kind: "waage2" });
  });
});

describe("G0 Server-Weltbild (civicSitesAt, economyWorldAt)", () => {
  const row = (o: Partial<CivicSiteRow>): CivicSiteRow => ({ seed_id: "a", chain: "spital", x: 503, y: 503, created_at: new Date(NOW - 2 * D).toISOString(), stage: null, build_from: null, build_until: null, ...o });
  it("Zeilen werden zum Standort des Dorfes zum Stichzeitpunkt; unbekannte Ketten zählen nicht", () => {
    const rows = [row({}), row({ chain: "waage", x: 504, created_at: new Date(NOW - D).toISOString(), stage: "waage1", build_from: new Date(NOW - D).toISOString(), build_until: new Date(NOW + D).toISOString() }), row({ chain: "kirche" })];
    expect(civicSitesAt(rows).map((c) => c.chain)).toEqual(["spital", "waage"]);
    expect(civicSitesAt(rows, NOW - 1.5 * D).map((c) => c.chain)).toEqual(["spital"]);
    expect(civicSitesAt(rows, NOW - 3 * D)).toEqual([]);
    expect(civicSitesAt(rows)[1]).toMatchObject({ x: 504, y: 503, stage: "waage1", from: NOW - D, until: NOW + D });
  });
  it("ohne Standortzeilen ist das Weltbild des Servers genau das bisherige (kein civic-Feld); mit Zeilen trägt nur das betroffene Dorf sie", () => {
    const base: EconomyWorld = { seeds: [{ id: "a", x: 500, y: 500, name: "A", created_at: new Date(T0).toISOString() }, { id: "b", x: 520, y: 500, name: "B", created_at: new Date(T0).toISOString() }] as never, purchases: [], blessings: [], charters: [], encounters: [], roads: [], votes: [], works: [], gifts: [], letters: [] } as unknown as EconomyWorld;
    const plain = economyWorldAt(base, NOW);
    expect(economyWorldAt({ ...base, civic: [] }, NOW)).toEqual(plain);
    for (const s of plain) expect("civic" in s).toBe(false);
    const withSite = economyWorldAt({ ...base, civic: [row({})] }, NOW);
    expect(withSite.find((s) => s.id === "a")!.civic).toMatchObject([{ chain: "spital", x: 503, y: 503 }]);
    expect("civic" in withSite.find((s) => s.id === "b")!).toBe(false);
    expect(economyWorldAt({ ...base, civic: [row({})] }, NOW - 3 * D).every((s) => !("civic" in s))).toBe(true);
  });
});
