/**
 * Offline-Werkzeug zu PR #293 (docs/zwillingsbau-absicherung.md, Abschnitt 6): Hält der Zwillingsbau die Tagesgrenze null gegen dasselbe Dorfpaar
 * OHNE den Bau? Rechnet 60 Versorgungstage nach der Zahlung in den Fällen von platztausch-zwilling-versorgung.csv und stellt gegenüber:
 *   heute  das Dorf mit Bau nach den geltenden Regeln
 *   A      Zuzug und Versorgung rechnen, als gäbe es den Bau nicht (der Bonus bringt keinen früheren Zuzug)
 *   B      wie heute, aber nie weniger Haushalte als das mitgerechnete Vergleichsdorf (Untergrenze)
 * A und B sind Entwürfe zur Entscheidung, KEINE Spielregeln; nichts im Spiel benutzt diese Datei.
 *
 *   npx tsx scripts/platztausch/null-grenze.ts <grain|workshop|gateway> <0|1|2> <2027-01-20|2027-09-20> [--ursache]
 * Je Dorf eine Zeile (KOPF). --ursache tauscht an jedem Rückstandstag Vorrat und Dorfstand der beiden Welten einzeln aus.
 */
import { belegtePlaetze, householdsOf, townTiles } from "../../src/game/households";
import { PLATZTAUSCH_TEST } from "../../src/game/platztausch";
import { residentTax } from "../../src/game/resident-tax";
import { LOCATIONS } from "../../src/game/simulation/profiles";
import { setRealm } from "../../src/game/time";
import { dorftag, type Bestand } from "../../src/game/versorgung/dorftag";
import { parameterSatz } from "../../src/game/versorgung/parameter";
import { anfangsbestandFuer, ersterTag, inGruendungsfolge, tageseingabe } from "../../src/game/versorgung/versorgungstag";
import { gekoppelterTag, mitZulassung, zuzugstag } from "../../src/game/versorgung/zuzug";
import * as W from "../../src/game/world";
import { mitZwillingen, zwillingsplatzFuer } from "../../src/game/zwillingsplatz";

type Seed = W.Seed;
type Stand = { zuzug: Seed["zuzug"]; bisher: number | null; bestand: Bestand };
const D = 864e5, TAGE = 60, P = parameterSatz(), ISO = (t: number) => new Date(t).toISOString();
const KOPF = "gruendung;lage;dx;dy;dorf;rueckstandstage_heute;rueckstandstage_a;rueckstandstage_b;untergrenze_griff_tage;mangeltage_b;haushaltstage_mehr_heute;haushaltstage_mehr_a;haushaltstage_mehr_b;steuer_ohne;steuer_mehr_heute;steuer_mehr_a;steuer_mehr_b";
const [ort, index, gruendung, ursache] = process.argv.slice(2) as [string, string, string, string?];
if (!LOCATIONS[ort] || !["0", "1", "2"].includes(index) || !/^\d{4}-\d\d-\d\d$/.test(gruendung ?? "")) { console.error("Aufruf: null-grenze.ts <Lage> <0|1|2> <Gründungstag> [--ursache]"); process.exit(2); }

setRealm("europe"); PLATZTAUSCH_TEST["europe"] = Date.UTC(2026, 11, 1);
const [dx, dy] = ([[26, -6], [22, 13], [40, 0]] as const)[Number(index)]!, [x, y] = LOCATIONS[ort]!.at, t0 = Date.parse(`${gruendung}T00:00:00Z`);
const KAEUFE = ["hunter", "fisher", "herbs", "granary", "backhaus", "granary2", "backhaus2", "smokehouse"].map((item, i) => ({ item, at: t0 + (i + 1) * 0.5 * D }));
const dorf = (id: string, a: number, b: number, partner: string, bau: number | null, e: object = {}) => ({ id, name: id, owner: id, user_id: id, x: a, y: b, hue: 0, realm: "europe", created_at: ISO(t0), charter: { path: "farm", at: t0 + D }, bought: KAEUFE, ...(bau ? { works: [{ partner, work: "hall", cost: 300, at: bau }] } : {}), ...e });
const paar = (bau: number | null) => inGruendungsfolge([dorf("zw-s", x, y, "zw-n", bau, { roads: [{ target: "zw-n", at: t0 + D }] }), dorf("zw-n", x + dx, y + dy, "zw-s", bau)] as unknown as Seed[]);
const mit = (w: Seed[], st: Stand[]) => w.map((s, i) => (st[i]!.zuzug ? { ...s, zuzug: st[i]!.zuzug! } : s));
const plaetze = (s: Seed, w: Seed[], t: number, hoechstens?: number) => belegtePlaetze(s, w, t, townTiles(s, w, t).byKind, hoechstens)!;

/** Ein Versorgungstag beider Dörfer. `unten`: Variante B, die Haushalte des Vergleichsdorfs als Untergrenze. */
function tag(w0: Seed[], st: Stand[], d: number, unten?: { n: number[]; griff: number[]; mangel: number[] }): Stand[] {
  const w = mit(w0, st), t = t0 + d * D;
  return st.map((v, i) => {
    const q = gekoppelterTag({ dorf: w[i]!, welt: w, tag: d, bestand: v.bestand, bisher: v.bisher }); let neu = q.dorf, r = q.ergebnis, n = q.zuzug.haushalte;
    if (unten && n < unten.n[i]!) {
      unten.griff[i]!++; n = unten.n[i]!;
      for (let bau = q.zuzug.bau; ; bau++) { // das kleinste Bauziel mit genug Wohnungen
        if (bau > q.zuzug.bau + 20) throw new Error("Variante B: keine Wohnung für die Untergrenze");
        neu = mitZulassung(w[i]!, { tag: d, haushalte: n, bau }); const w2 = w.map((s, j) => (j === i ? neu : s));
        if (plaetze(neu, w2, t, Infinity) >= n) { r = dorftag(tageseingabe({ dorf: neu, welt: w2, tag: d, bestand: v.bestand }).eingabe, P); break; }
      }
    }
    if (unten && r.ungedeckt > 0) unten.mangel[i]!++;
    return { zuzug: neu.zuzug, bestand: r.bestand, bisher: n };
  });
}

const leer = paar(null), l = W.links(leer)[0]!, zwillinge = W.twinSince(l, leer)!, start = ersterTag(leer[0]!, t0 - 60 * D);
const at = Math.max(zwillinge, t0 + (start + 9) * D) + 0.3 * D, zahltag = Math.ceil((at - t0) / D);
let vor: Stand[] = leer.map((s) => ({ zuzug: undefined, bisher: null, bestand: anfangsbestandFuer({ dorf: s, welt: leer, stichtag: t0 - 60 * D }).bestand }));
for (let d = start; d < zahltag; d++) vor = tag(leer, vor, d);
const jetzt = mit(leer, vor), k = zwillingsplatzFuer(W.links(jetzt)[0]!, jetzt, at); if (k === null) throw new Error("kein Platz");
const gebaut = mitZwillingen(paar(at), [{ a_seed: "zw-n", b_seed: "zw-s", work: "hall", x: k % W.MAP, y: Math.floor(k / W.MAP), created_at: ISO(at) }]);

let ohne = vor, heute = vor, b = vor; const unten = { n: [0, 0], griff: [0, 0], mangel: [0, 0] };
const summe = leer.map(() => ({ rueck: [0, 0, 0], mehr: [0, 0, 0], steuerOhne: 0, steuer: [0, 0, 0] }));
for (let d = zahltag; d < zahltag + TAGE; d++) {
  const t = t0 + d * D, ohneVor = ohne, heuteVor = heute;
  ohne = tag(leer, ohne, d); heute = tag(gebaut, heute, d); unten.n = ohne.map((s) => s.bisher!); b = tag(gebaut, b, d, unten);
  leer.forEach((_, i) => {
    const stand = (w0: Seed[], st: Stand[]) => { const w = mit(w0, st), s = w[i]!; return { n: plaetze(s, w, t), h: householdsOf(s, w, t).length, steuer: residentTax(s, w, t).income }; };
    // A: das gebaute Dorf mit genau den Zulassungen des Vergleichsdorfs
    const o = stand(leer, ohne), z = summe[i]!; z.steuerOhne += o.steuer;
    [stand(gebaut, heute), stand(gebaut, ohne), stand(gebaut, b)].forEach((v, j) => { if (v.n < o.n || v.h < o.h) z.rueck[j]!++; z.mehr[j]! += v.h - o.h; z.steuer[j]! += v.steuer - o.steuer; });
    if (ursache && heute[i]!.bisher! < ohne[i]!.bisher!) {
      const welten = { mit: mit(gebaut, heuteVor), ohne: mit(leer, ohneVor) }, st = { mit: heuteVor[i]!, ohne: ohneVor[i]! };
      console.log(`# ${leer[i]!.id} Dorftag ${d}: mit Bau ${heute[i]!.bisher}, ohne ${ohne[i]!.bisher}; am Morgen ${st.mit.bisher}/${st.ohne.bisher} Haushalte, Getreide ${st.mit.bestand.getreide}/${st.ohne.bestand.getreide}`);
      for (const w of ["mit", "ohne"] as const) for (const v of ["mit", "ohne"] as const) { const q = zuzugstag({ dorf: welten[w][i]!, welt: welten[w], tag: d, bestand: st[v].bestand, bisher: st[v].bisher }); console.log(`#   Dorf ${w} Bau, Vorrat ${v} Bau: ${q.haushalte} Haushalte (${q.grenze}, höchstens ${q.kurve})`); }
    }
  });
}
console.log(KOPF);
leer.forEach((s, i) => { const z = summe[i]!; console.log([gruendung, ort, dx, dy, s.id === "zw-s" ? "gruender" : "partner", ...z.rueck, unten.griff[i], unten.mangel[i], ...z.mehr, z.steuerOhne, ...z.steuer].join(";")); });
