/** Rollenspiel: Prüfung von Regeln und Szenen als Daten. Läuft in Tests, nicht im Spiel. Leere Liste = in Ordnung. */
import type { FactShape } from "./condition";
import { advance, isCheck, permitted, resolve, type AnyRule } from "./rules";
import { END, type AnyScene } from "./scene";

const KEY = /^[a-z][a-z0-9_]{0,39}$/;

export function checkRule(r: AnyRule): string[] {
  const out: string[] = [];
  const bad = (m: string) => void out.push(`${r.story}: ${m}`);
  const step = (s: string) => Object.hasOwn(r.steps, s) || r.outside.includes(s);
  const key = (k: string) => KEY.test(k) || bad(`Schlüssel „${k}“ ungültig`);
  const values = (where: string, f: Readonly<FactShape>) => {
    for (const [k, v] of Object.entries(f)) {
      const d = Object.hasOwn(r.facts, k) ? r.facts[k] : undefined;
      if (!d) bad(`${where}: Fakt ${k} unbekannt`);
      else if (d.kind === "choice" ? !d.values.includes(v as string) : v !== true)
        bad(`${where}: Wert ${String(v)} für ${k} unzulässig`);
    }
  };
  key(r.story);
  Object.keys(r.facts).forEach(key);
  if (r.access !== "owner" && r.access !== "knight")
    bad(`Zugriffsart ${String(r.access)} unbekannt`);
  if (!Number.isSafeInteger(r.version) || r.version < 1) bad("Version ungültig");
  if (!step(r.first)) bad(`erster Schritt ${r.first} fehlt`);
  for (const s of r.outside)
    if (Object.hasOwn(r.steps, s)) bad(`${s} ist zugleich außen und innen`);

  const actions = new Set<string>();
  const starts = new Map<string, string[]>();
  for (const [sk, s] of Object.entries(r.steps)) {
    key(sk);
    key(s.task);
    if (!starts.has(s.task)) starts.set(s.task, []);
    if (!Object.keys(s.actions).length) bad(`${sk}: Schritt ohne Aktion`);
    let stays = false;
    for (const [ak, a] of Object.entries(s.actions)) {
      key(ak);
      if (actions.has(ak)) bad(`Aktion ${ak} doppelt`);
      actions.add(ak);
      if (a.startsTask) starts.get(s.task)!.push(sk);
      if (!Object.keys(a.outcomes).length) bad(`${ak}: kein Ausgang`);
      for (const [ok, o] of Object.entries(a.outcomes)) {
        const w = `${ak}/${ok}`;
        key(ok);
        if (!isCheck(o.check)) bad(`${w}: Prüfklasse ${String(o.check)} unbekannt`);
        const requires = (o.requires ?? {}) as FactShape;
        values(w, requires);
        values(w, (o.set ?? {}) as FactShape);
        for (const k of o.absent ?? [])
          if (!Object.hasOwn(r.facts, k)) bad(`${w}: Fakt ${k} unbekannt`);
        for (const k of o.drop ?? []) {
          if (r.facts[k]?.kind !== "item") bad(`${w}: ${k} ist kein Gegenstand`);
          if (!Object.hasOwn(requires, k)) bad(`${w}: drop ${k} ohne requires`);
        }
        for (const k of Object.keys(o.set ?? {}))
          if (!(o.absent ?? []).includes(k)) bad(`${w}: set ${k} ohne absent`);
        if (o.next === "stay") stays = true;
        else if (o.next !== "end" && !step(o.next)) bad(`${w}: Folgeschritt ${o.next} fehlt`);
      }
    }
    if (stays !== !!s.complete) bad(`${sk}: „stay“ und complete gehören zusammen`);
    if (s.complete) {
      values(sk, s.complete.when as FactShape);
      if (s.complete.next !== "end" && !step(s.complete.next))
        bad(`${sk}: Folgeschritt ${s.complete.next} fehlt`);
    }
  }
  for (const [task, at] of starts) if (at.length !== 1) bad(`${task}: ${at.length} Anfänge`);
  return out;
}

export type Explored = {
  /** Schritte, an denen der Ausschnitt endet, je mit den dort möglichen Fakten. */
  ends: { step: string; facts: FactShape }[];
  /** Stände ohne zulässige Aktion. */
  stuck: { step: string; facts: FactShape }[];
  outcomes: Set<string>;
};
/** Spielt jeden zulässigen Weg ab einem Ausgangsstand durch, ohne Zeit und Speicher. */
export function explore(r: AnyRule, step: string, facts: FactShape): Explored {
  const seen = new Set<string>();
  const res: Explored = { ends: [], stuck: [], outcomes: new Set() };
  // Welchen Wert eine Entscheidung hat, ist für den Fortgang gleichgültig, solange kein Ausgang diesen Wert verlangt.
  // Solche Stände werden zusammengefasst; sonst wären es bei 23 Entscheidungen über eine Milliarde.
  const asked = new Set<string>();
  for (const s of Object.values(r.steps)) {
    for (const [k, v] of Object.entries(s.complete?.when ?? {})) if (v !== true) asked.add(k);
    for (const a of Object.values(s.actions))
      for (const o of Object.values(a.outcomes))
        for (const [k, v] of Object.entries(o.requires ?? {})) if (v !== true) asked.add(k);
  }
  const id = (s: string, f: FactShape) =>
    JSON.stringify([
      s,
      Object.entries(f)
        .map(([k, v]) => [k, asked.has(k) ? v : 1])
        .sort(),
    ]);
  const todo = [{ step, facts }];
  while (todo.length) {
    const at = todo.pop()!;
    if (seen.has(id(at.step, at.facts))) continue;
    seen.add(id(at.step, at.facts));
    if (at.step === "end" || r.outside.includes(at.step)) {
      res.ends.push(at);
      continue;
    }
    let moved = false;
    for (const [ak, a] of Object.entries(r.steps[at.step]!.actions))
      for (const ok of Object.keys(a.outcomes)) {
        const t = resolve(r, ak, ok)!;
        if (!permitted(t, at.facts)) continue;
        moved = true;
        res.outcomes.add(`${ak}/${ok}`);
        const n = advance(t, at.facts);
        todo.push({ step: n.step, facts: n.facts });
      }
    if (!moved) res.stuck.push(at);
  }
  return res;
}

/** Alle Schlüssel, die in Bedingungen einer Szene vorkommen. */
function refs(v: unknown, out: { step: string[]; seen: string[]; fact: [string, unknown][] }) {
  if (Array.isArray(v)) return v.forEach((x) => refs(x, out));
  if (typeof v !== "object" || v === null) return;
  const o = v as Record<string, unknown>;
  if (typeof o["step"] === "string") out.step.push(o["step"]);
  if (typeof o["seen"] === "string") out.seen.push(o["seen"]);
  if (typeof o["fact"] === "string") out.fact.push([o["fact"], o["is"]]);
  Object.values(o).forEach((x) => refs(x, out));
}

export function checkScene(
  s: AnyScene,
  rules: readonly AnyRule[],
  hasText: (key: string) => boolean,
): string[] {
  const out: string[] = [];
  const bad = (m: string) => void out.push(`${s.id}: ${m}`);
  const rule = rules.find((r) => r.story === s.story);
  if (!KEY.test(s.id)) bad("Kennung ungültig");
  if ((s.kind === "story") !== !!rule) bad("Geschichte fehlt oder passt nicht zur Art der Szene");
  if (!s.entry.length) bad("kein Einstieg");
  const text = (k: string) => hasText(k) || bad(`Text ${k} fehlt`);
  const node = (k: string) => Object.hasOwn(s.nodes, k);

  const reached = new Set<string>();
  const todo = s.entry.map((e) => e.node);
  while (todo.length) {
    const k = todo.pop()!;
    if (reached.has(k)) continue;
    if (!node(k)) {
      bad(`Knoten ${k} fehlt`);
      continue;
    }
    reached.add(k);
    for (const a of s.nodes[k]!.answers) if (a.to !== END) todo.push(a.to);
  }
  for (const [k, n] of Object.entries(s.nodes)) {
    if (!KEY.test(k) || k === END) bad(`Knoten ${k}: Schlüssel ungültig`);
    if (!reached.has(k)) bad(`Knoten ${k} unerreichbar`);
    text(n.say.neutral);
    n.say.variants?.forEach((v) => text(v.text));
    n.say.plus?.forEach((v) => text(v.text));
    if (new Set(n.answers.map((a) => a.id)).size !== n.answers.length)
      bad(`Knoten ${k}: Antwort doppelt`);
    for (const a of n.answers) {
      if (!KEY.test(a.id)) bad(`Antwort ${a.id}: Schlüssel ungültig`);
      text(a.text);
      if (!a.act) continue;
      if (s.kind === "talk") bad(`Antwort ${a.id}: Aufgabenaktion im Alltagsgespräch`);
      if (!rule || !resolve(rule, a.act.action, a.act.outcome))
        bad(`Antwort ${a.id}: Aktion ${a.act.action}/${a.act.outcome} unbekannt`);
    }
  }
  const r = { step: [] as string[], seen: [] as string[], fact: [] as [string, unknown][] };
  refs([s.entry, s.nodes, s.standIn], r);
  for (const k of r.seen)
    if (k.startsWith(`${s.id}.`) && !node(k.slice(s.id.length + 1))) bad(`Knoten ${k} fehlt`);
  for (const k of r.step)
    if (!rule || !(k === "end" || Object.hasOwn(rule.steps, k) || rule.outside.includes(k)))
      bad(`Schritt ${k} unbekannt`);
  for (const [k, is] of r.fact) {
    const d = rule && Object.hasOwn(rule.facts, k) ? rule.facts[k] : undefined;
    if (!d) bad(`Fakt ${k} unbekannt`);
    else if (is !== null && (d.kind === "choice" ? !d.values.includes(is as string) : is !== true))
      bad(`Fakt ${k}: Wert ${String(is)} unzulässig`);
  }
  return out;
}
