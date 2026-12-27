/**
 * Stufe 3, Schritte 2 und 3: Zustand, Anfangsbestand, zwölf Stichtagsmonate und Rückschau je Dorf. Gerechnet wird mit den
 * Funktionen des Spiels (Versorgungstag, Rechenkern, Parameter); hier entstehen nur die Reihenfolge der Tage und die Kennzahlen.
 *
 * Prognose (Entscheidung Stephan 22.12.2026): In allen zwölf Monaten startet derselbe Dorfzustand, der des letzten vollendeten
 * Dorftags vor dem Export. Bewohner, Alter, Berufe, Felder und Gebäude bleiben ein Jahr gleich; es gibt weder Käufe noch
 * Zuzug und kein Hochwasser. Mit dem Monat ändern sich nur die E9-Tage und die Jahreszeiten.
 * Kalender: Gerechnet werden wirkliche Kalendertage eines Prüfzeitraums, Schalttage inbegriffen. Der erste Versorgungstag beginnt wie im
 * Spiel (`ersterTag`): Es ist der am Stichtag laufende Dorftag, er hat also bis zu 24 Stunden vor dem Stichtag begonnen.
 * Schonfrist (Stephan 26.12.2026): Ein Dorf, das am Stichtag jünger als 30 Tage ist, beginnt erst an Tag 31, mit dem Monat dieses Tages und
 * dem Dorf, wie es dann ohne weitere Käufe dasteht (Fortschreibung mit dem Spielcode); danach steht es wie alle anderen still.
 * Junge Dörfer (Beschluss Stephan 26.12.2026): Wer beim Export noch in der Schonfrist war, wird an jedem Stichtag mit diesem errechneten Stand
 * gerechnet. Das ist eine PROGNOSE und so gekennzeichnet; die Rechnung mit dem beobachteten Stand des Exports steht daneben und bleibt unverändert.
 * Rückschau: die wirkliche Geschichte, Tag für Tag, mit dem heutigen Spielcode. Das ist kein Beleg, dass damals so gerechnet wurde.
 */
import { townCharacter } from "@/game/character";
import { economyWorldAt } from "@/game/economy-world";
import { inRealm } from "@/game/time";
import { dorftag, leererBestand, pruefeErhaltung, type Eingabe, type Person } from "@/game/versorgung/dorftag";
import { saisonAn } from "@/game/versorgung/eingabe";
import { parameterSatz, pruefSatz, wert, type Parameter } from "@/game/versorgung/parameter";
import { anfangsbestand, anfangsbestandFuer, ersterTag, tageseingabe, tagesanfang, tagesende, versorgungAb, vollendeteTage } from "@/game/versorgung/versorgungstag";
import type { Seed } from "@/game/world";
import { beschlussEsser, beschlussGarben, beschlussMonat } from "./beschluss";
import { TAG, type Welt } from "./einlesen";

export const JAHR = 365;
/** So viele letzte Tage liefern die Gästefolge, die sich in der Prognose wiederholt. */
export const GAESTE_TAGE = 28;
export const RUECKSCHAU_TAGE = [30, 90] as const;

const P = parameterSatz();
const missjahr = (f: number): Parameter => pruefSatz(Object.fromEntries(Object.keys(P).filter((k) => k.startsWith("saison_")).map((k) => [k, wert(P, k as never) * f])) as Parameter);
export const ERTRAEGE = { normal: P, "0,8": missjahr(0.8), "0,5": missjahr(0.5) } as const;
export type Ertrag = keyof typeof ERTRAEGE;

type Basis = Omit<Eingabe, "saison" | "bestand">;
const gast: Person = { rolle: "gast" };
const gaesteListe = (n: number): Person[] => Array.from({ length: n }, () => gast);
export type Reihe = Readonly<{ mangeltage: number; /** 1 = erster gerechneter Tag, 0 = keiner */ ersterMangel: number; laengster: number; ungedeckt: number; bedarf: number; niedrigster: number; vorErnteTage: number; vorErnteUngedeckt: number; nachErnte: number | null; ende: number; endbestand: Eingabe["bestand"] }>;

/** Tage bis zum nächsten 1. Juni (Ernte beginnt); Juni bis September: 0, die Ernte läuft schon. */
const bisErnte = (start: number) => { const d = new Date(start), m = d.getUTCMonth(); return m >= 5 && m <= 8 ? 0 : Math.round((Date.UTC(d.getUTCFullYear() + (m <= 4 ? 0 : 1), 5, 1) - start) / TAG); };
/** Tage bis zum nächsten 1. Dezember: Die erste Ernte (oder ihr Rest) ist eingebracht. Gezählt ab dem Stichtag, denn der laufende erste Dorftag kann im November begonnen haben. Höchstens ein gerechnetes Jahr (über einen Schalttag wären es 366 Tage). */
const nachErnte = (ab: number) => { const y = new Date(ab).getUTCFullYear(), z = Date.UTC(y, 11, 1); return Math.min(JAHR, Math.round(((z > ab ? z : Date.UTC(y + 1, 11, 1)) - ab) / TAG)); };

/** Eine Tageskette. `start` ist der Beginn des ersten Dorftags, `stichtag` der Zeitpunkt der Aktivierung darin; die Jahreszeit gilt zur Tagesmitte. Mengen in Hundertsteln. */
export function reihe(start: number, tage: number, bestand: Eingabe["bestand"], basis: (i: number) => Basis, satz: Parameter = P, stichtag = start): Reihe {
  const H = bisErnte(start), N = nachErnte(stichtag);
  let b = bestand, lauf = 0, laengster = 0, mangeltage = 0, ersterMangel = 0, ungedeckt = 0, bedarf = 0, niedrigster = Infinity, vorErnteTage = 0, vorErnteUngedeckt = 0, ernte: number | null = null;
  for (let i = 0; i < tage; i++) {
    const e: Eingabe = { ...basis(i), saison: saisonAn(start + i * TAG + TAG / 2), bestand: b }, r = dorftag(e, satz);
    pruefeErhaltung(e.bestand, r);
    b = r.bestand; bedarf += r.bedarf; ungedeckt += r.ungedeckt; niedrigster = Math.min(niedrigster, b.getreide);
    if (r.ungedeckt > 0) { mangeltage++; ersterMangel ||= i + 1; laengster = Math.max(laengster, ++lauf); if (i < H) { vorErnteTage++; vorErnteUngedeckt += r.ungedeckt; } } else lauf = 0;
    if (i === N - 1) ernte = b.getreide;
  }
  return { mangeltage, ersterMangel, laengster, ungedeckt, bedarf, niedrigster: tage ? niedrigster : b.getreide, vorErnteTage, vorErnteUngedeckt, nachErnte: ernte, ende: b.getreide, endbestand: b };
}

export type Monatslauf = Readonly<{ stichtag: number; monat: number; start: "erster" | "letzter"; ertrag: Ertrag; gaeste: boolean; e9: number; imFenster: boolean; r: Reihe; /** Mangeltage im zweiten Jahr (nur Normaljahr ohne Gäste) */ jahr2: number | null }>;
/** Verbindlicher Maßstab der Bestandsdörfer: ein Start an jedem einzelnen zulässigen Aktivierungstag, Normaljahr, ohne Gäste. */
export type Tageslauf = Readonly<{ stichtag: number; /** Beginn des ersten Versorgungstags, höchstens 24 Stunden vor dem Stichtag; bei einem Dorf in der Schonfrist deren Ende */ beginn: number; monat: number; tag: number; e9: number; r: Reihe; /** nur bei `prognose`: dieselbe Rechnung mit dem beobachteten Stand des Exports */ beobachtet: { e9: number; r: Reihe } | null }>;
export type Rueckschau = Readonly<{ art: "30 Tage" | "90 Tage" | "ab Gründung"; moeglich: false } | {
  art: "30 Tage" | "90 Tage" | "ab Gründung"; moeglich: true; /** Stichtag wäre für Bestandsdörfer zulässig; bei „ab Gründung“ ohne Bedeutung */ zulaessig: boolean; monat: number; e9: number; vonTag: number; bisTag: number; esserAnfang: number; esserEnde: number;
  /** wirkliche Geschichte bis zum Export, mit und ohne Gäste */ mitGaesten: Reihe; ohneGaeste: Reihe;
  /** dieselben Tage, Dorf auf dem Stand des ersten Tages festgehalten: was am Stichtag vorhersehbar war */ prognose: Reihe;
  /** Fortsetzung bis zum nächsten 1. Juni mit festgehaltenem Dorf (Annahme): wirkliche Geschichte bzw. Prognose */ bisJuni: number; danach: Reihe; prognoseDanach: Reihe;
}>;
export type Dorfergebnis = Readonly<{
  dorf: string; karte: string; bestaetigt: boolean; /** beim Export noch ohne vollendeten Dorftag: gerechnet allein als Prognose, `einwohner` und `esser` sind der errechnete Stand am Ende des ersten Dorftags */ neu: boolean; charakter: string; gegruendet: string; alter: number; spieler: boolean; stand: number;
  /** beim Export noch in der Schonfrist: Monate und Fenster rechnen mit dem errechneten Stand an deren Ende; `esser` hier ist diese Prognose */ prognose: { esser: number } | null;
  /** beobachteter Stand des Exports, auch bei jungen Dörfern */ einwohner: number; esser: number; waisen: number; arbeitskraefte: number; baecker: number; feldkacheln: number; grenze: number; gaesteFolge: number[];
  monate: Monatslauf[]; fenster: Tageslauf[]; rueckschau: Rueckschau[];
}>;

/** Zulässige Aktivierungstage der Bestandsdörfer (Stephan 22. und 24.12.2026): 1. Dezember bis 28./29. Februar und 1. Juni bis 21. September. */
export const imFenster = (monat: number, tag: number) => monat === 12 || monat <= 2 || (monat >= 6 && monat <= 8) || (monat === 9 && tag <= 21);
/** Prüfzeitraum: jeder Kalendertag von `von` bis `bis` (je 00:00 Uhr UTC, beide eingeschlossen); `uhrzeit` ist die Tageszeit des Stichtags (UTC, Millisekunden). */
export type Zeitraum = Readonly<{ von: number; bis: number; uhrzeit: number }>;
/** Ohne Angabe: zwei Jahre ab dem Tag nach dem Export, Stichtag um 00:00 Uhr UTC. Vor dem Export gibt es keinen Dorfzustand, der gelten könnte. */
export function zeitraumFuer(exportiert: number, angabe: Partial<Zeitraum> = {}): Zeitraum {
  const uhrzeit = angabe.uhrzeit ?? 0, von = angabe.von ?? (Math.floor(exportiert / TAG) + 1) * TAG, d = new Date(von), bis = angabe.bis ?? Date.UTC(d.getUTCFullYear() + 2, d.getUTCMonth(), d.getUTCDate()) - TAG;
  if (von % TAG || bis % TAG || !(uhrzeit >= 0 && uhrzeit < TAG)) throw new Error("Prüfzeitraum: von und bis sind ganze Tage, die Uhrzeit liegt in einem Tag");
  if (von + uhrzeit < exportiert) throw new Error("Prüfzeitraum beginnt vor dem Export");
  if (!stichtage({ von, bis, uhrzeit }).length) throw new Error("im Prüfzeitraum liegt kein zulässiger Aktivierungstag");
  return { von, bis, uhrzeit };
}
export type Stichtag = Readonly<{ stichtag: number; monat: number; tag: number }>;
/** Jeder zulässige Aktivierungstag des Prüfzeitraums, aus dem wirklichen Kalender. */
export function stichtage(z: Zeitraum): Stichtag[] {
  const aus: Stichtag[] = [];
  for (let t = z.von; t <= z.bis; t += TAG) { const d = new Date(t), monat = d.getUTCMonth() + 1, tag = d.getUTCDate(); if (imFenster(monat, tag)) aus.push({ stichtag: t + z.uhrzeit, monat, tag }); }
  return aus;
}
/** Enthält der Zeitraum jeden zulässigen Aktivierungstag eines Jahres? Der 29. Februar zählt nur, wo es ihn gibt. */
export const ganzesJahr = (z: Zeitraum) => { const da = new Set(stichtage(z).map((x) => `${x.monat}-${x.tag}`)); da.delete("2-29"); return da.size === 203; };
/** Beginn des ersten Versorgungstags nach der Regel des Spiels. */
export const versorgungsbeginn = (s: Pick<Seed, "created_at">, stichtag: number) => tagesanfang(s, ersterTag(s, stichtag));

function gleich(was: string, spiel: number, beschluss: number) {
  if (spiel !== beschluss) throw new Error(`Unabhängige Nachrechnung weicht ab – ${was}: Spiel ${spiel}, Beschluss ${beschluss}. Auswertung angehalten`);
}

/** Alle Dörfer einer Karte, keines fällt heraus. Ein Dorf ohne vollendeten Dorftag wird als Prognose gerechnet und zusätzlich benannt (Stephan, 27.12.2026). */
export function rechneKarte(w: Welt, bestaetigt: ReadonlySet<string>, zeitraum: Zeitraum, melde: (dorf: string) => void = () => {}): { doerfer: Dorfergebnis[]; ohneTag: string[] } {
  const doerfer: Dorfergebnis[] = [], ohneTag: string[] = [];
  for (const s of w.input.seeds) {
    const dorf = w.name.get(s.id)!, letzter = vollendeteTage(s, w.exportiert);
    if (letzter < 1) ohneTag.push(dorf);
    doerfer.push(inRealm(w.karte, () => rechneDorf(w, s, dorf, Math.max(1, letzter), letzter < 1, bestaetigt.has(dorf), zeitraum))); melde(dorf);
  }
  return { doerfer, ohneTag };
}

function rechneDorf(w: Welt, s: Seed, dorf: string, letzter: number, neu: boolean, bestaetigt: boolean, zeitraum: Zeitraum): Dorfergebnis {
  const g = Date.parse(s.created_at);
  // 1. jeder vollendete Dorftag einmal, aus der Welt seines Tagesendes; Esser und E9 zugleich nach dem Beschluss nachgerechnet
  type Tag = { basis: Basis; ohne: Basis; esser: number; gaeste: number };
  const tage: Tag[] = [];
  let zuletzt: ReturnType<typeof tageseingabe> | null = null;
  const e9 = (stichtag: number) => {
    const tag = ersterTag(s, stichtag), bis = tagesende(s, tag), welt = economyWorldAt(w.input, bis), a = anfangsbestandFuer({ dorf: welt.find((x) => x.id === s.id)!, welt, stichtag });
    const monat = beschlussMonat(g, stichtag);
    gleich(`${dorf}, Esser am Tag ${tag}`, a.esser, beschlussEsser(w.input, welt.find((x) => x.id === s.id)!, welt, bis));
    gleich(`${dorf}, Monat`, a.monat + 1, monat); gleich(`${dorf}, Anfangsbestand`, a.bestand.getreide, beschlussGarben(a.esser, monat) * 100);
    return { tag, monat, bestand: a.bestand };
  };
  for (let tag = 1; tag <= letzter; tag++) {
    const bis = tagesende(s, tag), welt = economyWorldAt(w.input, bis), d = welt.find((x) => x.id === s.id)!;
    zuletzt = tageseingabe({ dorf: d, welt, tag, bestand: leererBestand() });
    const { personen, arbeitskraefte, felder, gebaeude } = zuletzt.eingabe, ohneGaeste = personen.filter((p) => p.rolle !== "gast");
    const basis = { personen, arbeitskraefte, felder, gebaeude };
    if (tag === letzter) gleich(`${dorf}, Esser am Tag ${tag}`, ohneGaeste.length, beschlussEsser(w.input, d, welt, bis));
    tage.push({ basis, ohne: { ...basis, personen: ohneGaeste }, esser: ohneGaeste.length, gaeste: personen.length - ohneGaeste.length });
  }
  const heute = tage.at(-1)!, trocken = (t: Tag): Basis => ({ ...t.ohne, felder: t.ohne.felder.map((f) => ({ ...f, betroffen: 0 })) }), fest = trocken(heute);
  const folge = tage.slice(-GAESTE_TAGE).map((t) => t.gaeste);

  // E9 für den heutigen Stand an einem künftigen Stichtag: Monat des Stichtags, Beginn mit dem laufenden Dorftag
  const nachSchonfrist = () => {
    const tag = ersterTag(s, g), bis = tagesende(s, tag), welt = economyWorldAt(w.input, bis), d = welt.find((x) => x.id === s.id)!, { personen, arbeitskraefte, felder, gebaeude } = tageseingabe({ dorf: d, welt, tag, bestand: leererBestand() }).eingabe;
    const bleibend = personen.filter((p) => p.rolle !== "gast"); gleich(`${dorf}, Esser am Tag ${tag}`, bleibend.length, beschlussEsser(w.input, d, welt, bis));
    return { esser: bleibend.length, fest: { personen: bleibend, arbeitskraefte, gebaeude, felder: felder.map((f) => ({ ...f, betroffen: 0 })) } };
  };
  const beobachtet = { esser: heute.esser, fest }, prognose = letzter < ersterTag(s, g) ? nachSchonfrist() : null;
  const start = (stichtag: number, dann = prognose ?? beobachtet) => {
    const ab = versorgungAb(s, stichtag);
    const monat = new Date(ab).getUTCMonth() + 1, bestand = anfangsbestand(dann.esser, monat - 1), beginn = versorgungsbeginn(s, stichtag);
    gleich(`${dorf}, Monat`, monat, beschlussMonat(g, stichtag)); gleich(`${dorf}, Anfangsbestand Monat ${monat}`, bestand.getreide, beschlussGarben(dann.esser, monat) * 100);
    if (beginn > ab || beginn <= ab - TAG) throw new Error(`${dorf}: Der erste Versorgungstag ist nicht der laufende Dorftag. Auswertung angehalten`);
    return { bestand, beginn, ab, fest: dann.fest };
  };

  // 2. zwölf Stichtagsmonate mit demselben Zustand, jeweils der nächste ab Beginn des Prüfzeitraums; am Monatsersten vollständig, am Monatsletzten nur im Normaljahr
  const monate: Monatslauf[] = [], vonJahr = new Date(zeitraum.von).getUTCFullYear();
  for (let m = 0; m < 12; m++) {
    const jahr = Date.UTC(vonJahr, m, 1) >= zeitraum.von ? vonJahr : vonJahr + 1;
    const lauf = (wann: "erster" | "letzter", ertrag: Ertrag, gaeste: boolean) => {
      const t = wann === "erster" ? Date.UTC(jahr, m, 1) : Date.UTC(jahr, m + 1, 0), stichtag = t + zeitraum.uhrzeit, { bestand, beginn, ab, fest: dorfDann } = start(stichtag);
      const basis = gaeste ? (i: number): Basis => { const n = folge[i % folge.length]!; return n ? { ...dorfDann, personen: [...dorfDann.personen, ...gaesteListe(n)] } : dorfDann; } : () => dorfDann, r = reihe(beginn, JAHR, bestand, basis, ERTRAEGE[ertrag], ab);
      const jahr2 = ertrag === "normal" && !gaeste ? reihe(beginn + JAHR * TAG, JAHR, r.endbestand, basis).mangeltage : null;
      monate.push({ stichtag, monat: m + 1, start: wann, ertrag, gaeste, e9: bestand.getreide, imFenster: imFenster(m + 1, new Date(t).getUTCDate()), r, jahr2 });
    };
    for (const ertrag of ["normal", "0,8", "0,5"] as const) for (const gaeste of [false, true]) lauf("erster", ertrag, gaeste);
    for (const gaeste of [false, true]) lauf("letzter", "normal", gaeste);
  }

  // 3. verbindlicher Maßstab der Bestandsdörfer: jeder zulässige Aktivierungstag des Prüfzeitraums
  const fenster = stichtage(zeitraum).map(({ stichtag, monat, tag }): Tageslauf => { const { bestand, beginn, ab, fest: dorfDann } = start(stichtag); const b = prognose && !neu ? start(stichtag, beobachtet) : null;
    return { stichtag, beginn, monat, tag, e9: bestand.getreide, r: reihe(beginn, JAHR, bestand, () => dorfDann, P, ab), beobachtet: b && { e9: b.bestand.getreide, r: reihe(b.beginn, JAHR, b.bestand, () => b.fest, P, b.ab) } }; });

  // 4. Rückschau
  const juni = (t: number) => { const d = new Date(t), y = d.getUTCFullYear(), z = Date.UTC(y, 5, 1); return z >= t ? z : Date.UTC(y + 1, 5, 1); };
  const rueckschau = neu ? ([...RUECKSCHAU_TAGE.map((n) => `${n} Tage`), "ab Gründung"] as Rueckschau["art"][]).map((art): Rueckschau => ({ art, moeglich: false })) : ([...RUECKSCHAU_TAGE.map((n) => [`${n} Tage`, w.exportiert - n * TAG]), ["ab Gründung", g]] as [("30 Tage" | "90 Tage" | "ab Gründung"), number][]).map(([art, stichtag]): Rueckschau => {
    if (art !== "ab Gründung" && stichtag <= g) return { art, moeglich: false };
    const a = e9(stichtag); if (a.tag > letzter) return { art, moeglich: false };
    const t0 = tagesanfang(s, a.tag), n = letzter - a.tag + 1, ab = (i: number) => tage[a.tag - 1 + i]!, anfang = trocken(ab(0)), ende = tagesende(s, letzter), rest = Math.max(0, Math.round((juni(ende) - ende) / TAG));
    const ohneGaeste = reihe(t0, n, a.bestand, (i) => ab(i).ohne), prognose = reihe(t0, n, a.bestand, () => anfang);
    const sd = new Date(stichtag);
    return { art, moeglich: true, zulaessig: imFenster(sd.getUTCMonth() + 1, sd.getUTCDate()), monat: a.monat, e9: a.bestand.getreide, vonTag: a.tag, bisTag: letzter, esserAnfang: ab(0).esser, esserEnde: heute.esser, mitGaesten: reihe(t0, n, a.bestand, (i) => ab(i).basis), ohneGaeste, prognose,
      bisJuni: rest, danach: reihe(ende, rest, ohneGaeste.endbestand, () => fest), prognoseDanach: reihe(ende, rest, prognose.endbestand, () => anfang) };
  });

  const rollen = zuletzt!.roster.people.length, stellen = heute.basis.gebaeude;
  return { dorf, karte: w.karte, bestaetigt, neu, charakter: townCharacter(s).main, gegruendet: s.created_at.slice(0, 7), alter: Math.floor((w.exportiert - g) / TAG), spieler: s.user_id !== null, stand: neu ? 0 : letzter, prognose: prognose && { esser: prognose.esser },
    einwohner: rollen, esser: heute.esser, waisen: zuletzt!.waisen, arbeitskraefte: heute.basis.arbeitskraefte, baecker: stellen.baecker, feldkacheln: fest.felder.length,
    grenze: dorftag({ ...fest, saison: saisonAn(w.exportiert), bestand: leererBestand() }, P).getreidegrenze, gaesteFolge: folge, monate, fenster, rueckschau };
}
