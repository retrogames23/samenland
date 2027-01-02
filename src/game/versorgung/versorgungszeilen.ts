/**
 * FT3-3 P2 (docs/ft3-3-p2-buchungszeilen.md): die Zeilen für `versorgung_tage` (P1, Migration 0215) aus dem Versorgungstag
 * (AP2) und ihre vollständige Prüfung vor einer späteren Buchung. Reine Funktionen: keine Datenbank, keine Uhr, keine
 * Buchung. NICHT verdrahtet: kein Spielpfad ruft dieses Modul auf; der Einbau in den Kassenabgleich ist P3.
 *
 * Gerechnet wird nichts neu: Tage, Anfangsbestand E9 und Tagesgrenzen kommen aus versorgungstag.ts. Ungedeckter Bedarf
 * ist ein Mess- und Buchungswert ohne Spielwirkung.
 */
import type { Seed } from "../world";
import { leererBestand, WAREN, LAGERWAREN, HUNDERTSTEL, type Bestand, type Ware } from "./dorftag";
import { grunddorfGilt } from "./grunddorf-ab";
import { parameterSatz, wert } from "./parameter";
import { anfangsbestandFuer, ANFANG_VERBRAUCHSTAGE, breibedarfJeTag, ersterTag, tagesende, versorgungAb, versorgungskette, vollendeteTage, type Tagesbeleg } from "./versorgungstag";

/**
 * Fassung der Rechenregeln (Spalte `regel`). Steigt mit jeder beschlossenen Änderung, die einen Tag anders rechnet.
 * 1 = FT3-3 ohne Kopplung (nie gebucht); 2 = FT4 E1, mit der ersten gekoppelten Karte (docs/ft4-e1-lab.md).
 */
export const REGEL = 2;
/** 3 = Zuzug nach dem Grunddorf (grunddorf.ts), abgeschaltet: erst ab dem Zeitpunkt in grunddorf-ab.ts, sonst bleibt es bei REGEL. */
export const REGEL_GRUNDDORF = 3;
/** Regelfassung der Zeile, deren Dorftag zu diesem Zeitpunkt endet. */
export const regelAm = (tagesende: number): number => (grunddorfGilt(tagesende) ? REGEL_GRUNDDORF : REGEL);
/** Höchstzahl der Zeilen je Aufruf der Datenbank (0215). */
export const ZEILEN_HOECHSTENS = 32;
/** Versorgungstage je Aufruf, wie die Steuer im Kassenabgleich (treasury.server.ts BATCH); der Rest folgt beim nächsten Mal. */
export const TAGE_JE_AUFRUF = 7;

type Bewegung = Readonly<{ erzeugt: number; aus: number; ein: number; verbraucht: number; verdorben: number }>;
export type Startbeleg = Readonly<{ monat: number; tage: number; jeTag: number }>;
export type Tagbeleg = Readonly<{ bewohner: number; waisen: number; grenze: number; milch: number; waren: Readonly<Record<Ware, Bewegung>>;
  /** nur FT4 E1 (zulassungen.ts): neue Zulassung ab dem Ende dieses Tags; fehlt, wenn sich nichts ändert */
  zuzug?: Readonly<{ haushalte: number; bau: number }>;
  /** nur Regelfassung 3: Bauziel und Rechenvorrat des Grunddorfs am Ende dieses Tags (grunddorf.ts). Kein Vorrat des Dorfs: wird nie gegessen oder verrechnet */
  grund?: Readonly<{ haushalte: number; bau: number; getreide: number; mehl: number; kaese: number }> }>;
type Spalten = Readonly<{ tag: number; bis: string; getreide: number; mehl: number; kaese: number; esser: number; gaeste: number; bedarf: number; ungedeckt: number; regel: number }>;
/** Eine Zeile, wie versorgung_book sie erwartet (Spalten von versorgung_tage ohne seed_id und gebucht_am). */
export type Versorgungszeile = (Spalten & Readonly<{ art: "start"; beleg: Startbeleg }>) | (Spalten & Readonly<{ art: "tag"; beleg: Tagbeleg }>);
/** Der letzte gebuchte Tag eines Dorfs, auf dem die Rechnung aufsetzt (Endbestand in Hundertsteln). */
export type Versorgungsstand = Readonly<{ tag: number; getreide: number; mehl: number; kaese: number }>;

type Dorf = Pick<Seed, "id" | "created_at">;
const zeit = (ms: number) => new Date(ms).toISOString();

/** Buchungszeile eines Versorgungstags. */
export function tageszeile(b: Tagesbeleg): Versorgungszeile {
  const e = b.ergebnis;
  const waren = Object.fromEntries(WAREN.map((w) => [w, { erzeugt: e.erzeugt[w], aus: e.verarbeitetAus[w], ein: e.verarbeitetEin[w], verbraucht: e.verbraucht[w], verdorben: e.verdorben[w] }])) as Record<Ware, Bewegung>;
  return {
    tag: b.tag, art: "tag", bis: zeit(b.bis), getreide: b.ende.getreide, mehl: b.ende.mehl, kaese: b.ende.kaese,
    esser: e.esser, gaeste: e.gaeste, bedarf: e.bedarf, ungedeckt: e.ungedeckt, regel: regelAm(b.bis),
    beleg: { bewohner: b.bewohner, waisen: b.waisen, grenze: e.getreidegrenze, milch: e.milch.verarbeitet, waren },
  };
}

/** Buchungszeile des Anfangsbestands E9 am Tag vor dem ersten Versorgungstag. `monat` steht im Beleg als 1–12. */
export function startzeile(dorf: Dorf, a: ReturnType<typeof anfangsbestandFuer>): Versorgungszeile {
  return {
    tag: a.tag - 1, art: "start", bis: zeit(tagesende(dorf, a.tag - 1)), getreide: a.bestand.getreide, mehl: 0, kaese: 0,
    esser: a.esser, gaeste: 0, bedarf: 0, ungedeckt: 0, regel: regelAm(tagesende(dorf, a.tag - 1)),
    beleg: { monat: a.monat + 1, tage: ANFANG_VERBRAUCHSTAGE[a.monat]!, jeTag: breibedarfJeTag(a.esser) },
  };
}

// ------------------------------------------------------------------------------------------------------- Prüfung

type Roh = Record<string, unknown>;
const objekt = (x: unknown): x is Roh => typeof x === "object" && x !== null && !Array.isArray(x);
/** Länge, wie die Datenbank sie misst (jsonb als Text: ein Leerzeichen nach jedem Doppelpunkt und Komma). */
const jsonbLaenge = (x: unknown) => { const t = JSON.stringify(x); return t.length + (t.match(/[:,]/g)?.length ?? 0); };

/**
 * Eine Zeile gegen ihre Vorgängerin (null = keine): dieselben Prüfungen in derselben Reihenfolge und mit denselben
 * Meldungen wie `versorgung_zeile_fehler` in 0215; der Datenbanktest hält beide gleich. null = in Ordnung.
 */
export function zeilenfehler(z: unknown, vor: unknown): string | null {
  if (!objekt(z)) return "zeile fehlt";
  const b = z["beleg"], v = objekt(vor) ? vor : null;
  const zahl = (o: unknown, feld: string, name: string, bis = Infinity): string | null => {
    const x = objekt(o) ? o[feld] : undefined;
    if (typeof x !== "number" || !Number.isFinite(x)) return `fehlt: ${name}`;
    return x < 0 || !Number.isInteger(x) || x > bis ? `keine ganze Zahl: ${name}` : null;
  };
  const erster = (pruefungen: (() => string | null)[]) => { for (const p of pruefungen) { const f = p(); if (f) return f; } return null; };
  const n = (o: unknown, feld: string) => (o as Record<string, number>)[feld]!;

  const kopf = erster(["tag", "getreide", "mehl", "kaese", "esser", "gaeste", "bedarf", "ungedeckt", "regel"].map((f) => () => zahl(z, f, f, Number.MAX_SAFE_INTEGER)));
  if (kopf) return kopf;
  if (typeof z["bis"] !== "string") return "fehlt: bis";
  if (!objekt(b)) return "fehlt: beleg";
  if (jsonbLaenge(b) > 4000) return "beleg zu groß";

  if (z["art"] === "start") {
    if (v) return "start nicht am Anfang";
    const f = erster(["monat", "tage", "jeTag"].map((x) => () => zahl(b, x, `beleg.${x}`)));
    if (f) return f;
    if (n(b, "monat") < 1 || n(b, "monat") > 12) return "monat";
    if (n(z, "getreide") !== n(b, "tage") * n(b, "jeTag")) return "anfangsbestand";
    return n(z, "mehl") + n(z, "kaese") + n(z, "gaeste") + n(z, "bedarf") + n(z, "ungedeckt") !== 0 ? "start trägt mehr als Getreide" : null;
  }
  if (z["art"] !== "tag") return "art";
  if (!v || n(v, "tag") + 1 !== n(z, "tag")) return "kette";
  if (n(z, "ungedeckt") > n(z, "bedarf")) return "ungedeckt über bedarf";
  const f = erster(["bewohner", "waisen", "grenze", "milch"].map((x) => () => zahl(b, x, `beleg.${x}`)));
  if (f) return f;
  if (n(b, "bewohner") + n(b, "waisen") !== n(z, "esser")) return "esser";
  if (v["art"] === "start" && v["esser"] !== z["esser"]) return "esser des anfangsbestands";
  if (n(z, "getreide") > n(b, "grenze")) return "getreidegrenze";

  const waren = objekt(b["waren"]) ? b["waren"] : {};
  for (const w of WAREN) {
    const x = waren[w], g = erster(["erzeugt", "aus", "ein", "verbraucht", "verdorben"].map((k) => () => zahl(x, k, `${w}.${k}`)));
    if (g) return g;
    const lager = LAGERWAREN.includes(w), anfang = lager ? n(v, w) : 0, ende = lager ? n(z, w) : 0;
    if (anfang + n(x, "erzeugt") + n(x, "aus") - n(x, "ein") - n(x, "verbraucht") - n(x, "verdorben") !== ende) return `erhaltung: ${w}`;
    if (n(x, w === "getreide" || w === "fisch" || w === "wild" ? "aus" : "erzeugt") !== 0) return `herkunft: ${w}`;
  }
  if (n(waren["mehl"], "aus") > 0 && n(waren["getreide"], "ein") === 0) return "herkunft: mehl";
  if (n(waren["brot"], "aus") > 0 && n(waren["mehl"], "ein") === 0) return "herkunft: brot";
  if (n(waren["kaese"], "aus") > 0 && n(b, "milch") === 0) return "herkunft: kaese";
  return null;
}

export type Pruefrahmen = Readonly<{
  /** Kennung und Gründungszeit: daraus folgen alle Tagesgrenzen. */
  dorf: Dorf;
  /** Stichtag der Karte (versorgung_since) und Zeitpunkt der Rechnung, in Millisekunden */
  stichtag: number; jetzt: number;
  /** letzter gebuchter Stand; null = noch keine Zeile gebucht */
  nach: Versorgungsstand | null;
}>;

function pruefeStand(r: Pruefrahmen) {
  if (!Number.isFinite(r.stichtag) || !Number.isFinite(r.jetzt)) throw new Error("Versorgung: Stichtag oder Zeitpunkt ungültig");
  if (!Number.isFinite(Date.parse(r.dorf.created_at))) throw new Error("Versorgung: Gründungszeit ungültig");
  if (!r.nach) return;
  for (const f of ["tag", "getreide", "mehl", "kaese"] as const) if (!Number.isSafeInteger(r.nach[f]) || r.nach[f] < 0) throw new Error(`Versorgung: letzter Stand ungültig (${f})`);
  // Vor dem ersten Versorgungstag ist nie etwas gebucht (der Anfangsbestand nur zusammen mit ihm).
  if (r.nach.tag < ersterTag(r.dorf, r.stichtag)) throw new Error(`Versorgung: gebuchter Tag ${r.nach.tag} liegt vor dem ersten Versorgungstag`);
}

/**
 * Alle Zeilen eines Aufrufs, wie 0215 sie prüft: Anzahl, jede Zeile gegen ihre Vorgängerin, Tag des Anfangsbestands,
 * Tagesende. Dazu, was die Datenbank ausdrücklich nicht prüft: E9-Werte (Monat, Verbrauchstage, Breibedarf), Bedarf
 * nach den Rationen, Regelfassung und dass jeder Tag vollendet ist. Wirft beim ersten Fehler; es bleibt keine Teilmenge.
 */
export function pruefeZeilen(r: Pruefrahmen, zeilen: readonly Versorgungszeile[]): void {
  pruefeStand(r);
  const faul = (z: { tag?: unknown } | undefined, warum: string): never => { throw new Error(`Versorgung: Zeile für Tag ${String(z?.tag)} ungültig (${warum})`); };
  if (!zeilen.length || zeilen.length > ZEILEN_HOECHSTENS) throw new Error(`Versorgung: 1 bis ${ZEILEN_HOECHSTENS} Zeilen je Buchung`);
  if (!r.nach && !zeilen.some((z) => z?.art === "tag")) throw new Error("Versorgung: Anfangsbestand ohne ersten Versorgungstag");
  const erster = ersterTag(r.dorf, r.stichtag), P = parameterSatz();
  let vor: unknown = r.nach ? { ...r.nach, art: "tag" } : null;
  for (const z of zeilen) {
    const f = zeilenfehler(z, vor);
    if (f) faul(z, f);
    if (z.bis !== zeit(tagesende(r.dorf, z.tag))) faul(z, "tagesende");
    if (z.regel !== regelAm(tagesende(r.dorf, z.tag))) faul(z, "regelfassung");
    if (z.art === "start") {
      if (z.tag !== erster - 1) faul(z, "tag des anfangsbestands");
      const monat = new Date(versorgungAb(r.dorf, r.stichtag)).getUTCMonth();
      if (z.beleg.monat !== monat + 1 || z.beleg.tage !== ANFANG_VERBRAUCHSTAGE[monat] || z.beleg.jeTag !== breibedarfJeTag(z.esser)) faul(z, "E9");
    } else {
      if (tagesende(r.dorf, z.tag) > r.jetzt) faul(z, "tag noch nicht vollendet");
      if (z.bedarf !== Math.round((z.esser * wert(P, "mahlzeitenJeEsser") + z.gaeste * wert(P, "mahlzeitenJeGast")) * HUNDERTSTEL)) faul(z, "bedarf");
      const g = z.beleg.grund;
      if ((g !== undefined) !== (z.regel === REGEL_GRUNDDORF) || (g && !(["haushalte", "bau", "getreide", "mehl", "kaese"] as const).every((k) => Number.isSafeInteger(g[k]) && g[k] >= 0))) faul(z, "grunddorf");
    }
    vor = z;
  }
}

// ----------------------------------------------------------------------------------------------------- Zeilenbau

export type Zeilenauftrag = Pruefrahmen & Readonly<{
  /** Die Welt zu einem Tagesende (im Server economyWorldAt über dieselben Eingaben wie die Steuer). */
  weltAm: (tagesende: number) => Seed[];
  /** höchstens so viele Versorgungstage (1 bis 31; der Anfangsbestand kommt dazu) */
  hoechstens?: number;
}>;
export type Zeilenbau = Readonly<{
  /** leer = kein vollendeter, noch nicht gebuchter Tag */
  zeilen: Versorgungszeile[];
  /** vollendete Tage, die nach diesen Zeilen noch nachzuholen sind */
  offen: number;
}>;

/**
 * Die nächsten fälligen Zeilen eines Dorfs, lückenlos im Anschluss an `nach`: ohne gebuchten Stand zuerst der
 * Anfangsbestand E9, dann die Tage in Reihenfolge. Die Zeilen sind geprüft (pruefeZeilen). Bucht nichts.
 */
export function versorgungszeilen(a: Zeilenauftrag): Zeilenbau {
  pruefeStand(a);
  const hoechstens = a.hoechstens ?? TAGE_JE_AUFRUF;
  if (!Number.isInteger(hoechstens) || hoechstens < 1 || hoechstens >= ZEILEN_HOECHSTENS) throw new Error(`Versorgung: 1 bis ${ZEILEN_HOECHSTENS - 1} Tage je Aufruf`);
  const { dorf, nach, stichtag, jetzt, weltAm } = a;
  const vonTag = nach ? nach.tag + 1 : ersterTag(dorf, stichtag), letzter = vollendeteTage(dorf, jetzt);
  if (letzter < vonTag) return { zeilen: [], offen: 0 };
  const bisTag = Math.min(letzter, vonTag + hoechstens - 1), zeilen: Versorgungszeile[] = [];
  let bestand: Bestand;
  if (nach) bestand = { ...leererBestand(), getreide: nach.getreide, mehl: nach.mehl, kaese: nach.kaese };
  else {
    const welt = weltAm(tagesende(dorf, vonTag)), damals = welt.find((s) => s.id === dorf.id);
    if (!damals) throw new Error(`Versorgung: Dorf fehlt in der Welt des Tages ${vonTag}`);
    const e9 = anfangsbestandFuer({ dorf: damals, welt, stichtag });
    zeilen.push(startzeile(dorf, e9));
    bestand = e9.bestand;
  }
  zeilen.push(...versorgungskette({ dorf, weltAm, vonTag, bisTag, bestand }).map(tageszeile));
  pruefeZeilen(a, zeilen);
  return { zeilen, offen: letzter - bisTag };
}
