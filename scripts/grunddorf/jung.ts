/**
 * Junge Dörfer: kostet ein Kauf auf einem künftigen Haus- oder Scheunenplatz zu irgendeiner Stunde einen Haushalt oder einen Bewohner?
 * (docs/hausplatz-kaeufe.md). Aufruf: npx tsx scripts/grunddorf/jung.ts <Teil/Teile> [Dörfer je Lauf] [Kauftage] [Kauf]; ALLE=1: jedes erlaubte Feld statt nur der künftigen
 * Haus- und Scheunenplätze (ein Bau mit 2 × 2 Feldern wirkt auch dahinter); VOR=2: zwei frühere Käufe stehen schon; OHNE=1: Gegenprobe ohne
 * Platztausch – sie muss Rückstände zeigen, sonst beweist der Lauf nichts. Nur erfundene Dörfer, keine Spieldaten.
 */
import { LOCATIONS } from "../../src/game/simulation/profiles";
import { HOME_SIZES, belegtePlaetze, householdsOf, townTiles } from "../../src/game/households";
import { setRealm } from "../../src/game/time";
import { PLATZTAUSCH_TEST } from "../../src/game/platztausch";
import { inGruendungsfolge } from "../../src/game/versorgung/versorgungstag";
import * as W from "../../src/game/world";
const D = 864e5, H = 36e5, [teil = "0/1", anzahl = "40", tage = "0.3,1.3,2.3,3.3", item = "school"] = process.argv.slice(2), [ti, tn] = teil.split("/").map(Number);
setRealm("europe"); const t0 = Date.parse("2027-03-01T00:00:00Z"); if (!process.env["OHNE"]) PLATZTAUSCH_TEST["europe"] = t0 - 60 * D;
const orte: [string, readonly [number, number]][] = Object.entries(LOCATIONS).map(([k, v]) => [k, v.at]); let r = 12345; const rnd = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
while (orte.length < Number(anzahl)) { const x = 60 + Math.floor(rnd() * 900), y = 60 + Math.floor(rnd() * 900); if (W.canPlant(x, y, []) === null) orte.push([`z${x}_${y}`, [x, y]]); }
type Z = { n: number; h: number; b: number }; const summe = { doerfer: 0, kaeufe: 0, warten: 0, n: 0, h: 0, b: 0, stunden: 0, max: 0 }, lang: number[] = [];
const zeiten = [...Array.from({ length: 32 }, (_, i) => i * 3 + 0.02), ...Array.from({ length: 11 }, (_, i) => 24 * (5 + i * 3))];
for (const [i, [name, [x, y]]] of orte.entries()) {
  if (i % tn! !== ti) continue; summe.doerfer++;
  const nach = [[40, 0], [-40, 0], [0, 41], [0, -41]].map(([a, b], j) => ({ id: `n${j}`, name: "n", owner: "", user_id: null, x: x + a!, y: y + b!, hue: 0, realm: "europe", created_at: new Date(t0 - (30 + j) * D).toISOString(), bought: [] }));
  const s0 = { id: "s", name: "s", owner: "s", user_id: "s", x, y, hue: 0, realm: "europe", created_at: new Date(t0).toISOString(), charter: { path: ["farm", "craft", "trade", "culture"][i % 4], at: t0 + D }, bought: [], roads: nach.map((n) => ({ target: n.id, at: t0 + D })) };
  const welt = (bought: object[]) => inGruendungsfolge([{ ...s0, bought }, ...nach] as unknown as W.Seed[]), S = (w: W.Seed[]) => w.find((s) => s.id === "s")!;
  const z = (w: W.Seed[], t: number): Z => { const s = S(w), l = householdsOf(s, w, t); return { n: belegtePlaetze(s, w, t, townTiles(s, w, t).byKind)!, h: l.length, b: l.reduce((a, q) => a + q.size, 0) }; };
  const vor: object[] = [];
  if (process.env["VOR"]) for (let v = 0; v < Number(process.env["VOR"]); v++) { // frühere Käufe auf künftigen Hausplätzen; geprüft wird der nächste
    const q = welt([...vor]), a = t0 + (0.1 + v * 0.05) * D, e = a + 90 * D, f = [...W.villagePlan(S(q), q, W.effAge(S(q), q, e), e)!.tab.lots].filter(([k, l]) => l.kind && HOME_SIZES[l.kind] && l.prov < 120 && W.canPlaceSpecial("school", k % W.MAP, (k / W.MAP) | 0, S(q), q, a) === null);
    if (f.length) { const k = f[Math.floor(rnd() * f.length)]![0]; vor.push({ item: ["school", "woodcamp", "healer"][v % 3], at: a, x: k % W.MAP, y: (k / W.MAP) | 0 }); }
  }
  const leer = welt(vor), ohne = new Map<number, Z>();
  for (const tg of tage.split(",").map(Number)) {
    const t = t0 + tg * D, te = t + 90 * D, pl = W.villagePlan(S(leer), leer, W.effAge(S(leer), leer, te), te)!;
    const felder = [...pl.tab.lots].filter(([, e]) => e.kind && (HOME_SIZES[e.kind] || e.kind === "barn")).map(([k]) => k);
    if (process.env["ALLE"]) { felder.length = 0; for (let b = -14; b <= 14; b++) for (let a = -14; a <= 14; a++) felder.push((y + b) * W.MAP + x + a); }
    for (const k of felder) {
      const px = k % W.MAP, py = (k / W.MAP) | 0; if (W.canPlaceSpecial(item, px, py, S(leer), leer, t) !== null) continue;
      const w = welt([...vor, { item, at: t, x: px, y: py }]); summe.kaeufe++; const p2 = W.villagePlan(S(w), w, W.effAge(S(w), w, te), te)!; if (/[~-]/.test(p2.tab.neu?.sig ?? "")) summe.warten++;
      let dn = 0, dh = 0, db = 0, st = 0, erst = "";
      for (const h of zeiten) { const q = t + h * H; let o = ohne.get(q); if (!o) ohne.set(q, o = z(leer, q)); const m = z(w, q); dn = Math.max(dn, o.n - m.n); dh = Math.max(dh, o.h - m.h); db = Math.max(db, o.b - m.b); if (m.h < o.h || m.b < o.b) { if (h < 96) st += 3; erst ||= `${h}h ${JSON.stringify(o)} ${JSON.stringify(m)}`; } }
      if (dn > 0) summe.n++; if (dh > 0) { summe.h++; summe.stunden += st; } if (db > 0) summe.b++; summe.max = Math.max(summe.max, dh);
      if (!process.env["OHNE"] && (dn > 0 || dh > 0 || db > 0)) console.log("#f", name, tg, px - x, py - y, pl.tab.lots.get(k)?.kind, p2.tab.neu?.sig, erst);
    }
  }
}
console.log(JSON.stringify(summe));
