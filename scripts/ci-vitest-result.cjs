// Reads vitest's JSON result: prints the totals, shows every failure as an annotation of the run, and fails on any
// failed, skipped or todo test. Used by .github/workflows/tests.yml.
const fs = require("fs");
const file = process.argv[2] || "vitest-result.json";
const label = process.argv[3] || "";
if (!fs.existsSync(file)) {
  console.log(
    `::error::${label}: ${file} fehlt – die Testsuite ist nicht bis zum Ergebnis gekommen`,
  );
  process.exit(1);
}
const r = JSON.parse(fs.readFileSync(file, "utf8"));
const esc = (s) =>
  String(s)
    .replace(/\u001b\[[0-9;]*m/g, "")
    .replace(/%/g, "%25")
    .replace(/\r/g, "%0D")
    .replace(/\n/g, "%0A");
const rel = (p) => String(p).replace(process.cwd() + "/", "");
const line = `Tests: ${r.numTotalTests}, bestanden ${r.numPassedTests}, fehlgeschlagen ${r.numFailedTests}, übersprungen ${r.numPendingTests}, todo ${r.numTodoTests}`;
console.log(`${label}: ${line}`);
if (process.env.GITHUB_ACTIONS) console.log(`::notice title=${esc(label)}::${esc(line)}`);
if (process.env.GITHUB_STEP_SUMMARY)
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${label}: ${line}\n`);
const failures = [];
for (const f of r.testResults || []) {
  const failed = (f.assertionResults || []).filter((a) => a.status === "failed");
  for (const a of failed)
    failures.push({
      file: rel(f.name),
      title: a.fullName,
      text: (a.failureMessages || []).join("\n"),
    });
  if (!failed.length && f.status === "failed")
    failures.push({ file: rel(f.name), title: "(Datei)", text: f.message || "" });
}
const skipped = [];
for (const f of r.testResults || [])
  for (const a of f.assertionResults || [])
    if (a.status === "pending" || a.status === "skipped" || a.status === "todo")
      skipped.push(`${rel(f.name)}: ${a.fullName}`);
// GitHub shows at most ten annotations per step: nine failures in full, the rest as one list
for (const x of failures.slice(0, 9))
  console.log(
    `::error file=${x.file},title=${esc(x.title).slice(0, 200)}::${esc(x.text.slice(0, 1500))}`,
  );
if (failures.length > 9)
  console.log(
    `::error title=${failures.length - 9} weitere Fehler::${esc(
      failures
        .slice(9)
        .map((x) => `${x.file}: ${x.title}`)
        .join("\n")
        .slice(0, 3000),
    )}`,
  );
if (skipped.length)
  console.log(
    `::error title=${skipped.length} übersprungene Tests – in der CI ein Fehler::${esc(skipped.slice(0, 40).join("\n"))}`,
  );
if (
  failures.length ||
  skipped.length ||
  r.numFailedTests > 0 ||
  r.numPendingTests > 0 ||
  r.numTodoTests > 0 ||
  !r.success
)
  process.exit(1);
