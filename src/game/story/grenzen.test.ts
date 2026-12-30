/** Rollenspiel: Schichtgrenzen und Isolation vom übrigen Spiel, geprüft am Quelltext. */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve as pfad } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const HIER = dirname(fileURLToPath(import.meta.url));
const SRC = pfad(HIER, "../..");
const dateien = (d: string): string[] =>
  readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? dateien(p) : /\.tsx?$/.test(f) ? [p] : [];
  });
const lies = (f: string) => readFileSync(f, "utf8");
const code = (f: string) =>
  lies(f)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|\s)\/\/.*$/gm, "$1");
const MODULE = dateien(HIER).filter((f) => !f.endsWith(".test.ts"));
type Import = { von: string; nurTyp: boolean };
const importe = (f: string): Import[] => [
  ...[...code(f).matchAll(/(?:import|export)\s+(type\s+)?[^;"]*?from\s+"([^"]+)"/g)].map((m) => ({
    von: m[2]!,
    nurTyp: !!m[1],
  })),
  ...[...code(f).matchAll(/import\s*\(\s*"([^"]+)"|import\s+"([^"]+)"/g)].map((m) => ({
    von: (m[1] ?? m[2])!,
    nurTyp: false,
  })),
];
/** Alle Module, die `start` zur Laufzeit lädt (reine Typimporte entfallen beim Übersetzen). */
function laedt(start: string, seen = new Set<string>()): Set<string> {
  if (seen.has(start)) return seen;
  seen.add(start);
  for (const i of importe(start)) {
    if (i.nurTyp) continue;
    const p = pfad(dirname(start), i.von);
    const ziel = [`${p}.ts`, join(p, "index.ts")].find((x) => MODULE.includes(x));
    if (!ziel) throw new Error(`${relative(HIER, start)} lädt ${i.von} außerhalb des Prototyps`);
    laedt(ziel, seen);
  }
  return seen;
}
const namen = (start: string) => [...laedt(join(HIER, start))].map((f) => relative(HIER, f)).sort();

describe("Schichten", () => {
  it("Regeln laden weder Szenen noch Texte, auch nicht mittelbar und nicht als Typ", () => {
    expect(namen("regeln/ritter.ts")).toEqual(["regeln/ritter.ts", "rules.ts"]);
    for (const f of ["rules.ts", "regeln/ritter.ts", "store.ts", "memory-store.ts", "service.ts"])
      for (const i of importe(join(HIER, f))) expect(i.von, f).not.toMatch(/szene|scene|text|talk/);
  });
  it("Dienst und Speicher laden nur Regeln", () => {
    expect(namen("service.ts")).toEqual(["rules.ts", "service.ts"]);
    expect(namen("memory-store.ts")).toEqual(["memory-store.ts", "rules.ts"]);
  });
  it("Szenen laden keine Texte, Texte weder Szenen noch Regeln", () => {
    expect(namen("szenen/index.ts").filter((f) => f.startsWith("texte/"))).toEqual([]);
    expect(namen("texte/index.ts").filter((f) => !f.startsWith("texte/"))).toEqual([]);
  });
  it("das Gespräch lädt weder Dienst noch Speicher", () => {
    expect(namen("talk.ts")).toEqual(["condition.ts", "known.ts", "scene.ts", "talk.ts"]);
  });
});

describe("Isolation", () => {
  it("der Prototyp lädt zur Laufzeit nichts vom übrigen Spiel", () => {
    for (const f of MODULE) expect(() => laedt(f)).not.toThrow();
  });
  it("kein Zugriff auf Netz, Browserspeicher, Gerätezeit oder Zufall", () => {
    for (const f of MODULE)
      expect(code(f), relative(HIER, f)).not.toMatch(
        /\bfetch\(|XMLHttpRequest|WebSocket|supabase|createServerFn|localStorage|sessionStorage|Date\.now|new Date|performance\.|Math\.random|process\.env/,
      );
  });
  it("der Server lädt nur Regeln, Dienst und Zeilenprüfung, keine Szenen und Texte", () => {
    const f = join(SRC, "lib/story.server.ts");
    for (const i of importe(f)) expect(i.von).not.toMatch(/szene|scene|text|talk/);
  });
  it("die Entwürfe aus RP5 (Müller, Quacksalber) sind nicht eingebaut", () => {
    for (const f of dateien(SRC).filter((x) => !x.startsWith(HIER)))
      for (const i of lies(f).matchAll(/from\s+"([^"]+)"|import\s*\(\s*"([^"]+)"/g))
        expect(i[1] ?? i[2], relative(SRC, f)).not.toMatch(
          /story\/(szenen|texte)(\/(index|de|en|mueller|quacksalber))?$/,
        );
  });
});
