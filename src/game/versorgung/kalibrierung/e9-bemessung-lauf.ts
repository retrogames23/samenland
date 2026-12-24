/**
 * FT3-3 P4 – Messlauf zu docs/ft3-3-e9-bemessung.md (reine Simulation, kein Spielcode). Liest docs/ft3-3/e9-bemessung-verlaeufe.csv.gz (Teildateien von E9_LAUF=verlauf
 * zusammengeführt, sortiert und gepackt) und schreibt die
 * übrigen e9-bemessung-Dateien. Aufruf aus dem Repository, rund zwei Minuten:
 *   npx esbuild src/game/versorgung/kalibrierung/e9-bemessung-lauf.ts --bundle --platform=node --format=cjs --outfile=/tmp/e9-bemessung.cjs && node /tmp/e9-bemessung.cjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { breibedarfJeTag } from "../versorgungstag";
import { datumVon, e9Tage, folgeFuer, grenzeVon, JAHR, laufe, leseVerlaeufe, name, neuBesetzt, noetigDirekt, noetigGeschuetzt, TEMPO, traegtSich, type Lauf, type Stand } from "./e9-bemessung";

type Stat = Record<string, number | string>;
const O = "docs/ft3-3/", VERLAEUFE = `${O}e9-bemessung-verlaeufe.csv.gz`, g = (x: number) => Math.round(x) / 100;
const csv = (z: Stat[]) => [Object.keys(z[0]!).join(";"), ...z.map((r) => Object.values(r).join(";"))].join("\n") + "\n";

{
  const alle = leseVerlaeufe(gunzipSync(readFileSync(VERLAEUFE)).toString()), D = alle.filter((v) => v.art === "wachstum" && v.gruendung === "01-04"); if (D.length !== 14) throw new Error(`${D.length} statt 14 Dörfer`);
  // nötige Startausstattung in Tagen Breibedarf des ersten Tages, stehendes Dorf: was der Server bei der Gründung wissen könnte
  const steht = D.map((d) => { const s = d.tage[0]!, f = Array.from({ length: 2 * JAHR }, () => s); return Array.from({ length: JAHR }, (_, t) => { const n = noetigDirekt(f, t); if (n === null) throw new Error("stehendes Dorf: nicht erreichbar"); return n; }); });
  const inTagen = (d: number, garben: number) => garben / (breibedarfJeTag(D[d]!.tage[0]!.esser) / 100), traegt = D.map((d) => traegtSich(d.tage[0]!));
  const median = Array.from({ length: JAHR }, (_, t) => { const l = D.map((_, d) => inTagen(d, steht[d]![t]!)).sort((a, b) => a - b); return Math.ceil((l[6]! + l[7]!) / 2); });
  const hoch = Array.from({ length: JAHR }, (_, t) => Math.ceil(Math.max(...D.flatMap((_, d) => (traegt[d] ? [inTagen(d, steht[d]![t]!)] : [])))));
  const tage: string[] = ["dorf;tempo;monat;tag;esser1;e9;noetig;geschuetzt;m1;u1;erster;letzter;laengster;m2;u2;ohne_m1;ohne_u1;ohne_letzter;noetig_m2;noetig_u2"], summe: Stat[] = [];
  D.forEach((d, di) => { for (const [tempo, art, zeit] of TEMPO) {
    const je = breibedarfJeTag(d.tage[0]!.esser), sum = new Map<string, { tage: number; m1: number; u1: number; m2: number; u2: number; start: number; max: number; sm: number; su: number }>();
    for (let t = 0; t < JAHR; t++) {
      const f = folgeFuer(alle, d, art, zeit, t), e9 = e9Tage(t) * je, heute = laufe(f, t, e9), leer = laufe(f, t, 0), n = noetigDirekt(f, t), gesch = noetigGeschuetzt(f, t), voll = n === null ? grenzeVon(f[0]!) : n * 100, mitN = laufe(f, t, voll), dt = datumVon(t), spaet = (dt.getUTCMonth() === 9 && dt.getUTCDate() >= 27) || (dt.getUTCMonth() === 10 && dt.getUTCDate() >= 17);
      tage.push([name(d), tempo, dt.getUTCMonth() + 1, dt.getUTCDate(), d.tage[0]!.esser, g(e9), n ?? "", gesch, heute.mangel[0], g(heute.ungedeckt[0]), heute.erster || "", heute.letzter1 || "", heute.laengster, heute.mangel[1], g(heute.ungedeckt[1]), leer.mangel[0], g(leer.ungedeckt[0]), leer.letzter1 || "", mitN.mangel[1], g(mitN.ungedeckt[1])].join(";"));
      const masse: [string, number, Lauf][] = [["E9 heute", e9, heute], ["taggenau, Median aller Doerfer", median[t]! * je, laufe(f, t, median[t]! * je)], ["taggenau, hoechster Bedarf", hoch[t]! * je, laufe(f, t, hoch[t]! * je)], ["dorfgenau, Stand der Gruendung", steht[di]![t]! * 100, laufe(f, t, steht[di]![t]! * 100)], ["dorfgenau, Wachstum bekannt", voll, mitN]];
      for (const [m, start, l] of masse) { const z = sum.get(m) ?? { tage: 0, m1: 0, u1: 0, m2: 0, u2: 0, start: 0, max: 0, sm: 0, su: 0 }; sum.set(m, z); if (spaet) { z.sm += l.mangel[0]; z.su += l.ungedeckt[0]; } if (l.mangel[0]) z.tage++; z.m1 += l.mangel[0]; z.u1 += l.ungedeckt[0]; z.m2 += l.mangel[1]; z.u2 += l.ungedeckt[1]; z.start += start; z.max = Math.max(z.max, l.mangel[0]); }
    }
    for (const [m, z] of sum) summe.push({ dorf: name(d), tempo, bemessung: m, gruendungstage_mit_mangel: z.tage, mangeltage_mittel: g(z.m1 / JAHR * 100), mangeltage_hoechstens: z.max, ungedeckt_mittel: g(z.u1 / JAHR), mangeltage_jahr2_mittel: g(z.m2 / JAHR * 100), ungedeckt_jahr2_mittel: g(z.u2 / JAHR), startvorrat_mittel_garben: g(z.start / JAHR), spaete_tage_mangeltage_mittel: g(z.sm / 19 * 100), spaete_tage_ungedeckt_mittel: g(z.su / 19) });
  } });
  writeFileSync(`${O}e9-bemessung-tage.csv.gz`, gzipSync(tage.join("\n") + "\n", { level: 9 })); writeFileSync(`${O}e9-bemessung-vergleich.csv`, csv(summe));
  writeFileSync(`${O}e9-bemessung-tabellen.csv`, csv(Array.from({ length: JAHR }, (_, t): Stat => ({ monat: datumVon(t).getUTCMonth() + 1, tag: datumVon(t).getUTCDate(), e9_tage: e9Tage(t), median_tage: median[t]!, hoechster_tage: hoch[t]!, ...Object.fromEntries(D.map((d, i) => [name(d), g(inTagen(i, steht[i]![t]!) * 100)])) }))));

  // ab welchem Stand trägt sich ein Dorf selbst, wenn es genau dort stehen bleibt?
  const halt: Stat[] = [];
  for (const v of alle.filter((x) => x.tage.length >= 2 * JAHR)) v.tage.forEach((s, i) => { if (i < 60 || i % 30 === 29) halt.push({ dorf: name(v), art: v.art, gruendung: v.gruendung, dorftag: i + 1, esser: s.esser, arbeitskraefte: s.arbeitskraefte, felder: s.felder, esser_je_feld: g(s.esser / Math.max(1, s.felder) * 100), baecker: s.baecker, fischer: s.fischer, jaeger: s.jaeger, traegt_sich: traegtSich(s) ? "ja" : "nein" }); });
  writeFileSync(`${O}e9-bemessung-haltepunkte.csv`, csv(halt));

  // knappes Kornland-Dorf: Tempo, und Felder, die den Essern um v Tage hinterherlaufen
  const korn = D.find((d) => d.profil === "sparsam" && d.standort === "grain")!, krit: Stat[] = [];
  const messe = (art: string, wert: number, mach: (t: number) => Stand[]) => {
    const z = { t1: 0, m1: 0, u1: 0, t2: 0, m2: 0, u2: 0, n2: 0 };
    for (let t = 0; t < JAHR; t++) { const f = mach(t), a = laufe(f, t, e9Tage(t) * breibedarfJeTag(f[0]!.esser)), n = noetigDirekt(f, t), b = laufe(f, t, n === null ? grenzeVon(f[0]!) : n * 100); if (a.mangel[0]) z.t1++; if (a.mangel[1]) z.t2++; z.m1 += a.mangel[0]; z.u1 += a.ungedeckt[0]; z.m2 += a.mangel[1]; z.u2 += a.ungedeckt[1]; if (b.mangel[1]) z.n2++; }
    krit.push({ art, wert, gruendungstage_mangel_jahr1: z.t1, mangeltage_jahr1_mittel: g(z.m1 / JAHR * 100), ungedeckt_jahr1_mittel: g(z.u1 / JAHR), gruendungstage_mangel_jahr2: z.t2, mangeltage_jahr2_mittel: g(z.m2 / JAHR * 100), ungedeckt_jahr2_mittel: g(z.u2 / JAHR), gruendungstage_mangel_jahr2_trotz_noetigem_vorrat: z.n2 });
  };
  for (const f of [1, 0.75, 0.5, 0.25, 0.1, 0.05, 0.03, 0.02, 0.01, 0.005, 0]) messe("Tempo", f, (t) => folgeFuer(alle, korn, "wachstum", (n) => Math.floor(n * f), t));
  for (const p of [30, 60, 90, 120, 180, 270, 365]) messe("Stillstand ab Tag 1 (Tage)", p, (t) => folgeFuer(alle, korn, "wachstum", (n) => Math.max(0, n - p), t));
  for (const v of [0, 1, 2, 3, 5, 7, 10, 14, 21, 30, 45]) messe("Felder hinken nach (Tage)", v, (t) => { const f = folgeFuer(alle, korn, "wachstum", (n) => n, t); return f.map((s, n) => { const x = f[Math.max(0, n - v)]!; return v ? neuBesetzt({ ...s, baecker: 0, muehle: 0, kaeser: 0, molkerei: 0, felder: x.felder, weiden_bestellt: 0 }) : s; }); });
  writeFileSync(`${O}e9-bemessung-kornland.csv`, csv(krit));

  // knappes Kornland-Dorf: Felder bleiben auf dem Stand von Tag k, die Esser wachsen weiter wie simuliert. Ohne Bäcker, Fischer und Jäger.
  const roh = (s: Stand): Stand => neuBesetzt({ ...s, baecker: 0, muehle: 0, fischer: 0, jaeger: 0, kaeser: 0, molkerei: 0, weiden_bestellt: 0 });
  writeFileSync(`${O}e9-bemessung-kornland-felder.csv`, csv([1, 2, 3, 5, 10, 20, 30, 60, 90, 180, 365].map((k): Stat => {
    const s = korn.tage[k - 1]!, tragend = (esser: number) => traegtSich(roh({ ...s, esser, arbeitskraefte: Math.floor(esser * 0.7) })); let n = 1; while (tragend(n + 1)) n++;
    const ab = korn.tage.findIndex((x, i) => i >= k - 1 && x.esser > n); return { felder_stand_von_tag: k, felder: s.felder, esser_an_diesem_tag: s.esser, hoechstens_tragbare_esser: n, im_simulierten_verlauf_ueberschritten_ab_tag: ab < 0 ? "nicht in 730 Tagen" : ab + 1 };
  })));

  // ab welchem Tempo hilft eine genauere Startausstattung überhaupt? Alle 14 Dörfer, alle Gründungstage, erstes Jahr
  writeFileSync(`${O}e9-bemessung-schwelle.csv`, csv([1, 0.5, 0.25, 0.1, 0.05, 0.03, 0.02, 0.01, 0.005, 0].map((x): Stat => {
    const z = { e: 0, d: 0, h: 0, b: 0, em: 0, dm: 0, hm: 0, bm: 0, e30: 0 };
    D.forEach((d, di) => { const je = breibedarfJeTag(d.tage[0]!.esser); for (let t = 0; t < JAHR; t++) {
      const f = folgeFuer(alle, d, "wachstum", (n) => Math.floor(n * x), t), n = noetigDirekt(f, t), a = laufe(f, t, e9Tage(t) * je, JAHR), b = laufe(f, t, steht[di]![t]! * 100, JAHR), c = laufe(f, t, hoch[t]! * je, JAHR), v = laufe(f, t, n === null ? grenzeVon(f[0]!) : n * 100, JAHR);
      z.e += a.ungedeckt[0]; z.d += b.ungedeckt[0]; z.h += c.ungedeckt[0]; z.b += v.ungedeckt[0]; z.em += a.mangel[0]; z.dm += b.mangel[0]; z.hm += c.mangel[0]; z.bm += v.mangel[0];
    } });
    const k = 14 * JAHR; return { tempo: x, esser_nach_365_tagen_median: D.map((d) => d.tage[Math.floor(364 * x)]!.esser).sort((a, b) => a - b)[7]!, ungedeckt_e9: g(z.e / k), ungedeckt_taggenau_hoch: g(z.h / k), ungedeckt_dorfgenau: g(z.d / k), ungedeckt_wachstum_bekannt: g(z.b / k), mangeltage_e9: g(z.em / k * 100), mangeltage_taggenau_hoch: g(z.hm / k * 100), mangeltage_dorfgenau: g(z.dm / k * 100), mangeltage_wachstum_bekannt: g(z.bm / k * 100) };
  })));

  // Kontrolle: wirkliche Simulationen anderer Gründungstage gegen den hierher verschobenen Verlauf
  writeFileSync(`${O}e9-bemessung-kontrolle.csv`, csv(alle.filter((v) => v.tage.length === JAHR).map((v): Stat => {
    const [mo, ta] = v.gruendung.split("-").map(Number) as [number, number], t = (Date.UTC(2027, mo - 1, ta) - Date.UTC(2027, 0, 1)) / 86400000, d = D.find((x) => name(x) === name(v) && x.satzung === v.satzung)!, start = e9Tage(t) * breibedarfJeTag(v.tage[0]!.esser), echt = laufe(v.tage, t, start, JAHR), ver = laufe(folgeFuer(alle, d, "wachstum", (n) => n, t), t, start, JAHR);
    return { dorf: name(v), gruendung: v.gruendung, mangeltage_simulation: echt.mangel[0], mangeltage_verschoben: ver.mangel[0], ungedeckt_simulation: g(echt.ungedeckt[0]), ungedeckt_verschoben: g(ver.ungedeckt[0]), erster_mangel_simulation: echt.erster, erster_mangel_verschoben: ver.erster };
  })));
}
