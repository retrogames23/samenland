import { canPlant, villagePlan, radiusOf, reachOf, townDist, MAP, planDemandCfg, PLAN_DEMAND_OFF, PLAN_NEAR, PLAN_HOMES, SLOT_RADII, type Seed } from "./world";
import { dwellingSlots } from "./density";
import { HOME_SIZES } from "./households";
import { townCharacter } from "./character";
import { platzSperrtGruendung } from "./zwillingsplatz";

/**
 * AP3-14 (R2, Lösung L1 – Stephan 17.12.2026): Schutz des langfristigen Baupotenzials bei Neugründungen.
 *
 * Eine Gründung ist nur zulässig, wenn danach jedes von der neuen Mittellinienzuordnung betroffene Dorf – und das neue Dorf
 * selbst – bei L1_AGE Wachstumsstunden mindestens L1_HOMES mögliche Wohnungen und L1_CITIZENS erwartete Bürger behält.
 *
 * Berechnung (unverändert die Methode aus AP3-13, `r2b.mts`): die AP3-Bauplatztafel des Dorfs (villagePlan) bei L1_AGE,
 * – Wohnungen: je Wohnplatz (Hausart aus PLAN_HOMES, ohne Straßenkreuzung, Bauplatz bis L1_AGE vergeben) und je Altbestand-
 *   Wohnhaus vom Stichtag dwellingSlots(Ortsweise, Hausart, Stufenradius) mit dem Stufenradius der Stufe bei L1_AGE;
 * – erwartete Bürger: dieselben Wohnungen × Mittel der Haushaltsgröße der Hausart (HOME_SIZES);
 * – verlorene Plätze (Nachbarn nach O2, Käufe, Umsetzungen, Gemeindebauten, Zwillingsplätze: planLostOf) zählen nicht.
 * Kernhäuser und bewohnte Wahrzeichen (Herberge, Backhaus) zählen nicht mit: eine konservative Untergrenze.
 * Einzige Abweichung von AP3-13: die Bürger werden ungerundet verglichen (AP3-13 rundete vor dem Vergleich; ein Wert von
 * 2.499,5 hätte dort bestanden). Gerundet wird nur die Anzeige.
 *
 * „Betroffen“ ist ein bestehendes Dorf, dessen Bauplatztafel das neue Dorf sehen kann (Mittelpunkte höchstens PLAN_NEAR
 * Felder je Achse entfernt – genau die Nachbarn, die villagePlan selbst berücksichtigt) und dessen Potenzial durch die
 * Gründung sinkt. Ein Dorf, das schon vorher unter einer Schwelle liegt und durch die Gründung nichts verliert, ist nicht
 * betroffen und hindert die Gründung nicht. Die Mittellinie selbst (O2) bleibt unberührt: geprüft wird nur ihre Folge.
 *
 * Gilt nur, solange der AP3-Plan aktiv ist (Stichtag gesetzt und erreicht); vorher gibt es keine Bauplatztafel und die
 * Prüfung beschränkt sich auf canPlant. Bestehende Dörfer werden nie geprüft, nur eine beantragte Gründung.
 */
export const L1_HOMES = 700, L1_CITIZENS = 2500, L1_AGE = 20000;

const ERA_R = [0, ...SLOT_RADII];
const MEAN = (kind: string) => { const r = HOME_SIZES[kind as keyof typeof HOME_SIZES]; return r ? (r[0] + r[1]) / 2 : 0; };

export type Potential = { homes: number; citizens: number };

/** Mögliche Wohnungen und erwartete Bürger eines Dorfs bei `age` Wachstumsstunden (AP3-13-Methode). null: kein Plan. */
export function buildPotential(s: Seed, seeds: Seed[], now: number, age = L1_AGE): Potential | null {
  const pl = villagePlan(s, seeds, age, now);
  if (!pl) return null;
  const r = radiusOf(age);
  let era = 0; while (era < ERA_R.length - 1 && ERA_R[era + 1]! <= r) era++;
  const R = ERA_R[era]!, way = townCharacter(s).main;
  let homes = 0, citizens = 0;
  const add = (kind: Parameters<typeof dwellingSlots>[1]) => { const u = dwellingSlots(way, kind, R); homes += u; citizens += u * MEAN(kind); };
  for (const [k, kind] of pl.tab.old) {
    if (!kind || !PLAN_HOMES.has(kind)) continue;
    const g = pl.lost.old.get(k); if (g !== undefined && g <= age) continue;
    add(kind);
  }
  for (const e of pl.tab.lots.values()) {
    if (e.prov > age || !e.kind || !PLAN_HOMES.has(e.kind) || e.cross !== Infinity) continue;
    const g = pl.lost.lots.get(e.n); if (g !== undefined && g <= age) continue;
    add(e.kind);
  }
  return { homes, citizens };
}

/**
 * Kann `cand` dem Dorf `n` überhaupt einen Bauplatz nehmen? Ein Platz von `n` liegt höchstens radiusOf(L1_AGE) + 0,5 Felder
 * (Stadtabstand) von `n` entfernt (Plätze entstehen nur mit dem Wachstumsradius; der Altbestand liegt im kleineren Radius
 * des Stichtags). An `cand` – später gegründet, ohne Käufe, Umsetzungen, Gemeindebauten oder Straßen – verliert `n` nach
 * O2 nur Plätze jenseits der Mittellinie (beyondLine: näher an `cand` oder gleich weit). Gibt es kein Feld mit
 * townDist(·, n) ≤ radiusOf(L1_AGE) + 1 und townDist(·, cand) ≤ townDist(·, n), bleibt die Bauplatztafel von `n`
 * unverändert – dann wird sie gar nicht erst gerechnet. Reine Rechenabkürzung (Gleichheit: founding-check.test.ts).
 */
export function canCede(n: Seed, cand: Seed): boolean {
  const r = radiusOf(L1_AGE) + 1, R = Math.ceil(reachOf(n, r) + 1);
  for (let y = Math.max(0, Math.round(n.y) - R); y <= Math.min(MAP - 1, Math.round(n.y) + R); y++)
    for (let x = Math.max(0, Math.round(n.x) - R); x <= Math.min(MAP - 1, Math.round(n.x) + R); x++) {
      const d = townDist(x, y, n);
      if (d <= r && townDist(x, y, cand) <= d) return true;
    }
  return false;
}

export const meetsL1 = (p: Potential) => p.homes >= L1_HOMES && p.citizens >= L1_CITIZENS;

export type FoundingRow = { id: string; name: string; isNew: boolean; before: Potential | null; after: Potential; ok: boolean };
export type FoundingVerdict =
  | { ok: true; l1: boolean; rows: FoundingRow[] }
  | { ok: false; error: string; rows: FoundingRow[] };

/** Ist der L1-Teil zu diesem Zeitpunkt in Kraft (AP3-Plan aktiv)? */
export const l1Active = (now: number) => planDemandCfg.since < PLAN_DEMAND_OFF && now >= planDemandCfg.since;

/**
 * Prüft eine beantragte Gründung `cand` (Lage, Id und created_at = Gründungszeitpunkt `now`) gegen die Welt `seeds`
 * (ohne `cand`). Erst canPlant (Gelände, Gerichtsplatz, Mindestabstand), dann L1. Fehler:
 * canPlant-Code ("water", "hill", "court", "near:<Name>"), "bauplatz" (vergebener Platz eines Zwillingsbaus, zwillingsplatz.ts) oder "land:<Id>" (Dorf, das unter eine Schwelle fiele).
 */
export function checkFounding(cand: Seed, seeds: Seed[], now: number): FoundingVerdict {
  const rows: FoundingRow[] = [];
  const err = canPlant(cand.x, cand.y, seeds);
  if (err) return { ok: false, error: err, rows };
  if (platzSperrtGruendung(cand, seeds)) return { ok: false, error: "bauplatz", rows };
  if (!l1Active(now)) return { ok: true, l1: false, rows };
  const after = [...seeds, cand];
  const pNew = buildPotential(cand, after, now) ?? { homes: 0, citizens: 0 };
  rows.push({ id: cand.id, name: cand.name, isNew: true, before: null, after: pNew, ok: meetsL1(pNew) });
  for (const n of seeds) {
    if (Math.abs(n.x - cand.x) > PLAN_NEAR || Math.abs(n.y - cand.y) > PLAN_NEAR) continue;
    if (!canCede(n, cand)) continue;
    const a = buildPotential(n, after, now); if (!a) continue;
    if (meetsL1(a)) { rows.push({ id: n.id, name: n.name, isNew: false, before: null, after: a, ok: true }); continue; }
    const b = buildPotential(n, seeds, now);
    // nicht betroffen: verliert durch die Gründung nichts (auch wenn es schon vorher unter einer Schwelle lag)
    const lost = !b || a.homes < b.homes || a.citizens < b.citizens;
    rows.push({ id: n.id, name: n.name, isNew: false, before: b, after: a, ok: !lost });
  }
  const bad = rows.find((r) => !r.ok);
  return bad ? { ok: false, error: `land:${bad.id}`, rows } : { ok: true, l1: true, rows };
}
