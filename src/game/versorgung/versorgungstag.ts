/**
 * FT3-3 AP2 (docs/ft3-3-ap2-versorgungstag.md): ein vollständiger Versorgungstag eines Dorfs als reine Funktion, und
 * die Kette mehrerer Tage. Keine Datenbank, kein Serverzustand, keine Uhr: alles kommt aus den Eingaben (Dorf, Welt zum
 * Tagesende, Tagesnummer, Anfangsbestand). NICHT verdrahtet: kein Spielpfad ruft dieses Modul auf.
 *
 * Verbindlich (Stephan, 21.12.2026):
 *   V0  Der Versorgungstag ist der Dorftag der Steuer: Tag d = [created_at + (d − 1) × 24 h, created_at + d × 24 h).
 *       Dorfzustand (Haushalte, Arbeitskräfte, Gebäude, fertige Stufen) zum Tagesende; Jahreszeit zur Tagesmitte (wie
 *       FT3-2); wer zum Tagesende im Dorf wohnt, zählt für den ganzen Tag (W2).
 *   E9  Einmaliger Anfangsbestand, nur Getreide: Verbrauchstage des Monats × Breibedarf der Esser des ersten Tages.
 *   Arbeitskräfte und besetzte Berufe aus dem Roster (people.ts rosterOf / labourOf), nie angebotene Plätze.
 *   Esser: Bewohner bewohnter Haushalte mit Gesinde; der Schulze nie; abwesende Wanderer-Familien nicht; aufgenommene
 *   Waisen ab dem Aufnahmetag; Begegnungsgäste je Anwesenheitstag eine Mahlzeit. Mangel wird nur festgehalten.
 */
import { rosterOf, labourOf, guestCast, type Roster } from "../people";
import { townTiles } from "../households";
import { guestNow, HISTORY, HISTORY_FROM_H, ENCOUNTER_FROM, GUEST_H, RATSBUCH_SINCE, RATSBUCH_GRACE, type Decision } from "../encounters";
import { orphanStays } from "../orphan";
import { weddingDates, WED_WINDOW_H } from "../weddings";
import { MAP, type Seed } from "../world";
import { dorftag, pruefeErhaltung, esserZahl, HUNDERTSTEL, leererBestand, type Bestand, type Eingabe, type Ergebnis, type Feldart, type Person } from "./dorftag";
import { felderAn, gebaeudeAn, saisonAn } from "./eingabe";
import { parameterSatz, wert } from "./parameter";

/** Ein Dorftag in Millisekunden – immer 24 Stunden, ohne Zeitzone und Sommerzeit (wie die Steuerquittung). */
export const TAG_MS = 86_400_000;
const STUNDE_MS = 3_600_000;
/** Der eine Parametersatz des Spiels (FT3-2-Beschlüsse) – nie ein Prüfsatz mit abweichenden Werten. */
const P = parameterSatz();

const gruendung = (s: Pick<Seed, "created_at">) => Date.parse(s.created_at);
/** Ende des Dorftags d: derselbe Zeitpunkt, zu dem die Steuer den Tag d bemisst (tax_receipts.day, assessed_at). */
export const tagesende = (s: Pick<Seed, "created_at">, tag: number) => gruendung(s) + tag * TAG_MS;
export const tagesanfang = (s: Pick<Seed, "created_at">, tag: number) => gruendung(s) + (tag - 1) * TAG_MS;
/** Mitte des Dorftags: Zeitpunkt der Jahreszeit (FT3-2 rechnete mit dem Mittag des Tages). */
export const tagesmitte = (s: Pick<Seed, "created_at">, tag: number) => gruendung(s) + tag * TAG_MS - TAG_MS / 2;
/** Zahl der zum Zeitpunkt vollendeten Dorftage (wie `days` im Kassenabgleich). */
export const vollendeteTage = (s: Pick<Seed, "created_at">, zeitpunkt: number) => Math.max(0, Math.floor((zeitpunkt - gruendung(s)) / TAG_MS));

function pruefeTag(tag: number) {
  if (!Number.isInteger(tag) || tag < 1) throw new Error(`Versorgung: ungültiger Dorftag ${tag}`);
}

// ------------------------------------------------------------------------------------------------ Waisen und Gäste

/**
 * Aufgenommene Waisen des Tages: jeder Aufenthalt (orphan.ts orphanStays – Pflegefamilie oder Lehre), der das
 * Tagesfenster berührt. Der Aufnahmetag zählt damit voll, ebenso der Tag, an dem der Aufenthalt endet.
 * Rekonstruierbar für jeden vergangenen Tag: die Antwort ist eine gespeicherte Zeile mit ihrem Zeitpunkt.
 */
export function waisenAm(entscheidungen: readonly Decision[], von: number, bis: number): number {
  return orphanStays(entscheidungen.filter((d) => d.at < bis)).filter((o) => o.at < bis && o.until > von).length;
}

export type Gastbesuch = { ereignis: string; personen: number };
/**
 * Begegnungsgäste, die im Tagesfenster [von, bis) im Dorf stehen: je Besuch einmal, mit der Zahl seiner Figuren.
 *
 * Quelle ist encounters.ts guestNow – dieselbe Regel, nach der die Besucher am Brunnen gezeichnet werden: der wartende
 * Besucher einer offenen Begegnung und, nach einer freundlichen Antwort, GUEST_H Stunden danach. Reisende auf den
 * Straßen, Händler am Markttag und andere Figuren kommen darin nicht vor.
 *
 * Keine Momentaufnahme: guestNow ist stückweise konstant und ändert sich nur an bekannten Zeitpunkten – an jeder
 * Antwort, am Beginn und Ende des Antwortfensters einer Hochzeit, an den Grenzen der datierten Nachrichten, an den
 * Altersstufen des Besucherrhythmus, am Ende der Ratsbuch-Übergangsfrist und GUEST_H nach einer Antwort. Geprüft wird an jedem dieser Zeitpunkte im Fenster
 * und eine Millisekunde davor (alle Zeiten sind ganze Millisekunden); das einzige nicht aufgezählte Ereignis, die
 * Ankunft eines Besuchers, ändert nichts mehr bis zum nächsten aufgezählten Zeitpunkt und wird dort gesehen. Zu jedem
 * Prüfzeitpunkt zählen nur die Antworten, die es da schon gab.
 *
 * Ein Besuch ist durch die Antwort bestimmt, die ihn beendet (oder dadurch, dass er am Tagesende noch wartet): der
 * wartende Besucher und sein Bleiben nach der Antwort sind derselbe Besuch. Der Waisenjunge, der an diesem Tag
 * aufgenommen wird oder schon aufgenommen ist, ist kein Gast – er zählt als Waise (waisenAm).
 */
export function gaesteAm(dorf: Seed, von: number, bis: number): Gastbesuch[] {
  const alle = (dorf.decisions ?? []).filter((d) => d.at < bis).sort((x, y) => x.at - y.at);
  const c0 = gruendung(dorf), punkte = new Set<number>([von]);
  const merke = (t: number) => { if (t > von && t < bis) punkte.add(t); if (t - 1 >= von && t - 1 < bis) punkte.add(t - 1); };
  for (const d of alle) { merke(d.at); merke(d.at + GUEST_H * STUNDE_MS); }
  for (const w of weddingDates(dorf, bis)) { merke(w.at); merke(w.at + WED_WINDOW_H * STUNDE_MS); }
  for (const h of HISTORY) { merke(h.from); merke(h.to); }
  for (const stunden of [ENCOUNTER_FROM, HISTORY_FROM_H, 48, 14 * 24]) merke(c0 + stunden * STUNDE_MS);   // Altersstufen: erster Besucher, Nachrichten, encounterGap
  merke(RATSBUCH_SINCE + RATSBUCH_GRACE);
  merke(bis);
  const waise = (t: number) => orphanStays(alle.filter((d) => d.at <= t)).some((o) => o.at <= t && t < o.until);
  const besuche = new Map<string, Gastbesuch>();
  for (const t of [...punkte].sort((a, b) => a - b)) {
    const bisher = alle.filter((d) => d.at <= t);
    const g = guestNow(dorf, bisher, t);
    if (!g) continue;
    const wartet = g.until === Infinity;
    // die Antwort, die diesen Besuch beendet: beim Wartenden die nächste Antwort (ohne Hochzeit), sonst die letzte
    const antwort = wartet ? alle.find((d) => d.event !== "wedding" && d.at > t) : [...bisher].reverse().find((d) => d.event !== "wedding");
    if (g.event === "orphan" && (wartet ? antwort?.event === "orphan" && (antwort.choice === "adopt" || antwort.choice === "apprentice") : waise(t))) continue;
    const key = `${antwort ? antwort.at : "offen"}:${g.event}`;
    if (!besuche.has(key)) besuche.set(key, { ereignis: g.event, personen: guestCast(g.event) });
  }
  return [...besuche.values()];
}

// ------------------------------------------------------------------------------------------------------ der Tag

export type TagesEingabe = Readonly<{
  /** Das Dorf, wie es zum Tagesende stand (aus `welt`). */
  dorf: Seed;
  /** Die Welt zum Tagesende (im Server economyWorldAt(input, tagesende)); enthält `dorf`. Reihenfolge beliebig (inGruendungsfolge). */
  welt: Seed[];
  /** Dorftag d ≥ 1, dieselbe Nummer wie tax_receipts.day. */
  tag: number;
  /** Bestand am Tagesanfang in Hundertsteln (Endbestand des Vortags oder der Anfangsbestand). */
  bestand: Bestand;
  /** Schon berechnete Kacheln des Dorfs für genau diese Welt und dieses Tagesende (z. B. aus der Steuer). */
  kacheln?: ReturnType<typeof townTiles>;
}>;

export type Tagesbeleg = Readonly<{
  tag: number;
  /** Tagesfenster [von, bis) und Zeitpunkt der Jahreszeit, in Millisekunden */
  von: number; bis: number; mitte: number;
  anfang: Bestand; ende: Bestand;
  /** Bewohner bewohnter Haushalte (mit Gesinde), aufgenommene Waisen, Gäste (Personen) */
  bewohner: number; gesinde: number; waisen: number; gaeste: number; besuche: readonly Gastbesuch[];
  arbeitskraefte: number;
  stellen: Readonly<{ fischer: number; jaeger: number; muehle: number; baecker: number; kaeser: number }>;
  feldkacheln: number; betroffeneFeldkacheln: number;
  /** das vollständige Ergebnis des Rechenkerns (Flüsse je Ware, Arbeit, Bedarf, ungedeckter Bedarf, Getreidegrenze) */
  ergebnis: Ergebnis;
}>;

const FELDARTEN = [["field", "acker"], ["garden", "garten"], ["pasture", "weide"]] as const satisfies readonly (readonly [string, Feldart])[];

/** Gründungszeit (Datenbank: Mikrosekunden), dann Kennung – die Reihenfolge, in der Server und Browser die Dörfer lesen („chrono“). */
const mikro = (s: Seed) => (/\.(\d+)/.exec(s.created_at)?.[1] ?? "").padEnd(6, "0");
const frueher = (a: Seed, b: Seed) => gruendung(a) - gruendung(b) || (mikro(a) < mikro(b) ? -1 : mikro(a) > mikro(b) ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
/**
 * Die Welt in der Reihenfolge der Steuer. Sie ist eine Eingabe der Ableitung: Kreuzen sich Straßen, gehört die Kachel dem
 * Dorf, das zuerst in der Liste steht, und damit hängen Bauplätze, Bewohner und Felder an ihr. Eine schon richtig
 * geordnete Liste bleibt dieselbe (die Zwischenspeicher der Welt hängen an ihr).
 */
export const inGruendungsfolge = (welt: Seed[]): Seed[] => (welt.every((s, i) => !i || frueher(welt[i - 1]!, s) <= 0) ? welt : [...welt].sort(frueher));

/** Eingabe des Rechenkerns für den Tag – jede Größe aus ihrer bestehenden Quelle, nichts geschätzt. */
export function tageseingabe(e: TagesEingabe): { eingabe: Eingabe; roster: Roster; waisen: number; besuche: Gastbesuch[]; von: number; bis: number; mitte: number } {
  pruefeTag(e.tag);
  const { dorf, tag } = e, welt = inGruendungsfolge(e.welt);
  if (!welt.includes(dorf)) throw new Error("Versorgung: das Dorf gehört nicht zur übergebenen Welt");
  if (e.kacheln && welt !== e.welt) throw new Error("Versorgung: fertige Kacheln gelten nur für eine Welt in Gründungsfolge");
  const von = tagesanfang(dorf, tag), bis = tagesende(dorf, tag), mitte = tagesmitte(dorf, tag);
  const roster = rosterOf(dorf, welt, bis, e.kacheln ?? townTiles(dorf, welt, bis));
  const arbeit = labourOf(roster);
  const waisen = waisenAm(dorf.decisions ?? [], von, bis), besuche = gaesteAm(dorf, von, bis);
  const personen: Person[] = roster.people.map((p) => ({ rolle: p.role === "lodger" ? "gesinde" as const : "buerger" as const }));
  for (let i = 0; i < waisen; i++) personen.push({ rolle: "waise" });
  for (const b of besuche) for (let i = 0; i < b.personen; i++) personen.push({ rolle: "gast" });
  const kacheln = FELDARTEN.flatMap(([kind, art]) => (roster.byKind.get(kind) ?? []).map(([x, y]) => ({ kachel: y * MAP + x, art })));
  const eingabe: Eingabe = {
    saison: saisonAn(mitte),
    personen,
    arbeitskraefte: arbeit.workers,
    felder: felderAn(dorf, kacheln, von, bis, P),
    gebaeude: gebaeudeAn(dorf, bis, { fischer: arbeit.fisher, jaeger: arbeit.hunter, muehle: arbeit.miller, baecker: arbeit.baker, kaeser: arbeit.cheesemaker }),
    bestand: e.bestand,
  };
  return { eingabe, roster, waisen, besuche, von, bis, mitte };
}

/** Ein Versorgungstag: Eingabe bauen, Rechenkern rechnen, Erhaltung prüfen, Beleg liefern. Bucht und speichert nichts. */
export function versorgungstag(e: TagesEingabe): Tagesbeleg {
  const { eingabe, roster, waisen, besuche, von, bis, mitte } = tageseingabe(e);
  const ergebnis = dorftag(eingabe, P);
  pruefeErhaltung(eingabe.bestand, ergebnis);
  return {
    tag: e.tag, von, bis, mitte, anfang: { ...eingabe.bestand }, ende: ergebnis.bestand,
    bewohner: roster.people.length, gesinde: roster.people.filter((p) => p.role === "lodger").length, waisen,
    gaeste: ergebnis.gaeste, besuche, arbeitskraefte: eingabe.arbeitskraefte,
    stellen: { fischer: eingabe.gebaeude.fischer, jaeger: eingabe.gebaeude.jaeger, muehle: eingabe.gebaeude.muehle, baecker: eingabe.gebaeude.baecker, kaeser: eingabe.gebaeude.kaeser },
    feldkacheln: eingabe.felder.length, betroffeneFeldkacheln: eingabe.felder.filter((f) => f.betroffen > 0).length,
    ergebnis,
  };
}

// ---------------------------------------------------------------------------------------------------- die Kette

export type KettenEingabe = Readonly<{
  /** Kennung und Gründungszeit des Dorfs (aus ihr folgen alle Tagesgrenzen). */
  dorf: Pick<Seed, "id" | "created_at">;
  /** Die Welt zu einem Tagesende – rein und für denselben Zeitpunkt immer dieselbe (im Server economyWorldAt). */
  weltAm: (tagesende: number) => Seed[];
  /** erster und letzter zu rechnender Dorftag (einschließlich) */
  vonTag: number; bisTag: number;
  /** Bestand am Anfang von `vonTag` */
  bestand: Bestand;
}>;

/**
 * Mehrere Versorgungstage in strenger Reihenfolge: der Endbestand von Tag d ist der Anfangsbestand von Tag d + 1.
 * Rechnet nur; nichts wird gebucht, kein früherer Tag neu gerechnet.
 */
export function versorgungskette(k: KettenEingabe): Tagesbeleg[] {
  pruefeTag(k.vonTag); pruefeTag(k.bisTag);
  if (k.bisTag < k.vonTag) throw new Error("Versorgung: die Kette läuft rückwärts");
  const belege: Tagesbeleg[] = [];
  let bestand = k.bestand;
  for (let tag = k.vonTag; tag <= k.bisTag; tag++) {
    const welt = k.weltAm(tagesende(k.dorf, tag)), dorf = welt.find((s) => s.id === k.dorf.id);
    if (!dorf) throw new Error(`Versorgung: Dorf ${k.dorf.id} fehlt in der Welt des Tages ${tag}`);
    if (dorf.created_at !== k.dorf.created_at) throw new Error("Versorgung: Gründungszeit des Dorfs weicht von der Kette ab");
    const beleg = versorgungstag({ dorf, welt, tag, bestand });
    belege.push(beleg);
    bestand = beleg.ende;
  }
  return belege;
}

// ------------------------------------------------------------------------------------------- Anfangsbestand (E9)

/** E9: Verbrauchstage je Monat (Januar … Dezember), FT3-2 Abschnitt 4.6; die 20 % Reserve sind darin enthalten. November 67 statt 66: Vorschlag vom 29.12.2026, docs/ft4-e1-schonfrist.md. */
export const ANFANG_VERBRAUCHSTAGE: readonly number[] = [88, 61, 35, 23, 11, 0, 0, 0, 0, 17, 67, 112];

/** Getreide in Hundertsteln, das `esser` Esser an einem Tag als Brei brauchen (Mahlzeiten je Esser ÷ Nährwert des Breis). */
export const breibedarfJeTag = (esser: number) => Math.round(esser * wert(P, "mahlzeitenJeEsser") / wert(P, "naehrwertBrei") * HUNDERTSTEL);

/**
 * E9: der einmalige Anfangsbestand – nur Getreide, Verbrauchstage des Monats × Breibedarf der Esser eines Tages.
 * Kein weiterer Aufschlag. `monat` 0 = Januar … 11 = Dezember.
 */
export function anfangsbestand(esser: number, monat: number): Bestand {
  if (!Number.isInteger(esser) || esser < 0) throw new Error(`Versorgung: ungültige Esserzahl ${esser}`);
  const tage = ANFANG_VERBRAUCHSTAGE[monat];
  if (tage === undefined || !Number.isInteger(monat)) throw new Error(`Versorgung: ungültiger Monat ${monat}`);
  return { ...leererBestand(), getreide: tage * breibedarfJeTag(esser) };
}

/**
 * Schonfrist (Entscheidung Stephan 26.12.2026, geändert am 29.12.2026, docs/ft4-e1-schonfrist.md): Die Versorgung eines Dorfs beginnt frühestens
 * nach 45 vollen Dorftagen. Endet die Frist nach dem 15. September oder nach dem 10. Oktober, läuft sie bis zum nächsten Monatsersten (UTC): Die
 * E9-Tabelle springt dort, und wer kurz davor beginnt, ginge mit zu wenig Getreide in den Winter. Bis zum Ende wächst das Dorf wie ohne Versorgung;
 * dann bekommt es einmalig den Anfangsbestand E9. Spiegel: versorgung_book (Migrationen 0225 und 0228).
 */
export const SCHONFRIST_TAGE = 45;
/** Endet die Frist nach diesem Tag des Monats (UTC; 8 = September, 9 = Oktober), läuft sie bis zum nächsten Monatsersten. */
export const SCHONFRIST_GRENZTAG: Readonly<Record<number, number>> = { 8: 15, 9: 10 };
/** Nur für Tests der Buchung und Fortschreibung an jungen Dörfern (schonfrist.testkit.ts). Die Produktion ändert hier nichts. */
export const schonfristCfg = { tage: SCHONFRIST_TAGE };
/** Ende der Schonfrist (Zeitpunkt). */
export function schonfristEnde(dorf: Pick<Seed, "created_at">): number {
  const ende = gruendung(dorf) + schonfristCfg.tage * TAG_MS, d = new Date(ende), monat = d.getUTCMonth(), grenze = SCHONFRIST_GRENZTAG[monat];
  return schonfristCfg.tage && grenze !== undefined && d.getUTCDate() > grenze ? Date.UTC(d.getUTCFullYear(), monat + 1, 1) : ende;
}
/** Ab wann ein Dorf versorgt wird: der Stichtag der Karte, für ein jüngeres Dorf das Ende seiner Schonfrist. */
export const versorgungAb = (dorf: Pick<Seed, "created_at">, stichtag: number) => Math.max(stichtag, schonfristEnde(dorf));
/** Erster Versorgungstag: der Dorftag, der dann läuft – frühestens Tag 46. */
export const ersterTag = (dorf: Pick<Seed, "created_at">, stichtag: number) => vollendeteTage(dorf, versorgungAb(dorf, stichtag)) + 1;

/**
 * E9 für ein Dorf: der Monat, in dem seine Versorgung beginnt (versorgungAb: Stichtag oder Ende der Schonfrist;
 * Kalendermonat in UTC, wie die Jahreszeiten in season.ts); die Esser sind die des ersten Versorgungstags
 * (Bewohner und aufgenommene Waisen, ohne Gäste). `welt` ist die Welt zum Ende dieses ersten Tages.
 */
export function anfangsbestandFuer(a: { dorf: Seed; welt: Seed[]; stichtag: number; kacheln?: ReturnType<typeof townTiles> }): { tag: number; monat: number; esser: number; bestand: Bestand } {
  const tag = ersterTag(a.dorf, a.stichtag);
  const monat = new Date(versorgungAb(a.dorf, a.stichtag)).getUTCMonth();
  const { eingabe } = tageseingabe({ dorf: a.dorf, welt: a.welt, tag, bestand: leererBestand(), ...(a.kacheln ? { kacheln: a.kacheln } : {}) });
  const esser = esserZahl(eingabe.personen).esser;
  return { tag, monat, esser, bestand: anfangsbestand(esser, monat) };
}
