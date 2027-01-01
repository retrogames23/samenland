// Rittersitz (docs/rittersitz.md): Platzregel, eigene Bildebene, nachweislich ohne Wirkung auf Haushalte, Bauplan und Rang.
import ts from "typescript";
import { readdirSync, readFileSync } from "node:fs";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { canPlaceCivic } from "./civic-site";
import { L1_AGE } from "./founding-check";
import { householdsOf } from "./households";
import { LANGS } from "./i18n";
import { SITZ_UI } from "./lang/sitz";
import { rosterOf } from "./people";
import { rankInput, townRank } from "./rank";
import { natureBlocked } from "./render";
import { canPlaceSitz, SITZ_CORE, SITZ_ERRORS, SITZ_REACH } from "./rittersitz";
import { saplingSpots } from "./saplings";
import { setSitze, sitzAt, sitzTiles, type SitzRow } from "./sitz-ebene";
import { setRealm } from "./time";
import {
  canPlant,
  inSettlementPlan,
  MAP,
  MIN_SEED_DISTANCE,
  specialSites,
  structureAt,
  villagePlan,
  type Seed,
} from "./world";

const NOW = Date.UTC(2026, 11, 29, 12);
const seeds: Seed[] = [];
let s: Seed;
const frei: [number, number][] = [];
const row = (v: Seed, x: number, y: number): SitzRow => ({
  seed_id: v.id,
  x,
  y,
  created_at: new Date(NOW).toISOString(),
});
beforeAll(() => {
  setRealm("europe");
  for (let k = 0; k < 4000 && seeds.length < 4; k++) {
    const x = 300 + ((k * 137) % 200);
    const y = 300 + ((k * 89) % 200);
    if (canPlant(x, y, seeds) === null)
      seeds.push({
        id: `v${seeds.length}`,
        name: `V${seeds.length}`,
        owner: "o",
        user_id: `u${seeds.length}`,
        x,
        y,
        hue: 1,
        realm: "europe",
        created_at: new Date(NOW - [60, 40, 25, 80][seeds.length]! * 864e5).toISOString(),
      } as unknown as Seed);
  }
  s = seeds[0]!;
  for (let y = s.y - SITZ_REACH; y <= s.y + SITZ_REACH; y++)
    for (let x = s.x - SITZ_REACH; x <= s.x + SITZ_REACH; x++)
      if (canPlaceSitz(x, y, s, seeds, NOW, [], []) === null) frei.push([x, y]);
}, 120_000);
afterEach(() => setSitze([]));

describe("Platzregel", () => {
  it("jedes Dorf findet reichlich Platz, jede Kachel höchstens SITZ_REACH vom eigenen und mindestens SITZ_CORE von jedem Dorfplatz", () => {
    expect(frei.length).toBeGreaterThan(50);
    for (const [x, y] of frei)
      for (const [a, b] of sitzTiles(x, y)) {
        expect(Math.hypot(a - s.x, b - s.y)).toBeLessThanOrEqual(SITZ_REACH);
        for (const v of seeds)
          expect(Math.hypot(a - v.x, b - v.y)).toBeGreaterThanOrEqual(SITZ_CORE);
      }
    // ein selbst platzierter Kaufbau reicht höchstens 9 Kacheln weit, ein 2×2-Bau eine mehr nach hinten: nie bis zur Burg
    expect(9 + Math.SQRT2).toBeLessThan(SITZ_CORE);
    expect(MIN_SEED_DISTANCE - SITZ_REACH).toBeGreaterThanOrEqual(SITZ_CORE);
    expect(canPlaceSitz(s.x + SITZ_REACH + 1, s.y, s, seeds, NOW, [], [])).toBe("far");
  });
  it("kein geplanter Bauplatz irgendeines Dorfs liegt bis L1_AGE unter der Burg oder auf den fünf Kacheln dahinter", () => {
    const plan = new Set<number>();
    for (const v of seeds)
      for (const k of villagePlan(v, seeds, L1_AGE, NOW)!.tab.lots.keys()) plan.add(k);
    expect(plan.size).toBeGreaterThan(100);
    for (const [x, y] of frei)
      for (let j = -2; j <= 0; j++)
        for (let i = -2; i <= 0; i++) {
          if (i === -2 && j === -2) continue;
          expect(plan.has((y + j) * MAP + x + i), `${x},${y}`).toBe(false);
        }
  }, 120_000);
  it("nie auf Häusern, Wegen, Dorfkern, Bäumen, Wasser oder krummen Zahlen", () => {
    for (const [x, y] of frei)
      for (const [a, b] of sitzTiles(x, y)) {
        const st = structureAt(a, b, seeds, NOW);
        expect(!st || ["field", "pasture", "garden"].includes(st.kind)).toBe(true);
        expect(inSettlementPlan(a, b, s, L1_AGE)).toBe(false);
      }
    const [x, y] = frei[0]!;
    expect(canPlaceSitz(s.x, s.y, s, seeds, NOW, [], [])).not.toBeNull();
    for (const [a, b] of sitzTiles(x, y)) {
      expect(canPlaceSitz(x, y, s, seeds, NOW, [{ x: a, y: b }], [])).toBe("taken");
      expect(canPlaceSitz(x, y, s, seeds, NOW, new Map([[`${a},${b}`, 1]]), [])).toBe("taken");
    }
    expect(canPlaceSitz(x + 0.5, y, s, seeds, NOW, [], [])).toBe("ground");
  });
  it("einmal je Dorf; zwei Burgen überdecken sich nie", () => {
    const [x, y] = frei[0]!;
    expect(canPlaceSitz(x, y, s, seeds, NOW, [], [row(s, 5, 5)])).toBe("placed");
    const fremd = (i: number, j: number) =>
      canPlaceSitz(x, y, s, seeds, NOW, [], [row(seeds[1]!, x + i, y + j)]);
    for (const [i, j] of [
      [0, 0],
      [1, 1],
      [-2, 2],
    ] as const)
      expect(fremd(i, j)).toBe("taken");
    expect(fremd(3, 0)).toBeNull();
  });
});

/** Von Supabase erzeugt. Nennt jede Tabelle und Funktion, ist aber kein Nutzer, solange dort nur Typen und Aufzählungen stehen (`verstoesse`). */
const ERZEUGT = "src/integrations/supabase/types.ts";
/** Kennt der Quelltext den Sitz? Eines seiner Module in beliebigen Anführungszeichen, mit oder ohne Endung, seine Tabelle oder eine seiner Funktionen. */
const kenntSitz = (text: string) =>
  /(?:sitz-ebene|burg-ansicht|\/rittersitz)(?:\.[cm]?[jt]sx?)?["'`]|ritter_sitze|sitz_bauen/.test(
    text,
  );
/** Alles, was in den erzeugten Datentypen nicht stehen darf. Liest den Syntaxbaum: Erlaubt ist nur, was hier aufgezählt ist. */
function verstoesse(text: string): string[] {
  const datei = ts.createSourceFile("types.ts", text, ts.ScriptTarget.Latest, true);
  const schlecht: string[] = [];
  const melde = (grund: string, n: ts.Node) => {
    schlecht.push(`${grund}: ${n.getText(datei).slice(0, 80)}`);
  };
  // Syntaxfehler des gelesenen Baums selbst. TypeScript führt das Feld nicht in seinen öffentlichen Typen; fehlt es einmal, fällt das hier auf.
  const { parseDiagnostics } = datei as unknown as { parseDiagnostics?: readonly ts.Diagnostic[] };
  if (!parseDiagnostics) schlecht.push("Syntaxbaum: parseDiagnostics fehlt");
  for (const d of parseDiagnostics ?? [])
    schlecht.push(`Syntaxbaum: ${ts.flattenDiagnosticMessageText(d.messageText, " ")}`);
  const { diagnostics = [] } = ts.transpileModule(text, { reportDiagnostics: true });
  for (const d of diagnostics)
    schlecht.push(`Syntax: ${ts.flattenDiagnosticMessageText(d.messageText, " ")}`);
  const bezug = ts.preProcessFile(text, true, true);
  for (const f of [
    ...bezug.importedFiles,
    ...bezug.referencedFiles,
    ...bezug.typeReferenceDirectives,
  ])
    schlecht.push(`Verweis: ${f.fileName}`);
  /** Nur feste Werte: Objekte, Listen, Texte, Zahlen. */
  const fest = (n: ts.Node): void => {
    if (ts.isAsExpression(n) && n.type.getText(datei) === "const") return fest(n.expression);
    if (ts.isArrayLiteralExpression(n)) return n.elements.forEach(fest);
    if (ts.isObjectLiteralExpression(n))
      return n.properties.forEach((p) => {
        if (!ts.isPropertyAssignment(p) || !(ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)))
          return melde("kein fester Wert", p);
        if (/sitz/i.test(p.name.text)) melde("Sitz", p);
        fest(p.initializer);
      });
    if (ts.isStringLiteral(n) && /sitz/i.test(n.text)) return melde("Sitz", n);
    if (!ts.isStringLiteral(n) && !ts.isNumericLiteral(n)) melde("kein fester Wert", n);
  };
  let aufzaehlungen = 0;
  for (const a of datei.statements) {
    if (ts.isTypeAliasDeclaration(a) || ts.isInterfaceDeclaration(a)) continue;
    const [d, ...weitere] = ts.isVariableStatement(a) ? a.declarationList.declarations : [];
    if (
      ts.isVariableStatement(a) &&
      a.declarationList.flags & ts.NodeFlags.Const &&
      d?.initializer &&
      !weitere.length &&
      d.name.getText(datei) === "Constants"
    ) {
      aufzaehlungen++;
      fest(d.initializer);
    } else melde("Laufzeitcode", a);
  }
  if (aufzaehlungen !== 1) schlecht.push(`Constants ${aufzaehlungen}-mal`);
  return schlecht;
}

describe("eigene Bildebene", () => {
  it("vier Kacheln, sperrt andere Bauten und Pflanzungen, keine Wildnis darunter", () => {
    const [x, y] = frei.find(
      ([a, b]) => canPlaceCivic("spital", a, b, s, seeds, NOW, []) === null,
    )!;
    expect(sitzAt(x, y)).toBeUndefined();
    setSitze([row(s, x, y)]);
    expect(sitzTiles(x, y).map(([a, b]) => sitzAt(a, b)?.seed_id)).toEqual(Array(4).fill(s.id));
    expect(sitzAt(x + 1, y)).toBeUndefined();
    expect(natureBlocked(x - 1, y - 1, new Set())).toBe(true);
    expect(canPlaceCivic("spital", x, y, s, seeds, NOW, [])).toBe("taken");
    const setzling = saplingSpots(s, seeds, () => false, NOW);
    expect(setzling.some(([a, b]) => !!sitzAt(a, b))).toBe(false);
  });
  it("Haushalte, Bewohner, Posten, Bauplan, Sonderbauten und Rang sind mit und ohne Burg gleich", () => {
    // zwei gleiche Welten mit eigenen Kennungen im Speicher: kein Ergebnis kommt aus dem Zwischenspeicher der anderen
    const bild = () => {
      const w = seeds.map((v) => ({ ...v, name: `${v.name}${Math.random()}` }) as Seed);
      const v = w[0]!;
      const kern = (p: object) =>
        JSON.stringify(p, (k, x) => (k === "seed" || k === "name" ? undefined : x));
      return [
        kern(householdsOf(v, w, NOW)),
        kern(rosterOf(v, w, NOW)),
        kern([...villagePlan(v, w, L1_AGE, NOW)!.tab.lots]),
        kern([...specialSites(v)]),
        kern(rankInput(v, w, NOW)),
        townRank(v, w, NOW),
      ];
    };
    const ohne = bild();
    setSitze(seeds.map((v, i) => row(v, frei[i * 9]![0], frei[i * 9]![1])));
    expect(bild()).toEqual(ohne);
  }, 120_000);
  it("kein Rechenweg liest den Sitz: Nur Anzeige, Platzprüfung, Standortsuche und sein eigener Serverweg kennen ihn", () => {
    const wer: string[] = [];
    const lauf = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = `${dir}/${e.name}`;
        if (e.isDirectory()) lauf(p);
        else if (p !== ERZEUGT && /\.[cm]?[jt]sx?$/.test(e.name) && !/\.test\./.test(e.name))
          if (kenntSitz(readFileSync(p, "utf8"))) wer.push(p);
      }
    };
    lauf("src");
    expect(wer.sort()).toEqual([
      "src/components/Game.tsx",
      "src/game/animals.ts", // Tiere der Anzeige
      "src/game/apple-tree.ts", // gemalte Apfelbäume der Gärten
      "src/game/burg-ansicht.ts", // Lageschicht: verlegt nur das Bild
      "src/game/chronicle.ts", // wohin die Kamera fliegt
      "src/game/economy-world.ts", // reicht die Burgkacheln an die Standortsuche weiter (mitBurgen), sonst nichts
      "src/game/goods.ts", // Arbeitsorte im Gebäudefenster
      "src/game/huts.ts", // verlassene Hütten: wo eine gezeichnet wird
      "src/game/inspect.ts", // Antippen
      "src/game/lang/sitz.ts", // nur der Typ der Fehlercodes
      "src/game/people.ts", // Laufwege der gezeichneten Leute
      "src/game/relocate.ts", // Platzsperre für andere Bauten
      "src/game/render.ts",
      "src/game/rittersitz.ts",
      "src/game/saplings.ts", // Platzsperre für Setzlinge
      "src/game/supporter.ts", // Schmuck der Unterstützer
      "src/game/tile-info.ts", // Kachelauskunft
      "src/lib/civic-place.server.ts", // Platzsperre für Gemeindebauten
      "src/lib/sitz.server.ts",
    ]);
  });
  it("die Suche erkennt jede Schreibweise", () => {
    for (const q of [
      'import { sitze } from "@/game/sitz-ebene";',
      "import { sitze } from './sitz-ebene';",
      'import { sitze } from "./sitz-ebene.ts";',
      "const m = await import(`./burg-ansicht`);",
      'export * from "../game/rittersitz";',
      "import './rittersitz.js'",
      "db.from('ritter_sitze')",
      "db.rpc(`sitz_bauen`)",
    ])
      expect(kenntSitz(q), q).toBe(true);
    for (const q of [
      'import { x } from "./sitzung";',
      'import bild from "@/assets/rittersitz-licht.webp";',
    ])
      expect(kenntSitz(q), q).toBe(false);
  });
  it("die erzeugten Datentypen sind ausgenommen, weil dort nur Typen und Aufzählungen stehen", () => {
    expect(verstoesse(readFileSync(ERZEUGT, "utf8"))).toEqual([]);
  });
  it("ein Syntaxfehler in den erzeugten Datentypen fällt schon am Syntaxbaum auf", () => {
    const rest = "export const Constants = {} as const;\n";
    const amBaum = (text: string) => verstoesse(text).filter((v) => v.startsWith("Syntaxbaum: "));
    expect(amBaum(`export type A = { x: string };\n${rest}`)).toEqual([]);
    // Nur Typen und Constants: Außer dem Syntaxfehler ist hier nichts unzulässig.
    for (const kaputt of [
      "export type A = { x: };",
      "export type A = { x: string;",
      "export type = string;",
    ])
      expect(amBaum(`${rest}${kaputt}`), kaputt).not.toEqual([]);
  });
  it("jeder andere Inhalt in den erzeugten Datentypen fällt auf", () => {
    const gut =
      'export type Database = { ritter_sitze: { x: number } };\nexport const Constants = { public: { Enums: { app_role: ["admin", "user"] } } } as const;\n';
    expect(verstoesse(gut)).toEqual([]);
    // Zeilenumbrüche, Einrückung und Kommentare ändern nichts am Urteil.
    expect(verstoesse(`/* import x */\n${gut.replace(/ = /g, "\n  =\n  ")}`)).toEqual([]);
    for (const zusatz of [
      'import { sitze } from "@/game/sitz-ebene";',
      'import type { Sitz } from "@/game/rittersitz";',
      'import "@/game/sitz-ebene"',
      'export * from "@/game/sitz-ebene";',
      'export { sitze } from "@/game/sitz-ebene";',
      'export type A = import("@/game/rittersitz").Sitz;',
      '/// <reference path="../../game/sitz-ebene.ts" />',
      'const lies = (db: any) => db.from("ritter_sitze");',
      "  export   const\n lies = 1;",
      "let n = 0;",
      "function f() {}",
      "export default {};",
      "enum E { A }",
      "namespace N { export const a = 1 }",
      "declare module 'x' {}",
      'globalThis.sitz = "x";',
      '(() => fetch("/x"))();',
      "if (true) { }",
      "export const Constants = {};",
      "export type = ;",
    ])
      expect(verstoesse(`${zusatz}\n${gut}`), zusatz).not.toEqual([]);
    for (const inhalt of [
      '{ a: "ritter_sitze" } as const',
      "{ sitz_bauen: 1 } as const",
      "{ a: lies() } as const",
      "{ ...andere } as const",
      "{ get a() { return 1; } } as const",
      "{ [`a${1}`]: 1 } as const",
      "{ a: Database } as const",
      "andere",
    ])
      expect(verstoesse(`export const Constants = ${inhalt};`), inhalt).not.toEqual([]);
    expect(verstoesse("export let Constants = {};")).not.toEqual([]);
    expect(verstoesse("export type A = 1;")).not.toEqual([]); // Aufzählungen fehlen: Form geändert, neu ansehen
  });
});

it("Texte: acht Sprachen, jeder Fehler hat einen Satz, keiner nennt einen Vorteil als Gegenwert", () => {
  expect(Object.keys(SITZ_UI).sort()).toEqual([...LANGS].sort());
  for (const [l, u] of Object.entries(SITZ_UI)) {
    expect(Object.keys(u.err).sort(), l).toEqual([...SITZ_ERRORS, "denied"].sort());
    for (const v of [...Object.values(u.err), u.of("Birkenau"), u.status, u.ask])
      expect(v.trim().length, l).toBeGreaterThan(4);
  }
  expect(SITZ_UI.de.status).toContain("Vorteile bringt sie keine");
});
