/**
 * FT4 E1 (docs/ft4-e1-speicherung.md): Zulassungen fortschreiben und aus gebuchten Zeilen lesen. Reine Funktionen: keine
 * Datenbank, keine Uhr, keine Buchung. Einziger Aufrufer: fortschreibung.server.ts, nur für gekoppelte Karten (heute keine).
 *
 * Die Zulassung ist ein fortgeschriebener Zustand wie der Vorrat: Sie hängt vom Vortag ab und lässt sich nicht ableiten.
 * Sie steht deshalb im Beleg derselben Tageszeile (versorgung_tage, 0215 erlaubt weitere Angaben) und wird mit ihr zusammen
 * gebucht oder gar nicht. Eine Angabe gibt es nur an Tagen, an denen sich etwas ändert.
 */
import type { Zulassungszeile } from "../economy-world";
import { teileWachstum, type Seed } from "../world";
import { leererBestand, type Bestand } from "./dorftag";
import { anfangsbestandFuer, ersterTag, tagesende, versorgungstag, vollendeteTage } from "./versorgungstag";
import { pruefeZeilen, startzeile, TAGE_JE_AUFRUF, tageszeile, ZEILEN_HOECHSTENS, type Versorgungszeile, type Zeilenauftrag, type Zeilenbau } from "./versorgungszeilen";
import { mitZulassung, zuzugstag } from "./zuzug";

/** Die Zulassungen, die in gebuchten Zeilen eines Dorfs stehen (das, was die spätere Lesefunktion liefert). */
export const zulassungenIn = (seed_id: string, zeilen: readonly Versorgungszeile[]): Zulassungszeile[] =>
  zeilen.flatMap((z) => (z.art === "tag" && z.beleg.zuzug ? [{ seed_id, tag: z.tag, ...z.beleg.zuzug }] : []));

/**
 * Die nächsten fälligen Zeilen eines gekoppelten Dorfs, wie versorgungszeilen, aber je Tag zuerst die Zuzugsentscheidung.
 * `weltAm` trägt die schon gebuchten Zulassungen aller Dörfer (economyWorldAt mit `zulassungen`); die in diesem Aufruf neu
 * entschiedenen kommen hier dazu. `stand` ist das Dorf in der Welt des letzten Tages samt Zulassung, für die Steuer desselben Tags. In Stücken gerechnet entsteht dasselbe wie in einem Zug.
 */
export function gekoppelteZeilen(a: Zeilenauftrag): Zeilenbau & { stand?: { dorf: Seed; welt: Seed[] } } {
  const { dorf, nach, stichtag, jetzt, weltAm } = a, hoechstens = a.hoechstens ?? TAGE_JE_AUFRUF;
  if (!Number.isInteger(hoechstens) || hoechstens < 1 || hoechstens >= ZEILEN_HOECHSTENS) throw new Error(`Versorgung: 1 bis ${ZEILEN_HOECHSTENS - 1} Tage je Aufruf`);
  const vonTag = nach ? nach.tag + 1 : ersterTag(dorf, stichtag), letzter = vollendeteTage(dorf, jetzt);
  if (letzter < vonTag) return { zeilen: [], offen: 0 };
  const bisTag = Math.min(letzter, vonTag + hoechstens - 1), zeilen: Versorgungszeile[] = [], neu: NonNullable<Seed["zuzug"]>[number][] = [];
  let stand: { dorf: Seed; welt: Seed[] } | undefined;
  let bestand: Bestand = nach ? { ...leererBestand(), getreide: nach.getreide, mehl: nach.mehl, kaese: nach.kaese } : leererBestand();
  for (let tag = vonTag; tag <= bisTag; tag++) {
    const roh = weltAm(tagesende(dorf, tag)), da = roh.find((s) => s.id === dorf.id);
    if (!da) throw new Error(`Versorgung: Dorf fehlt in der Welt des Tages ${tag}`);
    // Stand und Zulassung sind zusammen gebucht: Das eine ohne das andere ist eine beschädigte Historie, kein neues Dorf
    if (!nach !== !da.zuzug?.length) throw new Error("Versorgung: gebuchter Stand und Zulassung passen nicht zusammen");
    const vorher: Seed = neu.length ? { ...da, zuzug: [...(da.zuzug ?? []), ...neu] } : da, welt = neu.length ? teileWachstum(roh.map((s) => (s === da ? vorher : s)), roh) : roh;
    if (tag === vonTag && !nach) { const e9 = anfangsbestandFuer({ dorf: vorher, welt, stichtag }); zeilen.push(startzeile(dorf, e9)); bestand = e9.bestand; }
    const z = zuzugstag({ dorf: vorher, welt, tag, bestand, bisher: vorher.zuzug?.at(-1)?.n ?? null });
    const heute = mitZulassung(vorher, z), eintrag = heute === vorher ? null : { haushalte: z.haushalte, bau: z.bau };
    if (eintrag) neu.push(heute.zuzug!.at(-1)!);
    stand = { dorf: heute, welt: heute === vorher ? welt : teileWachstum(welt.map((s) => (s === vorher ? heute : s)), welt) };
    const beleg = versorgungstag({ ...stand, tag, bestand }), zeile = tageszeile(beleg);
    zeilen.push(eintrag && zeile.art === "tag" ? { ...zeile, beleg: { ...zeile.beleg, zuzug: eintrag } } : zeile);
    bestand = beleg.ende;
  }
  pruefeZeilen(a, zeilen);
  return { zeilen, offen: letzter - bisTag, ...(stand ? { stand } : {}) };
}
