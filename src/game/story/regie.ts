/**
 * Regie: Welche Figur steht beim jetzigen eigenen Stand wo, und welche Szene öffnet sich dort. Reine Rechnung über den
 * geladenen Stand; nichts wird abgefragt oder gemerkt.
 */
import type { Env } from "./condition";
import { resolve, permitted, type AnyRule } from "./rules";
import type { AnyScene } from "./scene";
import type { StoryRow } from "./store";
import { figureOf, open } from "./talk";

export type Auftritt = {
  readonly scene: AnyScene;
  readonly figure: string;
  readonly place: string;
  /** Hier geht die Geschichte weiter: In dieser Szene liegt eine Aktion des offenen Schritts. */
  readonly important: boolean;
};

/** Beginnt der offene Schritt eine neue Aufgabe, obwohl heute (Kartentag) schon eine begonnen wurde? */
export const mustWait = (rule: AnyRule, row: StoryRow | null, dayStart: number): boolean =>
  rule.pace === "one_task_per_realm_day" &&
  !!row &&
  !row.done &&
  row.taskStartedAt !== null &&
  row.taskStartedAt >= dayStart &&
  Object.values(rule.steps[row.step]?.actions ?? {}).some((a) => a.startsTask);

/** Liegt ab dem Einstieg eine Aktion, die jetzt zulässig ist? */
function advances(rule: AnyRule, scene: AnyScene, start: string, env: Env): boolean {
  if (!env.story.known) return false;
  const { step, facts } = env.story.value;
  const seen = new Set<string>();
  const todo = [start];
  while (todo.length) {
    const n = todo.pop()!;
    if (seen.has(n) || !scene.nodes[n]) continue;
    seen.add(n);
    for (const a of scene.nodes[n]!.answers) {
      const t = a.act && resolve(rule, a.act.action, a.act.outcome);
      if (t ? t.step === step && permitted(t, facts) : false) return true;
      if (!a.act) todo.push(a.to);
    }
  }
  return false;
}

/**
 * Höchstens eine Szene je Figur, und jede Figur steht nur an einem Ort. Zuerst kommt, was weiterführt, dann der Nachklang
 * einer Aufgabe, zuletzt der Alltag; bei Gleichstand gilt die Reihenfolge der Szenen. Muss die nächste Aufgabe bis zum
 * nächsten Kartentag warten, bleibt ihr Auftakt verborgen.
 */
export function cast(
  rule: AnyRule,
  scenes: readonly AnyScene[],
  env: Env,
  wait: boolean,
): readonly Auftritt[] {
  const all = scenes.flatMap((scene): (Auftritt & { rank: number })[] => {
    const t = scene.place ? open(scene, env) : null;
    if (!t) return [];
    const important = advances(rule, scene, t.node, env);
    if (important && wait) return [];
    const rank = important ? 0 : scene.id.startsWith("z_") ? 2 : 1;
    return [{ scene, figure: figureOf(scene, env), place: scene.place!, important, rank }];
  });
  all.sort((a, b) => a.rank - b.rank);
  const out: Auftritt[] = [];
  for (const { rank, ...a } of all) {
    void rank;
    // „umgebung“ ist keine Person: davon kann es an jedem Ort eine geben
    const taken = (o: Auftritt) =>
      a.figure === "umgebung"
        ? o.figure === "umgebung" && o.place === a.place
        : o.figure === a.figure;
    if (!out.some(taken)) out.push(a);
  }
  return out;
}
