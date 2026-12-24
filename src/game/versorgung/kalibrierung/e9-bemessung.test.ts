/**
 * FT3-3 P4 – taggenaue und dorfgenaue Bemessung mit Wachstum (docs/ft3-3-e9-bemessung.md). In der normalen Suite: Vergleich des
 * Nachrechners mit dem Rechenkern und Stichproben gegen die gespeicherten Messdaten. Messlauf nach docs/ft3-3/:
 *   E9_LAUF=verlauf npx vitest run src/game/versorgung/kalibrierung/e9-neugruendung.test.ts   (Dorfverläufe, rund 40 Minuten)
 *   dann e9-bemessung-lauf.ts (Aufruf dort)
 */
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { dorftag } from "../dorftag";
import { parameterSatz } from "../parameter";
import { ANFANG_VERBRAUCHSTAGE, breibedarfJeTag } from "../versorgungstag";
import { alsEingabe, datumVon, folgeFuer, grenzeVon, JAHR, KURZ, laufe, leseVerlaeufe, name, noetigDirekt, noetigGeschuetzt, rechneTag, TEMPO, traegtSich, type Lager, type Verlauf } from "./e9-bemessung";

const O = "docs/ft3-3/", VERLAEUFE = `${O}e9-bemessung-verlaeufe.csv.gz`;
const lies = (n: string) => { const d = `${O}${n}.csv`, [k, ...z] = (existsSync(d) ? readFileSync(d, "utf8") : gunzipSync(readFileSync(`${d}.gz`)).toString()).trim().split("\n").map((x) => x.split(";")); return z.map((x) => Object.fromEntries(k!.map((s, i) => [s, x[i]!]))); };
const P0 = parameterSatz(), g = (x: number) => Math.round(x) / 100;
const doerfer = (alle: Verlauf[]) => alle.filter((v) => v.art === "wachstum" && v.gruendung === "01-04");

describe("E9 taggenau und dorfgenau mit Wachstum", () => {
  it("der Nachrechner rechnet jeden Tag wie der Rechenkern, auf Hundertstel genau, mit und ohne Mühle, Bäcker, Fischer, Jäger und Molkerei", () => {
    const alle = leseVerlaeufe(gunzipSync(readFileSync(VERLAEUFE)).toString()); let n = 0; const gesehen = { baecker: 0, fischer: 0, jaeger: 0, speicher: 0, mangel: 0 };
    alle.forEach((v, vi) => {
      const l: Lager = { getreide: 5000, mehl: 0, kaese: 0 };
      for (let i = 0; i < v.tage.length; i += i < 40 ? 1 : 7) {
        const s = v.tage[i]!, kt = (vi * 13 + i) % 700, k = dorftag(alsEingabe(s, kt, l), P0), u = rechneTag(s, kt, l); n++;
        expect([u, l.getreide, l.mehl, l.kaese, s.bauern, grenzeVon(s)], `${name(v)} Tag ${i + 1}`).toEqual([k.ungedeckt, k.bestand.getreide, k.bestand.mehl, k.bestand.kaese, k.arbeit.bauern, k.getreidegrenze]);
        if (s.baecker) gesehen.baecker++; if (s.fischer) gesehen.fischer++; if (s.jaeger) gesehen.jaeger++; if (s.kornspeicher) gesehen.speicher++; if (u) gesehen.mangel++;
      }
    });
    expect(n).toBeGreaterThan(5000); for (const [k, x] of Object.entries(gesehen)) expect(x, k).toBeGreaterThan(0);
  }, 120_000);
  it("Messdaten: vollständig, passend zum Rechenweg und im Stillstand gleich der früheren Gegenrechnung", () => {
    const alle = leseVerlaeufe(gunzipSync(readFileSync(VERLAEUFE)).toString()), D = doerfer(alle), T = lies("e9-bemessung-tage"); expect(T).toHaveLength(14 * TEMPO.length * JAHR);
    const alt = lies("e9-entscheidung-gruendungstage"), still = T.filter((z) => z["tempo"] === "stillstand"); expect(alt).toHaveLength(still.length);
    const altNach = new Map(alt.map((z) => [`${KURZ[z["profil"]!]}-${z["standort"]} ${z["monat"]} ${z["tag"]}`, z]));
    for (const z of still) { const a = altNach.get(`${z["dorf"]} ${z["monat"]} ${z["tag"]}`)!; expect([z["m1"], z["m2"], z["noetig"]]).toEqual([a["mangeltage_jahr1"], a["mangeltage_jahr2"], a["noetig_direkt_garben"]]); expect(Number(z["u1"])).toBeCloseTo(Number(a["ungedeckt_jahr1"]), 6); }
    for (const [di, ti, t] of [[0, 0, 303], [6, 1, 100], [6, 8, 200], [12, 4, 333], [3, 7, 20]] as const) {
      const d = D[di]!, [tempo, art, zeit] = TEMPO[ti]!, f = folgeFuer(alle, d, art, zeit, t), dt = datumVon(t), z = T.find((x) => x["dorf"] === name(d) && x["tempo"] === tempo && x["monat"] === String(dt.getUTCMonth() + 1) && x["tag"] === String(dt.getUTCDate()))!, l = laufe(f, t, ANFANG_VERBRAUCHSTAGE[dt.getUTCMonth()]! * breibedarfJeTag(f[0]!.esser)), n = noetigDirekt(f, t);
      expect([z["m1"], z["u1"], z["m2"], z["noetig"], z["geschuetzt"]]).toEqual([l.mangel[0], g(l.ungedeckt[0]), l.mangel[1], n ?? "", noetigGeschuetzt(f, t)].map(String));
      if (n) { expect(laufe(f, t, n * 100).mangel[0]).toBe(0); expect(laufe(f, t, (n - 1) * 100).mangel[0]).toBeGreaterThan(0); }
    }
    for (const k of lies("e9-bemessung-kontrolle")) { expect(Math.abs(Number(k["mangeltage_simulation"]) - Number(k["mangeltage_verschoben"])), k["dorf"]).toBeLessThanOrEqual(1); expect(Math.abs(Number(k["ungedeckt_simulation"]) / Number(k["ungedeckt_verschoben"]) - 1)).toBeLessThan(0.07); }
    // C: Von allen 14 Dörfern trägt sich nur das sparsame Kornland-Dorf nicht, und nur am ersten Tag; mehr Startvorrat hilft ihm im zweiten Jahr nicht
    const nicht = alle.flatMap((v) => v.tage.slice(0, 60).flatMap((s, i) => (traegtSich(s) ? [] : [`${name(v)} ${i + 1}`]))); expect(new Set(nicht)).toEqual(new Set(["S-grain 1"]));
    expect(still.filter((z) => z["dorf"] === "S-grain").every((z) => Number(z["noetig_m2"]) > 0)).toBe(true);
  }, 120_000);
});
