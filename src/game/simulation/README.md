# Economy simulation (offline tool)

- Run: `bun src/game/simulation/run.ts <profile|all> <charter|all> <location|base|probes|all> [days]` → one JSON per scenario in `$SIM_OUT` (default /tmp/sim-out).
- Summary: `bun src/game/simulation/report.ts <dir> <out.csv>`.
- Receipt check: `bun src/game/simulation/validate.ts <dumpDir>` recomputes stored `tax_receipts` from a JSON dump of the live tables (seeds, purchases, blessings, charters, encounters, roads, votes, works, gifts, receipts).
- Tests: `bunx vitest run src/game/simulation`.

**Game rules (imported unchanged):** `residentTax` (same call as treasury.server.ts), weddingDates (dowries), raids, townRank, all prices (ITEMS, MONUMENTS, CHEST_*, RANK_*, TITLE_*, TWIN_WORKS), rank/charter/way gates, quest and decree rewards, chest caps with the chronological cap of migration 0107 (tax → dowry → other credits → debits → raids).

**Model assumptions (profiles.ts / engine.ts):** login rhythm, reserve, purchase order (chest → care → guild → ranks → titles → civic → way → monuments), quests paid once their milestone rank is reached, decrees from Dorf on, wonder finds 50 Mark, visit gift 60 Mark, roads to two neighbours founded 60 days earlier on days 14 and 45, rank recounted every 10 days until Hansestadt (Hansestadt day ±10), realm europe. Not modelled: gifts, markets, encounters, referrals, twin works (750 Mark, reported separately).

**Saturation states:** 1 `strategyDoneDay` (profile's last purchase), 2 `unlockedDoneDay` (everything unlocked at the current rank bought), 3 `saturationDay` (every legal investment of the town bought) with `idleDays` until the end.

## Modell der gebauten Regeln (built.ts) – Wirtschaftsumbau P1–P3b und P4

`BUILT=1 bun src/game/simulation/run.ts <profile|all> <charter|all> <location|base|probes|all> [days]` (files get the suffix `-built`), or `simulate({ …, built: true })`.
Without `built` the engine is byte-identical to the money-only model (checked against `main` for three scenarios).

**Game rules (imported unchanged):** start stock, production and storage (`resourceRates`, `resourceDay`), material of every purchase and the Kontor (`materialOf`, `kontorQuote`), Ankauf (`ankaufMark`), Gemeindebauten (`CIVIC`, `civicNeed`, `civicLock`, `civicBudgetMax`, `kontorCost`, quota 4/3 a day up to 120/90, store kept 40/30), Marktbrunnen steps (`FOUNTAIN_PRICE`, `fountainDone`), Stiftungen (`stiftOpenLock`, `stiftPlan`, `stiftFreeQuota`, `stiftExtend`, `stiftCloseAllowed`, `stiftUntil`), the Waage and Stiftung factors (`waageFactor`). Effects act through the marker rows in `Seed.bought`, read by the game's own code (sickness, Kontor price, production, storage). The daily order follows DB `resource_refresh_at` / `civic_day`: production, Ankauf, quota, material pull.

**Checked against the database:** `src/lib/stiftung.pg.test.ts` "Modell ↔ Datenbank" books ten days with a fully paid stage in the real schema and in the model (four limit/chest cases): store, quota, material, every daily Kontor row, chest and completion are equal.

**Model assumptions (`BuiltOptions`, defaults in `BUILT_DEFAULTS`):** stage order Waage 1, Spital 1, Waage 2, Spital 2, Spital 3; Kontor limit = the full material price; on a login day half of the Mark above the reserve goes into the open stage before ordinary purchases; every standing Bau is endowed whenever allowed, with half of the Mark above the reserve; Steingrube and Marktbrunnen steps are bought when affordable (a Brunnen step only after the previous one is finished).
**Not modelled:** the map switches (`resources_since`, `ankauf_since`, `stift_since` — the rules act from the founding, as after a public activation), the Hochzeitspaket pending rule, raising a Kontor limit later, the player placing the site (G0), deposits in several instalments per day. Saturation states and `volume` still count only the money-only offer list.

First picture (regelmäßig, 365 days; `nur Geld` = without `built`):

| Standort / Satzung | Modell | Rang 2 / 3 / 4 / 5 (Tag) | Bürger | ausgegeben | verfallen | Anteil verfallen | Gemeindebauten fertig (Tag) | Stiftungen Spital + Waage | Ankauf (Mark) | Kontor Käufe / Bau / Stiftung |
|---|---|---|---|---|---|---|---|---|---|---|
| grain / farm | nur Geld | 30 / 110 / 360 / – | 2158 | 36080 | 478190 | 0.915 | – | – | – | – |
| grain / farm | gebaute Regeln | 30 / 110 / 360 / – | 2158 | 379413 | 141908 | 0.271 | waage1 84, spital1 118, waage2 161, spital2 207, spital3 260 | 16 + 20 | 15 | 1194 / 397 / 803 |
| workshop / craft | nur Geld | 30 / 140 / – / – | 1475 | 15330 | 433543 | 0.943 | – | – | – | – |
| workshop / craft | gebaute Regeln | 30 / 140 / – / – | 1475 | 328792 | 122218 | 0.266 | waage1 79, spital1 115, waage2 184, spital2 231, spital3 287 | 18 + 20 | 366 | 0 / 0 / 0 |
| gateway / trade | nur Geld | 20 / 250 / 360 / – | 1927 | 36180 | 358159 | 0.894 | – | – | – | – |
| gateway / trade | gebaute Regeln | 20 / 250 / 360 / – | 1927 | 308475 | 89784 | 0.225 | waage1 70, spital1 107, waage2 290, spital2 335 | 18 + 20 | 0 | 1806 / 1301 / 2469 |

The rank days and the population are the same in both models in these runs; the built rules take up most of the Mark that the money-only model loses at the chest cap. This is a first run of the tool, not the validation V1–V4 of the Masterplan.

## Validierung V1–V4 (validierung.ts)

`tsx src/game/simulation/validierung.ts <V1|V2|V3|V4|GELD|ANNAHME|PROFIL|W|HEUTE|HIST15|id,…|liste>` writes one result file per run to `$SIM_OUT/<id>.json` (default /tmp/validierung). Run one scenario per process (`xargs -P`). Any other run: `J:<id>:<base64 JSON of SimConfig fields>` (regular set-up unless the JSON says otherwise).

- **Regular set-up** (every group but HIST15): founding 2026-11-30 (new coastal shape), neighbour towns 40 tiles away (the game's `MIN_SEED_DISTANCE`), monuments at D15 prices in instalments (`monumentPlan`; `D15=0` leaves the catalogue prices). The engine's own default stays 15 tiles — changing it would move every reference run of the other simulation tests and is a decision of its own.
- **HEUTE** = the rules in force since 21.12.2026 (`SimConfig.heute`: free titles, retired Herberge steps, one market sale per login day), founding 2026-12-26, five profiles × three base spots plus six variants; `rankPhases` in the result splits income and loss by rank. Results: `docs/geldkreislauf-heute.md`.
- **HIST15** = the set-up of the first reports (15 tiles, founding 2026-11-12, catalogue prices, fixed V2 stop days). The game allows no founding that close; these runs exist only for comparison with earlier reports and as a stress case. Their id starts with `HIST15-` and every result says `historic: true`.
- **V2 stop days are derived**, never written down: the reference run is the same scenario without a login stop (to Hansestadt, at most day 800); the stop is the first day it counts the target rank (Dorf, Kleinstadt, Handelsstadt); the stopped run then lasts 180 days longer. The result holds the rule, the stop day, the reference configuration with its hash (`v2`) and what happened afterwards (`afterStop`: rank at the stop, lowest rank, Mark spent, lowest households).
- **Rank metrics** (`rank-metrics.ts`, engine result `rankMetrics` with `track: true`, per target rank 2–5): `firstReachedDay`, `rankAtEnd`, `stillAtTargetAtEnd`, `lastContinuousReachedDay`, `longestContinuousDaysAtTarget`, `timesLost`. `hansestadtDay` and `rankDays` are and stay the FIRST day a rank was counted — they do not notice a later fall. No stability threshold is applied; `firstHeldFor30Days` / `firstHeldFor60Days` are separate, named numbers. Days are on the rank raster (`rankEvery`, default 10) plus the last day.
- **Identity:** every result carries `runId` (`<id>@<first 12 hex of configHash>`), `configHash` (SHA-256 of the canonical configuration), the complete `config` as simulated, the command-line `argument` and `tool.commit`. An existing file is skipped only when BOTH its `configHash` and its `tool.commit` are the current ones. The same configuration computed by another tool commit is an error (stale result), another configuration under the same name is an error, and so is a tool state that cannot be named exactly (uncommitted changes under `src`, no git): never a silent reuse, never an overwrite. `FORCE=1` is the one explicit way to recompute and overwrite.
- **Immutability:** the set-ups change the village copy-on-write only (`put` in engine.ts — purchases, roads, Gemeindestraßen, monument steps, the rows the built model marks); `seedGuard` stays on. Tests: `src/game/sim-validierung-werkzeug.test.ts`, `src/game/sim-rank-metrics.test.ts` (regular suite), `validierung.test.ts`, `setups.test.ts` (here).

**Two known limits of the model — read results with them in mind:**
- **D15 instalments are a simulation, not the database booking.** Prices are the game's (`monument-price.ts`), but the model saves the Kontor share of the material along with the instalments (the game charges it with the step row), re-quotes the Kontor at every login (a falling quote could overpay a step by the difference), keeps instalments in the ledger only (`mon:<step>`, no `<step>:r<n>` rows on the village), pays by an assumed behaviour (everything above the reserve into the first open step, fixed order of monuments) and does not reproduce the database's checks on instalment amounts.
- **Ranks are measured on a 10-day raster by default** (`rankEvery`, plus day 1 and the last day). A first day can be up to 9 days late, and a short fall below a rank between two measuring points can go unseen. `rankEvery: 1` measures daily, but then the simulated player also learns the rank daily.

Set-ups come from optional `SimConfig` fields (`passive`, `noCharter`, `loginUntil`, `neighbours`, `neighbourTowns`, `roads`, `neighbourDistance`, `coastRule`, `monumentPlan`, `track`, `diagnoseAt`, `stopAfterHanse`); without them a run is byte-identical. `diagnose.ts` reports per town: effective age, radius, land, own and foreign tiles, dwellings, food capacity, households, citizens, care stage, sickness share, trade ways and what limits the households.

## Model C (voluntary municipal projects)
`bun src/game/simulation/model-c.ts <profile|all> <charter|all> <location|base> [tax_only|surplus_only|hybrid|all] [rate|all] [days]`
Replays the base run's daily rows (real residentTax, chest caps) and adds a voluntary tax diversion (default 0 %, only from Handelsstadt, only while a project is chosen) and/or manual donations: on login days from Handelsstadt, 50 % of the balance above the profile reserve after regular purchases (rounded down), capped by the open local project amount. Prints CSV; the `errors` column counts days where a balance identity failed (must be 0). Catalog: 12 projects, 374,500 Mark local share, 490,000 Mark total value.

Each stage stores `totalCost`, `localCost`, and `buildDays`; project and catalog sums are derived from these stages. Only the local share is funded by Model C. Existing regional projects retain their financing ratio, apportioned proportionally across stages.

Model C computes its own raids with `raidPlan`, ignoring base-row `raid`. The optional `seedId` selects the calendar (default zero hash, matching engine simulation seeds). Purchase timestamps are integer simulation days; protection starts when the own guard is purchased and applies only to attacks at or after that timestamp, including equality. Raids are booked after credits, purchases and donations, capped by the own remaining balance; the event hour is preserved for protection checks.

| Project | Total value per stage | Local share per stage | Build days per stage |
| --- | --- | --- | --- |
| Fountain | 4,000 / 8,000 / 12,000 | 4,000 / 8,000 / 12,000 | 14 / 21 / 30 |
| Spital | 10,000 / 18,000 / 22,000 | 10,000 / 18,000 / 22,000 | 21 / 35 / 42 |
| Bridge | 16,000 / 24,000 | 8,000 / 12,000 | 28 / 42 |

Project choice: the player picks the next project via `choose({ day, rank, available })` or a pre-planned `order` list (CLI passes the full catalog order). Without a pick nothing is diverted or donated. A pick is locked until it is fully funded and its build days have passed; only then is the player asked again. Completed projects are no longer available.
