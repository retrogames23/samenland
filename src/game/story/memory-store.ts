/**
 * Rollenspiel: Speicher im Arbeitsspeicher. Er zeigt die Reihenfolge der Prüfungen und dass jede Aktion ganz oder gar nicht
 * wirkt. Die Prüfklasse des Übergangs (`transition.check`) nimmt er entgegen, prüft daraufhin aber nichts zusätzlich:
 * Er kennt weder Ort noch Verhalten des Spielers.
 *
 * WAS DARAUS NICHT FOLGT: Der kritische Abschnitt läuft ohne `await` in einem einzigen JavaScript-Prozess und ist nur
 * deshalb unteilbar. Das belegt nichts über Datenbanksperren, parallele Anfragen auf mehreren Servern, Rechte,
 * Isolationsstufen oder Rückabwicklung in PostgreSQL. Es gibt hier keine Tabelle und keine Vorstufe davon.
 */
import { advance, permitted } from "./rules";
import type {
  RealmClock,
  StoreCommand,
  StoreQuery,
  StoryResult,
  StoryRow,
  StoryStore,
} from "./store";

/** Annahme aus Fassung 3, noch zu bestätigen: Eine noch ältere Wiederholung ergibt stale statt already. */
export const APPLIED_MAX = 8;

export type MemoryStoreSetup = {
  readonly clock: RealmClock;
  /** Dorf → Besitzer */
  readonly villages: Readonly<Record<string, string>>;
  readonly knights?: readonly string[];
  /** Testvorgaben: Dorf → Zeilen. Ersetzt die im Ausschnitt fehlenden Aufgaben. */
  readonly rows?: Readonly<Record<string, readonly StoryRow[]>>;
};

const freeze = (r: StoryRow): StoryRow =>
  Object.freeze({
    ...r,
    facts: Object.freeze({ ...r.facts }),
    events: Object.freeze(r.events.map((e) => Object.freeze({ ...e }))),
    applied: Object.freeze([...r.applied]),
  });

export function memoryStore(setup: MemoryStoreSetup): StoryStore {
  const rows = new Map<string, StoryRow>();
  const at = (village: string, story: string) => JSON.stringify([village, story]);
  for (const [village, list] of Object.entries(setup.rows ?? {}))
    for (const r of list) rows.set(at(village, r.story), freeze(r));
  /** Die eine Berechtigungsprüfung für Lesen und Schreiben. */
  const allowed = (q: StoreQuery) =>
    Object.hasOwn(setup.villages, q.village) &&
    setup.villages[q.village] === q.user &&
    (q.access === "owner" || (q.access === "knight" && (setup.knights ?? []).includes(q.village)));

  function applyNow(c: StoreCommand): StoryResult {
    const t = c.transition;
    if (!allowed(c)) return { code: "denied", row: null };
    const row = rows.get(at(c.village, c.story)) ?? null;
    const answer = (code: StoryResult["code"]): StoryResult => ({ code, row });

    if (row?.applied.includes(c.actionId)) return answer("already");
    let from = { step: row?.step ?? c.first, facts: row?.facts ?? {} };
    if (row && row.version !== c.version) {
      if (c.basis?.version !== row.version || row.version > c.version) return answer("reload");
      from = c.basis;
    }
    if (c.rev !== (row?.rev ?? 0) || t.step !== from.step || row?.done) return answer("stale");
    if (!permitted(t, from.facts)) return answer("denied");
    let taskStartedAt = row?.taskStartedAt ?? null;
    if (t.startsTask) {
      const today = setup.clock.dayStart(c.village);
      if (c.pace === "one_task_per_realm_day" && taskStartedAt !== null && taskStartedAt >= today)
        return answer("wait");
      taskStartedAt = setup.clock.now();
    }

    // Ab hier ist alles geprüft. Der neue Stand entsteht vollständig, bevor er den alten ersetzt.
    const now = setup.clock.now();
    const to = advance(t, from.facts);
    const next = freeze({
      story: c.story,
      version: c.version,
      step: to.step,
      facts: to.facts,
      events: [...(row?.events ?? []), ...to.events.map((key) => ({ key, at: now }))],
      rev: (row?.rev ?? 0) + 1,
      applied: [c.actionId, ...(row?.applied ?? [])].slice(0, APPLIED_MAX),
      taskStartedAt,
      done: to.step === "end",
    });
    rows.set(at(c.village, c.story), next);
    return { code: "ok", row: next };
  }

  return {
    load: async (q) => (allowed(q) ? (rows.get(at(q.village, q.story)) ?? null) : null),
    apply: async (cmd) => applyNow(cmd),
  };
}
