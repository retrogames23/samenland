/**
 * FT4 E1 (docs/ft4-e1-hintergrundlauf.md): gekoppelte Dörfer Tag für Tag fortschreiben. Ein Dorftag – Zuzug, Versorgung,
 * Steuer – ist EINE Rechnung und EINE Transaktion (dorftag_book): Er ist ganz gebucht oder gar nicht. Zwei Aufrufer, ein Weg:
 * der Kassenabgleich des Besitzers und der Hintergrundlauf (api/public/supply-sweep.ts) gehen beide durch calculateTreasury.
 * Karten außerhalb von kopplung.ts erreichen dieses Modul nie.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { economyWorldAt, type EconomyWorld, type Zulassungszeile } from "@/game/economy-world";
import { residentTax } from "@/game/resident-tax";
import { inRealm, type Realm } from "@/game/time";
import { gekoppelteKarten, istGekoppelt } from "@/game/versorgung/kopplung";
import { ersterTag, tagesende, vollendeteTage } from "@/game/versorgung/versorgungstag";
import type { Versorgungsstand, Versorgungszeile } from "@/game/versorgung/versorgungszeilen";
import type { Grundstand } from "@/game/versorgung/grunddorf";
import { gekoppelteZeilen, zulassungenIn } from "@/game/versorgung/zulassungen";
import { allIn, allPages } from "./fetch-all";
import { calculateTreasury, WeddingSettlementError, worldRevOf, WORLD_STALE } from "./treasury.server";
import { grundstand, letzterStand, versorgungStichtag } from "./versorgung.server";

// zuzug_staende und dorftag_book gibt es noch nicht (docs/sql/ft4-e1/bedarf.sql, keine Migration)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const untyped = supabaseAdmin as any;

/** Nach dieser Zeit beginnt kein neuer Dorftag mehr; mit dem längsten Tag und der Buchung bleibt ein Aufruf unter 10 s. */
export const FRIST_MS = 6_000;

export type Zuzugsstaende = Pick<EconomyWorld, "zulassungen" | "gebuchtBis">;
/** Letzter gebuchter Tag und Zulassungen aller Dörfer einer Karte, aus einer Anweisung. Unvollständige Antworten sind Fehler. */
export async function ladeZuzug(karte: string): Promise<Zuzugsstaende> {
  const { data, error } = await untyped.rpc("zuzug_staende", { _realm: karte });
  if (error || !Array.isArray(data)) throw new Error(`Zuzug: Stände nicht lesbar (${error?.message ?? "keine Liste"})`);
  const zulassungen: Zulassungszeile[] = [], gebuchtBis: Record<string, number> = {};
  for (const d of data as { seed_id: string; letzter: number; zulassungen: [number, number, number][] }[]) {
    if (!Number.isSafeInteger(d.letzter) || !Array.isArray(d.zulassungen)) throw new Error("Zuzug: Stand unvollständig");
    gebuchtBis[d.seed_id] = d.letzter;
    for (const [tag, haushalte, bau] of d.zulassungen) zulassungen.push({ seed_id: d.seed_id, tag, haushalte, bau });
  }
  return { zulassungen, gebuchtBis };
}

type Steuerzeile = { day: number; population: number; households: number; income: number; assessed_at: string; version: number };
type Dorftag = { zeilen: Versorgungszeile[]; steuer: Steuerzeile; neu: Zulassungszeile[]; grund: Grundstand | null };
/** Der nächste fällige Dorftag, rein gerechnet; null = nichts fällig. W2: Versorgung und Steuer lesen dasselbe Dorf derselben Welt. */
export function rechneDorftag(a: { id: string; input: EconomyWorld; stichtag: number; jetzt: number; nach: Versorgungsstand | null; grund?: Grundstand | null }): Dorftag | null {
  const dorf = a.input.seeds.find((s) => s.id === a.id);
  if (!dorf) throw new Error("Zuzug: Dorf fehlt");
  const r = gekoppelteZeilen({ dorf, stichtag: a.stichtag, jetzt: a.jetzt, nach: a.nach, grund: a.grund ?? null, hoechstens: 1, weltAm: (t) => economyWorldAt(a.input, t) });
  const tag = r.zeilen.at(-1); if (!tag || !r.stand) return null;
  const t = residentTax(r.stand.dorf, r.stand.welt, tagesende(dorf, tag.tag));
  return { zeilen: r.zeilen, grund: r.grund ?? null, neu: zulassungenIn(a.id, r.zeilen), steuer: { day: tag.tag, population: t.population, households: t.households, income: t.income, assessed_at: tag.bis, version: 1 } };
}

const ANTWORTEN = ["gebucht", "aus", "besetzt", "ueberholt", "welt_veraltet", "quarantaene", "nichts_faellig", "kein_dorf"];
/**
 * fertig: kein vollendeter Tag offen. weiter: die Frist ist erreicht oder ein anderer Lauf war schneller – der nächste Aufruf
 * setzt am letzten gebuchten Tag an. fehler: Rechnung oder Buchung gescheitert; auch dann ist kein Tag halb gebucht.
 */
export type Fortschritt = Readonly<{ status: "fertig" | "weiter" | "fehler"; tage: number; input: EconomyWorld }>;

/** Vollendete Tage in Reihenfolge, jeder für sich gebucht, bis zur Frist. Wirft nur world_stale (der Abgleich liest dann neu). */
export async function schreibeFort(a: { id: string; input: EconomyWorld; stichtag: number; jetzt: number; ende: number }): Promise<Fortschritt> {
  const { id, stichtag, jetzt, ende } = a, karte = a.input.seeds.find((s) => s.id === id)?.realm as Realm, rev = worldRevOf(a.input, id);
  let input = a.input, tage = 0, laengster = 0;
  const aus = (status: Fortschritt["status"]): Fortschritt => ({ status, tage, input });
  try {
    if (rev === undefined) throw new Error("Weltstand fehlt (Migration 0189)");
    let stand = await letzterStand(id);
    // Zulassungen und Stand kommen aus zwei Abfragen: Bucht ein anderer Lauf dazwischen, passen sie nicht zusammen
    if ((stand?.tag ?? null) !== (input.gebuchtBis?.[id] ?? null)) return aus("weiter");
    let grund = await grundstand(a.input.seeds.find((s) => s.id === id)!, stand);
    if (grund && grund.tag !== stand?.tag) return aus("weiter");   // wie oben: ein anderer Lauf war dazwischen
    for (;;) {
      // der erste Tag wird immer gebucht: Auch wenn schon das Laden die Frist aufbraucht, kommt das Dorf mit jedem Aufruf voran
      const t0 = Date.now(); if (tage && t0 + laengster * 1.5 >= ende) return aus("weiter");
      const d = inRealm(karte, () => rechneDorftag({ id, input, stichtag, jetzt, nach: stand, grund }));
      if (!d) return aus("fertig");
      const { data, error } = await untyped.rpc("dorftag_book", { _seed: id, _rows: d.zeilen, _steuer: d.steuer, _world_rev: rev, _nach_tag: stand?.tag ?? null });
      if (error) { if (String(error.message).includes(WORLD_STALE)) throw new WeddingSettlementError("world_stale", "Village day from an outdated world"); throw new Error(`Buchung gescheitert (${error.message})`); }
      const status = (data as { status?: string } | null)?.status ?? "";
      if (!ANTWORTEN.includes(status)) throw new Error("unbekannte Antwort der Buchung");
      if (status === "welt_veraltet") throw new WeddingSettlementError("world_stale", "Village day from an outdated world");
      if (status === "besetzt" || status === "ueberholt" || status === "nichts_faellig") return aus("weiter");
      if (status !== "gebucht") throw new Error(`nicht gebucht (${status})`);
      const z = d.zeilen.at(-1)!;
      grund = d.grund; stand = { tag: z.tag, getreide: z.getreide, mehl: z.mehl, kaese: z.kaese };
      input = { ...input, zulassungen: [...(input.zulassungen ?? []), ...d.neu], gebuchtBis: { ...input.gebuchtBis, [id]: z.tag } };
      tage++; laengster = Math.max(laengster, Date.now() - t0);
    }
  } catch (e) {
    if (e instanceof WeddingSettlementError) throw e;
    console.error("Dorftag nicht gebucht", id, e instanceof Error ? e.message : e);
    return aus("fehler");
  }
}

export type Laufbericht = { dran: number; doerfer: number; tage: number; offen: number; /** Dörfer, bei denen nur ältere Steuertage offen sind (vor ihrem ersten Versorgungstag) */ rueckstand: number; /** in Hochzeitsquarantäne: nichts gebucht, wird danach lückenlos nachgeholt */ gesperrt: number; fehler: string[]; ms: number };
/** Alle 15 Minuten rückt der Anfang der Reihe weiter, siehe `reihe`. */
const TAKT_MS = 15 * 60_000;
/**
 * Wer dran ist: Dörfer mit vollendeten, ungebuchten Tagen, das mit dem ältesten offenen Tag zuerst, so bleiben die Dörfer
 * beieinander. Jeder zweite Lauf beginnt an einer wandernden Stelle: Ein Dorf, das immer scheitert, hält niemanden auf.
 */
export function reihe<T extends { offenAb: number; id: string }>(dran: T[], jetzt: number): T[] {
  const l = [...dran].sort((a, b) => a.offenAb - b.offenAb || (a.id < b.id ? -1 : 1)), takt = Math.floor(jetzt / TAKT_MS), k = takt % 2 && l.length ? ((takt - 1) / 2) % l.length : 0;
  return [...l.slice(k), ...l.slice(0, k)];
}
/**
 * Innerhalb eines Laufs zuerst die Dörfer der Karte, die vorn steht: Ein Kartenwechsel leert die Rechenspeicher der Karte (game/time.ts).
 * Wer vorn steht, entscheidet weiter `reihe`; ein Lauf schafft ohnehin nur wenige Dörfer.
 */
export const kartenweise = <T extends { karte: string }>(l: readonly T[]): T[] => [...l.filter((x) => x.karte === l[0]!.karte), ...l.filter((x) => x.karte !== l[0]!.karte)];
/** Dörfer mit der Quittung ihres letzten vollendeten Tages. Quittungen haben keine Lücken: Wer sie hat, hat keinen Steuerrückstand. */
async function steuerAktuell(ids: string[], jetzt: number): Promise<Set<string>> {
  // höchstens eine Zeile je Dorf
  return new Set((await allIn<{ seed_id: string }>(ids, (c) => untyped.from("tax_receipts").select("seed_id").in("seed_id", c).gt("assessed_at", new Date(jetzt - 864e5).toISOString()), "seed_id")).map((x) => x.seed_id));
}
/**
 * Ein begrenzter Hintergrundlauf über alle gekoppelten Karten. Merkt sich nichts: Jeder Lauf liest aus der Datenbank, was
 * offen ist. Sobald eine Karte einen Stichtag hat, auch wenn er noch bevorsteht, holt der Lauf nachrangig ältere Steuertage nach
 * (docs/ft4-e1-lasttest.md); sonst träfe der ganze Rückstand auf den ersten Versorgungstag. Ausgefallene oder abgebrochene Läufe holt deshalb jeder spätere nach, zwei gleichzeitige buchen nichts doppelt.
 */
export async function hintergrundlauf(o: { frist?: number } = {}): Promise<Laufbericht> {
  const start = Date.now(), ende = start + (o.frist ?? FRIST_MS), bericht: Laufbericht = { dran: 0, doerfer: 0, tage: 0, offen: 0, rueckstand: 0, gesperrt: 0, fehler: [], ms: 0 };
  const dran: { id: string; karte: string; offenAb: number; tage: number }[] = [], alt: typeof dran = [];
  // Karten nebeneinander: nacheinander kostete allein das Auflisten von sieben Karten über 20 Datenbankwege je Lauf
  await Promise.all(gekoppelteKarten().filter(istGekoppelt).map(async (karte) => {
    try {
      const stichtag = await versorgungStichtag(karte as Realm); if (stichtag === null) return;
      const [{ gebuchtBis }, doerfer] = [await ladeZuzug(karte), await allPages<{ id: string; created_at: string; user_id: string | null }>(() => untyped.from("seeds").select("id, created_at, user_id").eq("realm", karte), "id", 1000, "seeds")];
      const vor: typeof dran = [];
      for (const d of doerfer ?? []) {
        if (!d.user_id) continue; // Beispieldörfer haben keine Kasse und keine Tragfähigkeit
        const naechster = (gebuchtBis?.[d.id] ?? ersterTag(d, stichtag) - 1) + 1, letzter = vollendeteTage(d, start);
        if (letzter >= naechster) dran.push({ id: d.id, karte, offenAb: tagesende(d, naechster), tage: letzter - naechster + 1 });
        else if (letzter >= 1 && gebuchtBis?.[d.id] === undefined) vor.push({ id: d.id, karte, offenAb: Date.parse(d.created_at), tage: 0 });
      }
      const aktuell = await steuerAktuell(vor.map((d) => d.id), start); alt.push(...vor.filter((d) => !aktuell.has(d.id)));
    } catch (e) { console.error("Hintergrundlauf: Karte nicht lesbar", karte, e instanceof Error ? e.message : e); bericht.fehler.push(karte); }
  }));
  bericht.rueckstand = alt.length; bericht.dran = dran.length; bericht.offen = dran.reduce((n, d) => n + d.tage, 0);
  let laengstes = 0;
  for (const [i, d] of kartenweise([...reihe(dran, start), ...reihe(alt, start)]).entries()) {
    const t0 = Date.now(); if (i && t0 + laengstes >= ende) break; // ein Dorf kommt in jedem Lauf voran
    try {
      const r = await calculateTreasury(d.id, d.karte, { ende });
      // Ohne Fortschritt, aber noch nicht abgeglichen: Der Aufruf hat ältere Steuertage gebucht (bis zu 30 am Ende der Schonfrist), der nächste macht weiter
      if (r.fortschritt?.status === "fehler" || (!r.fortschritt && r.settled)) bericht.fehler.push(d.id);
      bericht.tage += r.fortschritt?.tage ?? 0; bericht.offen -= r.fortschritt?.tage ?? 0; bericht.doerfer++;
    } catch (e) {
      if (e instanceof WeddingSettlementError && e.reason === "quarantined") { bericht.gesperrt++; continue; }
      console.error("Hintergrundlauf: Dorf übersprungen", d.id, e instanceof Error ? e.message : e); bericht.fehler.push(d.id);
    }
    laengstes = Math.max(laengstes, Math.min(Date.now() - t0, 2_000));
  }
  bericht.ms = Date.now() - start;
  return bericht;
}
