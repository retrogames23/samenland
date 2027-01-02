// FT3-1a/b: Rechenkern „Dorftag“ und Kalenderintegration (docs/ft3-1-rechenkern.md; Entscheidungen C1–C11).
// Alle Zahlen hier sind TESTWERTE – sie prüfen Regeln und Erhaltung, sie sind keine Vorgabe für FT3-2.
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { dorftag, esserZahl, leererBestand, pruefeErhaltung, saisonfaktor, WAREN, HUNDERTSTEL, type Eingabe, type Feld, type Gebaeude, type Person, type Saison } from "./dorftag";
import { PARAMETER, ParameterFehlt, ParameterUngueltig, parameterSatz, pruefSatz, wert, saisonParameter, JAHRESZEITEN, SAISONWAREN, type Parameter, type ParameterName } from "./parameter";
import { betroffenheit, felderAn, gebaeudeAn, saisonAn, ueberdeckterAnteil } from "./eingabe";
import { seasonAt } from "../season";
import { floods, tileHits } from "../disasters";
import type { Seed } from "../world";

/** Testwerte (bewusst NICHT die beschlossenen FT3-2-Werte): runde Zahlen, damit die Erwartungen von Hand
 *  nachrechenbar sind und die Regeltests von der Kalibrierung unabhängig bleiben (pruefSatz). */
const saisonTest = Object.fromEntries(SAISONWAREN.flatMap((w) => JAHRESZEITEN.map((j) => [saisonParameter(w, j), j === "winter" ? 0.5 : 1]))) as Parameter;
const TESTWERTE: Parameter = {
  ...saisonTest,
  hochwasserAusfall: 1, erholungsTage: 2, leuchtturmWinterFisch: 0.8,
  ertragAcker: 4, ertragGarten: 4, ertragWeide: 4, ertragFisch: 5, ertragWild: 2,
  kraefteJeFeld: 1, winterreserveAnteil: 0,
  muehleJeKraft: 10, baeckerJeKraft: 10, kaeserJeKraft: 10, mehlJeGetreide: 1, brotJeMehl: 1, kaeseJeMilch: 0.5, mehlvorratTage: 1e6, kaesevorratTage: 1e6,
  getreideGrundgrenzeTage: 140, bonusKornspeicher: 80, bonusSpeicher2: 60, bonusSpeicher3: 60, bonusBauernmarkGeselle: 40,
};
const P = pruefSatz(TESTWERTE);
const SOMMER: Saison = { winter: 0, fruehling: 0, sommer: 1, herbst: 0 };
const WINTER: Saison = { winter: 1, fruehling: 0, sommer: 0, herbst: 0 };
const OHNE: Gebaeude = { fischer: 0, jaeger: 0, muehle: 0, baecker: 0, kaeser: 0, molkerei: false, erntedankhalle3: false, leuchtturm1: false, kornspeicher: false, speicher2: false, speicher3: false, bauernmarkGeselle: false };
const leute = (n: number, rolle: Person["rolle"] = "buerger"): Person[] => Array.from({ length: n }, () => ({ rolle }));
const felder = (n: number, art: Feld["art"] = "acker", betroffen = 0): Feld[] => Array.from({ length: n }, (_, i) => ({ kachel: 1000 + i, art, betroffen }));
const dorf = (x: Partial<Eingabe> = {}): Eingabe => ({ saison: SOMMER, personen: leute(10), arbeitskraefte: 5, felder: felder(5), gebaeude: OHNE, bestand: leererBestand(), ...x });
const H = HUNDERTSTEL;

describe("Parameter", () => {
  it("jeder Parameter ist beschlossen (B), hat Wert und Quelle; FT3-2-Werte tragen ihren Nachweis", () => {
    for (const [n, e] of Object.entries(PARAMETER) as [ParameterName, { status: string; quelle: string; wert?: number; nachweis?: string }][]) {
      expect(e.status, n).toBe("B");
      expect(e.wert, n).toBeTypeOf("number");
      expect(e.quelle.length, n).toBeGreaterThan(0);
      if (e.quelle.startsWith("FT3-2")) expect(["gemessen", "empfohlen", "vorlaeufig"], n).toContain(e.nachweis);
      else expect(e.nachweis, n).toBeUndefined();
    }
    expect(PARAMETER.naehrwertBrei.wert).toBe(0.5);
    expect(PARAMETER.naehrwertBrot.wert).toBe(1);
    expect([PARAMETER.naehrwertFisch.wert, PARAMETER.naehrwertWild.wert, PARAMETER.naehrwertKaese.wert, PARAMETER.naehrwertMehlOhneBaecker.wert]).toEqual([1, 1, 1, 0.5]);
    expect([PARAMETER.mahlzeitenJeEsser.wert, PARAMETER.mahlzeitenJeGast.wert, PARAMETER.erntedankhalle3Milderung.wert]).toEqual([1, 1, 0.5]);
  });
  it("FT3-2-Beschlüsse vom 21.12.2026 stehen im Katalog (Z2, M1, M2, K1, K2, K3)", () => {
    const w = (n: ParameterName) => PARAMETER[n].wert;
    expect(w("getreideGrundgrenzeTage")).toBe(160);
    expect([w("mehlvorratTage"), w("kaesevorratTage")]).toEqual([1, 120]);
    expect([w("hochwasserAusfall"), w("erholungsTage"), w("leuchtturmWinterFisch")]).toEqual([1, 14, 1]);
    expect([w("bonusKornspeicher"), w("bonusSpeicher2"), w("bonusSpeicher3"), w("bonusBauernmarkGeselle")]).toEqual([10000, 7500, 7500, 5000]);
    const vorlaeufig = (Object.entries(PARAMETER) as [string, { nachweis?: string }][]).filter(([, e]) => e.nachweis === "vorlaeufig").map(([n]) => n).sort();
    expect(vorlaeufig).toEqual(["ertragFisch", "ertragWild", "kaeserJeKraft", "leuchtturmWinterFisch",
      ...JAHRESZEITEN.flatMap((j) => [`saison_fisch_${j}`, `saison_wild_${j}`])].sort());
  });
  it("ein fehlender Parameter bricht kontrolliert ab; beschlossene Werte sind nicht überschreibbar; unbekannte Namen auch nicht", () => {
    for (const fehlt of ["ertragAcker", "getreideGrundgrenzeTage", "hochwasserAusfall", "saison_getreide_sommer"] as ParameterName[]) {
      const ohne: Record<string, number | undefined> = { ...P }; delete ohne[fehlt];
      expect(() => dorftag(dorf(), ohne as Parameter), fehlt).toThrow(ParameterFehlt);
    }
    expect(() => parameterSatz({ naehrwertBrei: 1 })).toThrow(/beschlossen/);
    expect(() => parameterSatz({ ertragAcker: 4 })).toThrow(/beschlossen/);
    expect(() => parameterSatz({ ...({ erfunden: 1 } as Parameter) })).toThrow(/unbekannt/);
    expect(() => pruefSatz({ ...({ erfunden: 1 } as Parameter) })).toThrow(/unbekannt/);
    expect(() => dorftag(dorf(), { ...P, ertragAcker: Number.NaN })).toThrow(ParameterFehlt);
  });
  it("pruefSatz (Abweichungen für Tests und Prüfläufe) wird nur in Tests und im Kalibrierungswerkzeug verwendet", () => {
    const nutzer = execSync(`grep -rl "pruefSatz" src --include=*.ts --include=*.tsx || true`, { encoding: "utf8" }).split("\n").filter(Boolean);
    const erlaubt = (f: string) => f === "src/game/versorgung/parameter.ts" || f.endsWith(".test.ts") || f.startsWith("src/game/versorgung/kalibrierung/");
    expect(nutzer.filter((f) => !erlaubt(f))).toEqual([]);
  });
  it("hochwasserAusfall ist ein Anteil von 0 bis 1; ein Wert außerhalb ist ein klarer Parameterfehler", () => {
    for (const ok of [0, 0.25, 1]) expect(wert(pruefSatz({ ...TESTWERTE, hochwasserAusfall: ok }), "hochwasserAusfall")).toBe(ok);
    for (const falsch of [1.01, 2, -0.1]) {
      expect(() => pruefSatz({ ...TESTWERTE, hochwasserAusfall: falsch }), String(falsch)).toThrow(ParameterUngueltig);
      expect(() => dorftag(dorf(), { ...P, hochwasserAusfall: falsch }), String(falsch)).toThrow(ParameterUngueltig);
    }
    expect(() => wert({ ...P, hochwasserAusfall: 1.5 }, "hochwasserAusfall")).toThrow(/hochwasserAusfall = 1.5 ungültig/);
    expect(() => wert({ ...P, hochwasserAusfall: Number.NaN }, "hochwasserAusfall")).toThrow(ParameterFehlt);
    // andere Parameter sind keine Anteile: ein Ertrag über 1 bleibt zulässig
    expect(wert(P, "ertragAcker")).toBe(4);
  });
  it("kein Winterzuschlag auf den Verbrauch (C3): der Katalog kennt keinen", () => {
    expect(Object.keys(PARAMETER).some((n) => /winter(zuschlag|hunger)/i.test(n))).toBe(false);
    const sommer = dorftag(dorf({ saison: SOMMER }), P), winter = dorftag(dorf({ saison: WINTER }), P);
    expect(winter.bedarf).toBe(sommer.bedarf);
  });
});

describe("Rechenkern: Erhaltung und Grundregeln", () => {
  it("R3 je Ware über 1.000 Tage mit wechselnden Eingaben; nie negativ; reproduzierbar", () => {
    const lauf = () => {
      let bestand = leererBestand(), spur = 0, seed = 7;
      const zufall = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
      for (let tag = 0; tag < 1000; tag++) {
        const saison: Saison = { winter: 0, fruehling: 0, sommer: 0, herbst: 0, [JAHRESZEITEN[Math.floor(tag / 91) % 4]!]: 1 };
        const e = dorf({
          saison, bestand, personen: [...leute(5 + Math.floor(zufall() * 30)), ...leute(Math.floor(zufall() * 3), "gast")],
          arbeitskraefte: Math.floor(zufall() * 25), felder: [...felder(6), ...felder(3, "garten", zufall()), ...felder(3, "weide", zufall() < 0.2 ? 1 : 0)],
          gebaeude: { ...OHNE, fischer: 2, jaeger: 1, muehle: 1, baecker: 1, kaeser: 1, molkerei: tag % 2 === 0, kornspeicher: tag > 500 },
        });
        const r = dorftag(e, P);
        pruefeErhaltung(e.bestand, r);
        for (const w of WAREN) { expect(r.bestand[w]).toBeGreaterThanOrEqual(0); expect(Number.isInteger(r.bestand[w])).toBe(true); }
        bestand = { ...r.bestand };
        spur = (spur * 31 + WAREN.reduce((a, w) => a + r.bestand[w], 0) + r.ungedeckt) % 1e9;
      }
      return spur;
    };
    expect(lauf()).toBe(lauf());
  });
  it("keine Nahrung ohne Fläche, Arbeitskraft oder Gebäude", () => {
    expect(dorftag(dorf({ felder: [] }), P).erzeugt.getreide).toBe(0);
    expect(dorftag(dorf({ arbeitskraefte: 0 }), P).erzeugt.getreide).toBe(0);
    const ohneStellen = dorftag(dorf({ arbeitskraefte: 50 }), P);
    expect([ohneStellen.erzeugt.fisch, ohneStellen.erzeugt.wild, ohneStellen.verarbeitetAus.mehl, ohneStellen.verarbeitetAus.brot, ohneStellen.verarbeitetAus.kaese]).toEqual([0, 0, 0, 0, 0]);
    // Verarbeitung nur aus vorhandener Eingangsware: ohne Getreide kein Müller, ohne Mehl kein Bäcker
    const leer = dorftag(dorf({ felder: [], gebaeude: { ...OHNE, muehle: 3, baecker: 3 } }), P);
    expect([leer.arbeit.mueller, leer.arbeit.baecker, leer.verarbeitetAus.brot]).toEqual([0, 0, 0]);
  });
  it("die Uhrzeit spielt keine Rolle: die Eingabe kennt keine Stunde, gleiche Eingabe gibt gleiches Ergebnis", () => {
    const e = dorf();
    expect(Object.keys(e)).not.toContain("stunde");
    expect(dorftag(e, P)).toEqual(dorftag(structuredClone(e), P));
  });
});

describe("Verbrauch und Nährwerte (C3, C9, E4, E8, W2, C11)", () => {
  it("Brei 0,5, Brot 1, Fisch/Wild/Käse 1, Mehl ohne Bäcker 0,5 Mahlzeiten", () => {
    const essen = (w: (typeof WAREN)[number]) => dorftag(dorf({ felder: [], arbeitskraefte: 0, personen: leute(10), bestand: { ...leererBestand(), [w]: 100 * H } }), P).verbraucht[w];
    expect(essen("getreide")).toBe(20 * H);
    expect(essen("brot")).toBe(10 * H);
    expect([essen("fisch"), essen("wild"), essen("kaese")]).toEqual([10 * H, 10 * H, 10 * H]);
    expect(essen("mehl")).toBe(20 * H);
  });
  it("Reihenfolge: Tageswaren, dann Käse, Mehl, zuletzt Brei", () => {
    const r = dorftag(dorf({ felder: [], arbeitskraefte: 0, personen: leute(10), bestand: { ...leererBestand(), kaese: 4 * H, mehl: 4 * H, getreide: 100 * H } }), P);
    expect([r.verbraucht.kaese, r.verbraucht.mehl, r.verbraucht.getreide]).toEqual([4 * H, 4 * H, 8 * H]);
    expect(r.ungedeckt).toBe(0);
  });
  it("keine Pflicht zu Mühle oder Backhaus: ein Dorf nur mit Getreide wird voll versorgt", () => {
    const r = dorftag(dorf({ felder: [], arbeitskraefte: 0, bestand: { ...leererBestand(), getreide: 50 * H } }), P);
    expect([r.ungedeckt, r.verbraucht.getreide]).toEqual([0, 20 * H]);
  });
  it("das Backhaus spart Getreide nur durch Backen (C4): Brot statt Brei, kein Abschlag", () => {
    const mit = dorftag(dorf({ felder: [], arbeitskraefte: 2, bestand: { ...leererBestand(), getreide: 50 * H }, gebaeude: { ...OHNE, muehle: 1, baecker: 1 } }), P);
    const ohne = dorftag(dorf({ felder: [], arbeitskraefte: 2, bestand: { ...leererBestand(), getreide: 50 * H } }), P);
    expect(mit.bedarf).toBe(ohne.bedarf);                                   // kein pauschaler Abschlag
    expect(mit.verbraucht.brot).toBe(10 * H);
    expect(50 * H - mit.bestand.getreide - mit.bestand.mehl).toBe(10 * H); // 10 Getreide als Brot statt 20 als Brei
    expect(ohne.verbraucht.getreide).toBe(20 * H);
  });
  it("Esser: Bürger, Gesinde, Waisen; Abwesende nicht; Gäste eine Mahlzeit; der Schulze nie", () => {
    const p: Person[] = [...leute(3), ...leute(2, "gesinde"), ...leute(1, "waise"), { rolle: "buerger", abwesend: true }, ...leute(2, "gast"), { rolle: "schulze" }];
    expect(esserZahl(p)).toEqual({ esser: 6, gaeste: 2 });
    expect(dorftag(dorf({ personen: p }), P).bedarf).toBe(8 * H);
    expect(dorftag(dorf({ personen: [{ rolle: "schulze" }] }), P).bedarf).toBe(0);
  });
  it("W2: eine heute eingezogene Familie isst heute mit", () => {
    const vorher = dorftag(dorf({ personen: leute(10) }), P), nachher = dorftag(dorf({ personen: [...leute(10), ...leute(4)] }), P);
    expect(nachher.bedarf - vorher.bedarf).toBe(4 * H);
  });
});

describe("Arbeitskräfte (R6, C10)", () => {
  it("Bauern zuerst bis zum Bedarf, begrenzt durch die Felder; dann Fischer, Jäger; dann Müller, Bäcker, Käser nur mit Eingang", () => {
    // Bedarf 10 Mahlzeiten; Mühle und Bäcker (je 10) backen alles zu Brot → 10 Getreide → 3 Bauern bei Ertrag 4
    const r = dorftag(dorf({ arbeitskraefte: 20, felder: felder(10), gebaeude: { ...OHNE, fischer: 3, jaeger: 2, muehle: 1, baecker: 1, kaeser: 1 } }), P);
    expect(r.arbeit).toEqual({ bauern: 3, fischer: 3, jaeger: 2, mueller: 1, baecker: 1, kaeser: 0, uebrige: 10 });
    // ohne Verarbeitung: 20 Getreide als Brei → 5 Bauern
    expect(dorftag(dorf({ arbeitskraefte: 20, felder: felder(10), gebaeude: { ...OHNE, fischer: 3, jaeger: 2 } }), P).arbeit.bauern).toBe(5);
    // Felder begrenzen die Bauern
    expect(dorftag(dorf({ arbeitskraefte: 20, felder: felder(2) }), P).arbeit.bauern).toBe(2);
    // knappe Kräfte gehen erst an die Felder
    expect(dorftag(dorf({ arbeitskraefte: 3, felder: felder(10), gebaeude: { ...OHNE, fischer: 3 } }), P).arbeit).toMatchObject({ bauern: 3, fischer: 0 });
    // die Winterreserve erhöht die Zahl der Bauern
    expect(dorftag(dorf({ arbeitskraefte: 20, felder: felder(10) }), pruefSatz({ ...TESTWERTE, winterreserveAnteil: 0.4 })).arbeit.bauern).toBe(7);
  });
});

describe("FT3-2-Korrekturen am Rechenkern (docs/ft3-2-kalibrierung.md, Befunde B2 bis B4)", () => {
  const gross = pruefSatz({ ...TESTWERTE, muehleJeKraft: 100, baeckerJeKraft: 100 });
  it("B4: die Bäcker backen nur den heutigen Bedarf – kein Brot verdirbt, auch bei großer Backkapazität", () => {
    const r = dorftag(dorf({ personen: leute(10), arbeitskraefte: 10, felder: [], bestand: { ...leererBestand(), getreide: 500 * H }, gebaeude: { ...OHNE, muehle: 1, baecker: 1 } }), gross);
    expect(r.verbraucht.brot).toBe(10 * H);
    expect(r.verdorben.brot).toBe(0);
  });
  it("B4: frischer Fisch und frisches Wild werden gegessen, gebacken wird nur der Rest", () => {
    const r = dorftag(dorf({ personen: leute(10), arbeitskraefte: 10, felder: [], bestand: { ...leererBestand(), getreide: 500 * H }, gebaeude: { ...OHNE, fischer: 1, muehle: 1, baecker: 1 } }), gross);
    expect(r.erzeugt.fisch).toBe(5 * H);
    expect([r.verbraucht.fisch, r.verbraucht.brot, r.verdorben.fisch, r.verdorben.brot]).toEqual([5 * H, 5 * H, 0, 0]);
  });
  it("B3: mehlvorratTage begrenzt den Mehlvorrat der Mühle; ein sehr großer Wert mahlt wie FT3-1 bis zur Kapazität", () => {
    const tag = (q: Parameter) => dorftag(dorf({ personen: leute(10), arbeitskraefte: 10, felder: [], bestand: { ...leererBestand(), getreide: 500 * H }, gebaeude: { ...OHNE, muehle: 1, baecker: 1 } }), q);
    const eins = tag(pruefSatz({ ...TESTWERTE, muehleJeKraft: 100, baeckerJeKraft: 100, mehlvorratTage: 1 }));
    expect([eins.verarbeitetEin.getreide, eins.bestand.mehl]).toEqual([10 * H, 0]);   // genau der heutige Backbedarf
    const drei = tag(pruefSatz({ ...TESTWERTE, muehleJeKraft: 100, baeckerJeKraft: 100, mehlvorratTage: 3 }));
    expect([drei.verarbeitetEin.getreide, drei.bestand.mehl]).toEqual([30 * H, 20 * H]);
    expect(tag(gross).verarbeitetEin.getreide).toBe(100 * H);                          // TESTWERTE: 1e6 Tage = Kapazität
  });
  it("B5/M2: kaesevorratTage – an der Käsegrenze wird keine Milch mehr abgezweigt, der Weideertrag bleibt Getreide", () => {
    const q = pruefSatz({ ...TESTWERTE, kaesevorratTage: 2 });          // Grenze: 2 Tage × 10 Mahlzeiten = 20 Käse
    const tag = (kaese: number) => dorftag(dorf({ arbeitskraefte: 10, felder: felder(10, "weide"), gebaeude: { ...OHNE, molkerei: true, kaeser: 1 },
      bestand: { ...leererBestand(), kaese: kaese * H } }), q);
    const voll = tag(20);
    expect([voll.milch.weide, voll.milch.erzeugt, voll.erzeugt.getreide, voll.arbeit.kaeser]).toEqual([20 * H, 0, 20 * H, 0]);
    const knapp = tag(15);                                                  // noch Platz für 5 Käse
    expect(knapp.milch.erzeugt).toBe(10 * H);                               // 5 Käse Platz / 0,5 Käse je Milch = 10 Milch
    expect(knapp.erzeugt.getreide + knapp.milch.erzeugt).toBe(knapp.milch.weide);
    expect(tag(0).milch.erzeugt).toBe(10 * H);                              // Kapazität des einen Käsers
  });
  it("B2: das Bauernziel rechnet Getreide so, wie das Dorf es essen kann (Brot soweit Mühle und Bäcker reichen, sonst Brei)", () => {
    const bauern = (g: Gebaeude) => dorftag(dorf({ personen: leute(40), arbeitskraefte: 40, felder: felder(40), gebaeude: g }), P).arbeit.bauern;
    expect(bauern(OHNE)).toBe(20);                                         // 80 Getreide als Brei / 4
    expect(bauern({ ...OHNE, muehle: 1, baecker: 1 })).toBe(18);           // 10 Brot (10 Getreide) + 30 als Brei (60) = 70 / 4 → 18
  });
});

describe("Lager und Verderb (C6, C7, C8, R12)", () => {
  it("Brot, Fisch und Wild verderben am Tagesende; Getreide, Mehl und Käse bleiben", () => {
    const r = dorftag(dorf({ personen: [], felder: [], arbeitskraefte: 0, bestand: { getreide: 5 * H, mehl: 5 * H, brot: 5 * H, fisch: 5 * H, wild: 5 * H, kaese: 5 * H } }), P);
    expect([r.bestand.brot, r.bestand.fisch, r.bestand.wild]).toEqual([0, 0, 0]);
    expect([r.verdorben.brot, r.verdorben.fisch, r.verdorben.wild]).toEqual([5 * H, 5 * H, 5 * H]);
    expect(r.bestand.mehl).toBe(5 * H);
    expect(r.bestand.kaese).toBe(5 * H);
  });
  it("die Getreidegrenze und der Getreidelagerbonus wirken nur auf Getreide; darüber verdirbt Getreide, kein Ankauf", () => {
    // 1 Esser: Grundgrenze 140 Tage × 2 Garben = 280; Kornspeicher +80, Speicher 2/3 +60, Geselle +40
    const viel = { getreide: 1000 * H, mehl: 1000 * H, brot: 0, fisch: 0, wild: 0, kaese: 1000 * H };
    const r = dorftag(dorf({ personen: leute(1), felder: [], arbeitskraefte: 0, bestand: viel }), P);
    expect(r.getreidegrenze).toBe(280 * H);
    expect(r.bestand.getreide).toBe(280 * H);
    expect(r.bestand.mehl + r.verbraucht.mehl).toBe(1000 * H);              // Mehl begrenzt die Grenze nicht
    expect(r.bestand.kaese + r.verbraucht.kaese).toBe(1000 * H);
    const alle = dorftag(dorf({ personen: leute(1), felder: [], arbeitskraefte: 0, bestand: viel, gebaeude: { ...OHNE, kornspeicher: true, speicher2: true, speicher3: true, bauernmarkGeselle: true } }), P);
    expect(alle.getreidegrenze).toBe((280 + 80 + 60 + 60 + 40) * H);
    expect(alle.verdorben.getreide).toBe(r.verdorben.getreide - 240 * H);
    expect(Object.keys(r)).not.toContain("angekauft");
  });
  it("Weide mit Molkerei: Milch nur so viel, wie die Käser verarbeiten; der Rest bleibt Getreide (FT3-2, B1)", () => {
    const r = dorftag(dorf({ arbeitskraefte: 10, felder: felder(10, "weide"), gebaeude: { ...OHNE, molkerei: true, kaeser: 1 } }), P);
    expect(r.milch.erzeugt).toBe(10 * H);                                   // 1 Käser × 10
    expect(r.milch.verarbeitet).toBe(10 * H);
    expect(r.milch.verdorben).toBe(0);
    expect(r.erzeugt.getreide).toBe(10 * H);                                // 5 Bauern × 4 = 20, davon 10 Milch
    expect(r.verarbeitetAus.kaese).toBe(5 * H);                             // 10 Milch × 0,5
    // die Molkerei mindert die Versorgung nie: gleiche Lage ohne Molkerei deckt nicht mehr
    const ohne = dorftag(dorf({ arbeitskraefte: 10, felder: felder(10, "weide"), gebaeude: { ...OHNE, kaeser: 1 } }), P);
    expect(r.gedeckt).toBeGreaterThanOrEqual(ohne.gedeckt);
    // ohne Käser bleibt alles Getreide
    const keinKaeser = dorftag(dorf({ arbeitskraefte: 10, felder: felder(10, "weide"), gebaeude: { ...OHNE, molkerei: true } }), P);
    expect([keinKaeser.milch.erzeugt, keinKaeser.erzeugt.getreide]).toEqual([0, 20 * H]);
  });
  it("Molkerei, Mühle und Backhaus verschlechtern die Versorgung über ein Jahr nie (P1)", () => {
    const jahr = (g: Gebaeude) => {
      let bestand = leererBestand(), ungedeckt = 0;
      for (let d = 0; d < 365; d++) {
        const w = (d % 365) / 365, saison: Saison = { winter: w < 0.25 ? 1 : 0, fruehling: w >= 0.25 && w < 0.5 ? 1 : 0, sommer: w >= 0.5 && w < 0.75 ? 1 : 0, herbst: w >= 0.75 ? 1 : 0 };
        const r = dorftag(dorf({ saison, personen: leute(40), arbeitskraefte: 26, felder: [...felder(20), ...felder(10, "weide").map((f, i) => ({ ...f, kachel: 5000 + i }))], gebaeude: g, bestand }), P);
        bestand = r.bestand; ungedeckt += r.ungedeckt;
      }
      return ungedeckt;
    };
    const ohne = jahr(OHNE);
    expect(jahr({ ...OHNE, molkerei: true, kaeser: 2 })).toBeLessThanOrEqual(ohne);
    expect(jahr({ ...OHNE, muehle: 1, baecker: 2 })).toBeLessThanOrEqual(ohne);
  });

});

describe("Saison, Hochwasser, Leuchtturm (R14, C1, C2)", () => {
  it("der Saisonfaktor gewichtet die Jahreszeiten wie season.ts", () => {
    const p = pruefSatz({ ...TESTWERTE, saison_getreide_winter: 0.1, saison_getreide_fruehling: 0.5, saison_getreide_sommer: 1.2, saison_getreide_herbst: 2.2 });
    for (const t of [Date.UTC(2027, 0, 15), Date.UTC(2027, 1, 25), Date.UTC(2027, 4, 30), Date.UTC(2027, 7, 1), Date.UTC(2027, 10, 28)]) {
      const w = seasonAt(t), s = saisonAn(t);
      expect([s.winter, s.fruehling, s.sommer, s.herbst]).toEqual([w.winter, w.spring, w.summer, w.autumn]);
      expect(saisonfaktor(p, "getreide", s, false)).toBeCloseTo(0.1 * w.winter + 0.5 * w.spring + 1.2 * w.summer + 2.2 * w.autumn, 12);
    }
  });
  it("Hochwasser mindert nur betroffene Kacheln; die Erntedankhalle 3 halbiert den Ausfall; keine Vorräte gehen verloren", () => {
    const halb = [...felder(2, "acker", 1), ...felder(3, "acker", 0).map((f, i) => ({ ...f, kachel: 2000 + i }))];
    const ohneFlut = dorftag(dorf({ arbeitskraefte: 5, felder: felder(5) }), P).erzeugt.getreide;
    const flut = dorftag(dorf({ arbeitskraefte: 5, felder: halb }), P);
    expect(flut.erzeugt.getreide).toBe(ohneFlut * 3 / 5);                   // 2 von 5 Kacheln fallen ganz aus
    const halle = dorftag(dorf({ arbeitskraefte: 5, felder: halb, gebaeude: { ...OHNE, erntedankhalle3: true } }), P);
    expect(halle.erzeugt.getreide).toBe(ohneFlut * 4 / 5);                  // Ausfall halbiert: 2 × ½
    // Bauern bestellen zuerst unbetroffene Kacheln
    expect(dorftag(dorf({ arbeitskraefte: 3, felder: halb }), P).erzeugt.getreide).toBe(ohneFlut * 3 / 5);
    // Vorräte bleiben unberührt
    const vorrat = { ...leererBestand(), getreide: 100 * H };
    const v = dorftag(dorf({ personen: leute(1), arbeitskraefte: 0, felder: halb, bestand: vorrat }), P);
    expect(v.bestand.getreide).toBe(98 * H);                               // nur der Brei für einen Esser
    expect(v.verdorben.getreide).toBe(0);
  });
  it("der Leuchtturm 1 wirkt nur auf die Fischerei und nur im Winter", () => {
    const fisch = (saison: Saison, leuchtturm1: boolean) => dorftag(dorf({ saison, arbeitskraefte: 10, felder: felder(5), gebaeude: { ...OHNE, fischer: 2, jaeger: 2, leuchtturm1 } }), P);
    expect(fisch(SOMMER, true)).toEqual(fisch(SOMMER, false));
    const mit = fisch(WINTER, true), ohne = fisch(WINTER, false);
    expect(ohne.erzeugt.fisch).toBe(2 * 5 * 0.5 * H);
    expect(mit.erzeugt.fisch).toBe(2 * 5 * 0.8 * H);
    expect([mit.erzeugt.getreide, mit.erzeugt.wild]).toEqual([ohne.erzeugt.getreide, ohne.erzeugt.wild]);
    const halb: Saison = { winter: 0.5, fruehling: 0.5, sommer: 0, herbst: 0 };
    expect(fisch(halb, true).erzeugt.fisch - fisch(halb, false).erzeugt.fisch).toBe(Math.round(2 * 5 * 0.5 * 0.3 * H));
  });
});

describe("Kalenderintegration (FT3-1b): derselbe Hochwasserkalender wie die Hausüberflutung", () => {
  const DAY = 864e5, c0 = Date.parse("2026-01-01T00:00:00Z");
  const river: Seed = { id: "dis1", name: "T", owner: "o", x: 354, y: 150, hue: 1, created_at: new Date(c0).toISOString() };
  const kandidaten = [river, { ...river, id: "dis2" }, { ...river, id: "dis3" }];
  const s = kandidaten.find((x) => floods(x, c0 + 700 * DAY).length > 0)!;
  const f = floods(s, c0 + 700 * DAY)[0]!;
  const tag0 = Math.floor(f.at / DAY) * DAY;

  it("eine Kachel, die die Flut im Haus-Kalender überflutet (tileHits), ist am selben Tag betroffen; trockene Kacheln nicht", () => {
    const mitte = f.at + (f.end - f.at) / 2, hits = tileHits(s, mitte);
    const nass = f.tiles.filter((t) => hits.get(t)?.flood);
    expect(nass.length).toBeGreaterThan(0);
    const trocken = 1;                                                      // Kachel 1 liegt am Kartenrand, nie am Fluss
    expect(f.tiles).not.toContain(trocken);
    const b = betroffenheit(s, [...nass, trocken], tag0, tag0 + DAY, P);
    for (const t of nass) expect(b.get(t)!).toBeGreaterThan(0);
    expect(b.get(trocken)).toBe(0);
  });
  it("die Erholungsphase verlängert die Betroffenheit um erholungsTage nach dem Flutende, danach ist sie null", () => {
    const t = f.tiles[0]!, ende = f.end;
    const tagNach = Math.floor(ende / DAY) * DAY + DAY;                      // erster ganzer Tag nach der Flut
    const ohneErholung = pruefSatz({ ...TESTWERTE, erholungsTage: 0 });
    expect(betroffenheit(s, [t], tagNach, tagNach + DAY, ohneErholung).get(t)).toBe(0);
    expect(betroffenheit(s, [t], tagNach, tagNach + DAY, P).get(t)).toBeGreaterThan(0);
    const spaeter = Math.ceil((ende + 2 * DAY) / DAY) * DAY;
    expect(betroffenheit(s, [t], spaeter, spaeter + DAY, P).get(t)).toBe(0);
    expect(() => betroffenheit(s, [t], tagNach, tagNach, P)).toThrow(/Zeitfenster/);
  });
  it("überlappende Flut- und Erholungszeiträume einer Kachel zählen als Vereinigung, nie doppelt", () => {
    // auf einer Kachel überlappen sich die Erholung einer Flut und die nächste Flut (lange Erholung erzwingt es)
    const R = 40 * DAY, lang = pruefSatz({ ...TESTWERTE, erholungsTage: R / DAY });
    let geprueft = 0, mitSummeUeber = 0;
    for (const d of kandidaten) {
      const alle = floods(d, c0 + 700 * DAY);
      for (let i = 1; i < alle.length; i++) {
        const a = alle[i - 1]!, b = alle[i]!;
        if (b.at >= a.end + R) continue;
        const t = a.tiles.find((x) => b.tiles.includes(x));
        if (t === undefined) continue;
        // Fenster: der Tag, in dem die zweite Flut beginnt, und ein Tag, den beide Zeiträume ganz abdecken
        for (const von of [Math.floor(b.at / DAY) * DAY, Math.ceil(b.at / DAY) * DAY + DAY]) {
          const bis = von + DAY;
          const ist = betroffenheit(d, [t], von, bis, lang).get(t)!;
          // unabhängige Gegenrechnung: minutengenaue Stichprobe, ob die Kachel betroffen ist
          const zeitraeume = alle.filter((f) => f.tiles.includes(t)).map((f) => [f.at, f.end + R] as const);
          let treffer = 0; const N = 1440;
          for (let k = 0; k < N; k++) { const x = von + (k + 0.5) * (DAY / N); if (zeitraeume.some(([p0, p1]) => x >= p0 && x < p1)) treffer++; }
          expect(ist).toBeCloseTo(treffer / N, 2);
          expect(ist).toBeLessThanOrEqual(1);
          const summe = zeitraeume.reduce((acc, [p0, p1]) => acc + Math.max(0, Math.min(bis, p1) - Math.max(von, p0)), 0) / DAY;
          if (summe > ist + 1e-9) mitSummeUeber++;                           // hier hätte die Addition doppelt gezählt
          geprueft++;
        }
      }
    }
    expect(mitSummeUeber).toBeGreaterThan(0);
    expect(geprueft).toBeGreaterThan(0);
  });
  it("felderAn trägt die Betroffenheit in die Feldkacheln; der Kern mindert genau diese", () => {
    const t = f.tiles[0]!;
    const fs = felderAn(s, [{ kachel: t, art: "acker" }, { kachel: 1, art: "acker" }], tag0, tag0 + DAY, P);
    expect(fs[0]!.betroffen).toBeGreaterThan(0);
    expect(fs[1]!.betroffen).toBe(0);
  });
  it("gebaeudeAn liest Kaufzeilen und fertige Stufen zum Zeitpunkt", () => {
    const t = c0 + 10 * DAY;
    const d: Seed = { ...river, id: "geb", bought: [{ item: "granary", at: c0 }, { item: "granary2", at: t + 1 }, { item: "dairy", at: c0 }, { item: "rank2", at: c0 }], charter: { path: "farm", at: c0 } };
    const g = gebaeudeAn(d, t, { fischer: 1, jaeger: 0, muehle: 0, baecker: 0, kaeser: 1 });
    expect(g).toMatchObject({ kornspeicher: true, speicher2: false, speicher3: false, bauernmarkGeselle: true, molkerei: true, erntedankhalle3: false, leuchtturm1: false, fischer: 1, kaeser: 1 });
    expect(gebaeudeAn({ ...d, charter: { path: "trade", at: c0 } }, t, { fischer: 0, jaeger: 0, muehle: 0, baecker: 0, kaeser: 0 }).bauernmarkGeselle).toBe(false);
  });
});

describe("Vereinigung der Zeiträume (ueberdeckterAnteil)", () => {
  const T = 24, F: [number, number] = [0, T];
  const anteil = (z: [number, number][]) => ueberdeckterAnteil(z, ...F);
  it("teilweise Überlappung zählt die gemeinsame Spanne einmal", () => {
    expect(anteil([[0, 6], [4, 10]])).toBe(10 / T);                       // Summe wäre 12
    expect(anteil([[4, 10], [0, 6]])).toBe(10 / T);                       // Reihenfolge egal
    expect(anteil([[0, 6], [4, 10], [8, 14]])).toBe(14 / T);              // Kette
  });
  it("vollständige Überlappung: ein enthaltener oder gleicher Zeitraum zählt nicht zusätzlich", () => {
    expect(anteil([[0, 12], [2, 8]])).toBe(12 / T);
    expect(anteil([[3, 9], [3, 9]])).toBe(6 / T);
    expect(anteil([[-5, 30], [0, 24], [6, 12]])).toBe(1);                 // Summe wäre weit über 1
  });
  it("aneinandergrenzende Zeiträume ergeben die Summe ohne Lücke und ohne Doppelzählung", () => {
    expect(anteil([[0, 6], [6, 12]])).toBe(12 / T);
    expect(anteil([[6, 12], [0, 6], [12, 24]])).toBe(1);
  });
  it("getrennte Zeiträume addieren sich; außerhalb des Fensters zählt nichts", () => {
    expect(anteil([[0, 2], [10, 12]])).toBe(4 / T);
    expect(anteil([[-10, -1], [25, 30]])).toBe(0);
    expect(anteil([[-3, 3], [21, 27]])).toBe(6 / T);
    expect(anteil([])).toBe(0);
    expect(() => ueberdeckterAnteil([[0, 1]], 5, 5)).toThrow(/Zeitfenster/);
  });
});

describe("Quelltext des Rechenkerns", () => {
  const src = readFileSync(new globalThis.URL("./dorftag.ts", import.meta.url), "utf8");
  // Kommentare und Zeichenketten entfernen, dann Zahlen suchen
  const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "").replace(/`[^`]*`|"[^"\n]*"|'[^'\n]*'/g, "\"\"");
  it("keine unbenannten Zahlenliterale: nur 0 und die kommentierten Konstanten HUNDERTSTEL und EINS", () => {
    const zeilen = code.split("\n");
    const fund: string[] = [];
    zeilen.forEach((z, i) => {
      for (const m of z.matchAll(/(?<![\w.])(\d+(?:\.\d+)?)(?![\w.])/g)) {
        if (m[1] === "0") continue;
        if (/^export const HUNDERTSTEL = 100;|^const EINS = 1;/.test(z.trim())) continue;
        fund.push(`${i + 1}: ${z.trim()}`);
      }
    });
    expect(fund).toEqual([]);
    expect(src).toMatch(/\/\*\* Ein Ganzes in Hundertsteln\. \*\/\nexport const HUNDERTSTEL = 100;/);
    expect(src).toMatch(/\/\*\* Neutraler Faktor[^\n]*\*\/\nconst EINS = 1;/);
  });
  it("kein Zugriff auf Uhr, Datenbank oder Kalender im Rechenkern", () => {
    expect(code).not.toMatch(/Date\.|clock\(|seasonAt|floods\(|supabase|postgres|import\s+[^;]*from\s+"\.\.\//);
  });
  it("FT3-3 P1: Schalter und Buchung stehen nur in versorgung.server.ts, und nur der Kassenabgleich benutzt es; Prüfung und Tabelle nennt kein Code", () => {
    const nutzer = execSync("grep -rlE --include=*.ts --include=*.tsx \"versorgung_(book|pruefung|since|tage)\" src || true", { encoding: "utf8" }).split("\n").filter(Boolean);
    // FT3-3 P2/P3 (Freigaben Stephan 24.12.2026): allein versorgung.server.ts liest den Schalter und bucht, je an einer Stelle; Prüfung und Tabelle nennt kein Code (Kommentare zählen nicht)
    const imCode = nutzer.filter((f) => !f.endsWith(".test.ts") && f !== "src/integrations/supabase/types.ts")
      .flatMap((f) => (readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "").match(/versorgung_(book|pruefung|since|tage)/g) ?? []).map((x) => `${f}: ${x}`));
    expect(imCode).toEqual(["src/lib/versorgung.server.ts: versorgung_since", "src/lib/versorgung.server.ts: versorgung_book"]);
    // und dieses Modul benutzt allein der Kassenabgleich
    expect(execSync("grep -rl --include=*.ts --include=*.tsx \"versorgung[.]server\" src || true", { encoding: "utf8" }).split("\n").filter((f) => f && !/\.test\.ts$/.test(f)).sort()).toEqual(["src/lib/fortschreibung.server.ts", "src/lib/treasury.server.ts", "src/lib/versorgungslage.server.ts"]);   // FT4 E1: derselbe Abgleich, gekoppelte Karten; FT5-7: die Lage liest nur den Schalter
  });
  it("der Kern ist nirgends im Spiel verdrahtet", () => {
    const nutzer = execSync("grep -rl --include=*.ts --include=*.tsx \"versorgung/\" src || true", { encoding: "utf8" }).split("\n").filter(Boolean);
    // FT3-3 P1: der Datenbanktest der Buchungsgrundlage rechnet seine Zeilen mit dem echten Versorgungstag – kein Spielpfad
    // FT3-3 P2: der Servercode der Versorgung (benutzt nur vom Kassenabgleich, siehe oben) und sein Datenbanktest
    const SCHALTER = ["src/game/ersatzwirkung.ts", "src/game/handelsabgabe-ab.ts", "src/game/platztausch.ts"];
    const erlaubt = ["src/lib/ft3-3-p1.pg.test.ts", "src/lib/ft3-3-p2.pg.test.ts", "src/lib/ft3-3-p3.pg.test.ts", "src/lib/versorgung.server.ts",
      // FT4 E1: die Simulation koppelt den Zuzug, offline; world.ts und households.ts nennen zuzug.ts nur im Kommentar
      "src/game/simulation/engine.ts", "src/game/simulation/kaufwirkung.ts", "src/game/simulation/types.ts", "src/game/world.ts", "src/game/households.ts",
      // FT4 E1: nur für Karten in versorgung/kopplung.ts (zulassungen.test.ts prüft Liste und Wege)
      "src/components/Game.tsx", "src/game/economy-world.ts", "src/lib/fortschreibung.server.ts", "src/lib/ft4-e1-fortschreibung.pg.test.ts", "src/lib/ft4-e1-lab.pg.test.ts", /* PR #293: Versorgungstage mit Zwillingsbau, Test */ "src/lib/zwilling-versorgung.pg.test.ts", /* PR #293: alle Regeln beginnen zusammen, Test */ "src/game/gemeinsamer-zeitpunkt.test.ts", /* PR #293: Vorlagen gegen die Schalterliste, Test */ "src/lib/kopplung-vorlagen.pg.test.ts", "src/lib/ft4-e1-schonfrist.pg.test.ts", "src/lib/schonfrist.testkit.ts", "src/lib/stiftung-wachstum.pg.test.ts", "src/lib/treasury.server.ts", "src/lib/zuzug.functions.ts", "src/routes/api/public/supply-sweep.ts",
      // FT4 E1 Regelfassung 3, abgeschaltet: Datenbanktest (docs/ft4-e1-grunddorf.md)
      "src/lib/ft4-grunddorf.pg.test.ts",
      // Regeln mit dem gemeinsamen Zeitpunkt: lesen allein den Schalter kopplungsstart.ts (Prüfung unten), rechnen nichts an der Nahrung
      ...SCHALTER,
      // FT4 E1 öffentlich: Tor 5 der Clients liest den Stichtag; Tests des ungekoppelten Wegs
      "src/lib/client-protocol.ts", "src/lib/client-protocol.test.ts", "src/lib/ft4-e1-oeffentlich.pg.test.ts", "src/lib/hochzeit-archiv-0193.pg.test.ts", "src/lib/kopplung.testkit.ts", "src/lib/strassenarchiv-0189.pg.test.ts",
      // FT4 E1: Texte zu Zuzug und Nahrung – nur Anzeige (Liste der Karten, Stichtag)
      "src/game/zuzug-hinweis.ts", "src/game/zuzug-hinweis.test.ts", "src/game/lang/zuzug-nahrung.ts",
      // FT5-7: Karte „Nahrung und Zuzug“ – liest gebuchte Tage und zeigt sie, bucht nichts (Prüfung unten)
      "src/game/lang/nahrung-lage.ts", "src/lib/versorgungslage.functions.ts", "src/lib/versorgungslage.server.ts"];
    for (const f of SCHALTER.filter((x) => nutzer.includes(x))) expect(readFileSync(f, "utf8").match(/from "[^"]*versorgung\/[^"]*"/g), f).toEqual(['from "./versorgung/kopplungsstart"']);
    expect(readFileSync("src/lib/versorgungslage.server.ts", "utf8")).not.toMatch(/versorgung(Abgleich|Vorbereiten)|_book|\.(insert|update|upsert|delete|rpc)\(/);
    expect(nutzer.filter((f) => !f.startsWith("src/game/versorgung/") && !erlaubt.includes(f))).toEqual([]);
  });
});
