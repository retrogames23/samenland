/**
 * FT4 E1 – Messlauf zu docs/ft4-e1-zuzug.md (reine Simulation, kein Spielcode). Je Auftrag eine Zeile JSON auf der Standardausgabe.
 *   npx esbuild src/game/versorgung/kalibrierung/zuzug-lauf.ts --bundle --platform=node --format=cjs --alias:@=./src --outfile=/tmp/zuzug.cjs
 *   TZ=UTC node /tmp/zuzug.cjs regelmaessig,farm,grain,10,365[,Ertrag im ersten Jahr[,erster Versorgungstag]] … („frist“ = nach der Schonfrist wie im Spiel)      (Ertrag „ohne“ = ohne Kopplung)
 */
import { simulate } from "../../simulation/engine";
import { PROFILES } from "../../simulation/profiles";
import type { SimConfig } from "../../simulation/types";
import { GRUNDDORF_TEST } from "../grunddorf-ab";
import { KOPPLUNGSSTART_TEST } from "../kopplungsstart";
import { parameterSatz, pruefSatz, wert, type Parameter } from "../parameter";

// GRUNDDORF=1: Regelfassung 3 und jede Regel mit demselben Zeitpunkt ab der Gründung (docs/ft4-e1-grunddorf.md); GEBAUT=1: dazu Baustoffe, Gemeindebauten und Stiftungen
const NEU = !!process.env["GRUNDDORF"]; if (NEU) GRUNDDORF_TEST.ab = 0;
const P = parameterSatz(), miss = (f: number) => pruefSatz(Object.fromEntries(Object.keys(P).filter((k) => k.startsWith("saison_")).map((k) => [k, wert(P, k as never) * f])) as Parameter);
for (const auftrag of process.argv.slice(2)) {
  const [profil, satzung, ort, monat, tage, ertrag = "1", ab = "1"] = auftrag.split(",") as [string, string, string, string, string, string?, string?], jahr1 = ertrag === "1" || ertrag === "ohne" ? P : miss(Number(ertrag));
  const cfg = { profile: PROFILES[profil as keyof typeof PROFILES]!, charter: satzung, location: ort, days: Number(tage), start: new Date(Date.UTC(2027, Number(monat) - 1, 4)).toISOString(), neighbourDistance: 40, ...(process.env["GEBAUT"] ? { built: { geldpaket: true } } : {}) } as SimConfig;
  if (NEU) KOPPLUNGSSTART_TEST.ab = Date.parse(cfg.start!);
  const r = simulate(ertrag === "ohne" ? cfg : { ...cfg, zuzug: { ...(ab === "frist" ? {} : { ab: Number(ab) }), ertrag: (d) => (d <= 365 ? jahr1 : P) } }), z = r.zuzug ?? [], mangel = z.filter((x) => x.ungedeckt > 0);
  console.log(JSON.stringify({ auftrag, regel: NEU ? 3 : 2, ...(r.built ? { stiftungen: r.built.stift.closes } : {}), haushalte: [30, 90, 180, 270, 365, 500, 730].filter((d) => d <= r.days).map((d) => r.daily[d - 1]!.households), raenge: r.rankDays, mangeltage: mangel.length, letzter_mangel: mangel.at(-1)?.day ?? null, ungedeckt: mangel.reduce((n, x) => n + x.ungedeckt, 0) / 100,
    laengster_stillstand: z.reduce((a, x, i) => { const l = i && x.haushalte <= z[i - 1]!.haushalte ? a.l + 1 : 0; return { l, m: Math.max(a.m, l) }; }, { l: 0, m: 0 }).m, hoechster_zuzug_am_tag: z.reduce((m, x, i) => Math.max(m, i ? x.haushalte - z[i - 1]!.haushalte : 0), 0) }));
}
