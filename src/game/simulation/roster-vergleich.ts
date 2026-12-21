/**
 * FT3-3 AP1: Vergleich des schlanken Rosters (people.ts rosterOf / labourOf) mit townOf an einem Dorfzustand –
 * Person für Person, nicht nur in der Summe. Wirft bei der ersten Abweichung. Geteilt von der Referenzprüfung
 * (roster-referenz.test.ts, Testebene 3) und dem Test der normalen Suite (people-roster.test.ts).
 */
import { townOf, rosterOf, labourOf, isCitizen } from "../people";
import { structureAt, type Seed } from "../world";

export type RosterZahlen = { buerger: number; arbeitskraefte: number; fischer: number; jaeger: number; mueller: number; baecker: number; kaeser: number };

/** Zählwerte wie die FT3-2-Sonde (versorgung-probe.ts), aus townOf. */
export function zahlenAusTown(s: Seed, seeds: Seed[], now: number): RosterZahlen {
  const leute = townOf(s, seeds, now).people.filter(isCitizen);
  const n = (job: string) => leute.filter((p) => p.job === job).length;
  return { buerger: leute.length, arbeitskraefte: leute.filter((p) => p.age >= 16 && p.age < 66).length,
    fischer: n("fisher"), jaeger: n("hunter"), mueller: n("miller"), baecker: n("baker"),
    kaeser: leute.filter((p) => p.job === "farmer" && p.work && structureAt(p.work[0], p.work[1], seeds, now)?.kind === "dairy").length };
}

export function pruefeRoster(s: Seed, seeds: Seed[], now: number, soll: RosterZahlen = zahlenAusTown(s, seeds, now)): number {
  const town = townOf(s, seeds, now).people.filter(isCitizen), ro = rosterOf(s, seeds, now);
  const fehler = (text: string): never => { throw new Error(`Roster weicht von townOf ab (${s.id} @ ${new Date(now).toISOString()}): ${text}`); };
  if (ro.people.length !== town.length) fehler(`${ro.people.length} statt ${town.length} Bürger`);
  ro.people.forEach((p, i) => {
    const q = town[i]!;
    if (p.id !== q.id) fehler(`Reihenfolge: Platz ${i} hat Kennung ${p.id} statt ${q.id}`);
    if (p.age !== q.age || p.job !== q.job || p.sex !== q.sex || p.role !== q.role || p.hh !== q.hh || !!p.beguine !== !!q.beguine)
      fehler(`Person ${p.id}: ${p.age}/${p.job}/${p.sex}/${p.role}/${p.hh} statt ${q.age}/${q.job}/${q.sex}/${q.role}/${q.hh}`);
    // wer einen Posten hat, arbeitet in townOf genau dort (Händler und Fuhrleute erhalten dort eine Kopie der Kachel)
    if (p.post && !(q.work && q.work[0] === p.post[0] && q.work[1] === p.post[1])) fehler(`Person ${p.id}: Posten ${p.post} statt ${q.work}`);
  });
  const l = labourOf(ro);
  const ist: RosterZahlen = { buerger: ro.people.length, arbeitskraefte: l.workers, fischer: l.fisher, jaeger: l.hunter, mueller: l.miller, baecker: l.baker, kaeser: l.cheesemaker };
  for (const k of Object.keys(ist) as (keyof RosterZahlen)[]) if (ist[k] !== soll[k]) fehler(`${k}: ${ist[k]} statt ${soll[k]}`);
  return ro.people.length;
}
