/** FT5: Versorgungslage für die Anzeige (lage.ts, docs/ft5-nahrung-sichtbar.md) – dieselbe Rechnung wie die Buchung, ohne Datenbank. */
import { describe, expect, it } from "vitest";
import { chronikWelt, HEUTE } from "../../../scripts/chronik-120/welt";
import { economyWorldAt, type EconomyWorld, type Zulassungszeile } from "../economy-world";
import { LANGS } from "../i18n";
import { NAHRUNG_LAGE, nahrungsnotiz } from "../lang/nahrung-lage";
import { PLAN_DEMAND_SINCE } from "../world";
import { versorgungslage } from "./lage";
import { PARAMETER } from "./parameter";
import { tagesende, TAG_MS, vollendeteTage } from "./versorgungstag";
import type { Versorgungsstand, Versorgungszeile } from "./versorgungszeilen";
import { gekoppelteZeilen, zulassungenIn } from "./zulassungen";

const ein = chronikWelt({ bis: HEUTE }), stichtag = PLAN_DEMAND_SINCE + 20 * TAG_MS + 5 * 36e5;
const dorf = [...ein.seeds].filter((s) => s.user_id && Date.parse(s.created_at) < PLAN_DEMAND_SINCE).sort((a, b) => ein.purchases.filter((p) => p.seed_id === b.id).length - ein.purchases.filter((p) => p.seed_id === a.id).length)[0]!;
const erster = vollendeteTage(dorf, stichtag) + 1, mit = (z: Zulassungszeile[]): EconomyWorld => (z.length ? { ...ein, zulassungen: z } : ein);
const stand = (z: Versorgungszeile): Versorgungsstand => ({ tag: z.tag, getreide: z.getreide, mehl: z.mehl, kaese: z.kaese });
const rechne = (tage: number) => gekoppelteZeilen({ dorf, stichtag, jetzt: tagesende(dorf, erster + tage) + 1, nach: null, hoechstens: tage, weltAm: (t) => economyWorldAt(ein, t) });
const lageNach = (zeilen: readonly Versorgungszeile[], s = stand(zeilen.at(-1)!)) => versorgungslage({ dorf, stand: s, weltAm: (t) => economyWorldAt(mit(zulassungenIn(dorf.id, zeilen)), t) });

describe("Versorgungslage", () => {
  const kurz = rechne(4), lang = rechne(5), l = lageNach(kurz.zeilen);
  it("zeigt den gebuchten Vorrat und sagt den nächsten Tag so voraus, wie er dann gebucht wird", () => {
    const s = stand(kurz.zeilen.at(-1)!), n = lang.zeilen.at(-1)!; if (n.art !== "tag") throw new Error("kein Tag");
    expect([l.tag, l.getreide, l.mehl, l.kaese]).toEqual([s.tag, ...[s.getreide, s.mehl, s.kaese].map((x) => Math.floor(x / 100))]); expect(l.grenze).toBe(Math.floor(n.beleg.grenze / 100));
    const vorher = zulassungenIn(dorf.id, kurz.zeilen).at(-1)!.haushalte; expect(l.neue).toBe(Math.max(0, (n.beleg.zuzug?.haushalte ?? vorher) - vorher));
  });
  it("ohne Vorrat im Winter reicht es nicht, mit E9 über ein Jahr; der Grund ist Mangel, nie Vertreibung", () => {
    expect(l.reichtTage).toBeNull(); const leer = lageNach(kurz.zeilen, { ...stand(kurz.zeilen.at(-1)!), getreide: 0, mehl: 0, kaese: 0 });
    expect(leer.reichtTage).toBe(0); expect(leer.neue).toBe(0); expect(["mangel", "nahrung"]).toContain(leer.grenzeZuzug);
  });
  it("ein Dorf ohne Zulassung wirft, statt eine ungekoppelte Lage zu zeigen", () => { expect(() => versorgungslage({ dorf, stand: stand(kurz.zeilen.at(-1)!), weltAm: (t) => economyWorldAt(ein, t) })).toThrow(/ohne Zulassung/); });
});

describe("Texte", () => {
  const fmt = (n: number) => String(n), BAUTEN = ["fisher", "hunter", "dairy", "backhaus", "granary", "granary2", "granary3", "rank2", "millrow", "harvest3", "lighthouse1"];
  it("jede Sprache vollständig, mit den Mengen des Rechenkerns, ohne Wegzug, Hunger oder Tod", () => {
    for (const s of LANGS) {
      const t = NAHRUNG_LAGE[s]; expect(Object.keys(t).sort()).toEqual(Object.keys(NAHRUNG_LAGE.de).sort()); expect(Object.keys(t.works).sort()).toEqual(Object.keys(NAHRUNG_LAGE.de.works).sort());
      for (const b of BAUTEN) expect(nahrungsnotiz(b, s, fmt), `${s} ${b}`).toBeTruthy();
      expect(nahrungsnotiz("granary", s, fmt)).toContain(String(PARAMETER.bonusKornspeicher.wert)); expect(nahrungsnotiz("rank2", s, fmt)).toContain(String(PARAMETER.bonusBauernmarkGeselle.wert));
      expect(t.schonfrist(12)).toContain("12"); expect(t.note(77)).toContain("77"); expect(t.days(9)).toContain("9");
      if (s !== "de") for (const k of ["title", "store", "lasts"] as const) expect(t[k]).not.toBe(NAHRUNG_LAGE.de[k]);
    }
    expect(JSON.stringify(Object.values(NAHRUNG_LAGE.de.verdict))).not.toMatch(/wandern|verlassen|hunger|sterb|verhunger/i);
  });
  it("Käufe ohne Wirkung auf die Nahrung bekommen keine Zeile", () => { for (const b of ["herbs", "healer", "school", "hammerworks", "harvest1", "lighthouse2", "rank3", "bigstore"]) expect(nahrungsnotiz(b, "de", fmt)).toBeNull(); });
});
