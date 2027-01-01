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
 *   3. Eine Wohnung: Der Dorfplan baut für die zugelassenen Haushalte und nur für sie (Seed.zuzug.bau, households.ts bauziel);
 *      gibt das Bauland keine her, kommt niemand. Geprüft wird das Dorf, wie es mit diesen Häusern dastünde. Gebautes bleibt.
 * Dazu an jedem Tag die wirkliche Rechnung: Bleibt sie mit den Neuen ungedeckt, kommt an diesem Tag niemand (tagMitZuzug).
 *
 * Takt nach einer Pause (Entscheidung Stephan 25.12.2026): Das Dorf wächst von seiner heutigen Haushaltszahl aus im Tempo von
 * Kurve B weiter. Was in der Pause ausblieb, wird nicht nachgeholt.
 *
 * Niemand wird verdrängt: Die Zahl sinkt nie, weil Nahrung fehlt. Fehlt sie, zieht nur niemand zu; sobald die Rechnung wieder
 * aufgeht, geht der Zuzug weiter. Nahrung entsteht hier nicht, Mitgift gibt es nicht (E9).
 * W2: Wer am Ende des Tages im Dorf wohnt, isst den ganzen Tag. Die Zulassung gilt deshalb ab dem Tagesende, zu dem auch die
 * Steuer den Tag bemisst; Vergangenes ändert sich nie.
 */
import { belegtePlaetze, foodCapacity, townTiles } from "../households";
import { kurveB, kurveBSince } from "../growth-curve";
import { effAge, planGebaut, radiusOf, teileWachstum, type Seed } from "../world";
import { dorftag, leererBestand, type Bestand, type Eingabe, type Ergebnis, type Person } from "./dorftag";
import { saisonAn } from "./eingabe";
import { parameterSatz, wert, type Parameter } from "./parameter";
import { inGruendungsfolge, tageseingabe, tagesende, tagesmitte, TAG_MS } from "./versorgungstag";

const P = parameterSatz();
/** Zwei volle Jahre: eines bis hinter die nächste Ernte, eines danach (Bedingungen 2 und 4 oben). */
export const VORSCHAU_TAGE = 730;
const RESERVE = wert(P, "winterreserveAnteil"), esserDerReserve: Person = { rolle: "gast" };

export type Zulassung = NonNullable<Seed["zuzug"]>[number];

/** Die Bewohner und trockenen Felder eines Tages: Gäste und Waisen gehen wieder, eine Flut geht vorüber. */
export const dauerhaft = (e: Eingabe): Omit<Eingabe, "bestand" | "saison"> => ({
  personen: e.personen.filter((p) => p.rolle === "buerger" || p.rolle === "gesinde"), arbeitskraefte: e.arbeitskraefte,
  felder: e.felder.map((f) => ({ ...f, betroffen: 0 })), gebaeude: e.gebaeude,
});

/** Bleibt das Dorf auf diesem Stand ab dem Tag mit der Mitte `mitte` im Normaljahr `tage` lang ohne ungedeckten Bedarf, Reserve eingerechnet? */
export function versorgt(eingabe: Eingabe, bestand: Bestand, mitte: number, tage = VORSCHAU_TAGE, reserve = RESERVE): boolean {
  const dorf = dauerhaft(eingabe);
  // die Reserve isst mit, arbeitet nicht und hebt die Getreidegrenze nicht (Rolle Gast)
  const fest = { ...dorf, personen: [...dorf.personen, ...Array.from({ length: Math.ceil(dorf.personen.length * reserve) }, () => esserDerReserve)] };
  let b = bestand;
  for (let i = 0; i < tage; i++) {
    const r = dorftag({ ...fest, saison: saisonAn(mitte + i * TAG_MS), bestand: b }, P);
    if (r.ungedeckt > 0) return false;
    b = r.bestand;
  }
  return true;
}

/** Warum das Dorf an diesem Tag nicht weiter wuchs; „mangel“: der wirkliche Tag blieb ungedeckt (tagMitZuzug). */
export type Grenze = "nahrung" | "kurve" | "wohnung" | "mangel";
export type Zuzugstag = Readonly<{
  tag: number;
  /** Haushalte, die das Dorf am Ende des Tages haben darf, und davor */
  haushalte: number; bisher: number;
  /** Wohnungen, für die der Dorfplan baut (Seed.zuzug.bau); sinkt nie */
  bau: number;
  /** Obergrenze des Tages aus Kurve B und Tragfähigkeit */
  kurve: number;
  grenze: Grenze;
}>;

export type Zuzugseingabe = Readonly<{
  dorf: Seed; welt: Seed[]; tag: number;
  /** Bestand am Anfang des Tages */
  bestand: Bestand;
  /** Haushalte am Ende des Vortags; null am ersten Versorgungstag: Wer da wohnt, wohnt dort (E9 rechnet mit ihnen). */
  bisher: number | null;
  /** Reserve der Vorschau; fehlt sie, gilt winterreserveAnteil (20 %). Nur das Grunddorf rechnet strenger (grunddorf.ts). */
  reserve?: number;
  /**
   * Nur Regelfassung 3: jede Zahl einzeln prüfen, von oben nach unten, und den Tag selbst dazu (`tagGedeckt`). Ohne dieses Feld halbiert die
   * Suche den Bereich wie bisher (Regelfassung 2, `lab`). Das kann eine zulässige Zahl überspringen: Reicht die Nahrung für 150 Haushalte
   * nicht, kann sie für 151 reichen, weil die nächste Familie den fehlenden Bauern mitbringt.
   */
  tagGedeckt?: (haushalte: number, bau: number) => boolean;
}>;

/** Das Dorf mit einer weiteren Zulassung ab dem Ende des Tages; unveränderte Zahlen brauchen keinen Eintrag. */
export function mitZulassung(dorf: Seed, z: Pick<Zuzugstag, "tag" | "haushalte" | "bau">): Seed {
  const l = dorf.zuzug ?? [], z0 = l.at(-1);
  return z0?.n === z.haushalte && z0.bau === z.bau ? dorf : { ...dorf, zuzug: [...l, { at: tagesende(dorf, z.tag), n: z.haushalte, bau: z.bau }] };
}

/**
 * Wohnungen und Bauziel eines Dorfs am Ende des Tages: wie viele Plätze bei einem Bauziel belegbar sind (mitBau) und das
 * kleinste Bauziel ab `bau`, bei dem `n` Wohnungen stehen, höchstens `plan` (bauFuer). Haushalte und Bauziel sind nicht dieselbe
 * Zahl: Gründungshäuser zählt der Plan nicht mit, und ein Haus kann mehrere Wohnungen haben.
 */
export function wohnungssuche(a: { dorf: Seed; welt: Seed[]; tag: number; bisher: number; bau: number; plan: number }) {
  const { dorf, welt, tag, bisher, bau, plan } = a, bis = tagesende(dorf, tag);
  // Probe: das Dorf, wie es mit `n` Haushalten und dem Bauziel `b` dastünde – der Plan baut die fehlenden Häuser am selben Tag
  const probe = (n: number, b: number) => { const d = mitZulassung(dorf, { tag, haushalte: n, bau: b }); return { d, w: teileWachstum(welt.map((s) => (s === dorf ? d : s)), welt) }; };
  const wohnungen = new Map<number, number>(), mitBau = (b: number) => {
    let n = wohnungen.get(b); if (n === undefined) { const { d, w } = probe(bisher, b); wohnungen.set(b, n = belegtePlaetze(d, w, bis, townTiles(d, w, bis).byKind, Infinity)!); } return n;
  };
  const merke = (b: number, n: number) => void wohnungen.set(b, n);
  const bauFuer = (n: number) => {
    const frei = mitBau(bau); if (n <= frei) return bau;
    let zuWenig = bau, genug = Math.min(plan, bau + n - frei); if (mitBau(genug) < n) { zuWenig = genug; genug = plan; }
    while (genug - zuWenig > 1) { const m = Math.floor((zuWenig + genug) / 2); if (mitBau(m) < n) zuWenig = m; else genug = m; }
    return genug;
  };
  return { probe, mitBau, merke, bauFuer };
}

const aufKurve = (h: number) => Math.ceil(kurveB(h) - 1e-9);
/** Obergrenze des Tages ohne Nahrung und Wohnung: Kurve B, der Takt von `bisher` aus (null: erster Tag, niemand zieht zu) und die Tragfähigkeit; dazu der Bedarf des Plans. */
export function tagesgrenze(dorf: Seed, welt: Seed[], tag: number, byKind: ReturnType<typeof townTiles>["byKind"], bisher: number, erster: boolean): { kurve: number; bedarf: number } {
  const bis = tagesende(dorf, tag), alter = effAge(dorf, welt, bis);
  // von der heutigen Größe aus so viele Wachstumsstunden weiter, wie dieser Tag gebracht hat; mindestens eine Familie
  const takt = erster ? bisher : Math.max(bisher + 1, aufKurve(kurveBSince(bisher) + alter - effAge(dorf, welt, bis - TAG_MS)));
  const tragf = foodCapacity(dorf, byKind, bis, radiusOf(alter));
  return { kurve: Math.min(aufKurve(alter), takt, tragf), bedarf: Math.floor(Math.min(aufKurve(alter), tragf)) };
}

/** Die Zuzugsentscheidung eines Dorftags. Deterministisch; `dorf` und `welt` sind der Stand am Tagesende. */
export function zuzugstag(z: Zuzugseingabe): Zuzugstag {
  const { dorf, tag } = z, welt = inGruendungsfolge(z.welt), bis = tagesende(dorf, tag), byKind = townTiles(dorf, welt, bis).byKind;
  const bisher = belegtePlaetze(dorf, welt, bis, byKind, z.bisher ?? Infinity);
  if (bisher === null) throw new Error("Zuzug: Das Dorf folgt noch nicht der bedarfsabhängigen Planung");
  // Was am ersten Versorgungstag gebaut ist, bleibt: Das Bauziel beginnt beim gebauten Stand und sinkt nie.
  const bau = dorf.zuzug?.at(-1)?.bau ?? planGebaut(dorf, welt, bis), frei = belegtePlaetze(dorf, welt, bis, byKind, Infinity)!;
  const { kurve, bedarf } = tagesgrenze(dorf, welt, tag, byKind, bisher, z.bisher === null);
  // höchstens der Bedarf des Plans ohne Kopplung
  const plan = Math.max(bau, bedarf), { probe, mitBau, merke, bauFuer } = wohnungssuche({ dorf, welt, tag, bisher, bau, plan });
  merke(bau, frei);
  const fertig = (haushalte: number, grenze: Grenze): Zuzugstag => ({ tag, haushalte, bisher, bau: bauFuer(haushalte), kurve, grenze });
  const wohnt = (n: number) => Math.min(n, mitBau(bauFuer(n)));
  const geht = (n: number) => { const { d, w } = probe(n, bauFuer(n)); return versorgt(tageseingabe({ dorf: d, welt: w, tag, bestand: leererBestand() }).eingabe, z.bestand, tagesmitte(dorf, tag), VORSCHAU_TAGE, z.reserve); };
  if (kurve <= bisher) return fertig(bisher, "kurve");
  const hoechstens = wohnt(kurve), voll: Grenze = hoechstens < kurve ? "wohnung" : "kurve";
  if (hoechstens <= bisher) return fertig(bisher, "wohnung");
  if (z.tagGedeckt) {
    let mangel = false;
    for (let m = hoechstens; m > bisher; m--) if (geht(m)) { if (z.tagGedeckt(m, bauFuer(m))) return fertig(m, m === hoechstens ? voll : mangel ? "mangel" : "nahrung"); mangel = true; }
    return fertig(bisher, mangel ? "mangel" : "nahrung");
  }
  if (geht(hoechstens)) return fertig(hoechstens, voll);
  let ja = bisher, nein = hoechstens;
  while (nein - ja > 1) { const m = Math.floor((ja + nein) / 2); if (geht(m)) ja = m; else nein = m; }
  return fertig(ja, "nahrung");
}

/**
 * Kein Zuzug an einem Mangeltag (E1/E6, Klarstellung Stephan 25.12.2026). Die Vorschau in zuzugstag nimmt normale Ernten an und
 * kennt weder Gäste noch Hochwasser; der wirkliche Tag kann schlechter ausfallen. Bleibt in SEINER Rechnung, die Neuen
 * mitgezählt, eine Mahlzeit ungedeckt, kommt an diesem Tag niemand, und der Tag wird mit den bisherigen Haushalten gerechnet.
 * Am nächsten Tag wird neu entschieden, vom heutigen Stand aus im Takt der Kurve B: Versäumtes wird nicht nachgeholt.
 * `rechne` ist die Tagesrechnung des Aufrufers (Buchung oder Simulation); beide gehen durch diese Funktion.
 */
export function tagMitZuzug<T>(z: Zuzugseingabe, rechne: (dorf: Seed, welt: Seed[]) => T, ungedeckt: (t: T) => number): { dorf: Seed; welt: Seed[]; zuzug: Zuzugstag; tag: T } {
  const mit = (zuzug: Zuzugstag) => {
    const dorf = mitZulassung(z.dorf, zuzug), welt = dorf === z.dorf ? z.welt : teileWachstum(z.welt.map((s) => (s === z.dorf ? dorf : s)), z.welt);
    return { dorf, welt, zuzug, tag: rechne(dorf, welt) };
  };
  const plan = mit(zuzugstag(z)), { haushalte, bisher } = plan.zuzug, bau = z.dorf.zuzug?.at(-1)?.bau;
  // ohne frühere Zulassung ist es der erste Versorgungstag, an dem ohnehin niemand zuzieht
  if (haushalte <= bisher || bau === undefined || ungedeckt(plan.tag) === 0) return plan;
  return mit({ ...plan.zuzug, haushalte: bisher, bau, grenze: "mangel" });
}

export type GekoppelterTag = Readonly<{ dorf: Seed; zuzug: Zuzugstag; ergebnis: Ergebnis }>;
/**
 * Ein Dorftag mit Kopplung für die Simulation: erst der Zuzug, dann der Versorgungstag des so bewohnten Dorfs. `dorf` in der
 * Antwort trägt die Zulassung. `ertrag` nur für Prüfläufe (Missjahr); die Vorschau rechnet immer mit dem Normaljahr, das Dorf
 * kennt die Ernte nicht.
 */
export function gekoppelterTag(z: Zuzugseingabe, ertrag: Parameter = P): GekoppelterTag {
  const { dorf, zuzug, tag } = tagMitZuzug(z, (d, welt) => dorftag(tageseingabe({ dorf: d, welt: inGruendungsfolge(welt), tag: z.tag, bestand: z.bestand }).eingabe, ertrag), (t) => t.ungedeckt);
  return { dorf, zuzug, ergebnis: tag };
}
