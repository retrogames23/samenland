// Reiht die zurückgestellten Migrationen der Versorgung (0227 Stichtag, 0228 Schonfrist) wieder ein. Ablauf: docs/versorgung-zurueckgestellt.md.
//
//   node scripts/versorgung-einreihen.cjs <when des jüngsten Eintrags aus dem PRODUKTIONSJOURNAL>
//
// Nur auf einem Zweig vom aktuellen `main`, wenn dort nichts aussteht: Der letzte Eintrag muss eine Begleitmigration (SELECT 1;) sein und
// dieselbe Zeitkennung haben wie der jüngste Eintrag der Produktion. Die Dateien bekommen die nächsten zwei freien Nummern, ihr Inhalt bleibt
// unverändert. Das Werkzeug führt keine Migration aus.
const { createHash } = require("node:crypto");

const ABLAGE = "docs/sql/0227-0228/zurueckgestellt/";
/** Reihenfolge ist Pflicht: 0228 ersetzt eine Funktion, deren alte Fassung 0227 verlangt. */
const PAKET = [
  ["0227_ft4_e1_oeffentlicher_stichtag", "e40fd7298fd2dfec8a0197a14ecab24f99d397105e3880fb809aa21852ec3f35"],
  ["0228_ft4_e1_schonfrist_45", "31b6a034fb1c61aa11328471a8b9824f9ad563425f915a0ea0532afaec8f9155"],
];
const nurSelect1 = (sql) => sql.replace(/--.*$/gm, "").trim() === "SELECT 1;";

/** Neues Journal und die Umbenennungen [Datei in der Ablage, neuer Name]; wirft bei jeder Abweichung. */
function eingereiht(journal, produktion, sqlVon, ablage, jetzt) {
  const e = journal.entries, letzter = e.at(-1);
  if (PAKET.some(([t]) => e.some((x) => x.tag.slice(5) === t.slice(5)))) throw new Error("STOPP: Die Versorgung steht schon im Journal");
  if (!nurSelect1(sqlVon(letzter.tag)))
    throw new Error(`STOPP: ${letzter.tag} ist keine Begleitmigration. Auf main steht noch eine Migration aus`);
  if (letzter.when !== produktion)
    throw new Error(`STOPP: ${letzter.tag} hat im Repository when ${letzter.when}, genannt aus der Produktion wurde ${produktion}`);
  if (!(jetzt > letzter.when)) throw new Error("STOPP: Die Zeitkennung läge nicht nach dem letzten Eintrag. Systemuhr prüfen");
  const namen = PAKET.map(([t, soll], i) => {
    const ist = createHash("sha256").update(ablage(t)).digest("hex");
    if (ist !== soll) throw new Error(`STOPP: ${t}.sql ist nicht die geprüfte Fassung (${ist})`);
    return [t, String(letzter.idx + 1 + i).padStart(4, "0") + t.slice(4)];
  });
  const neu = namen.map(([, tag], i) => ({ idx: letzter.idx + 1 + i, version: "7", when: jetzt + i, tag, breakpoints: true }));
  return { journal: { ...journal, entries: [...e, ...neu] }, namen };
}

module.exports = { eingereiht, PAKET, ABLAGE };

if (require.main === module) {
  const { readFileSync, renameSync, writeFileSync } = require("node:fs");
  const ORT = "drizzle/migrations/", J = `${ORT}meta/_journal.json`, when = process.argv[2];
  try {
    if (!/^\d{13}$/.test(when ?? "")) throw new Error("Aufruf: <when des jüngsten Eintrags aus dem Produktionsjournal>");
    const lies = (ort) => (t) => readFileSync(`${ort}${t}.sql`, "utf8");
    const { journal, namen } = eingereiht(JSON.parse(readFileSync(J, "utf8")), Number(when), lies(ORT), lies(ABLAGE), Date.now());
    for (const [alt, neu] of namen) renameSync(`${ABLAGE}${alt}.sql`, `${ORT}${neu}.sql`);
    writeFileSync(J, JSON.stringify(journal, null, 2) + "\n");
    console.log(journal.entries.slice(-3).map((x) => `${x.tag} ${x.when}`).join("\n"));
  } catch (f) {
    console.error(f.message);
    process.exit(1);
  }
}
