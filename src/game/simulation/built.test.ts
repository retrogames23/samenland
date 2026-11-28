// Modell der gebauten Regeln over a real run (Testebene 3, vitest.sim.config.ts): the invariants of the rules hold on
// every day, and without `built` the engine is exactly the money-only model it was.
import { describe, expect, it } from "vitest";
import { simulate } from "./engine";
import { PROFILES } from "./profiles";
import { CIVIC, CIVIC_KEEP, CIVIC_QUOTA_MAX } from "../civic";
import { STIFT_TAX_DAYS } from "../stiftungszeit";

const DAY = 864e5, DAYS = 260;
describe("Modell der gebauten Regeln: 260 Tage, regelmäßiger Spieler, Bauernsatzung, Binnenland", () => {
  const base = simulate({ profile: PROFILES.regelmaessig, charter: "farm", location: "grain", days: DAYS });
  const r = simulate({ profile: PROFILES.regelmaessig, charter: "farm", location: "grain", days: DAYS, built: true });
  const b = r.built!;
  it("ohne `built` gibt es kein Ergebnisfeld; mit `built` bleiben Kasse und Buchungen in sich stimmig", () => {
    expect(base.built).toBeUndefined();
    let bal = r.ledger[0]!.balance - r.ledger[0]!.booked;                       // the starting purse
    expect(bal).toBe(r.bySource["start"]);
    for (const l of r.ledger) {
      bal += l.booked;
      expect(l.balance).toBe(bal);
      expect(l.balance).toBeGreaterThanOrEqual(0);
      expect(l.balance).toBeLessThanOrEqual(l.cap);
    }
    expect(bal).toBe(r.finalBalance);
    expect(r.gross - r.lost - r.spent + (r.bySource["raid"] ?? 0)).toBe(r.finalBalance);
  });
  it("Lager und Kontingent bleiben an jedem Tag in ihren Grenzen", () => {
    expect(b.daily.length).toBe(DAYS);
    for (const d of b.daily) {
      expect(d.wood).toBeGreaterThanOrEqual(0); expect(d.stone).toBeGreaterThanOrEqual(0);
      expect(d.wood).toBeLessThanOrEqual(700); expect(d.stone).toBeLessThanOrEqual(500);
      expect(d.quotaWood).toBeGreaterThanOrEqual(0); expect(d.quotaWood).toBeLessThanOrEqual(CIVIC_QUOTA_MAX.wood);
      expect(d.quotaStone).toBeGreaterThanOrEqual(0); expect(d.quotaStone).toBeLessThanOrEqual(CIVIC_QUOTA_MAX.stone);
    }
  });
  it("Gemeindebauten: in der Reihenfolge der Regeln, voll bezahlt, Material vollständig, Kontor im Limit, Bauzeit eingehalten, nie zwei Baustellen zugleich", () => {
    expect(b.civic.length).toBeGreaterThanOrEqual(2);
    let prevDone = 0;
    for (const c of b.civic) {
      expect(c.openedDay).toBeGreaterThanOrEqual(prevDone);
      expect(c.openedDay).toBeGreaterThanOrEqual(r.rankDays[CIVIC[c.item].rank]!);
      if (CIVIC[c.item].after) expect(b.civic.find((x) => x.item === CIVIC[c.item].after)!.doneDay).toBeLessThanOrEqual(c.openedDay);
      expect(c.kontor).toBeLessThanOrEqual(c.budget);
      if (c.fundedDay !== null) expect(c.paid).toBe(c.price);
      if (c.materialDay !== null) {
        expect(c.got).toEqual(c.need);
        expect(c.materialDay).toBeGreaterThan(c.fundedDay!);
        expect(c.doneDay).toBe(c.materialDay + CIVIC[c.item].days);
        prevDone = c.doneDay!;
      } else prevDone = Infinity;
    }
    // the instalments in the ledger add up to the prices paid
    for (const c of b.civic) expect(r.ledger.filter((l) => l.source === `${c.item}:r`).reduce((a, l) => a + l.amount, 0)).toBe(c.paid);
    expect(r.ledger.filter((l) => /^(spital|waage)[0-9]:k$/.test(l.source)).reduce((a, l) => a + l.amount, 0)).toBe(b.kontor.civic);
  });
  it("Stiftungen: Preis 4 × Tagessteuer des Öffnungstags; je Bau höchstens eine Öffnung in 7 Tagen; jede Stiftungszeit 14 bis 28 Tage; kein Stiftungsgeld vor dem Bau und nie unter Baustellen-Vorrang", () => {
    expect(b.stift.rows.length).toBeGreaterThan(3);
    const c0 = Date.parse("2026-11-12T00:00:00Z"), dayOf = (iso: string) => Math.round((Date.parse(iso) - c0) / DAY);
    for (const s of b.stift.rows) {
      const opened = dayOf(s.opened_at), bau = b.civic.find((c) => c.item === `${s.bau}1`)!;
      expect(opened).toBeGreaterThanOrEqual(bau.doneDay!);
      expect(s.price).toBe(STIFT_TAX_DAYS * r.daily[opened - 1]!.tax);
      if (s.done_at) {
        const span = Date.parse(s.until_at!) - Date.parse(s.done_at);
        expect(span).toBeGreaterThanOrEqual(14 * DAY); expect(span).toBeLessThanOrEqual(28 * DAY);
        expect(s.paid).toBe(s.price);
      }
    }
    for (const bau of ["spital", "waage"] as const) {
      const o = b.stift.rows.filter((s) => s.bau === bau).map((s) => dayOf(s.opened_at));
      for (let i = 1; i < o.length; i++) expect(o[i]! - o[i - 1]!).toBeGreaterThanOrEqual(7);
      expect(b.stift.rows.filter((s) => s.bau === bau && !s.done_at).length).toBeLessThanOrEqual(1);
    }
    // Vorrang: on no day is Stiftung money paid while a stage opened earlier is still unpaid at the end of that day
    for (const l of r.ledger.filter((x) => x.source.startsWith("stift:"))) {
      const unpaid = b.civic.find((c) => c.openedDay <= l.day && (c.fundedDay === null || c.fundedDay > l.day));
      expect(unpaid, `day ${l.day} ${l.source}`).toBeUndefined();
    }
    expect(b.stift.deposits).toBe(r.ledger.filter((l) => /^stift:.*:r$/.test(l.source)).reduce((a, l) => a + l.amount, 0));
    void CIVIC_KEEP;
  });
  it("die gebauten Regeln sind eine echte Geldsenke: weniger Mark verfällt an der Kassengrenze als im reinen Geldmodell; der Rangverlauf bleibt erreichbar", () => {
    expect(r.lost).toBeLessThan(base.lost);
    expect(r.spent).toBeGreaterThan(base.spent);
    expect(r.rankDays[2]).toBeDefined();
    expect(r.rankDays[3]).toBeDefined();
  });
});
