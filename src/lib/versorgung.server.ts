/**
 * FT3-3 P2 und P3 (docs/ft3-3-p2-buchungszeilen.md, docs/ft3-3-p3-kassenabgleich.md): liest den Schalter der Versorgung,
 * bereitet die nächsten Buchungszeilen eines Dorfs vor und bucht sie. Einziger Aufrufer ist der Kassenabgleich
 * (treasury.server.ts), nach Hochzeiten und Steuer. Ohne Stichtag (heute: jede Karte) endet alles nach der Schalterabfrage.
 * Kein Fehler verlässt versorgungAbgleich: die Versorgung darf keinen Abgleich, Kauf oder anderen Ablauf aufhalten.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { economyWorldAt, type EconomyWorld } from "@/game/economy-world";
import { inRealm, type Realm } from "@/game/time";
import type { Grundstand } from "@/game/versorgung/grunddorf";
import { grunddorfGilt } from "@/game/versorgung/grunddorf-ab";
import { KOPPLUNGS_SCHALTER, kopplungsstart, startPasst } from "@/game/versorgung/kopplungsstart";
import { tagesende } from "@/game/versorgung/versorgungstag";
import { versorgungszeilen, type Versorgungsstand, type Versorgungszeile } from "@/game/versorgung/versorgungszeilen";
import { activeQuarantine, loadWorldRev, realmOf, worldRevOf } from "./treasury.server";

/**
 * datenbank: eine Abfrage oder die Buchung ist gescheitert; zeilen: die Rechnung oder eine Prüfung (hier oder in
 * versorgung_book) weist die Zeilen ab; zeit: die Zeitgrenze des Abgleichs ist erreicht.
 */
export type Fehlerart = "datenbank" | "zeilen" | "zeit";
class Versorgungsfehler extends Error {
  constructor(readonly art: Fehlerart, message: string) { super(message); }
}
// versorgungsstand (Migration 0219) und die weiteren Schalter stehen noch nicht in den erzeugten Typen
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const untyped = supabaseAdmin as any;
const text = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Zeitpunkt aus einer Antwort der Datenbank; undefined, wenn die Antwort keiner ist. */
const zeitpunkt = (data: unknown): number | null | undefined => { if (data === null) return null; const t = typeof data === "string" ? Date.parse(data) : NaN; return Number.isFinite(t) ? t : undefined; };
/** Geprüfte Karten: alle weiteren Schalter standen zum Zeitpunkt `ab` richtig. Nur der Erfolg wird gemerkt, und nur kurz. */
const geprueft = new Map<string, number>(), GEPRUEFT_MS = 10 * 6e4;
/** Nur für Tests. */
export const schalterNeuPruefen = () => geprueft.clear();
/** Weitere Schalter des gemeinsamen Zeitpunkts (KOPPLUNGS_SCHALTER), die nicht genau den Zeitpunkt des Codes nennen. Ohne Zeitpunkt keine Abfrage. */
async function falscheSchalter(realm: Realm): Promise<string[]> {
  const ab = kopplungsstart(), key = `${realm}|${ab}`; if (ab === null || Date.now() < (geprueft.get(key) ?? 0) + GEPRUEFT_MS) return [];
  const falsch = (await Promise.all(KOPPLUNGS_SCHALTER.map(async (name) => {
    // ein fehlender oder unlesbarer Schalter zählt wie ein falscher
    const { data, error } = await untyped.rpc(name, { _realm: realm }); return !error && zeitpunkt(data) === ab ? [] : [name];
  }))).flat();
  if (!falsch.length) geprueft.set(key, Date.now());
  return falsch;
}
/**
 * Stichtag der Karte aus der Datenbankfunktion `versorgung_since` (der eine Schalter, kein zweiter im Code), in
 * Millisekunden; null = nicht aktiviert. Kann der Schalter nicht gelesen werden, ist das ein Fehler und nie „aus“ oder „an“.
 */
export async function versorgungStichtag(realm: Realm): Promise<number | null> {
  const [{ data, error }, falsch] = await Promise.all([supabaseAdmin.rpc("versorgung_since", { _realm: realm }), falscheSchalter(realm)]);
  if (error) throw new Error(`Versorgung: Schalter nicht lesbar (${error.message})`);
  const t = zeitpunkt(data), ab = kopplungsstart(), jetzt = Date.now();
  if (t === undefined) throw new Error("Versorgung: Schalter liefert keinen Zeitpunkt");
  // Die neuen Regeln beginnen mit der Kopplung und alle zugleich, oder gar nicht. Weicht ein Zeitpunkt ab, bucht der Server ab dem früheren
  // der beiden nichts, statt mit halben Regeln zu rechnen. Davor nur eine Meldung: Code und Migration kommen nacheinander.
  const passt = startPasst(realm, t, jetzt);
  if (!passt || falsch.length) {
    const meldung = `Versorgung: Stichtag der Karte und Zeitpunkt der neuen Regeln (kopplungsstart.ts) passen nicht zusammen${falsch.length ? ` (${falsch.join(", ")})` : ""}`;
    if ((!passt && (t === null || jetzt >= t)) || (ab !== null && jetzt >= ab)) throw new Error(meldung); console.error(meldung, realm);
  }
  return t;
}

/** Lagen ohne Zeilen heißen wie die Antworten von versorgung_book (docs/ft3-3-p1-buchung.md, Abschnitt 4). */
export type Vorbereitung =
  | Readonly<{ status: "aus" | "kein_dorf" | "welt_veraltet" | "quarantaene" | "nichts_faellig"; zeilen: readonly [] }>
  | Readonly<{
      status: "bereit"; zeilen: readonly Versorgungszeile[];
      /** höchster gebuchter Tag, auf dem die Zeilen aufsetzen (null = noch keiner), und der Weltstand der Rechnung */
      nachTag: number | null; weltstand: number;
      /** vollendete Tage, die danach noch nachzuholen sind */
      offen: number;
    }>;
const ohne = (status: Exclude<Vorbereitung["status"], "bereit">): Vorbereitung => ({ status, zeilen: [] });

/**
 * Die nächsten Buchungszeilen des Dorfs, vollständig geprüft. `input` sind die schon gelesenen Eingaben der Steuer
 * (loadEconomyInput), damit beide dieselbe Welt rechnen. `nach` ist der letzte gebuchte Stand und ausdrücklich Pflicht:
 * null heißt „noch nichts gebucht“, nicht „unbekannt“. Als Funktion wird er erst gelesen, wenn die Karte aktiviert ist und
 * nichts anderes die Rechnung verhindert. Erwartbare Lagen sind ein Status, Fehler werden geworfen.
 */
export async function versorgungVorbereiten(a: { id: string; input: EconomyWorld; nach: Versorgungsstand | null | (() => Promise<Versorgungsstand | null>); jetzt?: number; hoechstens?: number }): Promise<Vorbereitung> {
  const { id, input } = a, jetzt = a.jetzt ?? Date.now();
  const dorf = input.seeds.find((s) => s.id === id);
  if (!dorf) return ohne("kein_dorf");
  const karte = realmOf(dorf), stichtag = await versorgungStichtag(karte);
  if (stichtag === null) return ohne("aus");
  const weltstand = worldRevOf(input, id), heute = await loadWorldRev();
  if (weltstand === undefined || heute === undefined) throw new Error("Versorgung: Weltstand fehlt (Migration 0189)");
  if ((heute.find((r) => r.seed_id === id)?.rev ?? 0) !== weltstand) return ohne("welt_veraltet");
  if (await activeQuarantine(id)) return ohne("quarantaene");
  const nach = typeof a.nach === "function" ? await a.nach() : a.nach;
  // ab hier ohne await: eine Karte, ein Stück (time.ts inRealm)
  const rechne = () => inRealm(karte, () => versorgungszeilen({
    dorf, stichtag, jetzt, nach, weltAm: (t) => economyWorldAt(input, t), ...(a.hoechstens === undefined ? {} : { hoechstens: a.hoechstens }),
  }));
  let bau: ReturnType<typeof rechne>;
  try { bau = rechne(); } catch (e) { throw new Versorgungsfehler("zeilen", text(e)); }
  const { zeilen, offen } = bau;
  return zeilen.length ? { status: "bereit", zeilen, nachTag: nach?.tag ?? null, weltstand, offen } : ohne("nichts_faellig");
}

// --------------------------------------------------------------------------------------------- P3: lesen und buchen

/**
 * Letzter gebuchter Stand über die Lesefunktion `versorgungsstand` (0219); die Tabelle selbst darf der Server nicht lesen.
 * null nur, wenn die Datenbank ausdrücklich NULL antwortet (noch kein Tag gebucht). Alles andere, auch eine fehlende
 * Funktion oder eine unvollständige Antwort, ist ein Fehler und nie ein leerer Bestand.
 */
export async function letzterStand(id: string): Promise<Versorgungsstand | null> {
  const { data, error } = await untyped.rpc("versorgungsstand", { _seed: id });
  if (error) throw new Versorgungsfehler("datenbank", `Versorgung: letzter Stand nicht lesbar (${error.message})`);
  if (data === null) return null;
  const { tag, getreide, mehl, kaese } = (data ?? {}) as Versorgungsstand;
  if (![tag, getreide, mehl, kaese].every((x) => Number.isSafeInteger(x) && x >= 0)) throw new Versorgungsfehler("datenbank", "Versorgung: letzter Stand unvollständig");
  return { tag, getreide, mehl, kaese };
}

/**
 * Stand des Grunddorfs (Regelfassung 3, abgeschaltet) nach dem letzten gebuchten Tag, über die Lesefunktion `grunddorfstand`
 * (docs/sql/ft4-grunddorf, keine Migration). Solange der letzte Tag nach früherer Regel gebucht ist, wird nichts gefragt: null.
 * Ein nötiger, aber fehlender oder unvollständiger Stand ist ein Fehler und nie ein neuer Anfang.
 */
export async function grundstand(dorf: { id: string; created_at: string }, stand: Versorgungsstand | null): Promise<Grundstand | null> {
  if (!stand || !grunddorfGilt(tagesende(dorf, stand.tag))) return null;
  const { data, error } = await untyped.rpc("grunddorfstand", { _seed: dorf.id });
  if (error) throw new Versorgungsfehler("datenbank", `Versorgung: Grunddorf nicht lesbar (${error.message})`);
  const g = (data ?? {}) as Grundstand, ganz = (x: unknown) => Number.isSafeInteger(x) && (x as number) >= 0;
  if (![g.tag, g.haushalte, g.bau, g.getreide, g.mehl, g.kaese].every(ganz) || !Array.isArray(g.verlauf) || !g.verlauf.length || !g.verlauf.every((v) => Array.isArray(v) && v.length === 3 && v.every(ganz))) throw new Versorgungsfehler("datenbank", "Versorgung: Grunddorf unvollständig");
  return g;
}

/** Antworten von versorgung_book (docs/ft3-3-p1-buchung.md, Abschnitt 4). */
const ANTWORTEN = ["gebucht", "aus", "besetzt", "ueberholt", "welt_veraltet", "quarantaene", "nichts_faellig", "kein_dorf"] as const;
export type Buchungsantwort = (typeof ANTWORTEN)[number];

/** Der eine Schreibweg. Fehlerhafte Zeilen meldet die Datenbank mit „versorgung: …“; sie bucht dann nichts. */
async function buche(id: string, v: Extract<Vorbereitung, { status: "bereit" }>): Promise<Buchungsantwort> {
  const { data, error } = await untyped.rpc("versorgung_book", { _seed: id, _rows: v.zeilen, _world_rev: v.weltstand, _nach_tag: v.nachTag });
  if (error) throw new Versorgungsfehler(/^versorgung: /.test(error.message ?? "") ? "zeilen" : "datenbank", `Versorgung: Buchung gescheitert (${error.message})`);
  const status = (data as { status?: unknown } | null)?.status;
  if (!ANTWORTEN.includes(status as Buchungsantwort)) throw new Versorgungsfehler("datenbank", "Versorgung: unbekannte Antwort der Buchung");
  return status as Buchungsantwort;
}

/**
 * Vorbereiten und buchen. `ueberholt` (ein anderer Lauf war schneller) liest den Stand einmal neu und rechnet von dort;
 * mehr Versuche gibt es nicht. `besetzt`, `welt_veraltet` und `quarantaene` warten nicht: der nächste Abgleich setzt mit
 * frisch gelesenen Eingaben am letzten gebuchten Tag an, dadurch bleibt keine Lücke.
 */
async function abgleich(id: string, input: EconomyWorld, jetzt: number): Promise<Buchungsantwort> {
  let status: Buchungsantwort = "ueberholt";
  for (let versuch = 0; versuch < 2 && status === "ueberholt"; versuch++) {
    const v = await versorgungVorbereiten({ id, input, nach: () => letzterStand(id), jetzt });
    if (v.status !== "bereit") return v.status;
    status = await buche(id, v);
  }
  return status;
}

/** Länger hält die Versorgung keinen Abgleich auf. Eine schon gesendete Buchung gilt trotzdem ganz oder gar nicht. */
export const ZEITGRENZE_MS = 10_000;

export type Versorgungsausgang = Readonly<{ status: Buchungsantwort }> | Readonly<{ status: "fehler"; art: Fehlerart }>;
/**
 * Die Versorgung im Kassenabgleich: eigener Fehlerbereich, wirft nie. `input` und `jetzt` sind die des Abgleichs. Jeder Fehler
 * steht mit seiner Art im Protokoll des Servers; der nächste Abgleich beginnt neu beim zuletzt gebuchten Tag.
 */
export async function versorgungAbgleich(a: { id: string; input: EconomyWorld; jetzt: number; zeitgrenze?: number }): Promise<Versorgungsausgang> {
  let uhr: ReturnType<typeof setTimeout> | undefined;
  try {
    const grenze = new Promise<never>((_, nein) => { uhr = setTimeout(() => nein(new Versorgungsfehler("zeit", "Versorgung: Zeitgrenze erreicht")), a.zeitgrenze ?? ZEITGRENZE_MS); });
    return { status: await Promise.race([abgleich(a.id, a.input, a.jetzt), grenze]) };
  } catch (e) {
    const art = e instanceof Versorgungsfehler ? e.art : "datenbank";
    console.error("Versorgung nicht gebucht", art, a.id, text(e));
    return { status: "fehler", art };
  } finally { clearTimeout(uhr); }
}
