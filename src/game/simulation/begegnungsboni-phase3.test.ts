// Begegnungsboni – Phase 3: the full economy model (engine.ts with the built rules: roads, purchases, monuments,
// sickness, chest caps and decay, wood/stone, Kontor, Ankauf, Gemeindebauten, Stiftungen) with and without encounter
// effects, on identical villages. Offline analysis (Testebene 3). Output: /tmp/begegnungsboni-phase3.json.
// Select runs with BONI_ONLY=<location>,<profile> (comma separated filters), days with BONI_DAYS.
import { it } from "vitest";
import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { simulate } from "./engine";
import { PROFILES } from "./profiles";
import { installProposedGrowth, type EncounterOptions } from "./encounter-sim";
import type { ProfileKey } from "./types";

const DAYS = Number(process.env["BONI_DAYS"] ?? 600);
const ALL = { growth: true, health: true, resources: true, newGrowth: true };
const SCEN: Record<string, EncounterOptions | null> = {
  "ohne Begegnungen": null,
  "nur kostenlose Antworten": { accept: 0, growth: true },
  "elf Boni, 100 %": { accept: 1, growth: true },
  "elf Boni, 50 %": { accept: 0.5, growth: true },
  "elf Boni, 25 %": { accept: 0.25, growth: true },
  "Gesamtpaket, 100 %": { accept: 1, ...ALL },
  "Gesamtpaket, 50 %": { accept: 0.5, ...ALL },
  "Gesamtpaket, 25 %": { accept: 0.25, ...ALL },
  "nur neue Felder, 50 %": { accept: 0.5, growth: false, health: true, resources: true, newGrowth: true },
  "elf Boni, 100 %, Preis nach Steuer": { accept: 1, growth: true, priceByTax: 300 },
  "elf Boni, 50 %, Preis nach Steuer": { accept: 0.5, growth: true, priceByTax: 300 },
  "elf Boni + Rohstoffe v2, 100 %": { accept: 1, growth: true, resources: true, v2: true },
  "elf Boni + Rohstoffe v2, 50 %": { accept: 0.5, growth: true, resources: true, v2: true },
  "elf Boni + Allmende, 100 %": { accept: 1, growth: true, commons: true },
  "elf Boni + Allmende, 50 %": { accept: 0.5, growth: true, commons: true },
  "Krankheit messen (nur kostenlose Antworten)": { accept: 0, growth: true },
  "Rohstoffe v3 ohne Pause, 100 %": { accept: 1, growth: true, resources: true, v3: true },
  "Rohstoffe v3 Pause 14, 100 %": { accept: 1, growth: true, resources: true, v3: true, resPause: 14 },
  "Rohstoffe v3 ohne Pause, 50 %": { accept: 0.5, growth: true, resources: true, v3: true },
  "Rohstoffe v3 Pause 14, 50 %": { accept: 0.5, growth: true, resources: true, v3: true, resPause: 14 },
  "Paket final, 100 %": { accept: 1, growth: true, newGrowth: true, resources: true, v3: true, resPause: 14, commons: true },
  "Paket final, 50 %": { accept: 0.5, growth: true, newGrowth: true, resources: true, v3: true, resPause: 14, commons: true },
};
it("Begegnungsboni Phase 3: vollständiges Modell", () => {
  const only = (process.env["BONI_ONLY"] ?? "").split(",").filter(Boolean);
  const scen = (process.env["BONI_SCEN"] ?? "").split("|").filter(Boolean);
  const file = "/tmp/begegnungsboni-phase3.json";
  const out: Record<string, unknown>[] = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
  const restore = installProposedGrowth();
  try {
    for (const location of ["grain", "workshop", "gateway"]) for (const profile of ["regelmaessig", "gelegenheit", "sparsam"] as ProfileKey[]) {
      if (only.length && !(only.includes(location) && only.includes(profile))) continue;
      for (const [name, enc] of Object.entries(SCEN)) {
        if (scen.length && !scen.includes(name)) continue;
        if (out.some((r) => r["ort"] === location && r["spieler"] === profile && r["szenario"] === name && r["tage"] === DAYS)) continue;
        const t0 = Date.now();
        const r = simulate({ profile: PROFILES[profile], charter: "trade", location, days: DAYS, built: true, ...(enc ? { encounters: enc } : {}) });
        const at = (d: number) => r.daily[Math.min(d, r.daily.length) - 1]!;
        const tax = r.daily.reduce((a, x) => a + x.tax, 0);
        out.push({ ort: location, spieler: profile, szenario: name, tage: DAYS, sekunden: Math.round((Date.now() - t0) / 1000),
          hansestadtTag: r.hansestadtDay, rangTage: r.rankDays, haushalte: [180, 360, DAYS].map((d) => at(d).households),
          steuerSumme: tax, steuerAmEnde: at(DAYS).tax, einnahmen: r.gross, verfall: r.lost, ausgaben: r.spent, kasseEnde: r.finalBalance, investiert: at(DAYS).invested,
          vermoegen: r.finalBalance + at(DAYS).invested, ueberlaufTage: r.overflowDays,
          kontor: r.built?.kontor, ankauf: r.built?.ankauf, lager: r.built?.stock, begegnungen: r.encounters ?? null });
        writeFileSync(file, JSON.stringify(out, null, 1));
      }
    }
  } finally { restore(); }
});
