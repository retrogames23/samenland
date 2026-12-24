/**
 * FT3-3 P4, Stufe 3 (docs/ft3-3-e9-bestandspruefung.md): liest den Export aus docs/sql/ft3-3-e9-bestand/02_export_lesend.sql
 * und weist alles ab, was nicht vollständig und stimmig ist. Nichts wird ergänzt, bereinigt oder geschätzt.
 * Offline-Werkzeug, vom Spiel nie eingebunden. Exportdateien enthalten Produktionsdaten: nie ins Repository.
 */
import type { EconomyWorld } from "@/game/economy-world";
import { REALMS, type Realm } from "@/game/time";
import type { Seed } from "@/game/world";

/** Fassung des Exports: 2 = mit Zeilenzahlen je Datensatz (`anzahl`), an denen eine gekürzte Datei auffällt. */
export const FASSUNG = 2;
export type Quittung = { seed_id: string; day: number; population: number; assessed_at: string };
export type Welt = Readonly<{ karte: Realm; exportiert: number; fassung: number; input: EconomyWorld; steuer: Quittung[]; /** erklärbare Besonderheiten, kein Fehler */ hinweise: string[]; /** Pseudonyme je Karte nach Gründungszeit */ name: ReadonlyMap<string, string> }>;

export class Exportfehler extends Error {
  constructor(readonly quelle: string, readonly fehler: string[]) { super(`${quelle}: ${fehler.length} Fehler – ${fehler.slice(0, 5).join("; ")}`); }
}

// z Zeitpunkt, i Kennung, g ganze Zahl, t Text, b ja/nein; „?“ = darf null sein
type Art = "z" | "z?" | "i" | "i?" | "g" | "g?" | "t" | "t?" | "b";
const FELDER = {
  seeds: { id: "i", x: "g", y: "g", realm: "t", created_at: "z", hat_spieler: "b" },
  purchases: { id: "i", seed_id: "i", item: "t", created_at: "z", x: "g?", y: "g?" },
  blessings: { id: "i", seed_id: "i", created_at: "z" },
  charters: { id: "i", seed_id: "i", path: "t", created_at: "z" },
  encounters: { id: "i", seed_id: "i", event: "t", choice: "t", cost: "g", created_at: "z", request_id: "t?" },
  roads: { id: "i", seed_id: "i", target_id: "i", created_at: "z" },
  votes: { id: "i", seed_id: "i", partner_id: "i", pact: "t", created_at: "z" },
  works: { id: "i", seed_id: "i", partner_id: "i?", work: "t", cost: "g", created_at: "z" },
  gifts: { id: "i", from_seed: "i?", to_seed: "i", kind: "t", created_at: "z" },
  civic: { seed_id: "i", chain: "t", x: "g", y: "g", created_at: "z", stage: "t?", build_from: "z?", build_until: "z?" },
  roadArchive: { seed_id: "i", done_at: "z", ended_at: "z" },
  worldRev: { seed_id: "i", rev: "g" },
  steuer: { seed_id: "i", day: "g", population: "g", assessed_at: "z" },
} as const satisfies Record<string, Record<string, Art>>;
type Satz = keyof typeof FELDER;
export const DATENSAETZE = Object.keys(FELDER) as Satz[];
/** Diese liest der Server nach Gründungs- bzw. Buchungszeit und Kennung; bei gleichen Zeiten zählt die Reihenfolge. */
const GEORDNET: Satz[] = ["seeds", "purchases", "encounters", "roads"];
export const TAG = 86_400_000;

const passt = (v: unknown, art: Art): boolean => {
  if (v === null) return art.endsWith("?");
  switch (art[0]) {
    case "z": return typeof v === "string" && /^\d{4}-\d\d-\d\dT/.test(v) && Number.isFinite(Date.parse(v));
    case "i": return (typeof v === "string" && v !== "") || Number.isInteger(v);
    case "g": return Number.isInteger(v);
    case "b": return typeof v === "boolean";
    default: return typeof v === "string";
  }
};
/** Mikrosekunden der Datenbank, die Date.parse abschneidet. */
const mikro = (s: string) => (/\.(\d+)/.exec(s)?.[1] ?? "").padEnd(6, "0").slice(3, 6);
type Zeile = Record<string, unknown>;
const vergleiche = (a: Zeile, b: Zeile) => {
  const s = a["created_at"] as string, t = b["created_at"] as string;
  return Date.parse(s) - Date.parse(t) || (mikro(s) < mikro(t) ? -1 : mikro(s) > mikro(t) ? 1 : a["id"] === b["id"] ? 0 : (a["id"] as string) < (b["id"] as string) ? -1 : 1);
};

/** `ohneZahlen`: nimmt auch einen Export der Fassung 1 an (vor dem 24.12.2026, ohne Zeilenzahlen); steht als Hinweis im Bericht. */
export function leseExport(text: string, quelle: string, o: { ohneZahlen?: boolean } = {}): Welt {
  const fehler: string[] = [], hinweise: string[] = [], merke = (f: string) => { if (!fehler.includes(f)) fehler.push(f); };
  const halt = () => { if (fehler.length) throw new Exportfehler(quelle, fehler); };
  let w: Zeile;
  try { w = JSON.parse(text) as Zeile; } catch { throw new Exportfehler(quelle, ["kein vollständiges JSON-Dokument (abgeschnitten?)"]); }
  if (typeof w !== "object" || w === null || Array.isArray(w)) throw new Exportfehler(quelle, ["kein JSON-Objekt"]);

  // 1. Aufbau: genau die vorgesehenen Teile und Felder, sonst nichts (auch keine Namen, Konten oder Kennungen von Spielern)
  const fassung = w["fassung"] === undefined ? 1 : w["fassung"];
  if (fassung !== FASSUNG && !(fassung === 1 && o.ohneZahlen)) merke(fassung === 1 ? "Fassung 1 ohne Zeilenzahlen (nur mit ausdrücklicher Angabe)" : `unbekannte Fassung ${String(fassung)}`);
  const teile = ["realm", "exportiert", ...(fassung === 1 ? [] : ["fassung", "anzahl"]), ...DATENSAETZE];
  for (const k of teile) if (!(k in w)) merke(`fehlt: ${k}`);
  for (const k of Object.keys(w)) if (!teile.includes(k)) merke(`nicht vorgesehen: ${k}`);
  for (const k of DATENSAETZE) {
    if (!(k in w)) continue;
    if (!Array.isArray(w[k])) { merke(`${k}: keine Liste`); continue; }
    const soll = FELDER[k] as Record<string, Art>;
    for (const z of w[k] as unknown[]) {
      if (typeof z !== "object" || z === null) { merke(`${k}: Zeile ist kein Datensatz`); continue; }
      for (const f in soll) if (!(f in z)) merke(`${k}: Feld ${f} fehlt`); else if (!passt((z as Zeile)[f], soll[f]!)) merke(`${k}: Feld ${f} ungültig`);
      for (const f in z) if (!(f in soll)) merke(`${k}: Feld ${f} nicht vorgesehen`);
    }
  }
  if (![...REALMS, "lab"].includes(w["realm"] as Realm)) merke(`unbekannte Karte ${String(w["realm"])}`);
  if (!passt(w["exportiert"], "z")) merke("Exportzeitpunkt ungültig");
  halt();
  const liste = (k: Satz) => w[k] as Zeile[];
  if (fassung === 1) hinweise.push("Export der Fassung 1: ohne Zeilenzahlen, eine gekürzte Datei fiele nur am Steuerabgleich auf");
  else for (const k of DATENSAETZE) { const n = (w["anzahl"] as Zeile | null)?.[k]; if (n !== liste(k).length) merke(`${k}: ${liste(k).length} Zeilen statt ${String(n)}`); }

  // 2. Bezüge und Zeiten
  const ex = Date.parse(w["exportiert"] as string), gruendung = new Map(liste("seeds").map((s) => [s["id"], Date.parse(s["created_at"] as string)]));
  if (!liste("seeds").length) merke("keine Dörfer");
  if (liste("seeds").some((s) => s["realm"] !== w["realm"])) merke("seeds: Dorf einer anderen Karte");
  for (const k of DATENSAETZE) {
    const zeilen = liste(k), schluessel = (z: Zeile) => (k === "civic" ? `${z["seed_id"]}|${z["chain"]}` : k === "steuer" ? `${z["seed_id"]}|${z["day"]}` : k === "worldRev" ? z["seed_id"] : z["id"]);
    if (k !== "roadArchive" && new Set(zeilen.map(schluessel)).size !== zeilen.length) merke(`${k}: Zeile doppelt`);
    if (GEORDNET.includes(k)) for (let i = 1; i < zeilen.length; i++) if (vergleiche(zeilen[i - 1]!, zeilen[i]!) > 0) { merke(`${k}: nicht in der Reihenfolge des Servers`); break; }
    for (const z of zeilen) {
      const dorf = k === "seeds" ? z["id"] : k === "gifts" ? z["to_seed"] : z["seed_id"], g = gruendung.get(dorf as string);
      if (g === undefined) { merke(`${k}: Zeile eines unbekannten Dorfs`); continue; }
      for (const f of ["target_id", "partner_id", "from_seed"]) if (z[f] !== undefined && z[f] !== null && !gruendung.has(z[f] as string)) merke(`${k}: ${f} zeigt auf ein unbekanntes Dorf`);
      if (k === "gifts" && z["from_seed"] === null) { const h = "Geschenke ohne Absender (Absenderdorf gelöscht)"; if (!hinweise.includes(h)) hinweise.push(h); }
      for (const f of ["created_at", "assessed_at", "done_at"]) {
        if (typeof z[f] !== "string") continue;
        const t = Date.parse(z[f] as string);
        // ein Fertigstellungsvermerk trägt das Bauende als Datum und kann in der Zukunft liegen
        if (t > ex) { if (k === "purchases") { const h = "Käufe mit einem Datum nach dem Export (Fertigstellungsvermerk)"; if (!hinweise.includes(h)) hinweise.push(h); } else merke(`${k}: ${f} nach dem Export`); }
        if (t < g) merke(`${k}: ${f} vor der Gründung`);
      }
      if (k === "roadArchive" && Date.parse(z["ended_at"] as string) < Date.parse(z["done_at"] as string)) merke("roadArchive: Ende vor Fertigstellung");
      if (k === "steuer") {
        if (Math.abs(Date.parse(z["assessed_at"] as string) - g - (z["day"] as number) * TAG) > 1) merke("steuer: Quittung nicht am Ende ihres Dorftags");
        if ((z["day"] as number) < 1 || (z["population"] as number) < 0) merke("steuer: Tag oder Bevölkerung ungültig");
      }
    }
  }
  const tage = new Map<string, number[]>();
  for (const q of liste("steuer")) { const id = q["seed_id"] as string, t = tage.get(id); if (t) t.push(q["day"] as number); else tage.set(id, [q["day"] as number]); }
  for (const t of tage.values()) if (Math.max(...t) - Math.min(...t) + 1 !== t.length) merke("steuer: Lücke zwischen den Quittungen eines Dorfs");
  halt();

  // 3. Eingaben wie im Server. Ob ein Dorf einen Spieler hat, ist eine Regeleingabe; welchen, nicht. Name, Schulze und Farbe sind keine.
  const seeds = liste("seeds").map(({ hat_spieler, ...s }) => ({ ...s, name: "", owner: "", hue: 0, user_id: hat_spieler ? "spieler" : null })) as unknown as Seed[];
  const input = { seeds, ...Object.fromEntries((["purchases", "blessings", "charters", "encounters", "roads", "votes", "works", "gifts", "worldRev"] as const).map((k) => [k, liste(k)])),
    ...(liste("civic").length ? { civic: liste("civic") } : {}), ...(liste("roadArchive").length ? { roadArchive: liste("roadArchive") } : {}) } as unknown as EconomyWorld;
  const breite = Math.max(2, String(seeds.length).length);
  return { karte: w["realm"] as Realm, exportiert: ex, fassung: fassung as number, input, steuer: liste("steuer") as unknown as Quittung[], hinweise, name: new Map(seeds.map((s, i) => [s.id, `${String(w["realm"])} #${String(i + 1).padStart(breite, "0")}`])) };
}
