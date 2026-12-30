/**
 * FT3-3 P2 (docs/ft3-3-p2-buchungszeilen.md): Zeilenbau und Prüfung vor der Buchung, ohne Datenbank. Dörfer der
 * reproduzierbaren künstlichen Karte (scripts/chronik-120, keine Spielerdaten). Schalter und Datenbankabgleich:
 * src/lib/ft3-3-p2.pg.test.ts.
 */
import { execSync } from "node:child_process";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { TAG_120, chronikWelt } from "../../../scripts/chronik-120/welt";
import { townCharacter } from "../character";
import { economyWorldAt, type EconomyWorld } from "../economy-world";
import { occupiedHomes, townTiles } from "../households";
import { setRealm } from "../time";
import { leaversOf } from "../wander";
import type { Seed } from "../world";
import { leererBestand, WAREN, type Ware } from "./dorftag";
import { schonfristCfg, TAG_MS, tagesende, versorgungskette } from "./versorgungstag";
import { pruefeZeilen, tageszeile, versorgungszeilen, zeilenfehler, type Tagbeleg, type Versorgungsstand, type Versorgungszeile } from "./versorgungszeilen";

const H = 3_600_000, CHARAKTERE = ["grain", "workshop", "gateway"] as const;
/** E9 aus dem Beschluss, hier von Hand: Verbrauchstage Januar bis Dezember, 2 Garben je Esser und Tag */
const E9 = [88, 61, 35, 23, 11, 0, 0, 0, 0, 17, 67, 112];
let ein: EconomyWorld;
const orte = {} as Record<(typeof CHARAKTERE)[number], Seed[]>;
beforeAll(() => {
  schonfristCfg.tage = 0; // rows of young villages; the Schonfrist itself: versorgungstag.test.ts
  setRealm("europe");
  ein = chronikWelt({ bis: TAG_120 });
  const n = (s: Seed) => ein.purchases.filter((p) => p.seed_id === s.id).length;
  for (const c of CHARAKTERE) orte[c] = ein.seeds.filter((s) => townCharacter(s).main === c).sort((a, b) => n(b) - n(a) || (a.id < b.id ? -1 : 1));
}, 60000);
beforeEach(() => { setRealm("europe"); });

const auftrag = (dorf: Seed, stichtag: number, jetzt: number, nach: Versorgungsstand | null = null, e = ein) => ({ dorf, stichtag, jetzt, nach, weltAm: (t: number) => economyWorldAt(e, t) });
const stand = (z: Versorgungszeile): Versorgungsstand => ({ tag: z.tag, getreide: z.getreide, mehl: z.mehl, kaese: z.kaese });
const waren = (z: Versorgungszeile) => (z.beleg as Tagbeleg).waren;
/** Kette und Erhaltung allein aus den Zahlen der Zeilen, ohne die Prüfung des Moduls */
const nachgerechnet = (dorf: Seed, zeilen: readonly Versorgungszeile[], vor: Versorgungsstand | null = null) => {
  let alt = vor;
  for (const z of zeilen) {
    expect(Date.parse(z.bis)).toBe(Date.parse(dorf.created_at) + z.tag * 24 * H);
    if (z.art === "start") { expect(alt).toBeNull(); alt = stand(z); continue; }
    expect(z.tag).toBe(alt!.tag + 1);
    const lager: Partial<Record<Ware, [number, number]>> = { getreide: [alt!.getreide, z.getreide], mehl: [alt!.mehl, z.mehl], kaese: [alt!.kaese, z.kaese] };
    for (const w of WAREN) {
      const x = waren(z)[w], [a, b] = lager[w] ?? [0, 0];
      expect(a + x.erzeugt + x.aus - x.ein - x.verbraucht - x.verdorben, `${w} am Tag ${z.tag}`).toBe(b);
      for (const m of [a, b, ...Object.values(x)]) { expect(Number.isInteger(m)).toBe(true); expect(m).toBeGreaterThanOrEqual(0); }
    }
    expect(z.beleg.bewohner + z.beleg.waisen).toBe(z.esser);
    expect(z.bedarf).toBe((z.esser + z.gaeste) * 100);
    expect(z.ungedeckt).toBeGreaterThanOrEqual(0); expect(z.ungedeckt).toBeLessThanOrEqual(z.bedarf);
    alt = stand(z);
  }
};

describe("Anfangsbestand und erster Versorgungstag", () => {
  it("bestehendes Dorf: eine Startzeile am Tag davor mit dem Monat des Stichtags, dann der erste Dorftag, der nach dem Stichtag endet", () => {
    const s = orte.grain[0]!, T = Date.parse("2026-12-20T00:00:00Z"), g = Date.parse(s.created_at), erster = Math.floor((T - g) / TAG_MS) + 1;
    const { zeilen, offen } = versorgungszeilen(auftrag(s, T, g + erster * TAG_MS));
    expect(zeilen.map((z) => [z.art, z.tag])).toEqual([["start", erster - 1], ["tag", erster]]);
    expect(offen).toBe(0);
    const [a, b] = zeilen as [Versorgungszeile, Versorgungszeile];
    expect(a).toMatchObject({ getreide: 112 * 200 * b.esser, mehl: 0, kaese: 0, esser: b.esser, gaeste: 0, bedarf: 0, ungedeckt: 0, regel: 2, beleg: { monat: 12, tage: 112, jeTag: 200 * b.esser } });
    expect(b.esser).toBeGreaterThan(50);
    nachgerechnet(s, zeilen);
  });
  it("Gründung in jedem Monat, alle drei Siedlungstypen: Anfangsbestand am Tag 0 mit dem Gründungsmonat, Versorgung ab Tag 1", () => {
    for (const c of CHARAKTERE) for (let m = 0; m < 12; m++) {
      const s = { ...orte[c][0]!, created_at: new Date(Date.UTC(2027, m, 3 + m, 5, 30)).toISOString() }, g = Date.parse(s.created_at);
      const allein = { seeds: [s], purchases: [], blessings: [], charters: [], encounters: [], roads: [], votes: [], works: [], gifts: [] } as unknown as EconomyWorld;
      expect(townCharacter(s).main).toBe(c);
      const { zeilen } = versorgungszeilen(auftrag(s, Date.UTC(2026, 11, 20), g + 3 * TAG_MS + H, null, allein));
      expect(zeilen.map((z) => [z.art, z.tag]), `${c}, Monat ${m + 1}`).toEqual([["start", 0], ["tag", 1], ["tag", 2], ["tag", 3]]);
      expect(zeilen[1]!.esser).toBeGreaterThan(0);
      expect(zeilen[0]).toMatchObject({ getreide: E9[m]! * 200 * zeilen[1]!.esser, beleg: { monat: m + 1, tage: E9[m] } });
      nachgerechnet(s, zeilen);
    }
  }, 60000);
  it("der Anfangsbestand kommt genau einmal: mit gebuchtem Stand entsteht keine Startzeile mehr", () => {
    const s = orte.gateway[0]!, T = TAG_120 - 6 * TAG_MS, erste = versorgungszeilen({ ...auftrag(s, T, TAG_120), hoechstens: 1 }).zeilen;
    const { zeilen } = versorgungszeilen(auftrag(s, T, TAG_120, stand(erste.at(-1)!)));
    expect(zeilen.length).toBeGreaterThan(3);
    expect(zeilen.every((z) => z.art === "tag")).toBe(true);
    nachgerechnet(s, zeilen, stand(erste.at(-1)!));
  });
});

describe("Tageskette und Tagesgrenzen", () => {
  it("ein Tag wird mit seiner letzten Millisekunde fällig, nicht früher; ein Stichtag genau am Tagesende beginnt mit dem nächsten Tag", () => {
    const s = orte.workshop[0]!, g = Date.parse(s.created_at), T = g + 40 * TAG_MS;
    expect(versorgungszeilen(auftrag(s, T, g + 41 * TAG_MS - 1))).toEqual({ zeilen: [], offen: 0 });
    expect(versorgungszeilen(auftrag(s, T, g + 41 * TAG_MS)).zeilen.map((z) => z.tag)).toEqual([40, 41]);
    expect(versorgungszeilen(auftrag(s, T - 1, g + 41 * TAG_MS)).zeilen.map((z) => z.tag)).toEqual([39, 40, 41]);
  });
  it("Stichtag in der Zukunft oder alles gebucht: keine Zeile", () => {
    const s = orte.grain[1]!, g = Date.parse(s.created_at);
    expect(versorgungszeilen(auftrag(s, TAG_120 + 5 * TAG_MS, TAG_120))).toEqual({ zeilen: [], offen: 0 });
    expect(versorgungszeilen(auftrag(s, g + 20 * TAG_MS, g + 30 * TAG_MS + H, { tag: 30, getreide: 5, mehl: 0, kaese: 0 }))).toEqual({ zeilen: [], offen: 0 });
  });
  it("Nachholen von 40 Tagen in Aufrufen zu 7 (Vorgabe), 1 und 31 Tagen: lückenlos und Zeile für Zeile dasselbe", () => {
    const s = orte.grain[0]!, T = TAG_120 - 40 * TAG_MS;
    const lauf = (hoechstens?: number) => {
      const alle: Versorgungszeile[] = []; let nach: Versorgungsstand | null = null, offen = 1, vorher = Infinity;
      while (offen) {
        const r = versorgungszeilen({ ...auftrag(s, T, TAG_120, nach), ...(hoechstens ? { hoechstens } : {}) });
        expect(r.zeilen.filter((z) => z.art === "tag").length).toBeLessThanOrEqual(hoechstens ?? 7); expect(r.offen).toBeLessThan(vorher);
        alle.push(...r.zeilen); nach = stand(r.zeilen.at(-1)!); vorher = offen = r.offen;
      }
      return alle;
    };
    const sieben = lauf();
    expect(sieben.length).toBeGreaterThanOrEqual(41);
    expect(sieben.at(-1)!.tag).toBe(Math.floor((TAG_120 - Date.parse(s.created_at)) / TAG_MS));
    nachgerechnet(s, sieben);
    expect(lauf(1)).toEqual(sieben); expect(lauf(31)).toEqual(sieben);
  }, 60000);
});

describe("Zeilen aus wirklichen Dörfern", () => {
  it("alle drei Siedlungstypen, größtes und stillstes Dorf: Erhaltung je Ware, nichts negativ, Zeilen gleich dem Versorgungstag", () => {
    const groessen: number[] = [];
    for (const c of CHARAKTERE) for (const s of [orte[c][0]!, orte[c].at(-1)!]) {
      const a = auftrag(s, TAG_120 - 7 * TAG_MS, TAG_120), { zeilen } = versorgungszeilen(a);
      expect(zeilen).toHaveLength(8);
      nachgerechnet(s, zeilen);
      const start = zeilen[0]!, kette = versorgungskette({ dorf: s, weltAm: a.weltAm, vonTag: start.tag + 1, bisTag: start.tag + 7, bestand: { ...leererBestand(), getreide: start.getreide } });
      expect(zeilen.slice(1)).toEqual(kette.map(tageszeile));
      groessen.push(zeilen[1]!.esser);
    }
    expect(Math.min(...groessen)).toBeLessThan(200); expect(Math.max(...groessen)).toBeGreaterThan(500);
  }, 60000);
  it("Mangel ist nur ein Messwert: ein leerer Vorrat ändert Esser, Gäste, Bewohner und Felderträge der Folgetage nicht", () => {
    const s = orte.workshop[0]!, T = TAG_120 - 9 * TAG_MS, erste = versorgungszeilen({ ...auftrag(s, T, TAG_120), hoechstens: 1 }).zeilen.at(-1)!;
    const voll = versorgungszeilen(auftrag(s, T, TAG_120, { ...stand(erste), getreide: 1_000_000 })).zeilen, leer = versorgungszeilen(auftrag(s, T, TAG_120, { tag: erste.tag, getreide: 0, mehl: 0, kaese: 0 })).zeilen;
    expect(leer.some((z) => z.ungedeckt > 0)).toBe(true); expect(voll.every((z) => z.ungedeckt === 0)).toBe(true);
    const bild = (z: Versorgungszeile) => [z.tag, z.esser, z.gaeste, z.bedarf, (z.beleg as Tagbeleg).bewohner, waren(z).getreide.erzeugt];
    expect(leer.map(bild)).toEqual(voll.map(bild));
  });
  it("Waisen und Gäste nach den Beschlüssen: Waise isst ab dem Aufnahmetag und steht in den Essern, Gäste stehen getrennt; der Anfangsbestand zählt Waisen, keine Gäste", () => {
    const s = orte.grain[0]!, g = Date.parse(s.created_at), t = Math.floor((TAG_120 - g) / TAG_MS) - 6, at = g + t * TAG_MS - 2 * H;   // spät am Dorftag t
    const mit = { ...ein, encounters: [...ein.encounters.filter((e) => e.seed_id !== s.id), { id: "waise", seed_id: s.id, event: "orphan", choice: "adopt", cost: 40, created_at: new Date(at).toISOString() }] } as unknown as EconomyWorld;
    const tage = versorgungszeilen(auftrag(s, g + (t - 2) * TAG_MS, TAG_120, null, mit)).zeilen.slice(1);
    expect(tage.slice(0, 4).map((z) => [z.tag - t, (z.beleg as Tagbeleg).waisen])).toEqual([[-1, 0], [0, 1], [1, 1], [2, 1]]);
    expect(tage.some((z) => z.gaeste > 0)).toBe(true);
    const start = versorgungszeilen(auftrag(s, g + t * TAG_MS, TAG_120, null, mit)).zeilen;
    expect((start[1]!.beleg as Tagbeleg).waisen).toBe(1);
    expect(start[0]!.esser).toBe((start[1]!.beleg as Tagbeleg).bewohner + 1);
    expect(start[0]!.getreide).toBe(start[0]!.esser * 200 * (start[0]!.beleg as { tage: number }).tage);
  });
  it("abwesende Wanderer-Familien stehen nicht in den Zeilen", () => {
    const c0 = Date.parse("2027-02-10T07:30:00Z"), cut = c0 + 30 * TAG_MS;
    const mk = (id: string, x: number, c: number, ziel: string): Seed => ({ id, name: id, owner: "Anna Schulze", hue: 1, x, y: 500, user_id: "u" + id, created_at: new Date(c).toISOString(), roads: [{ target: ziel, at: c + (c === c0 ? 5 : 1) * TAG_MS }],
      bought: ["fisher", "hunter", "granary", "herbs"].map((item, i) => ({ item, at: c0 + (2 + i) * TAG_MS + 2 * H })) });
    const A = mk("vt-wa", 500, c0, "vt-wb"), W = [A, mk("vt-wb", 560, cut, "vt-wa")];
    let tage = 0;
    for (let d = 40; d <= 330 && tage < 3; d++) {
      const bis = tagesende(A, d); if (!leaversOf(A, W, bis).length) continue;
      const tt = townTiles(A, W, bis), zahl = (weg?: false) => (weg === false ? occupiedHomes(A, W, bis, tt.byKind, false) : occupiedHomes(A, W, bis, tt.byKind)).reduce((n, h) => n + h.size, 0);
      if (zahl() === zahl(false)) continue;
      tage++;
      const [z] = versorgungszeilen({ dorf: A, weltAm: () => W, stichtag: c0, jetzt: bis, nach: { tag: d - 1, getreide: 9000, mehl: 0, kaese: 0 } }).zeilen;
      expect((z!.beleg as Tagbeleg).bewohner).toBe(zahl()); expect(zahl()).toBeLessThan(zahl(false));
    }
    expect(tage).toBe(3);
  });
});

describe("Prüfung vor der Buchung", () => {
  const fall = () => { const s = orte.grain[0]!, a = auftrag(s, TAG_120 - 4 * TAG_MS, TAG_120); return { a, z: versorgungszeilen(a).zeilen }; };
  it("jede verfälschte Reihe wird ganz abgewiesen: Lücke, Reihenfolge, Tagesende, E9, Regelfassung, Bedarf, unvollendeter Tag, Bestand", () => {
    const { a, z } = fall(), [s, t1, t2] = z as [Versorgungszeile, Versorgungszeile, Versorgungszeile];
    const nein = (rows: unknown, re: RegExp, r = a) => expect(() => pruefeZeilen(r, rows as Versorgungszeile[]), String(re)).toThrow(re);
    expect(() => pruefeZeilen(a, z)).not.toThrow();
    nein([], /1 bis 32/); nein(Array.from({ length: 33 }, () => t1), /1 bis 32/); nein([s], /ohne ersten Versorgungstag/);
    nein([t1], /kette/); nein([s, t2], /kette/); nein([s, t2, t1], /kette/); nein([s, t1, t1], /kette/);
    nein([s, { ...t1, bis: new Date(Date.parse(t1.bis) + 1).toISOString() }], /tagesende/);
    nein([{ ...s, tag: s.tag - 1 }, t1], /tagesende/);
    nein([{ ...s, tag: s.tag - 1, bis: new Date(Date.parse(s.bis) - TAG_MS).toISOString() }, t1], /tag des anfangsbestands/);
    nein([{ ...s, beleg: { ...s.beleg, monat: 7 } }, t1], /E9/);
    nein([{ ...s, getreide: 0, beleg: { ...s.beleg, tage: 0 } }, t1], /E9/);
    nein([s, { ...t1, regel: 1 }], /regelfassung/);
    nein([s, { ...t1, bedarf: t1.bedarf + 100 }], /bedarf/);
    nein([s, { ...t1, getreide: t1.getreide + 1 }], /erhaltung: getreide/); nein([s, { ...t1, kaese: -1 }], /keine ganze Zahl: kaese/);
    nein([s, t1, null], /zeile fehlt/);
    nein(z, /noch nicht vollendet/, { ...a, jetzt: Date.parse(z.at(-1)!.bis) - 1 });
    nein([s, t1], /start nicht am Anfang/, { ...a, nach: stand(t1) });
    expect(zeilenfehler(t2, t1)).toBeNull();
  });
  it("fehlende Voraussetzungen sind Fehler, keine stille Annahme: Dorf fehlt in der Welt, ungültiger oder zu früher Stand, falsche Tageszahl", () => {
    const { a, z } = fall(), nach = stand(z[1]!);
    expect(() => versorgungszeilen({ ...a, weltAm: () => [] })).toThrow(/fehlt in der Welt/);
    expect(() => versorgungszeilen({ ...a, nach, weltAm: () => [] })).toThrow(/fehlt in der Welt/);
    for (const falsch of [{ getreide: -1 }, { mehl: 0.5 }, { kaese: NaN }, { tag: 1.5 }]) expect(() => versorgungszeilen({ ...a, nach: { ...nach, ...falsch } })).toThrow(/letzter Stand ungültig/);
    expect(() => versorgungszeilen({ ...a, nach: { ...nach, tag: z[0]!.tag } })).toThrow(/vor dem ersten Versorgungstag/);
    for (const hoechstens of [0, 32, 1.5]) expect(() => versorgungszeilen({ ...a, hoechstens })).toThrow(/1 bis 31 Tage/);
    expect(() => versorgungszeilen({ ...a, stichtag: NaN })).toThrow(/Stichtag/);
    expect(() => versorgungszeilen({ ...a, dorf: { ...a.dorf, created_at: "" } })).toThrow(/Gründungszeit/);
  });
  it("ein Weg: nur der Servercode der Versorgung baut Zeilen, nur der Kassenabgleich ruft ihn, und die Tabelle fragt kein Code direkt ab", () => {
    const suche = (was: string) => execSync(`grep -rlE --include=*.ts --include=*.tsx "${was}" src || true`, { encoding: "utf8" }).split("\n").filter((f) => f && !/\.test\.tsx?$/.test(f));
    expect(suche("versorgung/versorgungszeilen|[.]/versorgungszeilen").sort()).toEqual(["src/game/versorgung/lage.ts", "src/game/versorgung/zulassungen.ts", "src/lib/fortschreibung.server.ts", "src/lib/versorgung.server.ts"]);   // FT4 E1: nur für gekoppelte Karten, heute keine
    expect(suche("versorgung[.]server|versorgungVorbereiten|versorgungStichtag|versorgungAbgleich").sort()).toEqual(["src/lib/fortschreibung.server.ts", "src/lib/treasury.server.ts", "src/lib/versorgung.server.ts", "src/lib/versorgungslage.server.ts"]);
    expect(suche("[\\\"']versorgung(_book|sstand)[\\\"']")).toEqual(["src/lib/versorgung.server.ts"]);
    expect(suche("[\\\"']versorgung_(tage|pruefung)[\\\"']")).toEqual([]);
  });
});
