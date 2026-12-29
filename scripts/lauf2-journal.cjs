// Neue Zeitkennung (`when`) für 0230, 0231 und 0232, frühestens nach Lauf 1. Ablauf: docs/lauf2-0230-0232.md, Schritt 3.
//
//   node scripts/lauf2-journal.cjs <Basis> <Migration> <when von 0229 aus dem PRODUKTIONSJOURNAL>
//   node scripts/lauf2-journal.cjs origin/main 0230_mark_schutz 1799…
//
// Schreibt drizzle/migrations/meta/_journal.json als Journal der Basis (Zielzweig des PR) plus diesen einen Eintrag. Es bricht ab, solange
// die Begleitmigration nach 0228 nicht auf der Basis liegt oder ihre Zeitkennung nicht die der Produktion ist. Führt keine Migration aus.
const { createHash } = require("node:crypto");

/** Der freigegebene Inhalt von Lauf 2 in seiner Reihenfolge. */
const PAKET = [
  ["0230_mark_schutz", "3e05682a05e13ea2267b0dcd1dd07e890ab9f960b12643d9144d71977204867d"],
  ["0231_story_state", "9206af21573ccfd92fddf5bfaaba627d34c8e0647b0338be88d457a8eb0ddd3f"],
  ["0232_ritter_sitze", "de9ecc290329b4a620c36c5439734671bd66e8e8e2e6d84e3458c23da3cb92ae"],
];
const VOR = "0228_ft4_e1_schonfrist_45";
const nurSelect1 = (sql) => sql.replace(/--.*$/gm, "").trim() === "SELECT 1;";

/** Journal der Basis plus `tag` mit der Zeitkennung `jetzt`; wirft bei jeder Abweichung vom geplanten Stand. */
function erneuert(basis, tag, produktion, sqlVon, jetzt) {
  const e = basis.entries;
  const platz = PAKET.findIndex(([t]) => t === tag);
  if (platz < 0) throw new Error(`${tag} gehört nicht zu Lauf 2`);
  const vor = e.findIndex((x) => x.tag === VOR);
  const begleit = e[vor + 1];
  if (vor < 0 || !begleit || PAKET.some(([t]) => t === begleit.tag))
    throw new Error(
      "STOPP: Die Begleitmigration von Lauf 1 (0229) liegt nicht auf der Basis. Lauf 1 ist nicht erledigt",
    );
  if (!nurSelect1(sqlVon(begleit.tag)))
    throw new Error(`STOPP: ${begleit.tag} ist keine Begleitmigration (SELECT 1;)`);
  if (begleit.when !== produktion)
    throw new Error(
      `STOPP: ${begleit.tag} hat im Repository when ${begleit.when}, genannt aus der Produktion wurde ${produktion}`,
    );
  const danach = e.slice(vor + 2).map((x) => x.tag);
  const soll = PAKET.slice(0, platz).map(([t]) => t);
  if (danach.join() !== soll.join())
    throw new Error(
      `STOPP: Auf der Basis stehen nach ${begleit.tag}: ${danach.join(", ") || "nichts"}; erwartet: ${soll.join(", ") || "nichts"}`,
    );
  const hash = createHash("sha256").update(sqlVon(tag)).digest("hex");
  if (hash !== PAKET[platz][1])
    throw new Error(`STOPP: ${tag}.sql ist nicht die geprüfte Fassung (${hash})`);
  const steigt = e.slice(vor).every((x, i, a) => i === 0 || x.when > a[i - 1].when);
  if (!steigt || !(jetzt > e.at(-1).when))
    throw new Error(
      "STOPP: Die Zeitkennungen steigen nicht streng. Erst die Basis erneuern, Systemuhr prüfen",
    );
  return {
    ...basis,
    entries: [
      ...e,
      { idx: Number(tag.slice(0, 4)), version: "7", when: jetzt, tag, breakpoints: true },
    ],
  };
}

module.exports = { erneuert, PAKET };

if (require.main === module) {
  const { execFileSync } = require("node:child_process");
  const { existsSync, readFileSync, writeFileSync } = require("node:fs");
  const [ref, tag, when] = process.argv.slice(2);
  const ORT = "drizzle/migrations/";
  try {
    if (!ref || !tag || !/^\d{13}$/.test(when ?? ""))
      throw new Error("Aufruf: <Basis> <Migration> <when von 0229 aus dem Produktionsjournal>");
    const git = (pfad) => execFileSync("git", ["show", `${ref}:${pfad}`], { encoding: "utf8" });
    const basis = JSON.parse(git(`${ORT}meta/_journal.json`));
    const sqlVon = (t) =>
      t === tag && existsSync(`${ORT}${t}.sql`)
        ? readFileSync(`${ORT}${t}.sql`, "utf8")
        : git(`${ORT}${t}.sql`);
    const neu = erneuert(basis, tag, Number(when), sqlVon, Date.now());
    writeFileSync(`${ORT}meta/_journal.json`, JSON.stringify(neu, null, 2) + "\n");
    console.log(
      neu.entries
        .slice(-5)
        .map((x) => `${x.tag} ${x.when}`)
        .join("\n"),
    );
  } catch (f) {
    console.error(f.message);
    process.exit(1);
  }
}
