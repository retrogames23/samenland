import { REALM_TZ, type Realm } from "./time";

/**
 * Wirtschaftsumbau FT2-3 „Ortstag“ (Auftrag und Stichtag Stephan 22.12.2026; docs/ft2-3.md, Migration 0217): Der Marktverkauf gilt
 * einmal je Dorf und KALENDERTAG DER KARTE. Davor zählt der UTC-Tag.
 *
 * Schalter: ein Ortsdatum für alle Karten, kein gemeinsamer Zeitpunkt. Jede Karte wechselt mit ihrer eigenen Mitternacht, damit kein
 * früherer Verkauf im ersten neuen Ortstag liegt – sonst wären dort zwei Verkäufe möglich. Spiegel in der Datenbank:
 * ft2_3_since(realm), gelesen von market_guard; sie allein bucht den Tag. Dieses Modul dient der Anzeige und dem Freigabetor.
 * Beide Werte nur gemeinsam ändern (ft2-3.test.ts, docs/sql/0217/zustand.sql `passt`). `null` schaltet nie.
 */
export const FT2_3_DAY: string | null = "2027-01-04"; // Stephan 22.12.2026, DB: migration 0217

const fmts = new Map<string, Intl.DateTimeFormat>();
/** Calendar date (YYYY-MM-DD) of the map at `now`: the map's zone, never the device's; no map state is read. */
export function realmDate(realm: Realm, now: number): string {
  const tz = REALM_TZ[realm];
  let f = fmts.get(tz);
  if (!f) fmts.set(tz, (f = new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" })));
  const p = f.formatToParts(new Date(now)), g = (k: string) => p.find((x) => x.type === k)!.value;
  return `${g("year")}-${g("month")}-${g("day")}`;
}

/** The day under which a market sale made at `now` is booked (market_sales.day): the same rule as the database's market_guard. */
export function marketDate(realm: Realm, now: number, since: string | null = FT2_3_DAY): string {
  const local = realmDate(realm, now);
  return since !== null && local >= since ? local : new Date(now).toISOString().slice(0, 10);
}

/** The first midnight of FT2_3_DAY on any map (Asia, 2027-01-03 15:00 UTC); from then on old tabs reload (client-protocol.ts). */
export const FT2_3_FIRST: number | null = FT2_3_DAY === null ? null : Date.parse(`${FT2_3_DAY}T00:00:00+09:00`);
