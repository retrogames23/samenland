/**
 * Standort des gemeinsamen Zwillingsbaus (Produktentscheidung Stephan, 31.12.2026; docs/hausplatz-kaeufe.md, Abschnitt 6.4):
 * Bei einem Zwillingsbau darf ein bereits stehendes Haus niemals weichen. Der Bau bekommt stattdessen einen anderen geeigneten Platz.
 * Gibt es keinen, wird er nicht gebaut.
 *
 * Der Platz wird einmal bestimmt, in dem Augenblick, in dem die erste Hälfte bezahlt ist, und ist von da an vergeben: Kein Haus, kein
 * Kaufbau und kein Wahrzeichen kommt mehr darauf (planLostOf, canPlaceSpecial, refugesNow, canPlaceSitz). So kann er bis zur zweiten Hälfte
 * und während der Bauzeit nicht verloren gehen. Künftige Hausplätze darunter ziehen um (planTausch).
 *
 * Er gilt mit demselben Schalter wie der Platztausch (platztausch.ts, NICHT gesetzt). Ein Bau, der vor dem Stichtag stand, bleibt, wo er ist.
 * Gespeichert wird nichts: Der Platz folgt aus der Welt jenes Augenblicks (weltBis), deshalb rechnet ihn jeder gleich.
 */
import { platztauschSince } from "./platztausch";
import { inCourt } from "./court";
import { onRealmSwitch } from "./time";
import { wonders } from "./wonders";
import { hausImPlan, landmarkRefuges, landmarkSpots, links, pondTiles, seedsKey, siteFree, stehtEtwas, MAP, PLAN_NEAR, WORK_BUILD, WORK_KIND, type Kind, type Link, type Seed } from "./world";

/** Ein gemeinsamer Bau nach der neuen Regel. `k`: Kachel, null = kein geeigneter Platz; `ab`: vergeben seit; `fertig`: steht ab (Infinity: noch nicht beide bezahlt). */
export type Zwillingsbau = { link: Link; kind: Kind; seed: Seed; k: number | null; ab: number; fertig: number };
type Zahlung = { erste: number; beide: number; kind: Kind };

let memo = new WeakMap<Seed[], { since: number; list: Zwillingsbau[]; at: Map<number, Zwillingsbau> }>();
/** Platz je Augenblick und Inhalt der Welt: eine neue Dorfliste mit derselben Vergangenheit sucht nicht noch einmal. */
const plaetze = new Map<string, { k: number | null; i: number }>();
export function vergissZwillingsplaetze() { memo = new WeakMap(); plaetze.clear(); }
onRealmSwitch(() => { memo = new WeakMap(); plaetze.clear(); });

const paar = (l: Link) => (l.a.id < l.b.id ? `${l.a.id}|${l.b.id}` : `${l.b.id}|${l.a.id}`);
/** Wann die erste und wann beide Hälften bezahlt sind (Musterdörfer zahlen mit dem Spieler, wie in workOf); null ohne Zahlung. */
function zahlung(l: Link): Zahlung | null {
  const von = (s: Seed, o: Seed) => (s.works ?? []).filter((w) => w.partner === o.id).sort((p, q) => p.at - q.at)[0];
  const a = von(l.a, l.b), b = von(l.b, l.a), erste = a && b ? (a.at <= b.at ? a : b) : (a ?? b);
  if (!erste) return null;
  const allein = a ? !l.b.user_id : !l.a.user_id;
  return { erste: erste.at, beide: a && b ? Math.max(a.at, b.at) : allein ? erste.at : Infinity, kind: WORK_KIND[erste.work] };
}
/** Gilt für diesen Bau die neue Regel? Nicht ohne Stichtag und nicht für einen, der an ihm schon stand. */
export function neueRegel(l: Link): boolean {
  const since = platztauschSince(l.a.realm); if (since === null) return false;
  const z = zahlung(l); return !z || z.beide + WORK_BUILD >= since;
}
/** Die Welt, wie sie bis `t` eingetragen war, ohne die Zahlungen, für die `weg` gilt. */
function weltBis(seeds: Seed[], t: number, weg: (s: Seed, partner: string | null, at: number) => boolean): Seed[] {
  const bis = <T extends { at: number }>(l: T[] | undefined) => l?.filter((r) => r.at <= t);
  return seeds.filter((s) => Date.parse(s.created_at) <= t).map((s) => {
    const { charter, zuzug, ...r } = s, z = zuzug?.filter((q) => q.at <= t);
    return { ...r, bought: bis(s.bought), moves: bis(s.moves), roads: bis(s.roads), decisions: bis(s.decisions), votes: bis(s.votes), sent: bis(s.sent), letters: bis(s.letters), civic: bis(s.civic), civicRoads: bis(s.civicRoads),
      blessed: s.blessed?.filter((b) => b <= t), aid: s.aid?.filter((b) => b <= t), works: bis(s.works)?.filter((w) => !weg(s, w.partner, w.at)),
      ...(charter && charter.at <= t ? { charter } : {}), ...(z?.length ? { zuzug: z } : {}) } as Seed;
  });
}
/** Darf der Bau in dieser Welt auf die Kachel? Die Regeln eines gekauften 1×1-Baus, dazu Plätze, die jemand anderem gehören.
 *  (Naturwunder wie nearWonder in civic-site.ts; von hier aus nicht zu laden, weil world.ts diese Datei braucht.) */
function geeignet(x: number, y: number, seeds: Seed[], now: number): boolean {
  if (x < 0 || y < 0 || x >= MAP || y >= MAP) return false;
  const k = y * MAP + x;
  if (!siteFree(x, y, seeds, now) || inCourt(x, y) || wonders().some((w) => Math.abs(w.x - x) <= 1 && Math.abs(w.y - y) <= 1) || pondTiles(seeds).has(k)) return false;
  for (const s of seeds) {
    if (s.burgen?.includes(k)) return false;
    if (Math.abs(s.x - x) > PLAN_NEAR || Math.abs(s.y - y) > PLAN_NEAR || now < Date.parse(s.created_at)) continue;
    // ein Wahrzeichen (auch eines mit Wohnung wie die Backstube) behält seinen Platz, gebaut oder nicht
    if (landmarkSpots(s).has(`${x - s.x},${y - s.y}`) || landmarkRefuges(s, seeds, now).has(k)) return false;
    // ein Haus, das nach dem Dorfplan steht, auch wenn die Karte dort gerade etwas anderes zeigt
    if (hausImPlan(s, seeds, k, now)) return false;
  }
  return !stehtEtwas(x, y, seeds, now);
}
/** Der nächste geeignete Platz an der gemeinsamen Straße: zuerst der angestammte neben der Mitte, dann nach beiden Seiten die Straße entlang. */
function suche(l: Link, seeds: Seed[], now: number): { k: number | null; i: number } {
  const n = l.tiles.length, m = Math.floor(n / 2);
  if (n >= 7) for (let d = 0; d < n; d++) for (const i of d ? [m - d, m + d] : [m]) {
    if (i < 1 || i > n - 2 || l.water[i]) continue;
    const [x, y] = l.tiles[i]!, [ax, ay] = l.tiles[i - 1]!, [bx, by] = l.tiles[i + 1]!, px = -Math.sign(by - ay) * 2 || 2, py = Math.sign(bx - ax) * 2;
    for (const v of [1, -1]) if (geeignet(x + v * px, y + v * py, seeds, now)) return { k: (y + v * py) * MAP + x + v * px, i };
  }
  return { k: null, i: m };
}
const KEINE = { since: 0, list: [] as Zwillingsbau[], at: new Map<number, Zwillingsbau>() };
function alle(seeds: Seed[]) {
  const since = platztauschSince(seeds[0]?.realm);
  if (since === null || !seeds.some((s) => s.works?.length)) return KEINE;
  const hit = memo.get(seeds); if (hit && hit.since === since) return hit;
  const offen = links(seeds).filter(neueRegel).flatMap((l) => { const z = zahlung(l); return z ? [{ l, z, ab: Math.max(z.erste, since), p: paar(l) }] : []; }).sort((a, b) => a.ab - b.ab || (a.p < b.p ? -1 : 1));
  const out = { since, list: [] as Zwillingsbau[], at: new Map<number, Zwillingsbau>() };
  for (const { l, z, ab, p } of offen) {
    // nur frühere Bauten zählen: so ruft die Suche nie sich selbst, und kein späterer Bau ändert einen früheren Platz
    const spaeter = new Set(offen.filter((o) => o.ab > ab || (o.ab === ab && o.p >= p)).map((o) => o.p));
    const welt = weltBis(seeds, ab, (s, o) => o !== null && spaeter.has(s.id < o ? `${s.id}|${o}` : `${o}|${s.id}`));
    const key = `${since}|${ab}|${p}|${seedsKey(welt)}`;
    let o = plaetze.get(key);
    if (!o) { o = suche(l, welt, ab); if (plaetze.size >= 256) plaetze.delete(plaetze.keys().next().value!); plaetze.set(key, o); }
    const bau: Zwillingsbau = { link: l, kind: z.kind, seed: o.i < Math.floor(l.tiles.length / 2) ? l.a : l.b, k: o.k, ab, fertig: z.beide + WORK_BUILD };
    out.list.push(bau); if (o.k !== null) out.at.set(o.k, bau);
  }
  memo.set(seeds, out); return out;
}
/** Alle gemeinsamen Bauten nach der neuen Regel, in der Reihenfolge, in der sie ihren Platz bekommen haben. */
export const zwillingsbauten = (seeds: Seed[]): readonly Zwillingsbau[] => alle(seeds).list;
/** Der gemeinsame Bau, für den diese Kachel zu `now` vergeben ist (gebaut oder nicht). */
export function zwillingsbauAuf(k: number, seeds: Seed[], now: number): Zwillingsbau | undefined { const b = alle(seeds).at.get(k); return b && now >= b.ab ? b : undefined; }
/** Der gemeinsame Bau dieser beiden Dörfer; undefined vor der ersten Zahlung und nach der alten Regel. */
export const zwillingsbauVon = (a: Seed, b: Seed, seeds: Seed[]) => alle(seeds).list.find((z) => (z.link.a.id === a.id && z.link.b.id === b.id) || (z.link.a.id === b.id && z.link.b.id === a.id));
/** Dürfen diese beiden Dörfer ihren gemeinsamen Bau (weiter) bezahlen? Nein, wenn es für ihn keinen geeigneten Platz gibt. */
export function zwillingsbauMoeglich(a: Seed, b: Seed, seeds: Seed[], now: number): boolean {
  const since = platztauschSince(a.realm); if (since === null || now < since) return true;
  const l = links(seeds).find((q) => (q.a.id === a.id && q.b.id === b.id) || (q.a.id === b.id && q.b.id === a.id));
  if (!l || !neueRegel(l)) return true;
  const z = zwillingsbauVon(a, b, seeds);
  if (z) return z.k !== null;
  // das Fenster fragt bei jedem Zeichnen: eine Suche je Minute und Welt genügt
  const minute = Math.floor(now / 6e4), key = `frage|${since}|${minute}|${paar(l)}|${seedsKey(seeds)}`;
  let o = plaetze.get(key);
  if (!o) { o = suche(l, seeds, minute * 6e4); if (plaetze.size >= 256) plaetze.delete(plaetze.keys().next().value!); plaetze.set(key, o); }
  return o.k !== null;
}
