// Reiht die zurückgestellten Migrationen der Versorgung (0227 Stichtag, 0228 Schonfrist) wieder ein. Ablauf: docs/versorgung-zurueckgestellt.md.
//
//   node scripts/versorgung-einreihen.cjs <when des jüngsten Eintrags aus dem PRODUKTIONSJOURNAL>
//
// Nur auf einem Zweig vom aktuellen `main`, wenn dort nichts aussteht: Der letzte Eintrag muss eine Begleitmigration (SELECT 1;) sein und
// dieselbe Zeitkennung haben wie der jüngste Eintrag der Produktion. Die Dateien bekommen die nächsten zwei freien Nummern, ihr Inhalt bleibt
// unverändert. Es ändert alles oder nichts: Bei jedem Fehler steht der alte Zustand wieder da. Es führt keine Migration aus.
const { createHash } = require("node:crypto");
const { join } = require("node:path");

const ABLAGE = "docs/sql/0227-0228/zurueckgestellt/";
/** Reihenfolge ist Pflicht: 0228 ersetzt eine Funktion, deren alte Fassung 0227 verlangt. */
const PAKET = [
  ["0227_ft4_e1_oeffentlicher_stichtag", "e40fd7298fd2dfec8a0197a14ecab24f99d397105e3880fb809aa21852ec3f35"],
  ["0228_ft4_e1_schonfrist_45", "31b6a034fb1c61aa11328471a8b9824f9ad563425f915a0ea0532afaec8f9155"],
];
const sha256 = (inhalt) => createHash("sha256").update(inhalt).digest("hex");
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
    const ist = sha256(ablage(t));
    if (ist !== soll) throw new Error(`STOPP: ${t}.sql ist nicht die geprüfte Fassung (${ist})`);
    return [t, String(letzter.idx + 1 + i).padStart(4, "0") + t.slice(4)];
  });
  const neu = namen.map(([, tag], i) => ({ idx: letzter.idx + 1 + i, version: "7", when: jetzt + i, tag, breakpoints: true }));
  return { journal: { ...journal, entries: [...e, ...neu] }, namen };
}

/**
 * Führt die Einreihung unter `wurzel` aus: ganz oder gar nicht. Erst wird alles gelesen und geprüft, dann das neue Journal vollständig in eine
 * Nebendatei geschrieben, dann werden die zwei Dateien verschoben und zuletzt das Journal in einem Schritt ersetzt. Scheitert etwas, steht danach
 * wieder jede Datei an ihrem alten Platz. `fs` ist nur für die Fehlertests austauschbar.
 */
function reiheEin(wurzel, produktion, jetzt, fs = require("node:fs")) {
  const pfad = (...t) => join(wurzel, ...t), ORT = "drizzle/migrations";
  const J = pfad(ORT, "meta/_journal.json"), NEU = `${J}.neu`;
  const quelle = (t) => pfad(ABLAGE, `${t}.sql`), ziel = (t) => pfad(ORT, `${t}.sql`);

  // 1) Voraussetzungen; bis hierher wird nichts geändert
  if (fs.existsSync(NEU)) throw new Error(`STOPP: ${NEU} liegt noch von einem abgebrochenen Lauf da. Mit git prüfen`);
  const fehlt = PAKET.map(([t]) => quelle(t)).filter((q) => !fs.existsSync(q) || !fs.lstatSync(q).isFile());
  if (fehlt.length) throw new Error(`STOPP: In der Ablage fehlt ${fehlt.join(", ")}. Nichts geändert`);
  const altesJournal = fs.readFileSync(J, "utf8");
  const { journal, namen } = eingereiht(
    JSON.parse(altesJournal), produktion, (t) => fs.readFileSync(ziel(t), "utf8"), (t) => fs.readFileSync(quelle(t)), jetzt);
  const nummern = namen.map(([, neu]) => neu.slice(0, 5));
  const belegt = fs.readdirSync(pfad(ORT)).filter((f) => nummern.some((n) => f.startsWith(n)));
  if (belegt.length) throw new Error(`STOPP: Die Nummer ist schon belegt: ${belegt.join(", ")}. Nichts geändert`);

  // 2) Ändern
  const text = JSON.stringify(journal, null, 2) + "\n";
  try {
    fs.writeFileSync(NEU, text, { flag: "wx" });
    if (fs.readFileSync(NEU, "utf8") !== text) throw new Error("Das neue Journal ist unvollständig geschrieben");
    for (const [alt, neu] of namen) fs.renameSync(quelle(alt), ziel(neu));
    for (const [i, [, neu]] of namen.entries())
      if (sha256(fs.readFileSync(ziel(neu))) !== PAKET[i][1]) throw new Error(`${neu}.sql ist nach dem Verschieben verändert`);
    fs.renameSync(NEU, J); // der letzte Schritt; das Journal ist immer entweder ganz alt oder ganz neu
  } catch (f) {
    // 3) Zurück. Maßgeblich ist, was wirklich daliegt, nicht, welcher Schritt sich gemeldet hat.
    const offen = [];
    const zurueck = (was, tu) => { try { tu(); } catch (g) { offen.push(`${was} (${g.message})`); } };
    for (const [alt, neu] of [...namen].reverse())
      zurueck(`${neu}.sql zurück nach ${ABLAGE}`, () => { if (fs.existsSync(ziel(neu)) && !fs.existsSync(quelle(alt))) fs.renameSync(ziel(neu), quelle(alt)); });
    zurueck("Journal zurück auf den alten Inhalt", () => { if (fs.readFileSync(J, "utf8") !== altesJournal) fs.writeFileSync(J, altesJournal); });
    zurueck(`${NEU} löschen`, () => fs.rmSync(NEU, { force: true }));
    if (offen.length) throw new Error(`STOPP: ${f.message}. ACHTUNG, nicht alles ist zurückgestellt, von Hand nachholen: ${offen.join("; ")}`, { cause: f });
    throw new Error(`STOPP: ${f.message}. Der ursprüngliche Zustand ist wiederhergestellt`, { cause: f });
  }
  return { journal, namen };
}

module.exports = { eingereiht, reiheEin, PAKET, ABLAGE };

if (require.main === module) {
  const when = process.argv[2];
  try {
    if (!/^\d{13}$/.test(when ?? "")) throw new Error("Aufruf: <when des jüngsten Eintrags aus dem Produktionsjournal>");
    const { journal } = reiheEin(join(__dirname, ".."), Number(when), Date.now());
    console.log(journal.entries.slice(-3).map((x) => `${x.tag} ${x.when}`).join("\n"));
  } catch (f) {
    console.error(f.message);
    process.exit(1);
  }
}
