/**
 * FT3-3 AP2, Nachweis der Eingaben des Rechenkerns an vielen Dörfern: alle drei Siedlungscharaktere, junge bis
 * 120 Tage alte Orte mit Nachbarn und Straßen. Jede Größe gegen eine zweite, unabhängige Lesart derselben Spielquelle. Karte: die reproduzierbare künstliche Karte
 * aus scripts/chronik-120 (keine Spielerdaten). Nichts hier ist verdrahtet.
 */
import { beforeAll, describe, expect, it, vi } from "vitest";
// Die ausgewürfelte Karte ist älter als das Feld der Mark (mark-field.ts, 28.12.2026): drei ihrer 89 erfundenen Dörfer stehen
// darin oder daran. Damit es dieselbe Karte bleibt, wird hier ohne Feld gerechnet; die Regel prüft mark-field.test.ts.
vi.mock("../mark-field", async (orig) => ({
  ...(await orig<typeof import("../mark-field")>()),
  inMark: () => false,
  nearMark: () => false,
}));

import { HEUTE, TAG_120, chronikWelt } from "../../../scripts/chronik-120/welt";
import { townCharacter } from "../character";
import { floods } from "../disasters";
import { economyWorldAt, type EconomyWorld } from "../economy-world";
import { townTiles } from "../households";
import { residentTax } from "../resident-tax";
import { seasonAt } from "../season";
import { versorgungsprobe } from "../simulation/versorgung-probe";
import { setRealm } from "../time";
import { MAP, lighthouseDone, stepsDone, structureAt, type Seed } from "../world";
import { leererBestand } from "./dorftag";
import { parameterSatz, wert } from "./parameter";
import { TAG_MS, inGruendungsfolge, tageseingabe, tagesende, versorgungstag, vollendeteTage } from "./versorgungstag";

type Fall = { name: string; ein: EconomyWorld; id: string; tag: number };
let ein: EconomyWorld, faelle: Fall[] = [];
/** Zwischenspeicher der Welt leeren: jeder Kartenwechsel tut das. */
const vergiss = () => { setRealm("asia"); setRealm("europe"); };
const welt = (f: Fall) => economyWorldAt(f.ein, tagesende(f.ein.seeds.find((s) => s.id === f.id)!, f.tag));
const rechne = (f: Fall, w = welt(f)) => versorgungstag({ dorf: w.find((s) => s.id === f.id)!, welt: w, tag: f.tag, bestand: leererBestand() });

beforeAll(() => {
  setRealm("europe");
  ein = chronikWelt({ bis: TAG_120 });
  const nach = (c: string) => ein.seeds.filter((s) => townCharacter(s).main === c), kaeufe = (s: { id: string }) => ein.purchases.filter((p) => p.seed_id === s.id).length;
  for (const c of ["grain", "workshop", "gateway"]) {
    const orte = nach(c).sort((a, b) => kaeufe(b) - kaeufe(a) || (a.id < b.id ? -1 : 1));
    for (const [art, s] of [["tätig", orte[0]!], ["still", orte.at(-1)!]] as const) for (const bis of [Date.parse(s.created_at) + 12 * TAG_MS, HEUTE, TAG_120])
      faelle.push({ name: `${c}, ${art}, Tag ${vollendeteTage(s, bis)}`, ein, id: s.id, tag: vollendeteTage(s, bis) });
  }
}, 60000);

describe("Eingaben des Rechenkerns über Siedlungstypen und Größen", () => {
  it("Umfang: drei Charaktere, kleine bis große Dörfer", () => {
    expect(faelle).toHaveLength(18);
    const n = faelle.map((f) => rechne(f).bewohner);
    expect(Math.min(...n)).toBeLessThan(120); expect(Math.max(...n)).toBeGreaterThan(500);
  });
  it("Bewohner, Gesinde, Arbeitskräfte und besetzte Berufe wie im Einwohnerbild (townOf); Bewohner wie die Steuer desselben Tages", () => {
    for (const f of faelle) {
      const w = welt(f), dorf = w.find((s) => s.id === f.id)!, b = rechne(f, w), p = versorgungsprobe(dorf, w, b.bis, f.tag), j = p.jobs as Record<string, number | undefined>;
      expect([b.bewohner, b.gesinde, b.arbeitskraefte, b.stellen], f.name).toEqual([p.buerger, p.gesinde, p.erwachsene,
        { fischer: j["fisher"] ?? 0, jaeger: j["hunter"] ?? 0, muehle: j["miller"] ?? 0, baecker: j["baker"] ?? 0, kaeser: p.kaeser }]);
      expect(b.bewohner, f.name).toBe(residentTax(dorf, w, b.bis).population);
    }
  });
  it("jede Feldkachel ist in der Welt ein Feld dieser Art und gehört diesem Dorf; keine fehlt", () => {
    const ART = { acker: "field", garten: "garden", weide: "pasture" } as const;
    for (const f of faelle) {
      const w = welt(f), dorf = w.find((s) => s.id === f.id)!, { eingabe, bis } = tageseingabe({ dorf, welt: w, tag: f.tag, bestand: leererBestand() });
      for (const x of eingabe.felder) { const q = structureAt(x.kachel % MAP, Math.floor(x.kachel / MAP), w, bis); expect([q?.kind, q?.seed.id], f.name).toEqual([ART[x.art], f.id]); }
      const tt = townTiles(dorf, w, bis);
      expect(eingabe.felder.length, f.name).toBe(Object.values(ART).reduce((n, k) => n + (tt.byKind.get(k)?.length ?? 0), 0));
      expect(new Set(eingabe.felder.map((x) => x.kachel)).size, f.name).toBe(eingabe.felder.length);
      expect(eingabe.felder.length, f.name).toBeGreaterThan(0);
    }
  });
  it("keine Feldkachel ernährt zwei Dörfer", () => {
    const w = economyWorldAt(ein, HEUTE), gesehen = new Map<number, string>();
    for (const s of w) for (const k of ["field", "garden", "pasture"] as const) for (const [x, y] of townTiles(s, w, HEUTE).byKind.get(k) ?? []) {
      expect(gesehen.get(y * MAP + x), `${x},${y}`).toBeUndefined(); gesehen.set(y * MAP + x, s.id);
    }
    expect(gesehen.size).toBeGreaterThan(10_000);
  }, 60000);
  it("Jahreszeit, Hochwasser und fertige Stufen aus den Kalendern des Spiels", () => {
    const erholung = wert(parameterSatz(), "erholungsTage") * TAG_MS;
    for (const f of faelle) {
      const w = welt(f), dorf = w.find((s) => s.id === f.id)!, { eingabe: e, von, bis, mitte } = tageseingabe({ dorf, welt: w, tag: f.tag, bestand: leererBestand() });
      const q = seasonAt(mitte);
      expect(e.saison, f.name).toEqual({ winter: q.winter, fruehling: q.spring, sommer: q.summer, herbst: q.autumn });
      const nass = new Set(floods(dorf, bis).filter((x) => x.at < bis && x.end + erholung > von).flatMap((x) => [...x.tiles]));
      for (const x of e.felder) expect(x.betroffen > 0, f.name).toBe(nass.has(x.kachel));
      expect([e.gebaeude.erntedankhalle3, e.gebaeude.leuchtturm1], f.name).toEqual([stepsDone(dorf, "harvest", bis) >= 3, lighthouseDone(dorf, bis) >= 1]);
    }
  });
});

describe("Determinismus", () => {
  // je Test eine Größe über alle Charaktere; aufgeteilt, damit das Zeitlimit auf langsamen CI-Rechnern hält
  it.each([0, 1, 2])("leere und gefüllte Zwischenspeicher, andere Dörfer und Tage davor: dasselbe Ergebnis (Teil %i)", (teil) => {
    const auswahl = faelle.filter((_, i) => i % 3 === teil), kalt = auswahl.map((f) => { vergiss(); return rechne(f); });
    vergiss();
    expect([...auswahl].reverse().map((f) => rechne(f)).reverse()).toEqual(kalt);
    expect(auswahl.map((f) => rechne(f))).toEqual(kalt);
  }, 60000);
  // Dörfer, bei denen eine kreuzende Straße Bauplätze verschiebt: hier sind es am 20. Tag 4 bis 8 Bewohner Unterschied
  it.each([36, 76, 88])("die Reihenfolge der Dörfer in der Liste ändert nichts, obwohl die Welt darauf achtet (Dorf %i)", (i) => {
    const f: Fall = { name: `Dorf ${i}`, ein, id: ein.seeds[i]!.id, tag: 20 }, w = welt(f), gedreht = [...w].reverse();
    vergiss(); const soll = rechne(f, w);
    vergiss(); expect(rechne(f, gedreht)).toEqual(soll);
    vergiss(); expect(residentTax(gedreht.find((s) => s.id === f.id)!, gedreht, soll.bis).population, "ohne die Ordnung wäre es ein anderes Dorf").not.toBe(soll.bewohner);
  }, 60000);
  it("Gründungsfolge wie in der Datenbank: Zeitpunkt auf die Mikrosekunde, dann Kennung; eine geordnete Liste bleibt dieselbe", () => {
    const s = (id: string, created_at: string) => ({ id, created_at }) as Seed;
    const richtig = [s("b", "2026-11-01T08:00:00+00:00"), s("d", "2026-11-01T08:00:00.1234+00:00"), s("a", "2026-11-01T08:00:00.123456+00:00"), s("c", "2026-11-01T08:00:00.123456+00:00"), s("0", "2026-11-02T00:00:00+00:00")];
    expect(inGruendungsfolge(richtig)).toBe(richtig);
    expect(inGruendungsfolge([...richtig].reverse())).toEqual(richtig);
    expect(inGruendungsfolge([richtig[3]!, richtig[0]!, richtig[4]!, richtig[2]!, richtig[1]!])).toEqual(richtig);
  });
  it("fertige Kacheln aus einer anders geordneten Welt werden abgelehnt statt still verwendet", () => {
    const f = faelle[1]!, w = [...welt(f)].reverse(), dorf = w.find((s) => s.id === f.id)!;
    expect(() => versorgungstag({ dorf, welt: w, tag: f.tag, bestand: leererBestand(), kacheln: townTiles(dorf, w, tagesende(dorf, f.tag)) })).toThrow(/Gründungsfolge/);
  });
});
