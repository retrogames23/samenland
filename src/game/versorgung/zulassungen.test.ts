/** FT4 E1: Zulassungen fortschreiben und lesen (zulassungen.ts, economy-world.ts, docs/ft4-e1-speicherung.md), ohne Datenbank. */
import { execSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { chronikWelt, HEUTE } from "../../../scripts/chronik-120/welt";
import { economyWorldAt, zulassungenAus, type EconomyWorld, type Zulassungszeile } from "../economy-world";
import { taxOnDay } from "../economy";
import { buildPotential } from "../founding-check";
import { householdsOf } from "../households";
import { residentTax } from "../resident-tax";
import { REALMS } from "../time";
import { PLAN_DEMAND_SINCE } from "../world";
import { gekoppelteKarten, istGekoppelt } from "./kopplung";
import { tagesende, TAG_MS, vollendeteTage } from "./versorgungstag";
import type { Versorgungsstand, Versorgungszeile } from "./versorgungszeilen";
import { gekoppelteZeilen, zulassungenIn } from "./zulassungen";

const ein = chronikWelt({ bis: HEUTE }), stichtag = PLAN_DEMAND_SINCE + 20 * TAG_MS + 5 * 36e5;
const dorf = [...ein.seeds].filter((s) => s.user_id && Date.parse(s.created_at) < PLAN_DEMAND_SINCE).sort((a, b) => ein.purchases.filter((p) => p.seed_id === b.id).length - ein.purchases.filter((p) => p.seed_id === a.id).length)[0]!;
const erster = vollendeteTage(dorf, stichtag) + 1, jetzt = tagesende(dorf, erster + 8) + 1;
const mit = (z: Zulassungszeile[]): EconomyWorld => (z.length ? { ...ein, zulassungen: z } : ein);
const stand = (z: Versorgungszeile): Versorgungsstand => ({ tag: z.tag, getreide: z.getreide, mehl: z.mehl, kaese: z.kaese });
const rechne = (hoechstens: number, nach: Versorgungsstand | null = null, gebucht: Zulassungszeile[] = []) => gekoppelteZeilen({ dorf, stichtag, jetzt, nach, hoechstens, weltAm: (t) => economyWorldAt(mit(gebucht), t) });
const zug = rechne(9), alle = zulassungenIn(dorf.id, zug.zeilen);

describe("fortschreiben", () => {
  it("in Stücken, über gespeicherte Zeilen, entsteht dasselbe wie in einem Zug", () => {
    expect(zug.offen).toBe(0); expect(zug.zeilen.map((z) => z.art)).toEqual(["start", ...Array(9).fill("tag")]);
    const zeilen: Versorgungszeile[] = []; let offen = Infinity;
    for (const n of [1, 4, 2, 7]) { if (!offen) break; const r = rechne(n, zeilen.length ? stand(zeilen.at(-1)!) : null, zulassungenIn(dorf.id, zeilen)); zeilen.push(...(JSON.parse(JSON.stringify(r.zeilen)) as Versorgungszeile[])); offen = r.offen; }
    expect(zeilen).toEqual(zug.zeilen); expect(rechne(7, stand(zug.zeilen.at(-1)!), alle)).toEqual({ zeilen: [], offen: 0 });
  });
  it("der erste Versorgungstag trägt immer eine Zulassung, spätere nur bei Änderung; Einwohner der Zeile und der Steuer stimmen überein", () => {
    expect(alle[0]!.tag).toBe(erster);
    for (const z of zug.zeilen) if (z.art === "tag") { const t = tagesende(dorf, z.tag), w = economyWorldAt(mit(alle), t), s = w.find((x) => x.id === dorf.id)!; expect(residentTax(s, w, t).population + z.beleg.waisen).toBeLessThanOrEqual(z.esser); expect(householdsOf(s, w, t).length).toBeLessThanOrEqual(s.zuzug!.at(-1)!.n); }
    for (let i = 1; i < alle.length; i++) expect([alle[i]!.haushalte, alle[i]!.bau]).not.toEqual([alle[i - 1]!.haushalte, alle[i - 1]!.bau]);
  });
  it("Stand ohne Zulassung und Zulassung ohne Stand sind Fehler, kein Neubeginn", () => {
    expect(() => rechne(1, stand(zug.zeilen[1]!))).toThrow(/passen nicht zusammen/); expect(() => rechne(1, null, alle)).toThrow(/passen nicht zusammen/);
  });
});

describe("lesen", () => {
  it("ohne Zeilen bleibt die Welt, wie sie ist; eine Zulassung gilt ab ihrem Tagesende und ändert davor nichts", () => {
    expect(economyWorldAt(ein, HEUTE).some((s) => "zuzug" in s)).toBe(false); expect(economyWorldAt({ ...ein, zulassungen: [] }, HEUTE)).toEqual(economyWorldAt(ein, HEUTE));
    const ab = tagesende(dorf, erster); expect(economyWorldAt(mit(alle), ab - 1)).toEqual(economyWorldAt(ein, ab - 1));
    expect(economyWorldAt(mit(alle), ab).filter((s) => s.zuzug).map((s) => s.id)).toEqual([dorf.id]);
  });
  it("beschädigte Zeilen werfen: fallendes Bauziel, doppelter Tag, keine ganze Zahl, fremdes Dorf", () => {
    const z = (tag: number, haushalte: number, bau = 5, seed_id = dorf.id) => ({ seed_id, tag, haushalte, bau });
    expect(zulassungenAus(dorf, [z(4, 9), z(3, 8)]).map((x) => x.n)).toEqual([8, 9]);
    expect(zulassungenAus(dorf, [z(3, 9), z(4, 8)]).map((x) => x.n)).toEqual([9, 8]);   // ein Kauf nahm den Platz eines Hauses
    for (const f of [[z(3, 9, 6), z(4, 9, 5)], [z(3, 9), z(3, 9)], [z(3, 1.5)], [z(0, 3)], [z(3, NaN)], [z(3, 9, 5, "fremd")]]) expect(() => zulassungenAus(dorf, f)).toThrow(/Zulassung für Tag/);
  });
  it("der Steuerspeicher verwechselt gekoppelt und ungekoppelt nicht", () => {
    const tag = erster + 5, t = tagesende(dorf, tag), frei = economyWorldAt(ein, t), eng = economyWorldAt(mit([{ seed_id: dorf.id, tag: erster, haushalte: 1, bau: 1 }]), t), steuer = (w: typeof frei) => { const s = w.find((x) => x.id === dorf.id)!; return [taxOnDay(s, tag, w), residentTax(s, w, t).income]; };
    const a = steuer(frei), b = steuer(eng); expect(a[0]).toBe(a[1]); expect(b[0]).toBe(b[1]); expect(b[0]).not.toBe(a[0]);
  });
});

it("die Gründungsprüfung (L1) hängt nicht von Zulassungen ab: Eine Buchung zwischen Prüfung und Gründung ändert ihr Urteil nie, die Gründungsunterschrift braucht sie nicht", () => {
  const t = tagesende(dorf, erster + 5), nachbarn = ein.seeds.filter((s) => s.user_id && Math.abs(s.x - dorf.x) <= 60 && Math.abs(s.y - dorf.y) <= 60 && Date.parse(s.created_at) < t - TAG_MS).slice(0, 5);
  const frei = economyWorldAt(ein, t), eng = economyWorldAt(mit(nachbarn.map((s) => ({ seed_id: s.id, tag: Math.max(1, vollendeteTage(s, t) - 1), haushalte: 1, bau: 0 }))), t);
  expect(nachbarn.length).toBeGreaterThan(1); expect(eng.filter((s) => s.zuzug)).toHaveLength(nachbarn.length);
  const g = (w: typeof frei, id: string) => { const s = w.find((x) => x.id === id)!; return [buildPotential(s, w, t), householdsOf(s, w, t).length] as const; };
  for (const s of nachbarn) { const a = g(frei, s.id), b = g(eng, s.id); expect(b[0]).toEqual(a[0]); expect(a[0]!.homes).toBeGreaterThan(0); }
  expect(nachbarn.some((s) => g(frei, s.id)[1] > g(eng, s.id)[1])).toBe(true);   // the admissions do bite, only not here
}, 120000);

it("gekoppelt sind alle öffentlichen Karten und die Testkarte lab, sonst keine; ein Leser, ein Schreibweg, der Browser liest über denselben Leser", () => {
  expect([...gekoppelteKarten()].sort()).toEqual([...REALMS, "lab"].sort()); for (const r of [...REALMS, "lab"]) expect(istGekoppelt(r), r).toBe(true); for (const r of ["LAB", "lab-2", "europe-6", "", null, undefined]) expect(istGekoppelt(r)).toBe(false);
  const suche = (was: string) => execSync(`grep -rlE --include=*.ts --include=*.tsx "${was}" src || true`, { encoding: "utf8" }).split("\n").filter((f) => f && !/\.test\.tsx?$/.test(f)).sort(), fort = "src/lib/fortschreibung.server.ts";
  expect(suche("versorgung/zulassungen|[.]/zulassungen|gekoppelteZeilen[(]")).toEqual(["src/game/versorgung/zulassungen.ts", fort]);
  expect(suche("[\\\"']dorftag_book[\\\"']|[\\\"']zuzug_staende[\\\"']")).toEqual([fort]);
  expect(suche("fortschreibung[.]server")).toEqual(["src/game/versorgung/zulassungen.ts", "src/lib/treasury.server.ts", "src/lib/zuzug.functions.ts", "src/routes/api/public/supply-sweep.ts"]);
  expect(suche("KOPPLUNG_TEST")).toEqual(["src/game/versorgung/kopplung.ts", "src/lib/kopplung.testkit.ts"]);
});
