/**
 * Standort des gemeinsamen Zwillingsbaus (Produktentscheidungen Stephan, 31.12.2026; docs/zwillingsbau-absicherung.md):
 * Ein stehendes Haus weicht nie, der Bau bekommt einen anderen geeigneten Platz. Und „Sperre zuerst“: Vor der ersten Zahlung steht der Platz
 * fest und ist verbindlich vergeben. Ohne Platz gibt es keine Zahlung.
 *
 * Gesucht wird nur einmal, vom Server (zwilling.server.ts), unmittelbar vor der ersten Zahlung: zwillingsplatzFuer. Die Datenbank legt Platz und
 * Zahlung in einer Transaktion an (twin_work_pay, Tabelle twin_sites). Danach liest JEDER den gespeicherten Platz (Seed.zwilling): Browser,
 * Steuer, Rang und Versorgung. Nichts leitet ihn mehr ab, also verschiebt ihn auch nichts.
 * Vom Augenblick der Vergabe an kommt kein Haus, Kaufbau, Wahrzeichen, Teich und keine Burg mehr darauf (planLostOf, canPlaceSpecial, refugesNow,
 * canPlaceSitz, pondTiles). Künftige Hausplätze darunter ziehen um (planTausch).
 *
 * Er gilt mit demselben Schalter wie der Platztausch (platztausch.ts, NICHT gesetzt). Ein Bau, der vor dem Stichtag stand, bleibt, wo er ist.
 */
import { platztauschSince } from "./platztausch";
import { inCourt } from "./court";
import { onRealmSwitch } from "./time";
import { wonders } from "./wonders";
import { effAge, hausImPlan, istKernfeld, landmarkRefuges, landmarkSpots, links, moeglicheWege, pondTiles, seedsKey, siteFree, stehtEtwas, townDist, twinSiteAt, villagePlan, MAP, PLAN_HOMES, PLAN_NEAR, WORK_BUILD, WORK_KIND, type Kind, type Link, type Seed, type WorkKind } from "./world";

/** Eine Zeile aus twin_sites: `a_seed` ist die kleinere der beiden Dorf-Ids. Unveränderlich, sie geht nur mit einem der beiden Dörfer. */
export type ZwillingsplatzRow = { a_seed: string; b_seed: string; work: string; x: number; y: number; created_at: string };
/** Was `or` von PostgREST für „genau hinter dieser Zeile“ braucht, in der Ordnung (x, y). */
export const hinterPlatz = (r: { x: number; y: number }) => `x.gt.${r.x},and(x.eq.${r.x},y.gt.${r.y})`;
/**
 * Liest alle Plätze einer Karte in Seiten, für Server und Browser gleich. Der Cursor (x, y) ist je Karte eindeutig (UNIQUE (realm, x, y)): Jede
 * Seite beginnt genau hinter der letzten Zeile, auch wenn eine ganze Seite in derselben Spalte liegt oder beim Lesen ein Dorf verschwindet.
 * `seite` liefert höchstens `groesse` Zeilen hinter `nach`, geordnet nach x, dann y; null = es gibt die Tabelle noch nicht.
 */
export async function allePlaetze(seite: (nach: ZwillingsplatzRow | null) => Promise<ZwillingsplatzRow[] | null>, groesse: number): Promise<ZwillingsplatzRow[]> {
  const out: ZwillingsplatzRow[] = [];
  for (let nach: ZwillingsplatzRow | null = null; ; ) {
    const rows: ZwillingsplatzRow[] | null = await seite(nach); if (!rows) return [];
    out.push(...rows); if (rows.length < groesse) return out;
    const letzte: ZwillingsplatzRow = rows[rows.length - 1]!;
    if (nach && (letzte.x < nach.x || (letzte.x === nach.x && letzte.y <= nach.y))) throw new Error("Twin sites: page did not advance");
    nach = letzte;
  }
}
/** Ein gemeinsamer Bau mit vergebenem Platz. `link`: null, solange die Straße in dieser Welt fehlt; `ab`: vergeben seit; `fertig`: steht ab
 *  (Infinity: noch nicht beide Hälften bezahlt). `seed`: das nähere der beiden Dörfer. */
export type Zwillingsbau = { a: string; b: string; link: Link | null; kind: Kind; seed: Seed; k: number; ab: number; fertig: number };

type Stand = { since: number; list: Zwillingsbau[]; at: Map<number, Zwillingsbau> };
let memo = new WeakMap<Seed[], Stand>();
/** Antwort auf die Frage des Fensters, je Minute und Inhalt der Welt. */
const fragen = new Map<string, boolean>();
export function vergissZwillingsplaetze() { memo = new WeakMap(); fragen.clear(); }
onRealmSwitch(() => { memo = new WeakMap(); fragen.clear(); });

/**
 * Gibt den Dörfern ihre vergebenen Plätze mit (Seed.zwilling) und jedem Dorf in der Nähe die Kachel als gesperrt (Seed.burgen): Was sich selbst
 * einen Platz sucht (Karpfenteich, alte Steingrube), lässt sie aus. Browser (Game.tsx) und Server (economy-world.ts) rufen dieselbe Funktion,
 * nach mitBurgen. Ohne Stichtag oder ohne Plätze bleibt es dieselbe Liste.
 */
export function mitZwillingen(seeds: Seed[], rows: readonly ZwillingsplatzRow[]): Seed[] {
  if (!rows.length || platztauschSince(seeds[0]?.realm) === null) return seeds;
  return seeds.map((s) => {
    const eigene = rows.filter((r) => r.a_seed === s.id || r.b_seed === s.id).map((r) => ({ partner: r.a_seed === s.id ? r.b_seed : r.a_seed, work: r.work as WorkKind, x: r.x, y: r.y, at: Date.parse(r.created_at) }));
    const nah = rows.filter((r) => Math.abs(r.x - s.x) <= PLAN_NEAR && Math.abs(r.y - s.y) <= PLAN_NEAR).map((r) => r.y * MAP + r.x);
    if (!eigene.length && !nah.length) return s;
    return { ...s, ...(nah.length ? { burgen: [...new Set([...(s.burgen ?? []), ...nah])].sort((p, q) => p - q) } : {}), ...(eigene.length ? { zwilling: eigene } : {}) };
  });
}

/** Wann beide Hälften bezahlt sind (Musterdörfer zahlen mit dem Spieler, wie in workOf); null ohne Zahlung, Infinity mit einer. */
function beideBezahlt(a: Seed, b: Seed): number | null {
  const von = (s: Seed, o: Seed) => (s.works ?? []).filter((w) => w.partner === o.id).reduce((t, w) => Math.min(t, w.at), Infinity);
  const p = von(a, b), q = von(b, a);
  if (p === Infinity && q === Infinity) return null;
  return p < Infinity && q < Infinity ? Math.max(p, q) : (p < Infinity ? !b.user_id : !a.user_id) ? Math.min(p, q) : Infinity;
}
/** Gilt für diese beiden Dörfer die neue Regel? Nicht ohne Stichtag und nicht für einen Bau, der an ihm schon stand. */
export function neueRegel(l: Link): boolean {
  const since = platztauschSince(l.a.realm); if (since === null) return false;
  const z = beideBezahlt(l.a, l.b); return z === null || z + WORK_BUILD >= since;
}

const KEINE: Stand = { since: 0, list: [], at: new Map() };
function alle(seeds: Seed[]): Stand {
  const since = platztauschSince(seeds[0]?.realm);
  if (since === null || !seeds.some((s) => s.zwilling)) return KEINE;
  const hit = memo.get(seeds); if (hit && hit.since === since) return hit;
  const out: Stand = { since, list: [], at: new Map() }, dorf = new Map(seeds.map((s) => [s.id, s]));
  for (const s of seeds) for (const z of s.zwilling ?? []) {
    const k = z.y * MAP + z.x, o = dorf.get(z.partner); if (out.at.has(k)) continue; // die andere Seite desselben Baus
    const link = links(seeds).find((l) => (l.a.id === s.id && l.b.id === z.partner) || (l.a.id === z.partner && l.b.id === s.id)) ?? null;
    const weit = (d: Seed) => (d.x - z.x) ** 2 + (d.y - z.y) ** 2, beide = o ? beideBezahlt(s, o) : null;
    const nah = !o || weit(s) < weit(o) || (weit(s) === weit(o) && s.id < o.id) ? s : o;
    const bau: Zwillingsbau = { a: s.id, b: z.partner, link, kind: WORK_KIND[z.work], seed: nah, k, ab: z.at, fertig: beide === null ? Infinity : Math.max(beide, z.at) + WORK_BUILD };
    out.list.push(bau); out.at.set(k, bau);
  }
  out.list.sort((p, q) => p.ab - q.ab || p.k - q.k);
  memo.set(seeds, out); return out;
}
/** Alle gemeinsamen Bauten mit vergebenem Platz, in der Reihenfolge der Vergabe. */
export const zwillingsbauten = (seeds: Seed[]): readonly Zwillingsbau[] => alle(seeds).list;
/** Der gemeinsame Bau, für den diese Kachel zu `now` vergeben ist (gebaut oder nicht). */
export function zwillingsbauAuf(k: number, seeds: Seed[], now: number): Zwillingsbau | undefined { const b = alle(seeds).at.get(k); return b && now >= b.ab ? b : undefined; }
/** Der gemeinsame Bau dieser beiden Dörfer; undefined, solange kein Platz vergeben ist. */
export const zwillingsbauVon = (a: { id: string }, b: { id: string }, seeds: Seed[]) => alle(seeds).list.find((z) => (z.a === a.id && z.b === b.id) || (z.a === b.id && z.b === a.id));
/** Ab wann der gemeinsame Bau dieser Straße steht; null: gar nicht. `alt`: das Ende nach der alten Regel (workOf), das für schon fertige Bauten
 *  unverändert gilt. Für das Fenster; seine Wirkung steht in zwillingsPunkte (neu) und twinHours (alt). */
export function werkSteht(l: Link, seeds: Seed[], alt: number | null): number | null {
  if (!neueRegel(l)) return alt;
  const b = zwillingsbauVon(l.a, l.b, seeds); return b && b.fertig < Infinity ? b.fertig : null;
}
/** Wohlstandspunkte eines Dorfs aus seinen gemeinsamen Bauten (Produktentscheidung Stephan, 31.12.2026): einer je neuem Bau, ab dem Augenblick, in
 *  dem er steht, für beide Dörfer. Ein Bau, der am Stichtag schon stand, hat keinen vergebenen Platz: kein Punkt, dafür behält er sein Wachstum
 *  (twinHours). Nie beides. Dieselbe Bedingung wie auf der Karte (twinSites). Über 100 hinaus: prosperity.ts wohlstandAt. */
export const ZWILLING_WOHLSTAND = 1;
export const zwillingsPunkte = (s: { id: string }, seeds: Seed[], at: number): number =>
  ZWILLING_WOHLSTAND * alle(seeds).list.filter((b) => (b.a === s.id || b.b === s.id) && at >= b.fertig && b.link !== null && neueRegel(b.link) && twinSiteAt(b.link, seeds, at)).length;

/** Darf der Bau in dieser Welt auf die Kachel? Die Regeln eines gekauften 1×1-Baus, dazu Plätze, die jemand anderem gehören.
 *  (Naturwunder wie nearWonder in civic-site.ts; von hier aus nicht zu laden, weil world.ts diese Datei braucht.) */
function geeignet(x: number, y: number, welten: readonly Seed[][], now: number, wege: ReadonlySet<number>, baeume: ReadonlySet<number>): boolean {
  if (x < 0 || y < 0 || x >= MAP || y >= MAP) return false;
  const k = y * MAP + x;
  if (wege.has(k) || baeume.has(k) || inCourt(x, y) || wonders().some((w) => Math.abs(w.x - x) <= 1 && Math.abs(w.y - y) <= 1)) return false;
  for (const seeds of welten) {
    if (!siteFree(x, y, seeds, now) || pondTiles(seeds).has(k)) return false;
    for (const s of seeds) {
      if (s.burgen?.includes(k)) return false;
      if (Math.abs(s.x - x) > PLAN_NEAR || Math.abs(s.y - y) > PLAN_NEAR || now < Date.parse(s.created_at)) continue;
      // ein Wahrzeichen (auch eines mit Wohnung wie die Backstube) behält seinen Platz, gebaut oder nicht
      if (landmarkSpots(s).has(`${x - s.x},${y - s.y}`) || landmarkRefuges(s, seeds, now).has(k)) return false;
      // ein Haus, das nach dem Dorfplan steht, auch wenn die Karte dort gerade etwas anderes zeigt
      if (hausImPlan(s, seeds, k, now)) return false;
    }
    if (stehtEtwas(x, y, seeds, now)) return false;
  }
  return true;
}
/** Die Baustunden aller Wohnplätze, die der Plan dieses Dorfs behält, der Reihe nach. */
function wohnplan(s: Seed, seeds: Seed[], now: number): number[] {
  const pl = villagePlan(s, seeds, effAge(s, seeds, now), now), out: number[] = [];
  for (const e of pl?.tab.lots.values() ?? []) if (e.kind && PLAN_HOMES.has(e.kind) && pl!.lost.lots.get(e.n) === undefined) out.push(e.prov);
  return out.sort((p, q) => p - q);
}
/** Bekommt ein Dorf nahe diesen Plätzen in `mit` auch nur eine Wohnung weniger oder später als in `ohne` (dieselben Dörfer, dieselbe Folge)?
 *  Betroffen sein kann nur ein Dorf, dessen Plan ohne die Plätze auf einem davon eine Wohnung vorsieht; die anderen werden nicht neu gerechnet. */
function kostetWohnung(mit: Seed[], ohne: Seed[], plaetze: readonly (readonly [number, number])[], now: number): boolean {
  return mit.some((s, i) => {
    const nah = now < Date.parse(s.created_at) ? [] : plaetze.filter(([x, y]) => Math.abs(x - s.x) <= PLAN_NEAR && Math.abs(y - s.y) <= PLAN_NEAR); if (!nah.length) return false;
    const lots = villagePlan(ohne[i]!, ohne, effAge(ohne[i]!, ohne, now), now)?.tab.lots;
    if (!nah.some(([x, y]) => PLAN_HOMES.has(lots?.get(y * MAP + x)?.kind as Kind))) return false;
    const a = wohnplan(s, mit, now), b = wohnplan(ohne[i]!, ohne, now);
    return a.length < b.length || b.some((h, j) => a[j]! > h);
  });
}
/** Umfang der gemeinsamen Straße mit beiden Dörfern [x0, y0, x1, y1]: das Gebiet, dessen Umgebung über den Platz entscheidet (zwilling.server.ts). */
export type Umfang = [number, number, number, number];
export function strassenUmfang(l: Link): Umfang {
  const xs = [l.a.x, l.b.x, ...l.tiles.map((t) => t[0])], ys = [l.a.y, l.b.y, ...l.tiles.map((t) => t[1])];
  return [Math.min(...xs) - 2, Math.min(...ys) - 2, Math.max(...xs) + 2, Math.max(...ys) + 2];
}
export const strasseVon = (a: { id: string }, b: { id: string }, seeds: Seed[]) => links(seeds).find((q) => (q.a.id === a.id && q.b.id === b.id) || (q.a.id === b.id && q.b.id === a.id));
/**
 * Der nächste geeignete Platz an der gemeinsamen Straße: zuerst der angestammte neben der Mitte, dann nach beiden Seiten die Straße entlang.
 * Gemieden wird auch jeder Verlauf, den eine Straße zwischen zwei bestehenden Dörfern je nehmen kann (moeglicheWege), damit kein späterer
 * Straßenbau über den Platz führt. In einem an die Nahrung gekoppelten Dorf muss das Feld mit und ohne die heutige Zuzugsgrenze frei sein: Ein
 * Zuzugstag, der erst nach der Vergabe gebucht wird, kann dort kein Haus mehr hinstellen. `baeume`: gepflanzte Bäume (y · MAP + x).
 * Zuletzt darf der Platz auch keinem Dorf eine künftige Wohnung nehmen oder verzögern (`genau`; nur die Vorschau im Fenster lässt das aus).
 */
export function zwillingsplatzFuer(l: Link, seeds: Seed[], now: number, baeume: ReadonlySet<number> = new Set(), genau = true): number | null {
  const n = l.tiles.length, m = Math.floor(n / 2); if (n < 7) return null;
  const welten = [seeds, ...(seeds.some((s) => s.zuzug) ? [seeds.map(({ zuzug: _z, ...s }) => s as Seed)] : [])], wege = moeglicheWege(seeds, strassenUmfang(l));
  for (let d = 0; d < n; d++) for (const i of d ? [m - d, m + d] : [m]) {
    if (i < 1 || i > n - 2 || l.water[i]) continue;
    const [x, y] = l.tiles[i]!, [ax, ay] = l.tiles[i - 1]!, [bx, by] = l.tiles[i + 1]!, px = -Math.sign(by - ay) * 2 || 2, py = Math.sign(bx - ax) * 2;
    for (const v of [1, -1]) {
      const X = x + v * px, Y = y + v * py;
      if (geeignet(X, Y, welten, now, wege, baeume) && !(genau && kostetWohnung(mitZwillingen(seeds, [{ a_seed: l.a.id, b_seed: l.b.id, work: "hall", x: X, y: Y, created_at: new Date(now).toISOString() }]), seeds, [[X, Y]], now))) return Y * MAP + X;
    }
  }
  return null;
}
/** Was das Fenster zur Zahlung sagt: „frei“ (zahlbar), „voll“ (kein Platz, keine Zahlung) oder „frueh“ (Stichtag gesetzt, aber noch nicht
 *  erreicht: Die Datenbank nimmt bis dahin keine Hälfte an). Nur eine Vorschau; verbindlich entscheidet der Server. */
export function zwillingsbauZahlbar(a: Seed, b: Seed, seeds: Seed[], now: number, baeume?: ReadonlySet<number>): "frei" | "voll" | "frueh" {
  const since = platztauschSince(a.realm); if (since === null) return "frei";
  const l = strasseVon(a, b, seeds); if (!l || !neueRegel(l) || zwillingsbauVon(a, b, seeds)) return "frei";
  if (now < since) return "frueh";
  // das Fenster fragt bei jedem Zeichnen: eine Suche je Minute und Welt genügt
  const minute = Math.floor(now / 6e4), key = `${since}|${minute}|${l.a.id}|${l.b.id}|${baeume?.size ?? 0}|${seedsKey(seeds)}`;
  let o = fragen.get(key);
  if (o === undefined) { o = zwillingsplatzFuer(l, seeds, now, baeume, false) !== null; if (fragen.size >= 64) fragen.delete(fragen.keys().next().value!); fragen.set(key, o); }
  return o ? "frei" : "voll";
}
/**
 * Sperrt ein vergebener Platz diese Gründung? Ja,
 * - wenn er auf einem Kernfeld oder Wahrzeichenplatz des neuen Dorfs läge (dort wohnt jemand vom ersten Tag an),
 * - wenn eine Straße, die das neue Dorf bauen kann, über ihn führte, oder
 * - wenn das neue Dorf oder ein Nachbar seinetwegen auch nur eine Wohnung weniger oder später bekäme als ohne ihn.
 * Geprüft werden Plätze bis 2 × PLAN_NEAR: Ein Nachbar kann je PLAN_NEAR von beiden entfernt liegen (dasselbe Fenster wie die Unterschrift).
 * Überall sonst zieht der Hausplatz um (planTausch), ohne dass eine Wohnung fehlt. `seeds`: die Welt ohne das neue Dorf.
 */
export function platzSperrtGruendung(cand: Seed, seeds: Seed[]): boolean {
  const plaetze = zwillingsbauten(seeds).map((b) => [b.k % MAP, Math.floor(b.k / MAP)] as const).filter(([x, y]) => Math.abs(x - cand.x) <= 2 * PLAN_NEAR && Math.abs(y - cand.y) <= 2 * PLAN_NEAR);
  if (!plaetze.length) return false;
  const spots = landmarkSpots(cand), alleDoerfer = [...seeds, cand], now = Date.parse(cand.created_at);
  if (plaetze.some(([x, y]) => istKernfeld(x - cand.x, y - cand.y) || spots.has(`${x - cand.x},${y - cand.y}`) || townDist(x, y, cand) < 1.6)) return true;
  if (plaetze.some(([x, y]) => moeglicheWege(alleDoerfer, [x, y, x, y], cand.id).has(y * MAP + x))) return true;
  // dieselbe Welt ohne die Plätze (nur zum Vergleich)
  return kostetWohnung(alleDoerfer, alleDoerfer.map((s) => (s.zwilling ? (({ zwilling: _z, ...r }) => r as Seed)(s) : s)), plaetze, now);
}
