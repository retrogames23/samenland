/**
 * FT4 E1, Regelfassung 3 (docs/ft4-e1-grunddorf.md, Auftrag Stephan 01.01.2027). ABGESCHALTET (grunddorf-ab.ts).
 *
 * Anlass: Ein Kauf belegt den Platz eines Wohnhauses. Die Familie wohnt dann in einem anderen Haus und hat dort eine Person mehr oder
 * weniger. Der Vorrat verschiebt sich um diese Mahlzeiten und mit ihm der nächste Zuzug: An einzelnen Tagen hat das Dorf MIT dem Kauf
 * weniger Haushalte als ohne. Das verletzt die Tagesgrenze null (docs/wachstumsboni-alternativen.md).
 *
 * Zwei Rechnungen nebeneinander:
 *   Dorf        Das wirkliche Dorf mit seinem gebuchten Vorrat. Unverändert: wirkliche Esser samt Gästen und Waisen, Felder, Berufe.
 *   Grunddorf   Dasselbe Dorf mit denselben Käufen und ihren Wirkungen, aber kein Bau hat einen Platz belegt (Seed.grund). Gäste, Waisen,
 *               Wanderschaft und Brände zählen nicht: Wer zugelassen ist, isst. Es führt einen eigenen Rechenvorrat.
 *
 * Entscheidung je Dorftag: Die Prüfung E1 (zuzug.ts zuzugstag, zwei Jahre Vorschau ohne Mangel samt Reserve) läuft zuerst am
 * Grunddorf, mit 30 % Reserve statt 20 %. Lässt sie Familien zu, muss das wirkliche Dorf ab seinem gebuchten Vorrat dieselbe Prüfung mit den
 * vollen 20 % bestehen, und der Tag selbst muss gedeckt sein. Sonst ziehen nur so viele zu, wie es ernährt; E1 geht vor.
 * Die 10 Punkte Abstand sorgen dafür, dass der Vorrat des wirklichen Dorfs (Gäste, Waisen, verschobene Mahlzeiten) die Prüfung nicht entscheidet. Gebucht wird nur der wirkliche Tag.
 * Der Rechenvorrat des Grunddorfs steht im Beleg daneben (beleg.grund) und wird nie gegessen, verrechnet oder gutgeschrieben.
 *
 * Folge: Zwei Dörfer, die sich nur in einem Kauf ohne Wirkung auf Nahrung, Tragfähigkeit und Wachstum unterscheiden, haben dasselbe
 * Grunddorf und damit an jedem Tag dieselbe Zulassung, solange die wirklichen Vorschauen aufgehen und genug Bauland da ist.
 */
import { belegtePlaetze, foodCapacity, townTiles } from "../households";
import { effAge, planGebaut, radiusOf, specialSites, teileWachstum, type Seed } from "../world";
import { kurveB } from "../growth-curve";
import { onRealmSwitch } from "../time";
import { dorftag, esserZahl, type Bestand, type Ergebnis } from "./dorftag";
import { grunddorfGilt } from "./grunddorf-ab";
import { parameterSatz, type Parameter } from "./parameter";
import { anfangsbestand, inGruendungsfolge, tageseingabe, tagesende, tagesmitte, versorgungAb } from "./versorgungstag";
import { dauerhaft, mitZulassung, versorgt, wohnungssuche, zuzugstag, type Grenze, type Zuzugstag } from "./zuzug";

/** Der Rechenvorrat (Hundertstel) und das Bauziel des Grunddorfs am Ende eines Tages, wie sie im Beleg stehen. */
export type Grundbeleg = Readonly<{ bau: number; getreide: number; mehl: number; kaese: number }>;
/** Stand des Grunddorfs nach dem letzten gebuchten Tag und seine Bauziele: [Tag, Bauziel] je Tag, an dem es sich änderte. */
export type Grundstand = Grundbeleg & Readonly<{ tag: number; verlauf: readonly (readonly [tag: number, bau: number])[] }>;

let grundwelten = new WeakMap<Seed[], Seed[]>();
// der Inhalt teilt Wachstumsstunden mit der wirklichen Welt und hängt am Land der Karte
onRealmSwitch(() => { grundwelten = new WeakMap(); });
/** Die Welt, in der kein gekaufter Bau einen Platz belegt. Wachstumsstunden hängen nicht an Plätzen und werden geteilt. */
function grundwelt(welt: Seed[]): Seed[] {
  let g = grundwelten.get(welt);
  if (!g) grundwelten.set(welt, g = teileWachstum(welt.map((s) => ({ ...s, grund: true as const })), welt));
  return g;
}
/** Zulassungen des Grunddorfs: dieselben Haushalte wie im wirklichen Dorf, dazu sein eigenes Bauziel ab dem ersten Tag mit Grunddorf. */
export function grundzulassungen(dorf: Seed, verlauf: Grundstand["verlauf"]): NonNullable<Seed["zuzug"]> {
  const echt = dorf.zuzug ?? [], ab = verlauf.length ? tagesende(dorf, verlauf[0]![0]) : Infinity;
  const out = echt.filter((z) => z.at < ab), zeiten = new Set([...echt.filter((z) => z.at >= ab).map((z) => z.at), ...verlauf.map(([t]) => tagesende(dorf, t))]);
  let n = out.at(-1)?.n ?? 0, bau = out.at(-1)?.bau ?? 0;
  for (const at of [...zeiten].sort((a, b) => a - b)) {
    n = echt.find((z) => z.at === at)?.n ?? n; bau = verlauf.find(([t]) => tagesende(dorf, t) === at)?.[1] ?? bau;
    out.push({ at, n, bau });
  }
  return out;
}

export type Grundeingabe<T> = Readonly<{
  /** das wirkliche Dorf und die Welt am Tagesende; `dorf.zuzug` trägt die bisherigen Zulassungen */
  dorf: Seed; welt: Seed[]; tag: number;
  /** gebuchter Vorrat am Anfang des Tages */
  bestand: Bestand;
  /** Stand des Grunddorfs; null: noch keiner – am ersten Versorgungstag E9, sonst beginnt er beim gebuchten Vorrat */
  grund: Grundstand | null;
  /** Stichtag der Karte: bestimmt den Monat des Anfangsvorrats E9 */
  stichtag: number;
  /** nur Simulation mit eigenem erstem Versorgungstag (SimConfig.zuzug.ab): Monat (UTC, 0–11), für den das wirkliche Dorf E9 bekam */
  startmonat?: number;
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

/** Reserve der Vorschau am Grunddorf. Offener Wert (Stephan): 20 % reichen nicht, dann entscheidet an einzelnen Tagen der wirkliche Vorrat. */
export const GRUND_RESERVE = 0.3;
const vorrat = (b: Pick<Bestand, "getreide" | "mehl" | "kaese">) => ({ getreide: b.getreide, mehl: b.mehl, kaese: b.kaese });

/** Der Teil des Stands, der im Beleg der Tageszeile steht. */
export const grundbeleg = (g: Grundstand): Grundbeleg => ({ bau: g.bau, ...vorrat(g) });
/**
 * Passt der gelesene Stand zum letzten gebuchten Tag? Ein Tag nach Regelfassung 3 hat einen Stand des Grunddorfs, ein früherer keinen.
 * Alles andere ist eine beschädigte Historie und nie ein neuer Anfang: Sonst finge der Rechenvorrat still von vorn an.
 */
export function pruefeGrundstand(dorf: Pick<Seed, "id" | "created_at">, nachTag: number | null, grund: Grundstand | null): void {
  const soll = nachTag !== null && grunddorfGilt(tagesende(dorf, nachTag));
  if (soll !== (grund !== null) || (grund && (grund.tag !== nachTag || !grund.verlauf.length || grund.verlauf.at(-1)![1] !== grund.bau))) throw new Error("Versorgung: gebuchter Stand und Grunddorf passen nicht zusammen");
}

/** Ein Dorftag nach Regelfassung 3: Zuzug am Grunddorf, Prüfung und Buchung am wirklichen Dorf. Deterministisch. */
export function grundtag<T>(e: Grundeingabe<T>): Grundtag<T> {
  const { tag } = e, welt = inGruendungsfolge(e.welt), dorf = e.dorf, bis = tagesende(dorf, tag), mitte = tagesmitte(dorf, tag), P = e.ertrag ?? parameterSatz();
  const zuvor = dorf.zuzug?.at(-1), erster = !zuvor, gw0 = grundwelt(welt), g0 = gw0[welt.indexOf(dorf)]!;
  const ersetze = (w: Seed[], alt: Seed, neu: Seed) => (alt === neu ? w : teileWachstum(w.map((s) => (s === alt ? neu : s)), w));
  const byKind = townTiles(dorf, welt, bis).byKind, da = belegtePlaetze(dorf, welt, bis, byKind, Infinity);
  if (da === null) throw new Error("Zuzug: Das Dorf folgt noch nicht der bedarfsabhängigen Planung");
  // am ersten Tag wohnt, wer da wohnt; danach zählt die Zulassung, auch wenn heute eine Wohnung fehlt
  const bisher = zuvor?.n ?? da, verlauf = e.grund?.verlauf ?? [];
  const gBau = e.grund?.bau ?? zuvor?.bau ?? planGebaut(g0, gw0, bis);
  const gZuzug = erster ? undefined : grundzulassungen(dorf, verlauf), g: Seed = gZuzug ? { ...g0, zuzug: gZuzug } : g0, gw = ersetze(gw0, g0, g);

  /** Tagesrechnung des Grunddorfs: nur Bewohner, mit Hochwasser und Ertrag des Tages. */
  const rechneGrund = (n: number, bau: number, bestand: Bestand | null): { ergebnis: Ergebnis; bestand: Bestand } => {
    const d = mitZulassung(g, { tag, haushalte: n, bau }), w = ersetze(gw, g, d), { eingabe } = tageseingabe({ dorf: d, welt: w, tag, bestand: bestand ?? { getreide: 0, mehl: 0, kaese: 0, brot: 0, fisch: 0, wild: 0 } });
    const fest = { ...eingabe, personen: dauerhaft(eingabe).personen };
    const start = bestand ?? anfangsbestand(esserZahl(fest.personen).esser, e.startmonat ?? new Date(versorgungAb(dorf, e.stichtag)).getUTCMonth());
    return { ergebnis: dorftag({ ...fest, bestand: start }, P), bestand: start };
  };
  const gAnfang: Bestand | null = e.grund ? { ...e.bestand, ...vorrat(e.grund) } : erster ? null : e.bestand;

  let n = bisher, bauG = gBau, kurve = bisher, grenze: Grenze = "kurve", gehalten = false, gTag = null as ReturnType<typeof rechneGrund> | null;
  if (!erster) {
    const z = zuzugstag({ dorf: g, welt: gw, tag, bestand: gAnfang!, bisher, reserve: GRUND_RESERVE });
    kurve = z.kurve; grenze = z.grenze;
    if (z.haushalte > bisher) {
      const t = rechneGrund(z.haushalte, z.bau, gAnfang);
      if (t.ergebnis.ungedeckt > 0) grenze = "mangel";
      else { n = z.haushalte; bauG = z.bau; gTag = t; }
    } else bauG = z.bau;
  }

  // Das wirkliche Dorf baut für dieselben Haushalte. Jeder Bau kann einen Platz belegen; so viel darf das Bauziel über dem Plan liegen.
  const alter = effAge(dorf, welt, bis), bau0 = zuvor?.bau ?? planGebaut(dorf, welt, bis);
  const plan = Math.max(bau0, Math.floor(Math.min(Math.ceil(kurveB(alter) - 1e-9), foodCapacity(dorf, byKind, bis, radiusOf(alter)))) + specialSites(dorf).size);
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
      gehalten = true; let ja = bisher, nein = n, beste: { w: typeof w; t: T } | null = null;
      while (nein - ja > 1) { const m = Math.floor((ja + nein) / 2), x = wirklich(m); if (gut(x)) { ja = m; beste = { w: x, t: t! }; } else nein = m; }
      n = ja; grenze = "nahrung"; gTag = null; w = beste ? { ...beste.w, zuzug: { ...beste.w.zuzug, grenze } } : { ...wirklich(bisher), zuzug: { ...wirklich(bisher).zuzug, grenze } }; t = beste?.t ?? null;
    }
  }
  t ??= e.rechne(w.dorf, w.welt);
  gTag ??= rechneGrund(n, bauG, gAnfang);
  const letzter = verlauf.at(-1)?.[1];
  return { ...w, tag: t, gehalten, ohneWohnung: Math.max(0, n - suche.mitBau(w.zuzug.bau)),
    grund: { tag, bau: bauG, ...vorrat(gTag.ergebnis.bestand), verlauf: letzter === bauG ? verlauf : [...verlauf, [tag, bauG]] } };
}

/** Derselbe Tag für die Simulation: wirkliches Dorf mit dorftag gerechnet, wie zuzug.ts gekoppelterTag. */
export function grundtagSim(e: Omit<Grundeingabe<Ergebnis>, "rechne" | "ungedeckt" | "ertrag">, ertrag: Parameter = parameterSatz()) {
  const t = grundtag<Ergebnis>({ ...e, ertrag, ungedeckt: (r) => r.ungedeckt, rechne: (d, w) => dorftag(tageseingabe({ dorf: d, welt: inGruendungsfolge(w), tag: e.tag, bestand: e.bestand }).eingabe, ertrag) });
  return { dorf: t.dorf, zuzug: t.zuzug, ergebnis: t.tag, grund: t.grund, gehalten: t.gehalten, ohneWohnung: t.ohneWohnung };
}
