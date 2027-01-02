import { roadDone, type Seed, type CharterPath, type PactKind, type WorkKind } from "./world";
import { civicSitesAt, type CivicSiteRow } from "./civic-site";
import { mitBurgen, type SitzRow } from "./sitz-ebene";
import { mitZwillingen, type ZwillingsplatzRow } from "./zwillingsplatz";

type Dated = { seed_id: string; created_at: string };
export type EconomyWorld = {
  seeds: Seed[];
  purchases: (Dated & { item: string; x?: number | null; y?: number | null })[];
  blessings: Dated[];
  charters: (Dated & { path: string })[];
  encounters: (Dated & { event: string; choice: string; cost: number; request_id?: string | null })[];
  roads: (Dated & { target_id: string })[];
  votes: (Dated & { partner_id: string; pact: string })[];
  works: (Dated & { partner_id: string | null; work: string; cost: number })[];
  gifts: { id: string; from_seed: string | null; to_seed: string | null; kind: string; created_at: string }[];
  /** Relocations (Umsetzen). Only loaded for rank certification, so the server sees the same village as the
   *  player; tax assessment never loads them (paid receipts must not change). Absent = no `moves` field at all. */
  moves?: (Dated & { item: string; x: number; y: number; cost?: number | null })[];
  /** Gemeindebau tiles (G0, DB civic_sites). Loaded for every use — tax, rank and placement see the same claimed tiles
   *  as the player; a claim only exists from its created_at on, so no assessed day before it changes. */
  civic?: CivicSiteRow[];
  /** Rittersitze of the map (DB ritter_sitze), only loaded when something looks for its own place (mitBurgen). Not filtered by
   *  `at`: a castle never stands on a place found before it, so an earlier day gets the same answer with or without it. */
  sitze?: readonly SitzRow[];
  /** Reserved places of joint buildings (DB twin_sites, zwillingsplatz.ts). Loaded for every use from the moment the Platztausch has an
   *  instant, so tax, rank, supply and placement read the same stored tile as the browser. A place exists from its created_at on. */
  zwillinge?: readonly ZwillingsplatzRow[];
  /** Finished roads to villages deleted since (DB road_archive, migration 0189): the binding finish instant and the end
   *  of the road. They are history — included for every `at`, each entry carries its own interval. */
  roadArchive?: RoadArchiveRow[];
  /** DB village_world_rev, read BEFORE every other input (migration 0189): one entry per village that ever lost a road
   *  to a deletion; a village without an entry stands at 0. Absent = a database without the table (before 0189). */
  worldRev?: { seed_id: string; rev: number }[];
  /** FT4 E1 (docs/ft4-e1-speicherung.md): stored admissions of the coupled villages, loaded only for maps in
   *  versorgung/kopplung.ts (only lab); absent = no village is coupled. An admission exists from the end of its village day on, whenever it was booked (W2). */
  zulassungen?: Zulassungszeile[];
  /** last booked village day per village, read in one statement with `zulassungen` */
  gebuchtBis?: Record<string, number>;
};
/** One stored admission: from the end of village day `tag` on the village may hold `haushalte` households, and its plan builds for `bau` dwellings. */
export type Zulassungszeile = { seed_id: string; tag: number; haushalte: number; bau: number };
/** The admissions of one village as Seed.zuzug, checked: whole numbers, one per day, the building target never
 *  falls (households may: a bought building can take the place of a house). A damaged
 *  history throws — it must never read as "not coupled" or as an empty village. */
export function zulassungenAus(dorf: Pick<Seed, "id" | "created_at">, zeilen: readonly Zulassungszeile[]): NonNullable<Seed["zuzug"]> {
  const t0 = Date.parse(dorf.created_at); let vor: Zulassungszeile | null = null;
  return [...zeilen].sort((a, b) => a.tag - b.tag).map((z) => {
    const ganz = [z.tag, z.haushalte, z.bau].every((x) => Number.isSafeInteger(x) && x >= 0);
    if (!ganz || z.tag < 1 || z.seed_id !== dorf.id || (vor && (z.tag === vor.tag || z.bau < vor.bau))) throw new Error(`Versorgung: Zulassung für Tag ${String(z.tag)} ungültig`);
    vor = z;
    return { at: t0 + z.tag * 864e5, n: z.haushalte, bau: z.bau };
  });
}
export type RoadArchiveRow = { seed_id: string; done_at: string; ended_at: string };
/** One road_archive row as a Seed.civicRoads entry — the stored finish is used as it is, never recomputed. */
export const archivedRoad = (r: { done_at: string; ended_at: string }) => ({ at: Date.parse(r.done_at), until: Date.parse(r.ended_at) });

/** Rows grouped by seed id, keeping input order inside each group (local to one call, never shared). */
function groupBy<T>(rows: T[], key: (r: T) => string | null): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const r of rows) {
    const k = key(r);
    if (k === null) continue;
    const g = m.get(k);
    if (g) g.push(r); else m.set(k, [r]);
  }
  return m;
}
const NONE: never[] = [];

/** One building_moves row as Seed.moves entry — shared by the client (Game.tsx) and rank certification. */
export const seedMove = (r: { item: string; x: number; y: number; cost?: number | null; created_at: string }): NonNullable<Seed["moves"]>[number] =>
  ({ item: r.item, x: r.x, y: r.y, at: Date.parse(r.created_at), cost: r.cost ?? 0 });

/** The village's moves that exist by `at` (the client holds exactly the rows stored so far); field only set when there are any. */
function movesOf(m: Map<string, NonNullable<EconomyWorld["moves"]>> | null, id: string, at: number): Pick<Seed, "moves"> {
  const rows = m ? (m.get(id) ?? NONE).filter(r => Date.parse(r.created_at) <= at) : NONE;
  return rows.length ? { moves: rows.map(seedMove) } : {};
}

/** The village's Gemeindebau tiles claimed by `at`; field only set when there are any. */
function civicOf(m: Map<string, CivicSiteRow[]> | null, id: string, at: number): Pick<Seed, "civic"> {
  const sites = m ? civicSitesAt(m.get(id) ?? NONE, at) : NONE;
  return sites.length ? { civic: sites } : {};
}

/** The village's admissions in force by `at`; field only set when there are any. */
function zuzugOf(m: Map<string, Zulassungszeile[]> | null, s: Seed, at: number): Pick<Seed, "zuzug"> {
  const zuzug = m?.has(s.id) ? zulassungenAus(s, m.get(s.id)!).filter((z) => z.at <= at) : NONE;
  return zuzug.length ? { zuzug } : {};
}

/** Rebuild only inputs that existed on the assessed day; later villages/buildings must not rewrite the past. */
export function economyWorldAt(input: EconomyWorld, at: number): Seed[] {
  const sid = (r: Dated) => r.seed_id;
  const purchases = groupBy(input.purchases, sid), blessings = groupBy(input.blessings, sid), charters = groupBy(input.charters, sid);
  const encounters = groupBy(input.encounters, sid), roads = groupBy(input.roads, sid), votes = groupBy(input.votes, sid), works = groupBy(input.works, sid);
  const aid = groupBy(input.gifts, g => g.kind === "aid" ? g.to_seed : null);
  const moves = input.moves ? groupBy(input.moves, sid) : null;
  const civic = input.civic?.length ? groupBy(input.civic, sid) : null;
  const archive = input.roadArchive?.length ? groupBy(input.roadArchive, (r) => r.seed_id) : null;
  const zulassungen = input.zulassungen?.length ? groupBy(input.zulassungen, (r) => r.seed_id) : null;
  const rev = input.worldRev ? new Map(input.worldRev.map((r) => [r.seed_id, Number(r.rev)])) : null;
  const own = <T extends { created_at: string }>(m: Map<string, T[]>, id: string) => (m.get(id) ?? NONE).filter(r => Date.parse(r.created_at) <= at);
  const seeds: Seed[] = input.seeds.filter(s => Date.parse(s.created_at) <= at).map(s => {
    const charter = own(charters, s.id)[0];
    const { charter: _oldCharter, ...base } = s;
    return ({
    ...base,
    bought: own(purchases, s.id).map(b => ({ item: b.item, at: Date.parse(b.created_at), x: b.x ?? null, y: b.y ?? null })).sort((a, b) => a.at - b.at),
    blessed: own(blessings, s.id).map(b => Date.parse(b.created_at)).sort((a, b) => a - b),
    ...(charter ? { charter: { path: charter.path as CharterPath, at: Date.parse(charter.created_at) } } : {}),
    decisions: own(encounters, s.id).map(d => ({ event: d.event, choice: d.choice, cost: d.cost, at: Date.parse(d.created_at), ...(d.request_id ? { request: d.request_id } : {}) })).sort((a, b) => a.at - b.at),
    roads: own(roads, s.id).map(r => ({ target: r.target_id, at: Date.parse(r.created_at) })),
    votes: own(votes, s.id).map(v => ({ partner: v.partner_id, pact: v.pact as PactKind, at: Date.parse(v.created_at) })),
    works: own(works, s.id).map(w => ({ partner: w.partner_id, work: w.work as WorkKind, cost: w.cost, at: Date.parse(w.created_at) })),
    aid: own(aid, s.id).map(g => Date.parse(g.created_at)),
    ...movesOf(moves, s.id, at),
    ...civicOf(civic, s.id, at),
    ...zuzugOf(zulassungen, s, at),
    ...(rev ? { worldRev: rev.get(s.id) ?? 0 } : {}),
  }); });
  // roadDone(s, o) is null unless one side decided a road towards the other by `at`: only those pairs are evaluated, in the same seed order.
  const decided = new Set<string>();
  for (const s of seeds) for (const r of s.roads ?? []) { decided.add(`${s.id}|${r.target}`); decided.add(`${r.target}|${s.id}`); }
  // archived roads follow the living ones (migration 0189); a village without any keeps exactly the former list
  return mitZwillingen(mitBurgen(seeds.map(s => {
    const living = seeds.filter(o => o.id !== s.id && decided.has(`${s.id}|${o.id}`)).flatMap(o => { const done = roadDone(s, o); return done === null ? [] : [{ at: done }]; });
    const gone = archive?.get(s.id);
    return { ...s, civicRoads: gone ? [...living, ...gone.map(archivedRoad)] : living };
  }), input.sitze ?? NONE), (input.zwillinge ?? NONE).filter((r) => Date.parse(r.created_at) <= at));
}
