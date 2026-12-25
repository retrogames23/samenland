/**
 * FT4 E1 (docs/ft4-e1-vorgaben.md, Beschluss E1 vom 15.12.2026): Zuzug nur, wenn das Dorf die neuen Familien ernähren kann.
 * Reine Funktionen: keine Datenbank, keine Uhr, kein Schalter. NICHT verdrahtet: kein Spielpfad trägt Seed.zuzug ein.
 *
 * Je Dorftag wird entschieden, wie viele Haushalte das Dorf an dessen Ende haben darf. Eine Familie zieht zu, wenn alle vier
 * Bedingungen aus E1 gelten:
 *   1. Kurve B: nicht mehr Haushalte, als die Wachstumskurve (P2-B01) zu dieser Wachstumsstunde vorsieht.
 *   2. und 4. Versorgungskapazität und kein Nahrungsengpass: Mit der neuen Familie, dem heutigen Bestand und den heutigen
 *      Feldern, Gebäuden und Berufen bleibt das Dorf im Normaljahr über zwei volle Jahre ohne ungedeckten Bedarf (versorgt).
 *      Das erste Jahr zeigt einen Engpass vor der nächsten Ernte, das zweite ein dauerhaftes Defizit, das der heutige Vorrat
 *      nur verdeckt. Ein definierter Zustand, kein Schwellenwert auf den Tagesbestand.
 *      Dazu zählt die beschlossene Reserve von 20 % auf den Bedarf (E5, winterreserveAnteil): Gäste kommen, Berufe wechseln.
 *   3. Eine freie Wohnung (die feste Reihenfolge des Haushaltsverzeichnisses, households.ts).
 *
 * Takt nach einer Pause: Kurve B ist eine Obergrenze je Wachstumsstunde. Stand der Zuzug Monate still, lägen zwischen Dorf und
 * Kurve Hunderte Haushalte, die sonst an einem Tag kämen. TAKT "kurve" lässt das Dorf von seiner heutigen Größe aus im Tempo
 * der Kurve weiterwachsen, "nachholen" füllt sofort bis zur Kurve auf. Welche Fassung gilt, entscheidet Stephan (offen).
 *
 * Niemand wird verdrängt: Die Zahl sinkt nie, weil Nahrung fehlt. Fehlt sie, zieht nur niemand zu; sobald die Rechnung wieder
 * aufgeht, geht der Zuzug weiter. Nahrung entsteht hier nicht, Mitgift gibt es nicht (E9).
 * W2: Wer am Ende des Tages im Dorf wohnt, isst den ganzen Tag. Die Zulassung gilt deshalb ab dem Tagesende, zu dem auch die
 * Steuer den Tag bemisst; Vergangenes ändert sich nie.
 */
import { belegtePlaetze, townTiles } from "../households";
import { kurveB, kurveBSince } from "../growth-curve";
import { effAge, type Seed } from "../world";
import { dorftag, leererBestand, type Bestand, type Eingabe, type Ergebnis, type Person } from "./dorftag";
import { saisonAn } from "./eingabe";
import { parameterSatz, wert, type Parameter } from "./parameter";
import { inGruendungsfolge, tageseingabe, tagesende, tagesmitte, TAG_MS } from "./versorgungstag";

const P = parameterSatz();
/** Zwei volle Jahre: eines bis hinter die nächste Ernte, eines danach (Bedingungen 2 und 4 oben). */
export const VORSCHAU_TAGE = 730;
export type Takt = "kurve" | "nachholen";
/** Vorgabe bis zur Entscheidung; siehe Kopf. */
export const TAKT: Takt = "kurve";
const RESERVE = wert(P, "winterreserveAnteil"), esserDerReserve: Person = { rolle: "gast" };

export type Zulassung = NonNullable<Seed["zuzug"]>[number];

/** Die Bewohner und trockenen Felder eines Tages: Gäste und Waisen gehen wieder, eine Flut geht vorüber. */
const dauerhaft = (e: Eingabe): Omit<Eingabe, "bestand" | "saison"> => ({
  personen: e.personen.filter((p) => p.rolle === "buerger" || p.rolle === "gesinde"), arbeitskraefte: e.arbeitskraefte,
  felder: e.felder.map((f) => ({ ...f, betroffen: 0 })), gebaeude: e.gebaeude,
});

/** Bleibt das Dorf auf diesem Stand ab dem Tag mit der Mitte `mitte` im Normaljahr `tage` lang ohne ungedeckten Bedarf, Reserve eingerechnet? */
export function versorgt(eingabe: Eingabe, bestand: Bestand, mitte: number, tage = VORSCHAU_TAGE): boolean {
  const dorf = dauerhaft(eingabe);
  // die Reserve isst mit, arbeitet nicht und hebt die Getreidegrenze nicht (Rolle Gast)
  const fest = { ...dorf, personen: [...dorf.personen, ...Array.from({ length: Math.ceil(dorf.personen.length * RESERVE) }, () => esserDerReserve)] };
  let b = bestand;
  for (let i = 0; i < tage; i++) {
    const r = dorftag({ ...fest, saison: saisonAn(mitte + i * TAG_MS), bestand: b }, P);
    if (r.ungedeckt > 0) return false;
    b = r.bestand;
  }
  return true;
}

/** Warum das Dorf an diesem Tag nicht weiter wuchs. */
export type Grenze = "nahrung" | "kurve" | "wohnung";
export type Zuzugstag = Readonly<{
  tag: number;
  /** Haushalte, die das Dorf am Ende des Tages haben darf, und davor */
  haushalte: number; bisher: number;
  /** Obergrenze aus Kurve B und aus Wohnungen samt Tragfähigkeit */
  kurve: number; wohnungen: number;
  grenze: Grenze;
}>;

export type Zuzugseingabe = Readonly<{
  dorf: Seed; welt: Seed[]; tag: number;
  /** Bestand am Anfang des Tages */
  bestand: Bestand;
  /** Haushalte am Ende des Vortags; null am ersten Versorgungstag: Wer da wohnt, wohnt dort (E9 rechnet mit ihnen). */
  bisher: number | null;
  kacheln?: ReturnType<typeof townTiles>;
  takt?: Takt;
}>;

/** Die Zuzugsentscheidung eines Dorftags. Deterministisch; `dorf` und `welt` sind der Stand am Tagesende. */
export function zuzugstag(z: Zuzugseingabe): Zuzugstag {
  const { dorf, tag } = z, welt = inGruendungsfolge(z.welt), bis = tagesende(dorf, tag);
  const kacheln = z.kacheln ?? townTiles(dorf, welt, bis), wohnungen = belegtePlaetze(dorf, welt, bis, kacheln.byKind, Infinity);
  if (wohnungen === null) throw new Error("Zuzug: Das Dorf folgt noch nicht der bedarfsabhängigen Planung");
  // eine verlorene Wohnung (umgebaut, überbaut) wird nicht stillschweigend aufgefüllt: wer neu kommt, wird geprüft
  const bisher = z.bisher === null ? wohnungen : belegtePlaetze(dorf, welt, bis, kacheln.byKind, z.bisher)!;
  const alter = effAge(dorf, welt, bis), aufKurve = (h: number) => Math.ceil(kurveB(h) - 1e-9);
  let kurve = aufKurve(alter);
  // von der heutigen Größe aus so viele Wachstumsstunden weiter, wie dieser Tag gebracht hat; mindestens eine Familie
  if (z.bisher !== null && (z.takt ?? TAKT) === "kurve") kurve = Math.min(kurve, Math.max(bisher + 1, aufKurve(kurveBSince(bisher) + alter - effAge(dorf, welt, bis - TAG_MS))));
  const hoechstens = Math.min(wohnungen, kurve);
  const fertig = (haushalte: number, grenze: Grenze): Zuzugstag => ({ tag, haushalte, bisher, kurve, wohnungen, grenze });
  if (hoechstens <= bisher) return fertig(bisher, wohnungen <= bisher ? "wohnung" : "kurve");
  const geht = (n: number) => versorgt(tageseingabe({ dorf, welt, tag, bestand: leererBestand(), kacheln, haushalte: n }).eingabe, z.bestand, tagesmitte(dorf, tag));
  if (geht(hoechstens)) return fertig(hoechstens, wohnungen <= hoechstens ? "wohnung" : "kurve");
  let ja = bisher, nein = hoechstens;
  while (nein - ja > 1) { const m = Math.floor((ja + nein) / 2); if (geht(m)) ja = m; else nein = m; }
  return fertig(ja, "nahrung");
}

/** Das Dorf mit einer weiteren Zulassung ab dem Ende des Tages; eine unveränderte Zahl braucht keinen Eintrag. */
export function mitZulassung(dorf: Seed, z: Pick<Zuzugstag, "tag" | "haushalte">): Seed {
  const l = dorf.zuzug ?? [];
  return l.at(-1)?.n === z.haushalte ? dorf : { ...dorf, zuzug: [...l, { at: tagesende(dorf, z.tag), n: z.haushalte }] };
}

export type GekoppelterTag = Readonly<{ dorf: Seed; zuzug: Zuzugstag; ergebnis: Ergebnis }>;
/**
 * Ein Dorftag mit Kopplung: erst der Zuzug, dann der Versorgungstag des so bewohnten Dorfs. `dorf` in der Antwort trägt die
 * Zulassung. `ertrag` nur für Prüfläufe (Missjahr); die Vorschau rechnet immer mit dem Normaljahr, das Dorf kennt die Ernte nicht.
 */
export function gekoppelterTag(z: Zuzugseingabe, ertrag: Parameter = P): GekoppelterTag {
  const zuzug = zuzugstag(z), dorf = mitZulassung(z.dorf, zuzug), welt = inGruendungsfolge(z.welt.map((s) => (s === z.dorf ? dorf : s)));
  return { dorf, zuzug, ergebnis: dorftag(tageseingabe({ dorf, welt, tag: z.tag, bestand: z.bestand }).eingabe, ertrag) };
}
