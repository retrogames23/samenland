// Splits the test suite over the parallel jobs of .github/workflows/tests.yml and proves afterwards that nothing was left out. docs/ci-tests.md.
//
//   node scripts/ci-testaufteilung.cjs dateien <logik|datenbank> <teil> <teile>   prints the test files of one part
//   node scripts/ci-testaufteilung.cjs pruefen <ordner>                          checks the results of all parts
//
// "datenbank" = *.pg.test.ts(x) (needs PostgreSQL, runs on every version); "logik" = every other test file (runs once). The parts are balanced by
// the measured seconds in ci-testdauern.json; a file without an entry counts 1 s. Old numbers only make the parts uneven, never incomplete.
const fs = require("node:fs"), path = require("node:path");

const GRUPPEN = { logik: ["ohne"], datenbank: ["16", "17"] };
const istDatenbank = (f) => /\.pg\.(test|spec)\.tsx?$/.test(f);

/** Every test file of the regular suite: the same rule as include/exclude in vitest.config.ts. */
function alleDateien(wurzel) {
  return fs.readdirSync(path.join(wurzel, "src"), { recursive: true })
    .map((f) => "src/" + String(f).split(path.sep).join("/"))
    .filter((f) => /\.(test|spec)\.tsx?$/.test(f) && !f.startsWith("src/game/simulation/") && !f.includes("/node_modules/")).sort();
}
const gruppe = (dateien, name) => dateien.filter((f) => istDatenbank(f) === (name === "datenbank"));

/** Longest file first, each into the part that is shortest so far; the same input always gives the same parts. */
function aufteilen(dateien, dauern, teile) {
  const t = Array.from({ length: teile }, () => ({ summe: 0, dateien: [] })), d = (f) => dauern[f] ?? 1;
  for (const f of [...dateien].sort((a, b) => d(b) - d(a) || (a < b ? -1 : 1))) {
    const k = t.reduce((x, y) => (y.summe < x.summe ? y : x));
    k.dateien.push(f); k.summe += d(f);
  }
  return t.map((x) => x.dateien);
}

/** What is wrong with the results: [{ gruppe, version, name, ergebnis }]. Every file must have run exactly once per version of its group. */
function maengel(dateien, ergebnisse) {
  const aus = [];
  for (const [name, versionen] of Object.entries(GRUPPEN)) for (const v of versionen) {
    const lief = ergebnisse.filter((e) => e.gruppe === name && e.version === v).flatMap((e) => e.dateien), soll = gruppe(dateien, name);
    for (const f of soll) { const n = lief.filter((x) => x === f).length; if (n !== 1) aus.push(`${name} ${v}: ${f} lief ${n}-mal statt einmal`); }
    for (const f of new Set(lief)) if (!soll.includes(f)) aus.push(`${name} ${v}: ${f} gehört nicht in diese Gruppe`);
  }
  return aus;
}

module.exports = { alleDateien, aufteilen, gruppe, istDatenbank, maengel };

if (require.main === module) {
  const wurzel = path.join(__dirname, ".."), dateien = alleDateien(wurzel), [was, a, b, c] = process.argv.slice(2);
  if (was === "dateien") {
    const teil = Number(b), teile = Number(c);
    if (!GRUPPEN[a] || !Number.isInteger(teil) || !Number.isInteger(teile) || teil < 1 || teil > teile) throw new Error("Aufruf: dateien <logik|datenbank> <teil> <teile>");
    const liste = aufteilen(gruppe(dateien, a), JSON.parse(fs.readFileSync(path.join(__dirname, "ci-testdauern.json"), "utf8")), teile)[teil - 1];
    if (!liste.length) throw new Error("Dieser Teil ist leer"); // vitest without a file name would run everything
    console.log(liste.join("\n"));
  } else if (was === "pruefen") {
    // files: ergebnis-<gruppe>-<version>-<teil>/vitest-result.json
    const ergebnisse = [], summen = {}; let rot = 0;
    for (const o of fs.readdirSync(a).sort()) {
      const m = /^ergebnis-(logik|datenbank)-(\w+)-\d+$/.exec(o); if (!m) continue;
      const r = JSON.parse(fs.readFileSync(path.join(a, o, "vitest-result.json"), "utf8")), s = (summen[`${m[1]} ${m[2]}`] ??= { tests: 0, bestanden: 0 });
      s.tests += r.numTotalTests; s.bestanden += r.numPassedTests; if (!r.success || r.numPassedTests !== r.numTotalTests) rot++;
      ergebnisse.push({ gruppe: m[1], version: m[2], dateien: r.testResults.map((x) => { const p = String(x.name); return p.slice(p.lastIndexOf("/src/") + 1); }) });
    }
    for (const [k, s] of Object.entries(summen)) console.log(`Gesamt ${k}: Tests ${s.tests}, bestanden ${s.bestanden}`);
    const m = maengel(dateien, ergebnisse); for (const x of m.slice(0, 30)) console.log(`::error::${x}`);
    if (rot) console.log(`::error::${rot} Teile sind nicht vollständig grün`);
    if (m.length || rot) process.exit(1);
    console.log(`Vollständig: ${dateien.length} Testdateien, jede genau einmal je Version ihrer Gruppe`);
  } else throw new Error("Aufruf: dateien … | pruefen <ordner>");
}
