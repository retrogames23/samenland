/**
 * FT4 E1, Regelfassung 3 (docs/ft4-e1-grunddorf.md, Auftrag Stephan 01.01.2027). ABGESCHALTET (grunddorf-ab.ts).
 *
 * Anlass: Ein Kauf belegt den Platz eines Wohnhauses. Die Familie wohnt dann in einem anderen Haus und hat dort eine Person mehr oder
 * weniger. Der Vorrat verschiebt sich um diese Mahlzeiten und mit ihm der nächste Zuzug: An einzelnen Tagen hat das Dorf MIT dem Kauf
 * weniger Haushalte als ohne. Das verletzt die Tagesgrenze null (docs/wachstumsboni-alternativen.md).
 *
 * Ein Kauf, der Platz für mehr Haushalte gibt (Heiler, Bibliothek), lässt Familien früher kommen. Sie essen früher mit, der Vorrat ist
 * kleiner, und im Spätwinter pausiert der Zuzug, während das Dorf ohne den Kauf weiter wächst und vorbeizieht.
 *
 * Zwei Rechnungen nebeneinander:
 *   Dorf        Das wirkliche Dorf mit seinem gebuchten Vorrat. Unverändert: wirkliche Esser samt Gästen und Waisen, Felder, Berufe.
 *   Grunddorf   Ein Vergleichsdorf am selben Ort: Kein Bau belegt einen Platz (Seed.grund), keine Tragfähigkeit und kein Pflegedeckel begrenzen
 *               es. Gäste, Waisen, Wanderschaft und Brände zählen nicht. Es hat eine eigene Haushaltszahl, ein Bauziel und einen Rechenvorrat.
 *
 * Entscheidung je Dorftag:
 *   1. Die Prüfung E1 (zuzug.ts zuzugstag, zwei Jahre Vorschau ohne Mangel samt Reserve GRUND_RESERVE) entscheidet am Grunddorf, wie viele
 *      Haushalte die Nahrung an diesem Ort trägt: die Obergrenze M. Käufe, die Platz belegen, Platz geben oder den Pflegedeckel heben, ändern M nicht.
 *   2. Das wirkliche Dorf wächst bis zum kleinsten aus M, Kurve B, Takt und eigener Tragfähigkeit. Jeder dieser Werte ist mit einem solchen Kauf
 *      mindestens so groß wie ohne. Deshalb hat das Dorf mit dem Kauf an keinem Tag weniger Haushalte.
 *   3. Es muss dabei ab seinem gebuchten Vorrat dieselbe Prüfung mit den vollen 20 % bestehen, und der Tag selbst muss gedeckt sein. Sonst ziehen
 *      nur so viele zu, wie es ernährt; E1 geht vor. Das ist die einzige verbleibende Lücke (`gehalten`), die Reserve in 1 soll sie schließen.
 * Gebucht wird nur der wirkliche Tag. Der Stand des Grunddorfs steht im Beleg daneben (beleg.grund) und wird nie gegessen, verrechnet oder gutgeschrieben.
 */
import { belegtePlaetze, townTiles } from "../households";
import { grundWachstum, planGebaut, teileKacheln, teileWachstum, type Seed } from "../world";
import { onRealmSwitch } from "../time";
import { dorftag, type Bestand, type Ergebnis } from "./dorftag";
import { GRUNDDORF_TEST, grunddorfGilt } from "./grunddorf-ab";
import { parameterSatz, type Parameter } from "./parameter";
import { inGruendungsfolge, tageseingabe, tagesende, tagesmitte } from "./versorgungstag";
import { dauerhaft, mitZulassung, tagesgrenze, versorgt, wohnungssuche, zuzugstag, type Grenze, type Zuzugstag } from "./zuzug";

/** Haushalte, Bauziel und Rechenvorrat (Hundertstel) des Grunddorfs am Ende eines Tages, wie sie im Beleg stehen. */
export type Grundbeleg = Readonly<{ haushalte: number; bau: number; getreide: number; mehl: number; kaese: number }>;
/** Stand des Grunddorfs nach dem letzten gebuchten Tag und sein Verlauf: [Tag, Haushalte, Bauziel] je Tag, an dem sich etwas änderte. */
export type Grundstand = Grundbeleg & Readonly<{ tag: number; verlauf: readonly (readonly [tag: number, haushalte: number, bau: number])[] }>;

let grundwelten = new WeakMap<Seed[], Seed[]>();
// der Inhalt teilt Wachstumsstunden mit der wirklichen Welt und hängt am Land der Karte
onRealmSwitch(() => { grundwelten = new WeakMap(); });
/** Die Welt, in der kein gekaufter Bau einen Platz belegt und kein Pflegedeckel das Wachstum bremst. */
function grundwelt(welt: Seed[]): Seed[] {
  let g = grundwelten.get(welt);
  if (!g) grundwelten.set(welt, g = grundWachstum(welt.map((s) => ({ ...s, grund: true as const })), welt));
  return g;
}
/** Zulassungen des Grunddorfs: bis zu seinem ersten Tag die des wirklichen Dorfs, danach seine eigenen. */
export function grundzulassungen(dorf: Seed, verlauf: Grundstand["verlauf"]): NonNullable<Seed["zuzug"]> {
  const ab = verlauf.length ? tagesende(dorf, verlauf[0]![0]) : Infinity;
  return [...(dorf.zuzug ?? []).filter((z) => z.at < ab), ...verlauf.map(([t, n, bau]) => ({ at: tagesende(dorf, t), n, bau }))];
}

export type Grundeingabe<T> = Readonly<{
  /** das wirkliche Dorf und die Welt am Tagesende; `dorf.zuzug` trägt die bisherigen Zulassungen */
  dorf: Seed; welt: Seed[]; tag: number;
  /** gebuchter Vorrat am Anfang des Tages */
  bestand: Bestand;
  /** Stand des Grunddorfs; null: noch keiner – er beginnt beim Vorrat des wirklichen Dorfs (am ersten Versorgungstag E9) */
  grund: Grundstand | null;
  /** die Tagesrechnung des wirklichen Dorfs (Buchung oder Simulation) und ihr ungedeckter Bedarf */
  rechne: (dorf: Seed, welt: Seed[]) => T; ungedeckt: (t: T) => number;
  /** nur Prüfläufe: Ertrag des Tages (Missjahr) im Grunddorf */
  ertrag?: Parameter;
}>;
export type Grundtag<T> = Readonly<{ dorf: Seed; welt: Seed[]; zuzug: Zuzugstag; tag: T; grund: Grundstand;
  /** nur zur Messung: Das Grunddorf ließ Familien zu, das wirkliche Dorf konnte sie nicht ernähren (E1 ging vor). */
  gehalten: boolean;
  /** Familien, für die im wirklichen Dorf heute keine Wohnung steht */
  ohneWohnung: number }>;

/** Reserve der Vorschau am Grunddorf, nach Messung gewählt (Auftrag Stephan 01.01.2027: der niedrigere Wert bei gleicher Sicherheit; docs/ft4-e1-grunddorf.md). */
export const GRUND_RESERVE = 0.25;
const vorrat = (b: Pick<Bestand, "getreide" | "mehl" | "kaese">) => ({ getreide: b.getreide, mehl: b.mehl, kaese: b.kaese });

/** Der Teil des Stands, der im Beleg der Tageszeile steht. */
export const grundbeleg = (g: Grundstand): Grundbeleg => ({ haushalte: g.haushalte, bau: g.bau, ...vorrat(g) });
/**
 * Passt der gelesene Stand zum letzten gebuchten Tag? Ein Tag nach Regelfassung 3 hat einen Stand des Grunddorfs, ein früherer keinen.
 * Alles andere ist eine beschädigte Historie und nie ein neuer Anfang: Sonst finge der Rechenvorrat still von vorn an.
 */
export function pruefeGrundstand(dorf: Pick<Seed, "id" | "created_at">, nachTag: number | null, grund: Grundstand | null): void {
  const soll = nachTag !== null && grunddorfGilt(tagesende(dorf, nachTag));
  if (soll !== (grund !== null) || (grund && (grund.tag !== nachTag || !grund.verlauf.length || grund.verlauf.at(-1)![1] !== grund.haushalte || grund.verlauf.at(-1)![2] !== grund.bau))) throw new Error("Versorgung: gebuchter Stand und Grunddorf passen nicht zusammen");
}

/** Ein Dorftag nach Regelfassung 3: Zuzug am Grunddorf, Prüfung und Buchung am wirklichen Dorf. Deterministisch. */
export function grundtag<T>(e: Grundeingabe<T>): Grundtag<T> {
  const { tag } = e, welt = inGruendungsfolge(e.welt), dorf = e.dorf, bis = tagesende(dorf, tag), mitte = tagesmitte(dorf, tag), P = e.ertrag ?? parameterSatz();
  const zuvor = dorf.zuzug?.at(-1), erster = !zuvor, gw0 = grundwelt(welt), g0 = gw0[welt.indexOf(dorf)]!;
  const ersetze = (w: Seed[], alt: Seed, neu: Seed) => (alt === neu ? w : teileWachstum(w.map((s) => (s === alt ? neu : s)), w));
  // die Probewelten dieses Tages unterscheiden sich nur in Haushaltszahl und Bauziel: jeder Plan wird einmal gelegt (households.ts townTiles)
  for (const w of [e.welt, welt, gw0]) teileKacheln(w);
  const byKind = townTiles(dorf, welt, bis).byKind, da = belegtePlaetze(dorf, welt, bis, byKind, Infinity);
  if (da === null) throw new Error("Zuzug: Das Dorf folgt noch nicht der bedarfsabhängigen Planung");
  // am ersten Tag wohnt, wer da wohnt; danach zählt die Zulassung, auch wenn heute eine Wohnung fehlt
  const bisher = zuvor?.n ?? da, verlauf = e.grund?.verlauf ?? [];
  const gBau = e.grund?.bau ?? zuvor?.bau ?? planGebaut(g0, gw0, bis);
  const gZuzug = erster ? undefined : grundzulassungen(dorf, verlauf), g: Seed = gZuzug ? { ...g0, zuzug: gZuzug } : g0, gw = ersetze(gw0, g0, g);
  const reserve = GRUNDDORF_TEST.reserve ?? GRUND_RESERVE, gBisher = e.grund?.haushalte ?? bisher;

  // Derselbe Vorrat wie im wirklichen Dorf, nie ein eigener Anfangsvorrat: Sonst ließe die Obergrenze mehr Familien zu, als dort satt werden.
  const gAnfang: Bestand = e.grund ? { ...e.bestand, ...vorrat(e.grund) } : e.bestand;
  /** Tagesrechnung des Grunddorfs: nur Bewohner, mit Hochwasser und Ertrag des Tages. */
  const rechneGrund = (n: number, bau: number): Ergebnis => {
    const d = mitZulassung(g, { tag, haushalte: n, bau }), { eingabe } = tageseingabe({ dorf: d, welt: ersetze(gw, g, d), tag, bestand: gAnfang });
    return dorftag({ ...eingabe, personen: dauerhaft(eingabe).personen }, P);
  };

  // 1. Die Obergrenze: das Grunddorf
  let m = gBisher, bauG = gBau, gGrenze: Grenze = "kurve", gTag = null as Ergebnis | null;
  if (!erster) {
    const z = zuzugstag({ dorf: g, welt: gw, tag, bestand: gAnfang, bisher: gBisher, reserve, tagGedeckt: (h, bau) => { const t = rechneGrund(h, bau), gut = t.ungedeckt === 0; if (gut) gTag = t; return gut; } });
    gGrenze = z.grenze; m = Math.max(gBisher, z.haushalte); bauG = z.bau;
  } else {
    // Am ersten Tag zieht niemand zu. Das Grunddorf beginnt mit so vielen Haushalten, wie dort wohnen könnten und vom wirklichen Vorrat satt würden,
    // mindestens denen, die da sind.
    const wohnungen = belegtePlaetze(g0, gw0, bis, townTiles(g0, gw0, bis).byKind, Infinity)!;
    const satt = (h: number) => { const d = mitZulassung(g0, { tag, haushalte: h, bau: gBau }), w = ersetze(gw0, g0, d), t = rechneGrund(h, gBau);
      if (t.ungedeckt > 0 || !versorgt(tageseingabe({ dorf: d, welt: w, tag, bestand: gAnfang }).eingabe, gAnfang, mitte, undefined, reserve)) return false; gTag = t; return true; };
    if (wohnungen > bisher && !satt(m = wohnungen)) { let nein = m; m = bisher; gTag = null; while (nein - m > 1) { const h = Math.floor((m + nein) / 2); if (satt(h)) m = h; else nein = h; } }
  }

  // 2. Das wirkliche Dorf: bis zur Obergrenze, soweit Kurve B, Takt und seine eigene Tragfähigkeit es erlauben
  const { kurve, bedarf } = tagesgrenze(dorf, welt, tag, byKind, bisher, erster);
  let n = erster ? bisher : Math.max(bisher, Math.min(kurve, m)), grenze: Grenze = kurve <= m ? "kurve" : gGrenze, gehalten = false;

  // Das wirkliche Dorf baut für dieselben Haushalte, höchstens bis zum Bedarf des Plans. Wer noch keine Wohnung hat, kommt bei Nachbarn unter.
  const bau0 = zuvor?.bau ?? planGebaut(dorf, welt, bis), plan = Math.max(bau0, bedarf);
  const suche = wohnungssuche({ dorf, welt, tag, bisher, bau: bau0, plan }); suche.merke(bau0, da);
  const wirklich = (m: number) => {
    const bau = suche.bauFuer(m), zuzug: Zuzugstag = { tag, haushalte: m, bisher, bau, kurve, grenze }, d = mitZulassung(dorf, zuzug), w = ersetze(e.welt, dorf, d);
    return { dorf: d, welt: w, zuzug };
  };
  const satt = (w: ReturnType<typeof wirklich>) => versorgt(tageseingabe({ dorf: w.dorf, welt: inGruendungsfolge(w.welt), tag, bestand: e.bestand }).eingabe, e.bestand, mitte);
  let w = wirklich(n), t: T | null = null;
  if (n > bisher) {
    // E1 am wirklichen Dorf, ungekürzt: die eigene Vorschau mit 20 % Reserve und der Tag selbst.
    const gut = (x: typeof w) => { if (!satt(x)) return false; t = e.rechne(x.dorf, x.welt); return e.ungedeckt(t) === 0; };
    if (!gut(w)) {
      // jede Zahl einzeln, von oben: Mehr Familien können satt werden, wo weniger es nicht würden (zuzug.ts tagGedeckt)
      gehalten = true; grenze = "nahrung"; n--;
      while (n > bisher && !gut(w = wirklich(n))) n--;
      if (n === bisher) { w = wirklich(n); t = null; } w = { ...w, zuzug: { ...w.zuzug, grenze } };
    }
  }
  t ??= e.rechne(w.dorf, w.welt);
  gTag ??= rechneGrund(m, bauG);
  const letzter = verlauf.at(-1);
  return { ...w, tag: t, gehalten, ohneWohnung: Math.max(0, n - suche.mitBau(w.zuzug.bau)),
    grund: { tag, haushalte: m, bau: bauG, ...vorrat(gTag.bestand), verlauf: letzter?.[1] === m && letzter[2] === bauG ? verlauf : [...verlauf, [tag, m, bauG]] } };
}

/** Derselbe Tag für die Simulation: wirkliches Dorf mit dorftag gerechnet, wie zuzug.ts gekoppelterTag. */
export function grundtagSim(e: Omit<Grundeingabe<Ergebnis>, "rechne" | "ungedeckt" | "ertrag">, ertrag: Parameter = parameterSatz()) {
  const t = grundtag<Ergebnis>({ ...e, ertrag, ungedeckt: (r) => r.ungedeckt, rechne: (d, w) => dorftag(tageseingabe({ dorf: d, welt: inGruendungsfolge(w), tag: e.tag, bestand: e.bestand }).eingabe, ertrag) });
  return { dorf: t.dorf, zuzug: t.zuzug, ergebnis: t.tag, grund: t.grund, gehalten: t.gehalten, ohneWohnung: t.ohneWohnung };
}
