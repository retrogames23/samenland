/**
 * FT5 – Versorgungslage eines gekoppelten Dorfs für die Anzeige (Dorf › Lage, docs/ft5-nahrung-sichtbar.md). Nur lesen und rechnen:
 * keine Buchung, keine eigene Regel. Der Vorrat ist der zuletzt gebuchte Stand; alles andere sagt dieselbe Tagesrechnung, die am Ende des
 * laufenden Dorftags gebucht wird (zuzug.ts tagMitZuzug), mit den Käufen bis jetzt.
 */
import type { Seed } from "../world";
import { dorftag, HUNDERTSTEL, leererBestand } from "./dorftag";
import { saisonAn } from "./eingabe";
import { parameterSatz } from "./parameter";
import { tagesende, tagesmitte, TAG_MS, tageseingabe, versorgungstag } from "./versorgungstag";
import type { Versorgungsstand } from "./versorgungszeilen";
import { grundtag, pruefeGrundstand, type Grundstand } from "./grunddorf";
import { grunddorfGilt } from "./grunddorf-ab";
import { dauerhaft, tagMitZuzug, type Grenze } from "./zuzug";

/** So weit schaut die Anzeige voraus; reicht die Nahrung so lange, heißt das „über ein Jahr“. */
export const LAGE_TAGE = 365;
export type Versorgungslage = Readonly<{
  /** Dorftag des gebuchten Vorrats */
  tag: number;
  /** ganze Garben, Mehl und Käse; `grenze`: Platz im Getreidelager am Ende des laufenden Tages */
  getreide: number; mehl: number; kaese: number; grenze: number;
  /** Tage, die Vorrat und Ernten dem Dorf, wie es heute ist, reichen; null = mindestens LAGE_TAGE */
  reichtTage: number | null;
  /** Familien, die der laufende Tag zulässt, und warum es nicht mehr sind */
  neue: number; grenzeZuzug: Grenze;
}>;

export function versorgungslage(a: { dorf: Pick<Seed, "id" | "created_at">; stand: Versorgungsstand; /** nur Regelfassung 3 (grunddorf.ts) */ grund?: Grundstand | null; weltAm: (tagesende: number) => Seed[] }): Versorgungslage {
  const { stand } = a, tag = stand.tag + 1, welt = a.weltAm(tagesende(a.dorf, tag)), dorf = welt.find((s) => s.id === a.dorf.id);
  if (!dorf?.zuzug?.length) throw new Error("Versorgungslage: Dorf ohne Zulassung");
  const bestand = { ...leererBestand(), getreide: stand.getreide, mehl: stand.mehl, kaese: stand.kaese };
  const rechne = (d: Seed, w: Seed[]) => versorgungstag({ dorf: d, welt: w, tag, bestand }), ungedeckt = (b: ReturnType<typeof rechne>) => b.ergebnis.ungedeckt, grund = a.grund ?? null;
  pruefeGrundstand(dorf, stand.tag, grund);
  const { zuzug, tag: beleg } = grunddorfGilt(tagesende(dorf, tag)) ? grundtag({ dorf, welt, tag, bestand, grund, stichtag: 0, rechne, ungedeckt })   // der Stichtag zählt nur am ersten Tag (E9)
    : tagMitZuzug({ dorf, welt, tag, bestand, bisher: dorf.zuzug.at(-1)!.n }, rechne, ungedeckt);
  // das Dorf, wie es heute ist, im Normaljahr weiter – ohne neue Familien, Gäste und Hochwasser (dieselbe Vorschau wie die Zuzugsregel, ohne Reserve)
  const fest = dauerhaft(tageseingabe({ dorf, welt, tag, bestand: leererBestand() }).eingabe), P = parameterSatz(), mitte = tagesmitte(dorf, tag);
  let b = bestand, reichtTage: number | null = null;
  for (let i = 0; i < LAGE_TAGE; i++) { const r = dorftag({ ...fest, saison: saisonAn(mitte + i * TAG_MS), bestand: b }, P); if (r.ungedeckt > 0) { reichtTage = i; break; } b = r.bestand; }
  const ganz = (x: number) => Math.floor(x / HUNDERTSTEL);
  return { tag: stand.tag, getreide: ganz(stand.getreide), mehl: ganz(stand.mehl), kaese: ganz(stand.kaese), grenze: ganz(beleg.ergebnis.getreidegrenze), reichtTage,
    neue: Math.max(0, zuzug.haushalte - zuzug.bisher), grenzeZuzug: zuzug.grenze };
}
