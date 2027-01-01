/**
 * FT3-3 AP2: der Versorgungstag (versorgungstag.ts) – Tagesgrenze wie die Steuer, Esser, Waisen, Gäste, besetzte Berufe,
 * Hochwasser im Tagesfenster, Jahreszeit zur Tagesmitte, Bestände, Anfangsbestand E9 und die Tageskette.
 * Alles an gebauten Dörfern; nichts hier ist verdrahtet.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { beschlussSchonfristEnde } from "../../../scripts/e9-bestand/beschluss";
import { ANFANG_VERBRAUCHSTAGE, SCHONFRIST_TAGE, schonfristEnde, TAG_MS, versorgungAb, anfangsbestand, anfangsbestandFuer, breibedarfJeTag, ersterTag, gaesteAm, tagesanfang, tagesende, tageseingabe, tagesmitte,
  versorgungskette, versorgungstag, vollendeteTage, waisenAm, type Tagesbeleg } from "./versorgungstag";
import { WAREN, leererBestand, type Bestand } from "./dorftag";
import { saisonAn, ueberdeckterAnteil } from "./eingabe";
import { parameterSatz, wert } from "./parameter";
import { taxOnDay } from "../economy";
import { residentTax } from "../resident-tax";
import { townTiles, occupiedHomes } from "../households";
import { rosterOf, labourOf, townOf, isCitizen, guestCast } from "../people";
import { guestNow, pendingEncounter, GUEST_EVENTS, GUEST_H, type Decision } from "../encounters";
import { orphanHours } from "../orphan";
import { leaversOf } from "../wander";
import { weddingDates } from "../weddings";
import { floods } from "../disasters";
import { versorgungsprobe } from "../simulation/versorgung-probe";
import { MAP, type Seed } from "../world";

const H = 3_600_000, P = parameterSatz();
const c0 = Date.parse("2027-02-10T07:30:00Z");                                  // Gründung mitten am Tag: Dorftag ≠ UTC-Tag
const kauf = (item: string, tag: number) => ({ item, at: c0 + tag * TAG_MS + 2 * H });
const dorf = (id: string, x: number, y: number, mehr: Partial<Seed> = {}): Seed => ({ id, name: id, owner: "Anna Schulze", hue: 1, x, y, created_at: new Date(c0).toISOString(), ...mehr });
const BAUER = dorf("vt-farm", 500, 340, { user_id: "u1", charter: { path: "farm", at: c0 + TAG_MS },
  bought: [kauf("fisher", 5), kauf("hunter", 8), kauf("backhaus", 30), kauf("granary", 40), kauf("dairy", 60)] });
const WELT = [BAUER, dorf("vt-nb", 540, 340, { created_at: new Date(c0 - 60 * TAG_MS).toISOString() })];
const tag = (d: number, bestand: Bestand = leererBestand(), s = BAUER, welt = WELT) => versorgungstag({ dorf: s, welt, tag: d, bestand });
const summe = (b: Bestand) => WAREN.reduce((n, w) => n + b[w], 0);

describe("Tagesgrenze (V0): der Dorftag der Steuer", () => {
  it("Tag d = [Gründung + (d − 1) × 24 h, Gründung + d × 24 h), Mitte dazwischen; immer 24 Stunden, auch über Sommerzeit, Monats- und Jahreswechsel", () => {
    for (const d of [1, 2, 19, 20, 45, 46, 47, 325, 326, 400]) {                // 28.03.2027 (Sommerzeit) ist Tag 46/47, der Jahreswechsel Tag 325
      const b = tag(d);
      expect([b.von, b.bis, b.mitte]).toEqual([c0 + (d - 1) * TAG_MS, c0 + d * TAG_MS, c0 + d * TAG_MS - 12 * H]);
      expect(b.bis - b.von).toBe(TAG_MS);
      expect([tagesanfang(BAUER, d), tagesende(BAUER, d), tagesmitte(BAUER, d)]).toEqual([b.von, b.bis, b.mitte]);
    }
    expect(new Date(tagesende(BAUER, 325)).toISOString()).toBe("2028-01-01T07:30:00.000Z");
    expect(tag(19).von).toBeLessThan(Date.UTC(2027, 2, 1)); expect(tag(19).bis).toBeGreaterThan(Date.UTC(2027, 2, 1));   // Monatswechsel im Tag
  });
  it("dieselbe Tagesnummer wie die Steuer: die Steuer des Tages d bemisst das Dorf zum Tagesende d", () => {
    for (const d of [1, 3, 31, 90]) expect(taxOnDay(BAUER, d, WELT)).toBe(residentTax(BAUER, WELT, tagesende(BAUER, d)).income);
    const kasse = readFileSync(new URL("../../lib/treasury.server.ts", import.meta.url), "utf8");
    expect(kasse).toContain("const at = created+d*DAY");                        // Zeitpunkt der Steuerquittung des Tages d
    expect(kasse).toContain("Math.floor((now-created)/DAY)");                   // vollendete Tage
    expect(vollendeteTage(BAUER, c0 + 5 * TAG_MS - 1)).toBe(4); expect(vollendeteTage(BAUER, c0 + 5 * TAG_MS)).toBe(5); expect(vollendeteTage(BAUER, c0 - 1)).toBe(0);
  });
  it("Gründungstag: Tag 1 ist der erste Tag; Tag 0, Bruchteile und negative Tage gibt es nicht", () => {
    expect(tag(1).von).toBe(c0);
    for (const d of [0, -1, 1.5, NaN]) expect(() => tag(d)).toThrow(/ungültiger Dorftag/);
  });
  it("W2: wer zum Tagesende im Dorf wohnt, zählt für den ganzen Tag – der Einzug im Lauf des Tages ist voller Verbrauch", () => {
    let gefunden = 0;
    for (let d = 2; d <= 60; d++) {
      const anfang = rosterOf(BAUER, WELT, tagesanfang(BAUER, d)).people.length, ende = rosterOf(BAUER, WELT, tagesende(BAUER, d)).people.length;
      if (ende <= anfang) continue;
      const b = tag(d); gefunden++;
      expect(b.bewohner).toBe(ende);
      expect(b.ergebnis.esser).toBe(ende + b.waisen);
      expect(b.ergebnis.bedarf).toBe((b.ergebnis.esser + b.gaeste) * 100);       // eine volle Mahlzeit je Esser und Gast, kein Anteil
    }
    expect(gefunden).toBeGreaterThan(5);
  });
});

describe("Einwohner", () => {
  it("Gesinde isst mit; der Schulze nicht: Bewohner = Bürger aus townOf ohne Schulzen und Gäste", () => {
    for (const d of [40, 120, 300]) {
      const b = tag(d), t = townOf(BAUER, WELT, b.bis);
      expect(t.people.some((p) => p.role === "mayor")).toBe(true);
      expect(b.bewohner).toBe(t.people.filter(isCitizen).length);
      expect(b.gesinde).toBe(t.people.filter((p) => isCitizen(p) && p.role === "lodger").length);
      expect(b.ergebnis.esser).toBe(b.bewohner + b.waisen);
    }
    expect(tag(300).gesinde).toBeGreaterThan(0);
  });
  it("abwesende Wanderer-Familien verbrauchen nichts: sie fehlen unter den Bewohnern des Tages", () => {
    const cut = c0 + 30 * TAG_MS, mk = (id: string, x: number, c: number, ziel: string, at: number): Seed =>
      dorf(id, x, 500, { user_id: "u" + id, created_at: new Date(c).toISOString(), roads: [{ target: ziel, at }], bought: [kauf("fisher", 2), kauf("hunter", 3), kauf("granary", 4), kauf("herbs", 5)] });
    const A = mk("vt-wa", 500, c0, "vt-wb", c0 + 5 * TAG_MS), B = mk("vt-wb", 560, cut, "vt-wa", cut + TAG_MS), W = [A, B];
    let tage = 0;
    for (let d = 40; d <= 330 && tage < 3; d++) {
      const bis = tagesende(A, d);
      if (!leaversOf(A, W, bis).length) continue;
      const tt = townTiles(A, W, bis), da = occupiedHomes(A, W, bis, tt.byKind).reduce((n, h) => n + h.size, 0), alle = occupiedHomes(A, W, bis, tt.byKind, false).reduce((n, h) => n + h.size, 0);
      if (da === alle) continue;
      tage++;
      const b = versorgungstag({ dorf: A, welt: W, tag: d, bestand: leererBestand() });
      expect(b.bewohner).toBe(da); expect(b.bewohner).toBeLessThan(alle);
    }
    expect(tage).toBe(3);
  });
});

describe("Waisen: ab dem Aufnahmetag, solange der Aufenthalt dauert", () => {
  const at = c0 + 50 * TAG_MS + 20 * H;                                           // spät am Dorftag 51
  for (const wahl of ["adopt", "apprentice"] as const) it(`${wahl}: Aufnahmetag zählt voll, der Tag davor nicht, der letzte Tag des Aufenthalts noch, der danach nicht`, () => {
    const dec: Decision[] = [{ event: "orphan", choice: wahl, at, cost: 0 }], bis = at + orphanHours(wahl) * H;
    const letzter = Math.ceil((bis - c0) / TAG_MS);
    const n = (d: number) => waisenAm(dec, tagesanfang(BAUER, d), tagesende(BAUER, d));
    expect([n(50), n(51), n(52), n(letzter), n(letzter + 1)]).toEqual([0, 1, 1, 1, 0]);
    const s = { ...BAUER, decisions: dec }, welt = [s, WELT[1]!];
    const mit = versorgungstag({ dorf: s, welt, tag: 51, bestand: leererBestand() }), ohne = tag(51);
    expect(mit.waisen).toBe(1); expect(mit.ergebnis.esser).toBe(ohne.ergebnis.esser - ohne.waisen + 1);
    expect(mit.arbeitskraefte).toBe(ohne.arbeitskraefte);                         // der Junge ist keine Arbeitskraft
  });
  it("Tagesgrenzen: endet der Aufenthalt genau am Tagesanfang oder beginnt er genau am Tagesende, zählt dieser Tag nicht; eine Millisekunde hinein zählt er voll", () => {
    const d = 60, von = tagesanfang(BAUER, d), bis = tagesende(BAUER, d);
    for (const wahl of ["adopt", "apprentice"] as const) {
      const dauer = orphanHours(wahl) * H, n = (at: number) => waisenAm([{ event: "orphan", choice: wahl, at, cost: 0 }], von, bis);
      expect([orphanHours("adopt"), orphanHours("apprentice")]).toEqual([168, 96]);
      expect(n(von - dauer)).toBe(0);                                             // endet genau am Tagesanfang
      expect(n(von - dauer + 1)).toBe(1);                                         // endet eine Millisekunde nach dem Tagesanfang
      expect(n(bis)).toBe(0);                                                     // beginnt genau am Tagesende
      expect(n(bis - 1)).toBe(1);                                                 // beginnt eine Millisekunde vor dem Tagesende
      expect(n(von)).toBe(1);                                                     // beginnt genau am Tagesanfang
      // Zahl der gezählten Tage: Aufnahme mitten am Tag → Aufnahmetag, die vollen Tage und der Tag des Endes
      const at = von + 5 * H, tage = Array.from({ length: 12 }, (_, i) => waisenAm([{ event: "orphan", choice: wahl, at, cost: 0 }], tagesanfang(BAUER, d + i), tagesende(BAUER, d + i))).reduce((x, y) => x + y, 0);
      expect(tage).toBe(wahl === "adopt" ? 8 : 5);                                // 168 h = 7 Tage, 96 h = 4 Tage, jeweils über eine Tagesgrenze mehr
    }
  });
  it("gerechnet wird mit den gespeicherten Antwortzeitpunkten: eine spätere Antwort ändert keinen früheren Tag", () => {
    const frueh: Decision[] = [{ event: "orphan", choice: "adopt", at: c0 + 50 * TAG_MS + H, cost: 0 }], spaet: Decision[] = [...frueh, { event: "orphan", choice: "apprentice", at: c0 + 200 * TAG_MS, cost: 0 }];
    for (const d of [50, 51, 55, 58, 59, 60]) expect(waisenAm(spaet, tagesanfang(BAUER, d), tagesende(BAUER, d))).toBe(waisenAm(frueh, tagesanfang(BAUER, d), tagesende(BAUER, d)));
    expect(waisenAm(spaet, tagesanfang(BAUER, 201), tagesende(BAUER, 201))).toBe(1);
  });
  it("abgewiesen (pass): keine Waise", () => {
    expect(waisenAm([{ event: "orphan", choice: "pass", at, cost: 0 }], tagesanfang(BAUER, 51), tagesende(BAUER, 51))).toBe(0);
  });
});

describe("Begegnungsgäste: je Besuch und Anwesenheitstag einmal", () => {
  /** Unabhängige Gegenprobe: guestNow in jeder Minute des Tages, mit den Antworten, die es da schon gab. */
  const jeMinute = (s: Seed, d: number) => {
    const gesehen = new Set<string>(), dec = s.decisions ?? [];
    for (let t = tagesanfang(s, d); t < tagesende(s, d); t += 60_000) { const g = guestNow(s, dec.filter((x) => x.at <= t), t); if (g) gesehen.add(g.event); }
    return [...gesehen].sort();
  };
  const besuche = (s: Seed, d: number) => gaesteAm(s, tagesanfang(s, d), tagesende(s, d));
  const ereignisse = (s: Seed, d: number) => besuche(s, d).map((b) => b.ereignis).sort();
  const offen = (s: Seed, t: number) => pendingEncounter(s, (s.decisions ?? []).filter((x) => x.at <= t), t);
  // Gründung im März 2027: bis Ende Mai liegt keine datierte Nachricht an, am Brunnen steht der Besucher der Lotterie
  const g0 = Date.parse("2027-03-05T07:30:00Z");
  const gast = (id: string, mehr: Partial<Seed> = {}) => dorf(id, 500, 340, { user_id: "ug", created_at: new Date(g0).toISOString(), ...mehr });
  /** Ein Dorf, dessen erster Besucher `wer` ist (die Lotterie hängt an der Kennung). */
  const mitErstem = (wer: (e: string) => boolean, praefix: string): Seed => {
    for (let i = 0; i < 2000; i++) { const k = gast(`${praefix}-${i}`), e = offen(k, g0 + TAG_MS); if (e && wer(e)) return k; }
    throw new Error("kein passendes Dorf gefunden");
  };

  it("ein wartender Besucher steht jeden Tag im Dorf, bis er eine Antwort bekommt: an jedem dieser Tage einmal, mit allen seinen Figuren", () => {
    const s = mitErstem((e) => GUEST_EVENTS.has(e), "vt-wartet"), wer = offen(s, g0 + TAG_MS)!;
    for (const d of [1, 2, 3, 15, 16, 40]) {
      expect(besuche(s, d)).toEqual([{ ereignis: wer, personen: guestCast(wer) }]);
      expect(ereignisse(s, d)).toEqual(jeMinute(s, d));
      expect(versorgungstag({ dorf: s, welt: [s], tag: d, bestand: leererBestand() }).gaeste).toBe(guestCast(wer));
    }
    expect(guestCast(wer)).toBeGreaterThan(0);
  });
  it("mehrköpfiger Besuch: eine Mahlzeit je Figur (Witwe mit drei Kindern = 4, Pilger = 3)", () => {
    expect([guestCast("widow"), guestCast("pilgrims"), guestCast("journeyman"), guestCast("unbekannt")]).toEqual([4, 3, 1, 0]);
    const s = mitErstem((e) => e === "widow" || e === "pilgrims", "vt-gruppe");
    const b = versorgungstag({ dorf: s, welt: [s], tag: 2, bestand: leererBestand() });
    expect(b.gaeste).toBe(guestCast(offen(s, g0 + TAG_MS)!)); expect(b.gaeste).toBeGreaterThan(1);
    expect(b.ergebnis.bedarf).toBe((b.ergebnis.esser + b.gaeste) * 100);
  });
  it("Antwort am Tag: der Wartende und sein Bleiben danach sind EIN Besuch; wer danach kommt, ist ein weiterer", () => {
    const basis = mitErstem((e) => GUEST_EVENTS.has(e), "vt-antwort"), d = 20, x = tagesanfang(basis, d) + 3 * H, erster = offen(basis, x - 1)!;
    const s = { ...basis, decisions: [{ event: erster, choice: "welcome", at: x, cost: 0 }] };
    expect(besuche(s, d).filter((b) => b.ereignis === erster).length).toBe(1);
    expect(besuche(s, d)[0]).toEqual({ ereignis: erster, personen: guestCast(erster) });
    for (const tag of [d - 1, d, d + 1, d + 2]) expect(new Set(ereignisse(s, tag)), `Tag ${tag}`).toEqual(new Set(jeMinute(s, tag)));
    expect(ereignisse(s, d - 1)).toEqual([erster]);
  });
  it("Bleiben über die Tagesgrenze: der Besuch zählt an beiden Tagen je einmal", () => {
    const basis = mitErstem((e) => GUEST_EVENTS.has(e), "vt-grenze"), d = 25, x = tagesende(basis, d) - H, erster = offen(basis, x - 1)!;
    const s = { ...basis, decisions: [{ event: erster, choice: "welcome", at: x, cost: 0 }] };
    expect(GUEST_H).toBeGreaterThan(1);
    expect(ereignisse(s, d)).toEqual([erster]);
    expect(besuche(s, d + 1).filter((b) => b.ereignis === erster).length).toBe(1);
    expect(new Set(ereignisse(s, d + 1))).toEqual(new Set(jeMinute(s, d + 1)));
  });
  it("abgewiesen (pass): der Besucher stand bis zur Antwort da und zählt an diesem Tag, danach nicht mehr", () => {
    const basis = mitErstem((e) => GUEST_EVENTS.has(e), "vt-pass"), d = 30, x = tagesanfang(basis, d) + 10 * 60_000, erster = offen(basis, x - 1)!;   // nach 10 Minuten abgewiesen
    const s = { ...basis, decisions: [{ event: erster, choice: "pass", at: x, cost: 0 }] };
    expect(ereignisse(s, d)).toContain(erster);
    for (const tag of [d, d + 1]) expect(new Set(ereignisse(s, tag))).toEqual(new Set(jeMinute(s, tag)));
  });
  it("datierte Nachricht und Altersstufen: an den Grenzen (1. März 2027, 24 und 48 Stunden, 14 Tage nach der Gründung) wie die Gegenprobe je Minute", () => {
    const s = dorf("vt-nachricht", 500, 340, { user_id: "un" });                    // Gründung 10.02.2027: der Werber steht bis 1. März an
    for (const d of [1, 2, 3, 14, 15, 18, 19, 20]) expect(new Set(ereignisse(s, d)), `Tag ${d}`).toEqual(new Set(jeMinute(s, d)));
    expect(ereignisse(s, 5)).toEqual(["werber"]);
    const mitAntwort = { ...s, decisions: [{ event: "werber", choice: "pass", at: tagesanfang(s, 3) + 5 * H, cost: 0 }, { event: "merchant", choice: "inn", at: tagesanfang(s, 14) + 23 * H, cost: 0 }] };
    for (const d of [3, 4, 14, 15, 16]) expect(new Set(ereignisse(mitAntwort, d)), `Tag ${d}`).toEqual(new Set(jeMinute(mitAntwort, d)));
  });
  it("90 Tage mit Antworten zu wechselnden Zeiten und Hochzeiten: an jedem Tag dieselben Besucher wie die Gegenprobe je Minute", () => {
    // ein gewachsenes Dorf mit Hochzeitskalender; Antworten in unregelmäßigen Abständen, freundlich und abweisend
    const basis: Seed = { ...BAUER, id: "vt-lang" };
    const dec: Decision[] = [];
    let t = c0 + 30 * TAG_MS + 3 * H;
    for (let i = 0; t < c0 + 120 * TAG_MS; i++) {
      const s = { ...basis, decisions: [...dec] }, e = offen(s, t);
      if (e === "wedding") dec.push({ event: "wedding", choice: "feast", at: t, cost: 0 });
      else if (e) dec.push({ event: e, choice: i % 3 === 0 ? "pass" : "welcome", at: t, cost: 0 });
      t += Math.round((7 + (i * 37) % 61) * H + (i * 7919) % H);                    // 7 bis 68 Stunden weiter, krumme Minuten
    }
    const s = { ...basis, decisions: dec };
    expect(dec.length).toBeGreaterThan(40);
    expect(weddingDates(s, c0 + 120 * TAG_MS).filter((w) => w.at > c0 + 30 * TAG_MS).length).toBeGreaterThan(0);
    let mitGast = 0, mehrere = 0;
    for (let d = 31; d <= 120; d++) {
      const g = ereignisse(s, d);
      expect(new Set(g), `Tag ${d}`).toEqual(new Set(jeMinute(s, d)));
      if (g.length) mitGast++; if (g.length > 1) mehrere++;
    }
    expect(mitGast).toBeGreaterThan(30); expect(mehrere).toBeGreaterThan(0);
  });
  it("Gästeregel an den Grenzen: wartend zählt schon vor der Antwort; freundlich bleibt er genau vier Stunden; abweisend endet der Besuch sofort", () => {
    const basis = mitErstem((e) => GUEST_EVENTS.has(e), "vt-regel"), x = tagesanfang(basis, 22) + 9 * H, erster = offen(basis, x - 1)!;
    const fenster = (s: Seed, von: number, bis: number) => gaesteAm(s, von, bis).map((b) => b.ereignis);
    const freundlich = { ...basis, decisions: [{ event: erster, choice: "welcome", at: x, cost: 0 }] }, abweisend = { ...basis, decisions: [{ event: erster, choice: "pass", at: x, cost: 0 }] };
    expect(GUEST_H).toBe(4);
    for (const s of [basis, freundlich, abweisend]) expect(fenster(s, x - H, x)).toEqual([erster]);            // vor der Antwort: anwesend, egal wie sie ausfällt
    expect(fenster(freundlich, x, x + 1)).toEqual([erster]);                                                 // ab der freundlichen Antwort
    expect(fenster(freundlich, x + 4 * H - 1, x + 4 * H)).toEqual([erster]);                                 // letzte Millisekunde der vier Stunden
    expect(fenster(freundlich, x + 4 * H, x + 5 * H)).toEqual([]);                                           // genau vier Stunden danach: fort
    expect(fenster(abweisend, x, x + 5 * H)).toEqual([]);                                                    // die Abweisung beendet den Besuch
  });
  it("Tagesgrenzen der Gäste: Bleiben, das genau am Tagesanfang endet, und Ankunft genau am Tagesende zählen an diesem Tag nicht", () => {
    const basis = mitErstem((e) => GUEST_EVENTS.has(e), "vt-rand"), d = 24, von = tagesanfang(basis, d), bis = tagesende(basis, d), erster = offen(basis, von - 5 * H)!;
    // freundliche Antwort genau vier Stunden vor dem Tagesanfang: das Bleiben endet genau am Tagesanfang
    const s = { ...basis, decisions: [{ event: erster, choice: "welcome", at: von - 4 * H, cost: 0 }] };
    expect(gaesteAm(s, von - H, von).map((b) => b.ereignis)).toEqual([erster]);
    expect(gaesteAm(s, von, von + H)).toEqual([]);                                 // am Tag d nicht mehr da (der nächste kommt erst sechs Stunden nach der Antwort)
    // Abweisung genau sechs Stunden vor dem Tagesende: der nächste Besucher trifft genau am Tagesende ein
    const t = { ...basis, decisions: [{ event: erster, choice: "pass", at: bis - 6 * H, cost: 0 }] }, naechster = offen(t, bis);
    expect(offen(t, bis - 1)).toBeNull(); expect(naechster).not.toBeNull();
    expect(gaesteAm(t, bis - 5 * H, bis)).toEqual([]);                             // Tag d: noch niemand
    if (GUEST_EVENTS.has(naechster!)) expect(gaesteAm(t, bis, bis + H).map((b) => b.ereignis)).toEqual([naechster]);
    for (const tag of [d, d + 1]) for (const dorf of [s, t]) expect(new Set(ereignisse(dorf, tag))).toEqual(new Set(jeMinute(dorf, tag)));
  });
  it("Aufnahme genau am Tagesende: an diesem Tag ist der Junge Gast, ab dem nächsten Waise", () => {
    const basis = mitErstem((e) => e === "orphan", "vt-waise"), d = 4, bis = tagesende(basis, d);
    const s = { ...basis, decisions: [{ event: "orphan", choice: "apprentice", at: bis, cost: 5 }] };
    const heute = versorgungstag({ dorf: s, welt: [s], tag: d, bestand: leererBestand() }), morgen = versorgungstag({ dorf: s, welt: [s], tag: d + 1, bestand: leererBestand() });
    expect([heute.waisen, heute.besuche.map((g) => g.ereignis)]).toEqual([0, ["orphan"]]);
    expect(morgen.waisen).toBe(1); expect(morgen.besuche.some((g) => g.ereignis === "orphan")).toBe(false);
    expect(morgen.ergebnis.esser).toBe(morgen.bewohner + 1);
  });
  it("der Waisenjunge: wartend ist er Gast, am Tag der Aufnahme und danach Waise – nie beides", () => {
    const basis = mitErstem((e) => e === "orphan", "vt-waise"), d = 4, x = tagesanfang(basis, d) + 5 * H;
    expect(ereignisse(basis, d - 1)).toEqual(["orphan"]);                           // wartet: Gast
    const s = { ...basis, decisions: [{ event: "orphan", choice: "adopt", at: x, cost: 20 }] };
    const b = versorgungstag({ dorf: s, welt: [s], tag: d, bestand: leererBestand() });
    expect(b.waisen).toBe(1);
    expect(b.besuche.some((g) => g.ereignis === "orphan")).toBe(false);
    const davor = versorgungstag({ dorf: s, welt: [s], tag: d - 1, bestand: leererBestand() });
    expect([davor.waisen, davor.besuche.map((g) => g.ereignis)]).toEqual([0, ["orphan"]]);
    const danach = versorgungstag({ dorf: s, welt: [s], tag: d + 1, bestand: leererBestand() });
    expect(danach.waisen).toBe(1); expect(danach.besuche.some((g) => g.ereignis === "orphan")).toBe(false);
  });
  it("Reisende, Händler und Markttag zählen nicht: Gäste sind ausschließlich die Figuren aus guestNow", () => {
    const quelle = readFileSync(new URL("./versorgungstag.ts", import.meta.url), "utf8");
    for (const verboten of ["walkersOn", "walkersNow", "tradersOn", "marketOpen", "townOf("]) expect(quelle.includes(verboten), verboten).toBe(false);
  });
});

describe("Berufe: Arbeitskräfte und besetzte Stellen aus dem Roster", () => {
  it("Arbeitskräfte und Stellen sind genau labourOf(rosterOf) zum Tagesende – keine angebotenen Plätze", () => {
    for (const d of [10, 35, 70, 200, 400]) {
      const b = tag(d), l = labourOf(rosterOf(BAUER, WELT, b.bis));
      expect(b.arbeitskraefte).toBe(l.workers);
      expect(b.stellen).toEqual({ fischer: l.fisher, jaeger: l.hunter, muehle: l.miller, baecker: l.baker, kaeser: l.cheesemaker });
    }
    const spaet = tag(400);
    expect(spaet.stellen.fischer + spaet.stellen.jaeger).toBeGreaterThan(0);
    expect(spaet.stellen.kaeser).toBeGreaterThan(0);                              // Molkerei (Tag 60) steht und ist besetzt
    expect(tag(60).stellen.kaeser).toBe(0);                                       // Tag 60 endet zwei Stunden vor dem Kauf der Molkerei
  });
  it("wie die FT3-2-Sonde (townOf): Bürger, Erwachsene, Fischer, Jäger, Müller, Bäcker, Käser und Feldkacheln", () => {
    for (const d of [35, 200, 400]) {
      const b = tag(d), p = versorgungsprobe(BAUER, WELT, b.bis, d), j = p.jobs as Record<string, number | undefined>;
      expect([b.bewohner, b.arbeitskraefte, b.stellen.fischer, b.stellen.jaeger, b.stellen.muehle, b.stellen.baecker, b.stellen.kaeser, b.feldkacheln])
        .toEqual([p.buerger, p.erwachsene, j["fisher"] ?? 0, j["hunter"] ?? 0, j["miller"] ?? 0, j["baker"] ?? 0, p.kaeser, p.felder.length]);
    }
  });
});

describe("Felder und Jahreszeit", () => {
  it("Jahreszeit zur Tagesmitte, nicht zum Tagesende", () => {
    const d = 20;                                                                 // Übergang Winter → Frühling um den 1. März
    const { eingabe, mitte, bis } = tageseingabe({ dorf: BAUER, welt: WELT, tag: d, bestand: leererBestand() });
    expect(eingabe.saison).toEqual(saisonAn(mitte));
    expect(eingabe.saison).not.toEqual(saisonAn(bis));
  });
  const FLUSS = ["vt-fluss-1", "vt-fluss-2", "vt-fluss-3", "vt-fluss-4", "vt-fluss-5", "vt-fluss-6"].map((id) => dorf(id, 354, 150, { created_at: "2026-01-01T00:00:00Z" }));
  const mitFlut = FLUSS.map((s) => {
    const tt = townTiles(s, [s], Date.parse(s.created_at) + 700 * TAG_MS), feld = new Set(["field", "garden", "pasture"].flatMap((k) => (tt.byKind.get(k as never) ?? []).map(([x, y]) => y * MAP + x)));
    const f = floods(s, Date.parse(s.created_at) + 700 * TAG_MS).filter((fl) => fl.tiles.some((k) => feld.has(k))).at(-1);
    return f ? { s, f } : null;
  }).find(Boolean)!;
  it("Hochwasser im Tagesfenster: teilweise am ersten Tag, ganz an einem Tag der Flut, anteilig am Ende der Erholung, null danach – nur auf überfluteten Kacheln", () => {
    expect(mitFlut).toBeTruthy();
    const { s, f } = mitFlut, erholung = wert(P, "erholungsTage") * TAG_MS, ende = f.end + erholung;
    const erster = Math.floor((f.at - Date.parse(s.created_at)) / TAG_MS) + 1, letzter = Math.floor((ende - Date.parse(s.created_at)) / TAG_MS) + 1;
    const felder = (d: number) => tageseingabe({ dorf: s, welt: [s], tag: d, bestand: leererBestand() });
    const nass = new Set(f.tiles);
    const pruefe = (d: number) => {
      const e = felder(d), soll = ueberdeckterAnteil([[f.at, ende]], e.von, e.bis);
      const andere = floods(s, e.bis).filter((g) => g !== f && g.at !== f.at && g.end + erholung > e.von && g.at < e.bis);
      if (andere.length) return null;                                             // eine zweite Flut im selben Fenster: anderer Fall
      const betroffen = e.eingabe.felder.filter((x) => nass.has(x.kachel));
      expect(betroffen.length).toBeGreaterThan(0);
      for (const x of betroffen) expect(x.betroffen).toBeCloseTo(soll, 12);
      for (const x of e.eingabe.felder) if (!nass.has(x.kachel)) expect(x.betroffen).toBe(0);
      return soll;
    };
    const a = pruefe(erster)!, ganz = pruefe(erster + 3)!, z = pruefe(letzter)!, danach = pruefe(letzter + 1)!;
    expect(a).toBeGreaterThan(0); expect(a).toBeLessThan(1);                      // Flut beginnt im Tag
    expect(ganz).toBe(1);                                                         // ganzer Tag unter Wasser oder in Erholung
    expect(z).toBeGreaterThan(0); expect(z).toBeLessThan(1);                      // Erholung endet im Tag
    expect(danach).toBe(0);
    expect(letzter - erster).toBe(Math.floor((ende - Date.parse(s.created_at)) / TAG_MS) - Math.floor((f.at - Date.parse(s.created_at)) / TAG_MS));
    // der Ausfall mindert den Ertrag am vollen Fluttag gegenüber demselben Tag ohne Flut-Kacheln nicht anderswo
    expect(versorgungstag({ dorf: s, welt: [s], tag: erster + 3, bestand: leererBestand() }).betroffeneFeldkacheln).toBe(felder(erster + 3).eingabe.felder.filter((x) => nass.has(x.kachel)).length);
  });
});

describe("Bestände und Rechenkern", () => {
  it("sechs Waren; Brot, Fisch und Wild stehen am Tagesende auf null; nichts negativ; Erhaltung je Ware", () => {
    let bestand: Bestand = { ...leererBestand(), getreide: 5_000_000, mehl: 1234, kaese: 777 };
    for (const d of [70, 71, 200, 201, 320, 400]) {
      const b = tag(d, bestand), e = b.ergebnis;
      expect(Object.keys(b.ende).sort()).toEqual([...WAREN].sort());
      expect(b.anfang).toEqual(bestand);
      expect([b.ende.brot, b.ende.fisch, b.ende.wild]).toEqual([0, 0, 0]);
      for (const w of WAREN) {
        expect(b.ende[w]).toBeGreaterThanOrEqual(0); expect(Number.isInteger(b.ende[w])).toBe(true);
        expect(b.ende[w]).toBe(b.anfang[w] + e.erzeugt[w] + e.verarbeitetAus[w] - e.verarbeitetEin[w] - e.verbraucht[w] - e.verdorben[w]);
      }
      expect(e.gedeckt + e.ungedeckt).toBe(e.bedarf);
      bestand = b.ende;
    }
  });
  it("nichts aus dem Nichts: ohne Bestand, ohne Felder und ohne Stellen wird nichts gegessen; der Mangel wird nur festgehalten", () => {
    const b = tag(1);                                                              // Gründungstag im Februar, leeres Lager
    expect(b.ergebnis.gedeckt).toBeLessThanOrEqual(summe(b.ergebnis.erzeugt) + summe(b.ergebnis.verarbeitetAus));
    expect(b.ergebnis.ungedeckt).toBeGreaterThan(0);
    expect(b.ergebnis.ungedeckt).toBe(b.ergebnis.bedarf - b.ergebnis.gedeckt);
  });
  it("nur der beschlossene Parametersatz: pruefSatz kommt im Versorgungstag nicht vor", () => {
    const quelle = readFileSync(new URL("./versorgungstag.ts", import.meta.url), "utf8");
    expect(quelle).toContain("parameterSatz()");
    expect(quelle).not.toContain("pruefSatz");
  });
  it("außerhalb des Ordners benutzt den Versorgungstag nur der Server für gekoppelte Karten, dazu Simulation und Datenbanktests", () => {
    const nutzer = execSync("grep -rl --include=*.ts --include=*.tsx \"versorgungstag\" src || true", { encoding: "utf8" }).split("\n").filter(Boolean);
    // FT3-3 P1: allein der Datenbanktest der Buchungsgrundlage – kein Spielpfad
    expect(nutzer.filter((f) => !f.startsWith("src/game/versorgung/") && f !== "src/lib/ft3-3-p1.pg.test.ts" && f !== "src/game/simulation/engine.ts" && f !== "src/game/simulation/kaufwirkung.ts").sort())
      .toEqual(["src/game/zuzug-hinweis.test.ts", "src/lib/fortschreibung.server.ts", "src/lib/ft4-e1-fortschreibung.pg.test.ts", "src/lib/ft4-e1-lab.pg.test.ts", "src/lib/ft4-e1-oeffentlich.pg.test.ts", "src/lib/ft4-e1-schonfrist.pg.test.ts", "src/lib/ft4-grunddorf.pg.test.ts", "src/lib/schonfrist.testkit.ts", "src/lib/treasury.server.ts", "src/lib/versorgung.server.ts", "src/lib/versorgungslage.server.ts"]);   // FT4 E1: Simulation offline; Server nur für Karten in kopplung.ts (zulassungen.test.ts); versorgung.server.ts rechnet den Tag nur ab Regelfassung 3, abgeschaltet
  });
});

describe("Anfangsbestand (E9)", () => {
  const TAGE = [88, 61, 35, 23, 11, 0, 0, 0, 0, 17, 67, 112];
  it("alle zwölf Monate: nur Getreide, Verbrauchstage × Breibedarf der Esser eines Tages, kein zweiter Aufschlag", () => {
    expect(ANFANG_VERBRAUCHSTAGE).toEqual(TAGE);
    expect(breibedarfJeTag(1)).toBe(200);                                         // 1 Mahlzeit ÷ 0,5 Mahlzeiten je Garbe = 2 Garben = 200 Hundertstel
    TAGE.forEach((t, m) => {
      for (const esser of [0, 1, 37, 228, 3474]) {
        const b = anfangsbestand(esser, m);
        expect(b).toEqual({ ...leererBestand(), getreide: t * esser * 200 });
        if (esser && t) expect(b.getreide / breibedarfJeTag(esser)).toBe(t);       // genau t Tage Breibedarf, nicht t × 1,2
      }
    });
    // Rechenbeispiele: 228 Esser im Dezember, 1.000 Esser im März
    expect(anfangsbestand(228, 11).getreide).toBe(5_107_200);                     // 51.072 Garben
    expect(anfangsbestand(1000, 2).getreide).toBe(7_000_000);                     // 70.000 Garben
    for (const [e, m] of [[10, 12], [10, -1], [10, 1.5], [-1, 3], [1.5, 3]] as const) expect(() => anfangsbestand(e, m)).toThrow();
  });
  it("bestehendes Dorf: Monat des Stichtags, erster Tag = der erste Dorftag, der nach dem Stichtag endet, Esser dieses Tages", () => {
    const stichtag = Date.UTC(2027, 11, 15);                                      // Dezember; das Dorf besteht seit Februar
    const erster = ersterTag(BAUER, stichtag);
    expect(tagesanfang(BAUER, erster)).toBeLessThanOrEqual(stichtag); expect(tagesende(BAUER, erster)).toBeGreaterThan(stichtag);
    const a = anfangsbestandFuer({ dorf: BAUER, welt: WELT, stichtag });
    const b = tag(erster, a.bestand);
    expect([a.tag, a.monat, a.esser]).toEqual([erster, 11, b.ergebnis.esser]);
    expect(a.bestand).toEqual({ ...leererBestand(), getreide: 112 * b.ergebnis.esser * 200 });
    expect(a.bestand.getreide).toBeLessThanOrEqual(b.ergebnis.getreidegrenze);     // 112 Tage liegen unter der Grenze von 160 Tagen
    expect(b.ergebnis.ungedeckt).toBe(0);
  });
  it("Schonfrist (Stephan 26.12.2026, Fassung 29.12.2026): nach dem Stichtag gegründet oder an ihm jünger als 45 Tage – Tag 46, Monat ihres Endes, Esser dieses Tages", () => {
    const g = Date.parse(BAUER.created_at), ende = new Date(g + 45 * TAG_MS);
    for (const stichtag of [Date.UTC(2026, 11, 22), g, g + TAG_MS / 2, g + 30 * TAG_MS, g + 44.9 * TAG_MS]) {
      const a = anfangsbestandFuer({ dorf: BAUER, welt: WELT, stichtag });
      expect([a.tag, a.monat, a.esser]).toEqual([46, ende.getUTCMonth(), tag(46).ergebnis.esser]);
      expect(a.bestand.getreide).toBe(ANFANG_VERBRAUCHSTAGE[a.monat]! * a.esser * 200); expect(versorgungAb(BAUER, stichtag)).toBe(+ende);
    }
    expect(SCHONFRIST_TAGE).toBe(45); expect([45, 45.5, 46, 60].map((t) => ersterTag(BAUER, g + t * TAG_MS))).toEqual([46, 46, 47, 61]);   // 45 full days old: as before
    expect(versorgungAb(BAUER, g + 60 * TAG_MS)).toBe(g + 60 * TAG_MS);
  });
});

describe("Tageskette", () => {
  const bild = (b: Tagesbeleg[]) => JSON.stringify(b);
  const start = anfangsbestand(tag(1).ergebnis.esser, 1);
  const kette = versorgungskette({ dorf: BAUER, weltAm: () => WELT, vonTag: 1, bisTag: 40, bestand: start });
  it("Endbestand von Tag d ist Anfangsbestand von Tag d + 1; Tage streng der Reihe nach", () => {
    expect(kette.map((b) => b.tag)).toEqual(Array.from({ length: 40 }, (_, i) => i + 1));
    expect(kette[0]!.anfang).toEqual(start);
    for (let i = 1; i < kette.length; i++) { expect(kette[i]!.anfang).toEqual(kette[i - 1]!.ende); expect(kette[i]!.von).toBe(kette[i - 1]!.bis); }
  });
  it("die Kette entspricht den einzeln gerechneten Tagen", () => {
    let bestand = start; const einzeln: Tagesbeleg[] = [];
    for (let d = 1; d <= 40; d++) { const b = tag(d, bestand); einzeln.push(b); bestand = b.ende; }
    expect(bild(einzeln)).toBe(bild(kette));
  });
  it("Wiederholung liefert dasselbe; Nachholen in Blöcken (7, 1, 20, 12 Tage) ergibt dieselben Bestände wie ein Lauf", () => {
    expect(bild(versorgungskette({ dorf: BAUER, weltAm: () => WELT, vonTag: 1, bisTag: 40, bestand: start }))).toBe(bild(kette));
    let bestand = start, von = 1; const stueck: Tagesbeleg[] = [];
    for (const n of [7, 1, 20, 12]) { const k = versorgungskette({ dorf: BAUER, weltAm: () => WELT, vonTag: von, bisTag: von + n - 1, bestand }); stueck.push(...k); bestand = k.at(-1)!.ende; von += n; }
    expect(bild(stueck)).toBe(bild(kette));
  });
  it("mit der Welt des jeweiligen Tagesendes (nur Zeilen, die es da schon gab, frische Objekte): dieselben Belege", () => {
    const weltAm = (t: number): Seed[] => WELT.filter((s) => Date.parse(s.created_at) <= t).map((s) => ({ ...s, ...(s.bought ? { bought: s.bought.filter((b) => b.at <= t) } : {}),
      ...(s.charter && s.charter.at <= t ? {} : { charter: undefined }) })) as Seed[];
    expect(bild(versorgungskette({ dorf: BAUER, weltAm, vonTag: 1, bisTag: 40, bestand: start }))).toBe(bild(kette));
  });
  it("Mangel wird festgehalten und wirkt auf nichts: Einwohner und Arbeitskräfte sind mit vollem und mit leerem Lager dieselben", () => {
    const leer = versorgungskette({ dorf: BAUER, weltAm: () => WELT, vonTag: 1, bisTag: 40, bestand: leererBestand() });
    expect(leer.some((b) => b.ergebnis.ungedeckt > 0)).toBe(true);
    expect(leer.map((b) => [b.bewohner, b.arbeitskraefte, b.feldkacheln])).toEqual(kette.map((b) => [b.bewohner, b.arbeitskraefte, b.feldkacheln]));
  });
  it("fehlendes Dorf, fremde Gründungszeit und rückwärts laufende Kette sind Fehler", () => {
    expect(() => versorgungskette({ dorf: { id: "fehlt", created_at: BAUER.created_at }, weltAm: () => WELT, vonTag: 1, bisTag: 2, bestand: start })).toThrow(/fehlt in der Welt/);
    expect(() => versorgungskette({ dorf: { id: BAUER.id, created_at: "2020-01-01T00:00:00Z" }, weltAm: () => WELT, vonTag: 1, bisTag: 2, bestand: start })).toThrow(/Gründungszeit/);
    expect(() => versorgungskette({ dorf: BAUER, weltAm: () => WELT, vonTag: 5, bisTag: 4, bestand: start })).toThrow(/rückwärts/);
    expect(() => versorgungstag({ dorf: { ...BAUER }, welt: WELT, tag: 3, bestand: start })).toThrow(/gehört nicht zur übergebenen Welt/);
  });
  it("Schonfrist im Herbst (Fassung 29.12.2026): endet sie nach dem 15. September oder 10. Oktober, dann erst am nächsten Monatsersten; sonst nach genau 45 Tagen", () => {
    const ende = (g: string) => new Date(schonfristEnde({ created_at: g })).toISOString();
    for (const [g, soll] of [["2027-08-01T23:59:59.999Z", "2027-09-15T23:59:59.999Z"], ["2027-08-02T00:00:00.000Z", "2027-10-01T00:00:00.000Z"], ["2027-08-16T23:59:59.999Z", "2027-10-01T00:00:00.000Z"], ["2027-08-17T00:00:00.000Z", "2027-10-01T00:00:00.000Z"],
      ["2027-08-26T23:59:59.999Z", "2027-10-10T23:59:59.999Z"], ["2027-08-27T00:00:00.000Z", "2027-11-01T00:00:00.000Z"], ["2027-09-15T23:59:59.999Z", "2027-11-01T00:00:00.000Z"], ["2027-09-16T23:59:59.999Z", "2027-11-01T00:00:00.000Z"], ["2027-09-17T00:00:00.000Z", "2027-11-01T00:00:00.000Z"], ["2027-11-20T06:00:00.000Z", "2028-01-04T06:00:00.000Z"]] as const) expect(ende(g), g).toBe(soll);
    // the decision written down a second time agrees for every third hour of a common and a leap year
    for (let t = Date.UTC(2027, 0, 1); t < Date.UTC(2029, 0, 1); t += 3 * 3.6e6) if (schonfristEnde({ created_at: new Date(t).toISOString() }) !== beschlussSchonfristEnde(t)) throw new Error(new Date(t).toISOString());
    // a village more than 45 days old on the reference date still waits for the first of the month
    const g = { created_at: "2027-08-05T12:00:00.000Z" }; expect(versorgungAb(g, Date.UTC(2027, 8, 21))).toBe(Date.UTC(2027, 9, 1)); expect(ersterTag(g, Date.UTC(2027, 8, 21))).toBe(57); expect(versorgungAb(g, Date.UTC(2027, 11, 1))).toBe(Date.UTC(2027, 11, 1));
  });
  it("der Testschalter der Schonfrist wird außerhalb von Tests nirgends gesetzt", () => {
    expect(execSync("grep -rl --include=*.ts --include=*.tsx schonfristCfg src scripts || true", { encoding: "utf8" }).split("\n").filter((f) => f && !/\.(test|testkit)\.ts$/.test(f))).toEqual(["src/game/versorgung/versorgungstag.ts"]);
    expect(readFileSync(new URL("./versorgungstag.ts", import.meta.url), "utf8")).not.toMatch(/schonfristCfg\.tage\s*=[^=]/);
  });
});
