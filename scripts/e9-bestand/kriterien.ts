/**
 * Stand aller E9-Kriterien aus den Ergebnissen der beiden Läufe. Entscheidet nichts und meldet nie „bestanden“: Die formale Abnahme trifft
 * Stephan. Rechnerisches Bestehen der Neugründungen sagt nichts über bestehende Dörfer und umgekehrt.
 */
import { imFenster } from "./rechnung";
import { QUITTUNGEN_AB } from "./steuerabgleich";

export type Befund = Readonly<{ codestand: string }>;
export type BefundNeu = Befund & Readonly<{ art: "neugruendungen"; jahr: number; uhrzeit: string; regel: string; faelle: number; gruendungstage: number; tageImJahr: number; mitMangel: number; tageMitMangel: string[] }>;
export type BefundBestand = Befund & Readonly<{ art: "bestand"; exportiert: string; karten: { karte: string; fassung: number; doerfer: number }[]; doerfer: number; /** davon noch ohne vollendeten Dorftag: allein als Prognose gerechnet */ ohneTag: number; /** Beginn des aktuellen Abgleichs; davor historische Diagnose */ quittungenAb: string; quittungen: number; abweichend: number; historisch: number; historischAbweichend: number; ausnahmen: number;
  unbestaetigt: number; /** Dörfer, die mit dem errechneten Stand am Ende der Schonfrist gerechnet sind */ prognosen: number; von: string; bis: string; tage: number; ganzesJahr: boolean; mitMangel: number; mitMangelBestaetigt: number; mitMangelBeobachtet: number; tageMitMangel: string[]; tageMitMangelBestaetigt: string[]; tageMitMangelUnbestaetigt: string[]; tageMitMangelBeobachtet: string[]; mangelfrei: (readonly [string, string])[] }>;
/** „mit Einschränkung“: gerechnet, aber zum Teil an nicht aktuell bestätigten Dörfern. Belegt weder Mangelfreiheit noch Mangel. */
export type Zustand = "rechnerisch erfüllt" | "mit Einschränkung" | "nicht erfüllt" | "nicht geprüft" | "Entscheidung offen";
export type Kriterium = Readonly<{ nr: string; was: string; stand: Zustand; befund: string }>;

const datum = (l: readonly string[]) => (l.length > 6 ? `${l.slice(0, 6).join(", ")} und ${l.length - 6} weitere` : l.join(", "));
/** `karten`: öffentliche Karten mit Dörfern, die der Export enthalten muss. `stichtag`: vorgesehener Tag (JJJJ-MM-TT), falls genannt. */
export function kriterien(neu: BefundNeu | null, alt: BefundBestand | null, o: { karten?: readonly string[]; stichtag?: string } = {}): Kriterium[] {
  const k: Kriterium[] = [], dazu = (nr: string, was: string, stand: Zustand, befund: string) => void k.push({ nr, was, stand, befund }), fehlt = "kein Lauf angegeben";
  const MANGEL = "Bestand: kein Mangel durch die Startausstattung am vorgesehenen Stichtag (sonst: an jedem gerechneten Tag)";
  const N1 = "Neugründungen: kein Mangel an jedem Gründungstag eines Jahres (Normaljahr, stehendes Dorf)";
  if (!neu) dazu("N1", N1, "nicht geprüft", fehlt);
  else if (neu.regel !== "spiel") dazu("N1", N1, "nicht geprüft", `Vergleichslauf mit Regel „${neu.regel}“, nicht die Regel des Spiels`);
  else if (neu.mitMangel) dazu("N1", N1, "nicht erfüllt", `${neu.mitMangel} von ${neu.faelle} Fällen, Gründung ${datum(neu.tageMitMangel)}`);
  else dazu("N1", N1, neu.gruendungstage === neu.tageImJahr ? "rechnerisch erfüllt" : "nicht geprüft", `0 von ${neu.faelle} Fällen, ${neu.gruendungstage} von ${neu.tageImJahr} Gründungstagen ${neu.jahr}, ${neu.uhrzeit} UTC`);
  const B = [["B1", "Bestand: vollständiger Export aller öffentlichen Karten mit Dörfern (Fassung 2)"], ["B2", "Bestand: jede Steuerquittung seit dem 18.12.2026 stimmt exakt"], ["B3", "Bestand: jedes Dorf durch eine Quittung seit dem 18.12.2026 bestätigt"],
    ["B4", `${MANGEL}, alle Dörfer gemeinsam`], ["B4a", `${MANGEL}, aktuell bestätigte Dörfer`], ["B4b", `${MANGEL}, nicht aktuell bestätigte Dörfer`], ["B5", "Bestand: frischer Export kurz vor dem Stichtag"]] as const;
  if (!alt) for (const [nr, was] of B) dazu(nr, was, "nicht geprüft", fehlt);
  else {
    const da = alt.karten.map((x) => x.karte), ohne = (o.karten ?? []).filter((x) => !da.includes(x)), alteFassung = alt.karten.filter((x) => x.fassung !== 2).length;
    dazu(...B[0], ohne.length || alteFassung ? "nicht erfüllt" : o.karten ? "rechnerisch erfüllt" : "nicht geprüft", ohne.length ? `es fehlen: ${ohne.join(", ")}` : alteFassung ? `${alteFassung} Exporte ohne Zeilenzahlen` : `${da.length} Karten, ${alt.doerfer} Dörfer${o.karten ? "" : "; Liste der Karten nicht angegeben (--karten)"}`);
    const locker = alt.quittungenAb > new Date(QUITTUNGEN_AB).toISOString().slice(0, 10) || alt.ausnahmen > 0, ja = alt.doerfer - alt.unbestaetigt;
    dazu(...B[1], locker ? "Entscheidung offen" : alt.abweichend ? "nicht erfüllt" : alt.quittungen ? "rechnerisch erfüllt" : "nicht geprüft", `${alt.abweichend} von ${alt.quittungen} weichen ab${locker ? `; gerechnet mit gelockerter Regel (ab ${alt.quittungenAb}, ${alt.ausnahmen} Ausnahmen)` : ""}. Historische Diagnose, zählt nicht: ${alt.historischAbweichend} von ${alt.historisch} älteren`);
    dazu(...B[2], alt.unbestaetigt || alt.ohneTag ? "mit Einschränkung" : "rechnerisch erfüllt", `${ja} von ${alt.doerfer} aktuell bestätigt, ${alt.unbestaetigt} nicht; alle gerechnet${alt.ohneTag ? `, davon ${alt.ohneTag} noch ohne vollendeten Dorftag allein als Prognose` : ""}`);
    const s = o.stichtag, [, m = 0, t = 0] = (s ?? "").split("-").map(Number);
    /** `bestaetigt`: Die Dörfer dieser Zeile sind aktuell bestätigt; sonst ist auch ein Ergebnis ohne Mangel nur eine Rechnung */
    const mangel = (b: readonly [string, string], n: number, tage: readonly string[], zahl: number, bestaetigt: boolean) => {
      const gut: Zustand = bestaetigt ? "rechnerisch erfüllt" : "mit Einschränkung", zusatz = bestaetigt ? "" : "; ohne aktuelle Bestätigung kein Beleg für oder gegen Mangel";
      if (!n) dazu(...b, "nicht geprüft", "keine Dörfer in dieser Gruppe");
      else if (s !== undefined && !imFenster(m, t)) dazu(...b, "nicht erfüllt", `${s} ist kein zulässiger Stichtag (1. Dezember bis 28./29. Februar, 1. Juni bis 21. September)`);
      else if (s !== undefined && (s < alt.von || s > alt.bis)) dazu(...b, "nicht geprüft", `${s} liegt nicht im Prüfzeitraum ${alt.von} bis ${alt.bis}`);
      else if (s !== undefined) dazu(...b, tage.includes(s) ? "nicht erfüllt" : gut, `${n} Dörfer, ${tage.includes(s) ? "gerechneter" : "kein gerechneter"} Mangel bei Stichtag ${s}${zusatz}`);
      else dazu(...b, tage.length ? "nicht erfüllt" : alt.ganzesJahr ? gut : "nicht geprüft", tage.length ? `gerechneter Mangel bei ${zahl} von ${n} Dörfern, Stichtag ${datum(tage)}${zusatz}` : `${n} Dörfer, kein gerechneter Mangel an ${alt.tage} Tagen (${alt.von} bis ${alt.bis})${alt.ganzesJahr ? "" : ", nicht jeder zulässige Tag eines Jahres"}${zusatz}`);
    };
    mangel(B[3], alt.doerfer, alt.tageMitMangel, alt.mitMangel, !alt.unbestaetigt); mangel(B[4], ja, alt.tageMitMangelBestaetigt, alt.mitMangelBestaetigt, true); mangel(B[5], alt.unbestaetigt, alt.tageMitMangelUnbestaetigt, alt.mitMangel - alt.mitMangelBestaetigt, false);
    const abstand = s === undefined ? null : Math.round((Date.parse(s) - Date.parse(alt.exportiert.slice(0, 10))) / 864e5);
    dazu(...B[6], "Entscheidung offen", `Export vom ${alt.exportiert.slice(0, 10)}${abstand === null ? "; Stichtag nicht angegeben (--stichtag)" : `, ${abstand} Tage vor dem Stichtag`}. Wie viele Tage genügen, ist nicht beschlossen.${alt.prognosen ? ` ${alt.prognosen} Dörfer sind als Prognose gerechnet.` : ""}`);
  }
  const staende = [neu, alt].filter((x) => x !== null).map((x) => x.codestand), sauber = staende.length === 2 && new Set(staende).size === 1 && !staende[0]!.includes("lokalen Änderungen");
  dazu("C1", "Beide Läufe mit demselben, festgeschriebenen Codestand", staende.length < 2 ? "nicht geprüft" : sauber ? "rechnerisch erfüllt" : "nicht erfüllt", staende.join(" / ") || fehlt);
  dazu("A1", "Formale Abnahme durch Stephan", "Entscheidung offen", "Das Werkzeug kann sie nicht ersetzen.");
  return k;
}
export const alsMarkdown = (k: readonly Kriterium[]) => `# E9: Stand der Kriterien\n\n**E9 ist nicht abgenommen.** ${k.filter((x) => x.stand === "rechnerisch erfüllt").length} von ${k.length} Punkten rechnerisch erfüllt.\n\n| Nr. | Kriterium | Stand | Befund |\n| --- | --- | --- | --- |\n${k.map((x) => `| ${x.nr} | ${x.was} | ${x.stand} | ${x.befund} |`).join("\n")}\n`;
