// Vergleicht die Kachel-Entscheidungen zweier Läufe von `messlauf.mjs <name> "" flat` (vorher, nachher):
//   node scripts/perf/renderer-speicher/vergleich.mjs vorher.json nachher.json
// Je Haltepunkt müssen übereinstimmen: die Kacheln, die ein Bild halten, in der Reihenfolge des Zwischenspeichers (das ist
// die Reihenfolge der Verdrängung) samt Backauflösung; die Zahl der sichtbaren, zugelassenen und gebackenen Kacheln; die Zahl
// der bis dahin verdrängten Kacheln; das Bild (SHA-256 des PNG der Zeichenfläche). Die gezählten Bytes und das Budget dürfen
// sich nur um den Faktor unterscheiden, um den die Zählung umgestellt wurde (zwei Puffer je Kachel vorher, einer nachher).
import fs from "node:fs";
const [, , fa, fb] = process.argv;
const a = JSON.parse(fs.readFileSync(fa, "utf8")),
  b = JSON.parse(fs.readFileSync(fb, "utf8"));
let bad = 0;
const row = (i, what, x, y) => {
  bad++;
  console.log(
    `Haltepunkt ${i}: ${what} verschieden — ${JSON.stringify(x).slice(0, 120)} / ${JSON.stringify(y).slice(0, 120)}`,
  );
};
if (a.device !== b.device || a.stops.length !== b.stops.length) {
  console.log("Läufe nicht vergleichbar (Gerät oder Zahl der Haltepunkte)");
  process.exit(2);
}
const factors = new Set();
for (const [i, s] of a.stops.entries()) {
  const t = b.stops[i];
  if (!s.settled || !t.settled) row(i, "nicht eingeschwungen", s.settled, t.settled);
  if (s.keys.join("|") !== t.keys.join("|"))
    row(i, "gehaltene Kacheln oder ihre Reihenfolge", s.keys, t.keys);
  for (const k of ["entries", "visible", "admitted", "baked", "q", "evicted"])
    if (s[k] !== t[k]) row(i, k, s[k], t[k]);
  if (s.hash !== t.hash) row(i, "Bild", s.hash, t.hash);
  if (t.held) factors.add(s.held / t.held);
  factors.add(s.budget / t.budget);
}
const held = a.stops.map((s) => s.keys.length),
  adm = a.stops.map((s) => `${s.admitted}/${s.visible}`);
console.log(
  `${a.device}: ${a.stops.length} Haltepunkte; gehaltene Kacheln je Haltepunkt ${held.join(", ")}; zugelassen/sichtbar ${adm.join(", ")}; verdrängt bis zum Ende ${a.stops.at(-1).evicted}`,
);
console.log(
  `Budget ${(a.stops[0].budget / 2 ** 20).toFixed(0)} MB → ${(b.stops[0].budget / 2 ** 20).toFixed(0)} MB; Verhältnis der gezählten Bytes und des Budgets vorher/nachher: ${[...factors].join(", ")}`,
);
console.log(
  bad
    ? `${bad} Abweichung(en)`
    : "keine Abweichung: Kacheln, Reihenfolge, Zahlen und Bilder stimmen an jedem Haltepunkt überein",
);
process.exit(bad ? 1 : 0);
