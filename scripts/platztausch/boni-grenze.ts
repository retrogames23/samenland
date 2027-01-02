/**
 * Offline-Werkzeug (docs/wachstumsboni-tagesgrenze.md): Hält ein bezahlter Wachstumsbonus die Tagesgrenze null in einem Dorf mit Nahrungskopplung?
 * Verglichen wird Tag für Tag dasselbe Dorf mit der bezahlten Antwort und mit der kostenlosen Antwort auf dieselbe Begegnung (Stiftung: ohne sie).
 * Je Kombination aus Dauer und Stärke eine Begegnung, dazu die Stiftung und sechs Boni zugleich (BOON_LIMIT). Nichts im Spiel benutzt diese Datei.
 *
 *   npx tsx scripts/platztausch/boni-grenze.ts <grain|workshop|gateway> <Gründung JJJJ-MM-TT> <Tage bis zum Kauf> [Beginn der Kopplung JJJJ-MM-TT]
 * Ohne Beginn ist die Karte bei der Gründung schon gekoppelt; die Tage zählen ab dem ersten Versorgungstag des Dorfs (nach der Schonfrist). 60 Tage nach dem Kauf, zwei Dörfer
 * im Abstand 40 (dem kleinsten erlaubten). Zeilen „T“: an diesem Tag Vorrat und Dorfstand der beiden Welten einzeln getauscht.
 */
import { answerAt, ENCOUNTERS, BOON_LIMIT, type Decision } from "../../src/game/encounters";
import { belegtePlaetze, householdsOf, townTiles } from "../../src/game/households";
import { LOCATIONS } from "../../src/game/simulation/profiles";
import { setRealm } from "../../src/game/time";
import type { Bestand } from "../../src/game/versorgung/dorftag";
import { anfangsbestandFuer, ersterTag, inGruendungsfolge } from "../../src/game/versorgung/versorgungstag";
import { gekoppelterTag, zuzugstag } from "../../src/game/versorgung/zuzug";
import type { Seed } from "../../src/game/world";

type Stand = { zuzug: Seed["zuzug"]; bisher: number | null; bestand: Bestand };
const D = 864e5, TAGE = 60;
export const KOPF = "gruendung;lage;kopplung_ab;kauf_tag;dorf;bonus;mark;stunden;staerke;rueckstandstage;groesster;haushaltstage_mehr";
const [ort, gruendung, nach, beginn] = process.argv.slice(2) as [string, string, string, string?];
const tagig = /^\d{4}-\d\d-\d\d$/;
if (!LOCATIONS[ort] || !tagig.test(gruendung ?? "") || !/^\d+$/.test(nach ?? "") || (beginn && !tagig.test(beginn))) { console.error("Aufruf: boni-grenze.ts <Lage> <Gründung> <Tage bis zum Kauf> [Kopplungsbeginn]"); process.exit(2); }
setRealm("europe");
const [x, y] = LOCATIONS[ort]!.at, t0 = Date.parse(`${gruendung}T00:00:00Z`), ab = beginn ? Date.parse(`${beginn}T00:00:00Z`) : t0 - 60 * D;
const KAEUFE = ["hunter", "fisher", "herbs", "granary", "backhaus", "granary2", "backhaus2", "smokehouse"].map((item, i) => ({ item, at: t0 + (i + 1) * 0.5 * D }));
const dorf = (id: string, a: number, partner: string, e: object = {}) => ({ id, name: id, owner: id, user_id: id, x: a, y, hue: 0, realm: "europe", created_at: new Date(t0).toISOString(), charter: { path: "farm", at: t0 + D }, bought: KAEUFE, roads: [], ...e, partner });
const leer = inGruendungsfolge([dorf("s", x, "n", { roads: [{ target: "n", at: t0 + D }] }), dorf("n", x + 40, "s")] as unknown as Seed[]);
const mit = (w: Seed[], st: Stand[]) => w.map((s, i) => (st[i]!.zuzug ? { ...s, zuzug: st[i]!.zuzug! } : s));
const tag = (w0: Seed[], st: Stand[], d: number): Stand[] => { const w = mit(w0, st); return st.map((v, i) => { const q = gekoppelterTag({ dorf: w[i]!, welt: w, tag: d, bestand: v.bestand, bisher: v.bisher }); return { zuzug: q.dorf.zuzug, bestand: q.ergebnis.bestand, bisher: q.zuzug.haushalte }; }); };

const start = ersterTag(leer[0]!, ab), zahltag = start + 1 + Number(nach), at = t0 + (zahltag - 1) * D + 0.3 * D;
let vor: Stand[] = leer.map((s) => ({ zuzug: undefined, bisher: null, bestand: anfangsbestandFuer({ dorf: s, welt: leer, stichtag: ab }).bestand }));
for (let d = start; d < zahltag; d++) vor = tag(leer, vor, d);

type Fall = { name: string; mark: number; h: number; g: number; welt: Seed[]; frei: Seed[] };
const mk = (f: (s: Seed) => object) => leer.map((s) => ({ ...s, ...f(s) })) as Seed[];
const antwort = (event: string, choice: string, cost: number): Decision => ({ event, choice, at, cost }) as unknown as Decision;
const faelle: Fall[] = [], bezahlt: { event: string; choice: string; frei: string; cost: number; h: number; g: number }[] = [];
for (const [event, wahl] of Object.entries(ENCOUNTERS)) {
  const alle = Object.keys(wahl).map((c) => ({ c, a: answerAt(event, c, "europe", at)! })), stark = (a: { fx: { h: number; growth: number } | null }) => (a.fx ? a.fx.h * a.fx.growth : 0);
  const frei = alle.filter((q) => q.a.cost <= 0).sort((p, q) => stark(p.a) - stark(q.a))[0]; if (!frei) continue;
  for (const q of alle) if (q.a.cost > 0 && q.a.fx) bezahlt.push({ event, choice: q.c, frei: frei.c, cost: q.a.cost, h: q.a.fx.h, g: q.a.fx.growth });
}
if (process.env["LISTE"]) { console.log(bezahlt.map((b) => `${b.event}:${b.choice} ${b.cost} Mark, ${b.h} h, ${b.g} (frei: ${b.frei})`).join("\n")); process.exit(0); }
const gesehen = new Set<string>();
for (const b of bezahlt) { const k = `${b.h}/${b.g}`; if (gesehen.has(k)) continue; gesehen.add(k); faelle.push({ name: `${b.event}:${b.choice}`, mark: b.cost, h: b.h, g: b.g, welt: mk(() => ({ decisions: [antwort(b.event, b.choice, b.cost)] })), frei: mk(() => ({ decisions: [antwort(b.event, b.frei, 0)] })) }); }
const sechs = [...bezahlt].sort((p, q) => q.g * q.h - p.g * p.h).filter((b, i, l) => l.findIndex((q) => q.event === b.event) === i).slice(0, BOON_LIMIT);
faelle.push({ name: "sechs zugleich", mark: sechs.reduce((n, b) => n + b.cost, 0), h: 0, g: 0, welt: mk(() => ({ decisions: sechs.map((b) => antwort(b.event, b.choice, b.cost)) })), frei: mk(() => ({ decisions: sechs.map((b) => antwort(b.event, b.frei, 0)) })) });
faelle.push({ name: "stiftung", mark: 0, h: 336, g: 0.1, welt: mk((s) => ({ bought: [...s.bought!, { item: "stift:spital:1", at }] })), frei: leer });

const zeilen: string[] = [], ursachen: string[] = [];
for (const f of faelle) {
  let a = vor, o = vor; const r = leer.map(() => ({ tage: 0, max: 0, mehr: 0 }));
  for (let d = zahltag; d < zahltag + TAGE; d++) {
    const t = t0 + d * D, av = a, ov = o; a = tag(f.welt, a, d); o = tag(f.frei, o, d);
    const zahl = (w0: Seed[], st: Stand[]) => { const w = mit(w0, st); return w.map((s) => ({ n: belegtePlaetze(s, w, t, townTiles(s, w, t).byKind)!, h: householdsOf(s, w, t).length })); };
    const p = zahl(f.welt, a), q = zahl(f.frei, o);
    leer.forEach((s, i) => {
      const u = Math.min(p[i]!.h - q[i]!.h, p[i]!.n - q[i]!.n); r[i]!.mehr += p[i]!.h - q[i]!.h; if (u >= 0) return;
      r[i]!.tage++; r[i]!.max = Math.max(r[i]!.max, -u);
      const W = { mit: mit(f.welt, av), ohne: mit(f.frei, ov) }, S = { mit: av[i]!, ohne: ov[i]! }, e = (w: "mit" | "ohne", v: "mit" | "ohne") => zuzugstag({ dorf: W[w][i]!, welt: W[w], tag: d, bestand: S[v].bestand, bisher: S[v].bisher }).haushalte;
      ursachen.push(["T", gruendung, ort, beginn ?? "Gründung", s.id, f.name, d, S.mit.bisher, S.ohne.bisher, S.mit.bestand.getreide - S.ohne.bestand.getreide, e("mit", "mit"), e("mit", "ohne"), e("ohne", "mit"), e("ohne", "ohne")].join(";"));
    });
  }
  leer.forEach((s, i) => zeilen.push([gruendung, ort, beginn ?? "Gründung", nach, s.id, f.name, f.mark, f.h, f.g, r[i]!.tage, r[i]!.max, r[i]!.mehr].join(";")));
}
console.log([KOPF, ...zeilen, ...ursachen].join("\n"));
