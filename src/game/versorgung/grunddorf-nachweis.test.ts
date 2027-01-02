/**
 * Bedingung Stephan 01.01.2027 zur Reserve von 25 % (docs/ft4-e1-grunddorf.md): Niemand zieht wegen des Rechenwegs zu, dessen Versorgung nicht
 * gesichert ist. Geprüft mit dem unabhängigen Nachrechner scripts/grunddorf/nachweis.ts, der eigene Formeln benutzt und nicht rundet.
 */
import { afterEach, describe, expect, it } from "vitest";
import { fehlt, RUNDUNG, vorschau, weiseNach } from "../../../scripts/grunddorf/nachweis";
import { LOCATIONS } from "../simulation/profiles";
import { clearPlanCaches, type Seed } from "../world";
import { dorftag, leererBestand, type Bestand } from "./dorftag";
import { grundtagSim, type Grundstand } from "./grunddorf";
import { GRUNDDORF_TEST } from "./grunddorf-ab";
import { parameterSatz } from "./parameter";
import { anfangsbestandFuer, ersterTag, inGruendungsfolge, tageseingabe, tagesmitte } from "./versorgungstag";

const TAG = 864e5, t0 = Date.UTC(2027, 8, 20), [x, y] = LOCATIONS["grain"]!.at, AB = Date.UTC(2027, 11, 1), start = ersterTag({ created_at: new Date(t0).toISOString() }, AB);
const welt = inGruendungsfolge([{ id: "s", name: "s", owner: "s", user_id: "s", x, y, hue: 0, realm: "europe", created_at: new Date(t0).toISOString(), charter: { path: "farm", at: t0 + TAG },
  bought: ["hunter", "fisher", "herbs", "granary", "backhaus", "granary2", "healer"].map((item, i) => ({ item, at: t0 + (i + 1) * 0.5 * TAG })), roads: [] }] as unknown as Seed[]);
const mit = (zuzug: Seed["zuzug"]) => (zuzug ? welt.map((s) => ({ ...s, zuzug })) : welt), eingabe = (w: Seed[], tag: number, bestand: Bestand) => tageseingabe({ dorf: w[0]!, welt: w, tag, bestand }).eingabe;
afterEach(() => { GRUNDDORF_TEST.ab = null; clearPlanCaches(); });

describe("Nachrechner zur Tagesgrenze", () => {
  it("jede Zulassung besteht zwei Jahre mit vollen 20 % zusätzlichen Essern, auch mit halbem Vorrat; kein Tag lässt eine Mahlzeit offen", () => {
    GRUNDDORF_TEST.ab = 0; clearPlanCaches();
    let v = { zuzug: undefined as Seed["zuzug"], bestand: anfangsbestandFuer({ dorf: welt[0]!, welt, stichtag: AB }).bestand, grund: null as Grundstand | null }, geprueft = 0;
    for (let d = start; d < start + 9; d++) for (const teil of [0.5, 1]) {
      const bestand = { ...v.bestand, getreide: Math.round(v.bestand.getreide * teil) }, w = mit(v.zuzug), q = grundtagSim({ dorf: w[0]!, welt: w, tag: d, bestand, grund: v.grund });
      const nachher = mit(q.dorf.zuzug), zuzug = d > start && q.zuzug.haushalte > q.zuzug.bisher;
      const n = weiseNach({ eingabe: eingabe(nachher, d, bestand), bestand, gebucht: q.ergebnis.bestand, mitte: tagesmitte(nachher[0]!, d), zuzug });
      expect(n.abweichung).toBe(false); expect(n.fehlt).toBeLessThanOrEqual(RUNDUNG);
      if (zuzug) { geprueft++; expect(n.vorschau!.mangeltage).toBe(0); expect(n.vorschau!.reserve).toBeGreaterThanOrEqual(0.2); expect(n.vorschau!.fehltHoechstens).toBeLessThanOrEqual(RUNDUNG); }
      if (teil === 1) v = { zuzug: q.dorf.zuzug, bestand: q.ergebnis.bestand, grund: q.grund };
    }
    expect(geprueft).toBeGreaterThan(3);
  }, 90000);
  it("der Nachrechner findet Mangel: ohne Vorrat und mit zu vielen Familien", () => {
    const w = mit([{ at: t0 + (start - 1) * TAG, n: 60, bau: 200 }]), e = eingabe(w, start, leererBestand());
    expect(vorschau({ ...e, felder: e.felder.slice(0, 5) }, leererBestand(), tagesmitte(w[0]!, start)).mangeltage).toBeGreaterThan(0);
  });
  it("Rundung versteckt höchstens drei Hundertstel einer Mahlzeit: 600 Vorräte rund um die Grenze, an der es gerade reicht", () => {
    const w = mit([{ at: t0 + (start - 1) * TAG, n: 60, bau: 200 }]), e0 = eingabe(w, start, leererBestand()), e = { ...e0, felder: [], arbeitskraefte: 0 }, satt = dorftag({ ...e, bestand: { ...leererBestand(), getreide: 1e7 } }, parameterSatz()).verbraucht.getreide;
    let reicht = 0, offen = 0;
    for (let i = -300; i < 300; i++) for (const kaese of [0, 333]) {
      const r = dorftag({ ...e, bestand: { ...leererBestand(), getreide: satt - (kaese ? 666 : 0) + i, kaese } }, parameterSatz()), f = fehlt(e.personen, r);
      if (r.ungedeckt === 0) { reicht++; expect(f).toBeLessThanOrEqual(RUNDUNG); } else { offen++; expect(f).toBeGreaterThan(0); expect(Math.abs(f - r.ungedeckt)).toBeLessThanOrEqual(RUNDUNG); }
    }
    expect(reicht).toBeGreaterThan(100); expect(offen).toBeGreaterThan(100);
  });
});
