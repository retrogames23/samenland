import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { economyWorldAt } from "@/game/economy-world";
import type { WorkKind } from "@/game/world";
import type { Umfang, ZwillingsplatzRow } from "@/game/zwillingsplatz";
import { platztauschSince } from "@/game/platztausch";
import { foundingWorldSig, latestInput } from "./founding-sig";
import { isSettlementPending } from "./settlement-pending";
import { fetchPaged, loadEconomyInput, PAGE } from "./treasury.server";

/**
 * Alle vergebenen Plätze gemeinsamer Zwillingsbauten einer Karte. Fehlt die Tabelle, gibt es vor dem Stichtag keine; danach ist das ein
 * Fehler: Lieber rechnet der Server nichts, als eine Welt ohne die bezahlten Plätze.
 */
export async function zwillingsplaetzeDerKarte(realm: string): Promise<ZwillingsplatzRow[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabaseAdmin as any;
  const since = platztauschSince(realm), out: ZwillingsplatzRow[] = [];
  // Seiten nach Spalten der Karte: Eine volle Seite endet vor der letzten Spalte, die nächste beginnt dort
  for (let ab: number | null = null; ; ) {
    let q = db.from("twin_sites").select("a_seed,b_seed,work,x,y,created_at").eq("realm", realm);
    if (ab !== null) q = q.gte("x", ab);
    const { data, error } = await q.order("x").order("y").limit(PAGE);
    if ((error?.code === "42P01" || error?.code === "PGRST205") && (since === null || Date.now() < since)) return [];
    if (error || !data) throw new Error("Twin sites unreadable");
    const rows = data as ZwillingsplatzRow[];
    if (rows.length < PAGE) { out.push(...rows); return out; }
    const letzte = rows[rows.length - 1]!.x; ab = letzte;
    out.push(...rows.filter((r) => r.x < letzte));
  }
}

export type WerkZeile = { id: string; seed_id: string; partner_id: string | null; work: string; cost: number; created_at: string };
/** `denied`: nicht das eigene Dorf, keine Zwillinge oder noch kein Bund; `early`: vor dem Stichtag; `noplace`: kein geeigneter Platz, nichts
 *  bezahlt; `work`: der Partner hat einen anderen Bau gewählt; `pending`/`poor`: Kasse. Bei jedem Fehler ist nichts gebucht und nichts vergeben. */
export type ZwillingResult = { ok: true; row: WerkZeile; site: ZwillingsplatzRow } | { ok: false; error: "denied" | "early" | "noplace" | "work" | "pending" | "poor" };

/** So oft liest und prüft der Server neu, wenn sich die Umgebung zwischen Prüfung und Buchung geändert hat. */
export const ZWILLING_TRIES = 4;
/** Serialisierung, Verklemmung, Zeitlimit der Sperren: nichts gebucht, neuer Versuch lohnt. */
const AGAIN = new Set(["40001", "40P01", "55P03"]);

/** Vier Unterschriften an den Ecken des Straßengebiets: Zusammen decken sie jedes Dorf, das bis zu 300 Felder daneben liegt. */
export async function zwillingsSig(input: Parameters<typeof foundingWorldSig>[0], [x0, y0, x1, y1]: Umfang): Promise<string> {
  return (await Promise.all([[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => foundingWorldSig(input, x!, y!)))).join("");
}

/**
 * Bezahlt die eigene Hälfte des gemeinsamen Baus („Sperre zuerst“, docs/zwillingsbau-absicherung.md). Der Client nennt nur beide Dörfer und den
 * Bau. Ist noch kein Platz vergeben, sucht ihn der Server auf seinem eigenen Weltbild; twin_work_pay rechnet die Unterschrift dieser Welt unter der
 * ausschließlichen Kartensperre nach und legt Platz und Zahlung in einer Transaktion an. Hat sich die Umgebung seither geändert, wird neu
 * gelesen und neu gesucht. Eine Wiederholung bekommt die vorhandene Zahlung zurück.
 */
export async function payTwinWork(user: string, seed: string, partner: string, work: WorkKind): Promise<ZwillingResult> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabaseAdmin as any;
  const { data: own, error } = await db.from("seeds").select("id, realm").eq("id", seed).eq("user_id", user).maybeSingle();
  if (error) throw new Error("Village unreadable");
  if (!own?.realm || seed === partner) return { ok: false, error: "denied" };
  const realm = own.realm as string, since = platztauschSince(realm);
  if (since === null || Date.now() < since) return { ok: false, error: "early" };
  for (let i = 0; i < ZWILLING_TRIES; i++) {
    const r = await versuch(realm, user, seed, partner, work);
    if (r) return r;
  }
  throw new Error("Twin work: map kept changing");
}

/** Ein Durchgang lesen, suchen, buchen; null = die Welt hat sich dabei geändert, nichts ist gebucht. */
async function versuch(realm: string, user: string, seed: string, partner: string, work: WorkKind): Promise<ZwillingResult | null> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabaseAdmin as any;
  const input = await loadEconomyInput(realm, { moves: true }), ids = input.seeds.map((s) => s.id);
  type Baum = { id: string; x: number; y: number };
  const gepflanzt = await fetchPaged<Baum>("Plantings", (c) => {
    let q = db.from("plantings").select("id,x,y").in("seed_id", ids);
    if (c) q = q.gt("id", c.id);
    return q.order("id").limit(PAGE);
  });
  const { inRealm, asRealm } = await import("@/game/time");
  const { isTwin, pactOf, releasePlanCaches, MAP } = await import("@/game/world");
  const { strassenUmfang, strasseVon, zwillingsbauVon, zwillingsplatzFuer } = await import("@/game/zwillingsplatz");
  const now = Math.max(Date.now(), latestInput(input));
  const platz = inRealm(asRealm(realm), (): { ok: false; error: "denied" | "noplace" } | { ok: true; k: number | null; box: Umfang | null } => {
    try {
      const seeds = economyWorldAt(input, now), a = seeds.find((s) => s.id === seed), b = seeds.find((s) => s.id === partner), l = a && b && strasseVon(a, b, seeds);
      if (!a || !b || !l || !isTwin(l, seeds, now) || !pactOf(a, b, seeds, now)) return { ok: false, error: "denied" };
      if (zwillingsbauVon(a, b, seeds)) return { ok: true, k: null, box: null };
      const k = zwillingsplatzFuer(l, seeds, now, new Set(gepflanzt.map((p) => p.y * MAP + p.x)));
      return k === null ? { ok: false, error: "noplace" } : { ok: true, k, box: strassenUmfang(l) };
    } finally { releasePlanCaches(); }
  });
  if (!platz.ok) return platz;
  const { data, error } = await db.rpc("twin_work_pay", {
    _user: user, _seed: seed, _partner: partner, _work: work,
    _x: platz.k === null ? null : platz.k % MAP, _y: platz.k === null ? null : Math.floor(platz.k / MAP), _box: platz.box,
    _sig: platz.box ? await zwillingsSig(input, platz.box) : null, _at: new Date(now).toISOString(),
  });
  if (error && AGAIN.has(error.code)) return null;
  if (error && isSettlementPending(error.message)) return { ok: false, error: "pending" };
  if (error && String(error.message).includes("not enough money")) return { ok: false, error: "poor" };
  if (error || !data) throw new Error("Twin work not stored");
  if (data.code === "stale") return null;
  if (data.code === "ok" || data.code === "paid") return { ok: true, row: data.row, site: data.site };
  return { ok: false, error: data.code };
}
