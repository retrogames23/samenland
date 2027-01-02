/**
 * Unabhängiger Nachrechner zur Tagesgrenze (docs/ft4-e1-grunddorf.md „Die knappen Fälle“, Bedingungen Stephan 01.01.2027). Nur Werkzeug und Tests.
 * Er glaubt der Zuzugsrechnung nichts: Er nimmt den fertigen Stand eines Tages und rechnet ihn mit eigenen Formeln nach.
 *   1. Mahlzeiten ohne Rundung: Was wirklich gegessen wurde, mal Nährwert, gegen Esser mal Mahlzeit. Der Rechenkern rundet auf Hundertstel
 *      Mahlzeiten; `fehlt` ist der ungerundete Rest und darf die Rundung (höchstens 1/2 Hundertstel je Ware) nie überschreiten.
 *   2. Zieht jemand zu: zwei Jahre Vorschau mit den vollen 20 % zusätzlichen Essern, hier eigens gezählt statt aus zuzug.ts versorgt().
 */
import { dorftag, WAREN, type Bestand, type Eingabe, type Ergebnis, type Person } from "../../src/game/versorgung/dorftag";
import { saisonAn } from "../../src/game/versorgung/eingabe";
import { parameterSatz, wert } from "../../src/game/versorgung/parameter";

const P = parameterSatz(), TAG = 864e5, VOLLE_RESERVE = 0.2, JAHRE2 = 730;
const NAEHRWERT = { brot: wert(P, "naehrwertBrot"), fisch: wert(P, "naehrwertFisch"), wild: wert(P, "naehrwertWild"), kaese: wert(P, "naehrwertKaese"), mehl: wert(P, "naehrwertMehlOhneBaecker"), getreide: wert(P, "naehrwertBrei") };
/** Ungedeckter Bedarf in Hundertsteln Mahlzeit, ohne jede Rundung aus dem gerechnet, was gegessen wurde; negativ: es wurde etwas mehr gegessen als nötig. */
export function fehlt(personen: readonly Person[], r: Ergebnis): number {
  let esser = 0, gaeste = 0; for (const p of personen) { if (p.rolle === "gast") gaeste++; else if (p.rolle !== "schulze" && !p.abwesend) esser++; }
  return 100 * (esser * wert(P, "mahlzeitenJeEsser") + gaeste * wert(P, "mahlzeitenJeGast")) - WAREN.reduce((n, w) => n + r.verbraucht[w] * NAEHRWERT[w], 0);
}
export const RUNDUNG = WAREN.length / 2;
/** Mahlzeiten, die im Lager liegen (roh gegessen, der ungünstigste Nährwert), in Tagen des Bedarfs. */
const tageImLager = (b: Bestand, bedarf: number) => (b.getreide * NAEHRWERT.getreide + b.mehl * NAEHRWERT.mehl + b.kaese * NAEHRWERT.kaese) / bedarf;

export type Vorschau = Readonly<{ mangeltage: number; fehltHoechstens: number; engste: number; reserve: number }>;
/** Zwei volle Jahre ab diesem Tag, niemand zieht mehr zu, 20 % zusätzliche Esser, die nicht arbeiten. `engste`: kleinster Vorrat am Abend in Tagen des Bedarfs. */
export function vorschau(e: Eingabe, bestand: Bestand, mitte: number): Vorschau {
  const wohnt = e.personen.filter((p) => p.rolle === "buerger" || p.rolle === "gesinde"), mehr = Math.ceil(wohnt.length * VOLLE_RESERVE);
  const personen: Person[] = [...wohnt, ...Array.from({ length: mehr }, (): Person => ({ rolle: "gast" }))], felder = e.felder.map((f) => ({ ...f, betroffen: 0 }));
  let b = bestand, mangeltage = 0, fehltHoechstens = -Infinity, engste = Infinity;
  for (let i = 0; i < JAHRE2; i++) {
    const r = dorftag({ personen, felder, arbeitskraefte: e.arbeitskraefte, gebaeude: e.gebaeude, saison: saisonAn(mitte + i * TAG), bestand: b }, P), f = fehlt(personen, r);
    if (r.ungedeckt > 0 || f > RUNDUNG) mangeltage++;
    fehltHoechstens = Math.max(fehltHoechstens, f); engste = Math.min(engste, tageImLager(r.bestand, r.bedarf)); b = r.bestand;
  }
  return { mangeltage, fehltHoechstens, engste, reserve: mehr / wohnt.length };
}
export type Nachweis = Readonly<{ fehlt: number; lager: number; abweichung: boolean; vorschau: Vorschau | null }>;
/** Ein Tag eines Dorfs: `gebucht` ist das Ergebnis der Zuzugsrechnung, `zuzug`, ob an diesem Tag jemand zugezogen ist. */
export function weiseNach(a: { eingabe: Eingabe; bestand: Bestand; gebucht: Bestand; mitte: number; zuzug: boolean }): Nachweis {
  const r = dorftag({ ...a.eingabe, bestand: a.bestand }, P);
  return { fehlt: fehlt(a.eingabe.personen, r), lager: tageImLager(r.bestand, r.bedarf), abweichung: WAREN.some((w) => r.bestand[w] !== a.gebucht[w]), vorschau: a.zuzug ? vorschau(a.eingabe, a.bestand, a.mitte) : null };
}
