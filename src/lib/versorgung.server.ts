/**
 * FT3-3 P2 (docs/ft3-3-p2-buchungszeilen.md): liest den Schalter der Versorgung und bereitet die nächsten Buchungszeilen
 * eines Dorfs vor. Bucht NICHTS, schreibt nichts und ist nirgends eingebaut: Aufruf aus dem Kassenabgleich, Buchung und
 * das Lesen des letzten gebuchten Stands gehören zu P3 (eigene Freigabe, eigene Migration für die Lesefunktion).
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { economyWorldAt, type EconomyWorld } from "@/game/economy-world";
import { inRealm, type Realm } from "@/game/time";
import { versorgungszeilen, type Versorgungsstand, type Versorgungszeile } from "@/game/versorgung/versorgungszeilen";
import { activeQuarantine, loadWorldRev, realmOf, worldRevOf } from "./treasury.server";

/**
 * Stichtag der Karte aus der Datenbankfunktion `versorgung_since` (der eine Schalter, kein zweiter im Code), in
 * Millisekunden; null = nicht aktiviert. Kann der Schalter nicht gelesen werden, ist das ein Fehler und nie „aus“ oder „an“.
 */
export async function versorgungStichtag(realm: Realm): Promise<number | null> {
  const { data, error } = await supabaseAdmin.rpc("versorgung_since", { _realm: realm });
  if (error) throw new Error("Versorgung: Schalter nicht lesbar");
  if (data === null) return null;
  const t = typeof data === "string" ? Date.parse(data) : NaN;
  if (!Number.isFinite(t)) throw new Error("Versorgung: Schalter liefert keinen Zeitpunkt");
  return t;
}

/** Lagen ohne Zeilen heißen wie die Antworten von versorgung_book (docs/ft3-3-p1-buchung.md, Abschnitt 4). */
export type Vorbereitung =
  | Readonly<{ status: "aus" | "kein_dorf" | "welt_veraltet" | "quarantaene" | "nichts_faellig"; zeilen: readonly [] }>
  | Readonly<{
      status: "bereit"; zeilen: readonly Versorgungszeile[];
      /** höchster gebuchter Tag, auf dem die Zeilen aufsetzen (null = noch keiner), und der Weltstand der Rechnung */
      nachTag: number | null; weltstand: number;
      /** vollendete Tage, die danach noch nachzuholen sind */
      offen: number;
    }>;
const ohne = (status: Exclude<Vorbereitung["status"], "bereit">): Vorbereitung => ({ status, zeilen: [] });

/**
 * Die nächsten Buchungszeilen des Dorfs, vollständig geprüft. `input` sind die schon gelesenen Eingaben der Steuer
 * (loadEconomyInput), damit beide dieselbe Welt rechnen. `nach` ist der letzte gebuchte Stand und ausdrücklich Pflicht:
 * null heißt „noch nichts gebucht“, nicht „unbekannt“. Erwartbare Lagen sind ein Status, Fehler werden geworfen.
 */
export async function versorgungVorbereiten(a: { id: string; input: EconomyWorld; nach: Versorgungsstand | null; jetzt?: number; hoechstens?: number }): Promise<Vorbereitung> {
  const { id, input, nach } = a, jetzt = a.jetzt ?? Date.now();
  const dorf = input.seeds.find((s) => s.id === id);
  if (!dorf) return ohne("kein_dorf");
  const karte = realmOf(dorf), stichtag = await versorgungStichtag(karte);
  if (stichtag === null) return ohne("aus");
  const weltstand = worldRevOf(input, id), heute = await loadWorldRev();
  if (weltstand === undefined || heute === undefined) throw new Error("Versorgung: Weltstand fehlt (Migration 0189)");
  if ((heute.find((r) => r.seed_id === id)?.rev ?? 0) !== weltstand) return ohne("welt_veraltet");
  if (await activeQuarantine(id)) return ohne("quarantaene");
  // ab hier ohne await: eine Karte, ein Stück (time.ts inRealm)
  const { zeilen, offen } = inRealm(karte, () => versorgungszeilen({
    dorf, stichtag, jetzt, nach, weltAm: (t) => economyWorldAt(input, t), ...(a.hoechstens === undefined ? {} : { hoechstens: a.hoechstens }),
  }));
  return zeilen.length ? { status: "bereit", zeilen, nachTag: nach?.tag ?? null, weltstand, offen } : ohne("nichts_faellig");
}
