/**
 * Rollenspiel: ein Gespräch als reine Zustandsfolge. Öffnen, Anzeigen und Wählen sind Funktionen ohne Zugang nach außen: Es gibt
 * hier keinen Parameter, über den ein Serveraufruf möglich wäre. Nur `perform` bekommt einen Sender, und nur ein
 * Gespräch, in dem eine Aufgabenaktion gewählt wurde, passt hinein.
 */
import { evaluate, storyView, type Env, type StoryView } from "./condition";
import { holds } from "./known";
import type { Remember } from "./memory";
import { END, type AnyAnswer, type AnyScene } from "./scene";
import type { ActionRequest } from "./service";
import type { ResultCode, StoryResult, StoryRow } from "./store";

export type Pending = {
  readonly action: string;
  readonly outcome: string;
  readonly to: string;
  /** Einmal je Absicht vergeben; eine Wiederholung nach einem Netzfehler benutzt dieselbe. */
  readonly actionId: string;
  readonly rev: number;
};
export type Talk = {
  readonly scene: AnyScene;
  readonly node: string;
  /** Beim Öffnen übergeben und bis zum Schließen unverändert; nur der eigene Stand folgt der Serverantwort. */
  readonly env: Env;
  readonly pending: Pending | null;
};
export type PendingTalk = Talk & { readonly pending: Pending };
export type Notice = Exclude<ResultCode, "ok" | "already"> | "unreachable";

const enter = (scene: AnyScene, env: Env): string | null =>
  scene.entry.find((e) => !e.when || holds(evaluate(e.when, env)))?.node ?? null;

/** Merkt den betretenen Knoten; das neue Env ersetzt das alte, nichts wird verändert. */
const visit = (scene: AnyScene, node: string, env: Env): Env => ({
  ...env,
  seen: new Set([...(env.seen ?? []), `${scene.id}.${node}`]),
});

/** Öffnet die Szene am passenden Einstieg; null, wenn keiner bekanntermaßen gilt. */
export function open(scene: AnyScene, env: Env): Talk | null {
  const node = enter(scene, env);
  return node === null ? null : { scene, node, env: visit(scene, node, env), pending: null };
}

export type View = {
  /** Schlüssel des gewählten Textes und des neutralen Textes desselben Knotens. */
  readonly text: string;
  readonly neutral: string;
  readonly plus: readonly string[];
  /** Kennung der sprechenden Figur. */
  readonly who: string;
  readonly answers: readonly { readonly id: string; readonly text: string }[];
};
const visible = (t: Talk): readonly AnyAnswer[] =>
  t.scene.nodes[t.node]!.answers.filter((a) => !a.when || holds(evaluate(a.when, t.env)));

/** Wer in dieser Szene steht: die eigentliche Figur oder ihre Vertretung. */
export const figureOf = (s: AnyScene, env: Env): string =>
  s.standIn && holds(evaluate(s.standIn.when, env))
    ? s.standIn.id
    : s.speaker.kind === "resident"
      ? s.speaker.job
      : s.speaker.id;

export function view(t: Talk): View {
  const { say, who } = t.scene.nodes[t.node]!;
  const v = say.variants?.find((x) => holds(evaluate(x.when, t.env)));
  return {
    text: v?.text ?? say.neutral,
    neutral: say.neutral,
    plus: (say.plus ?? []).filter((x) => holds(evaluate(x.when, t.env))).map((x) => x.text),
    who: who ?? figureOf(t.scene, t.env),
    answers: visible(t).map(({ id, text }) => ({ id, text })),
  };
}

export type Choice =
  | { readonly kind: "talk"; readonly talk: Talk; readonly remember?: Remember }
  | { readonly kind: "end"; readonly remember?: Remember }
  | { readonly kind: "act"; readonly talk: PendingTalk }
  /** Antwort nicht sichtbar, unbekannt oder schon eine Aktion unterwegs (Doppelklick). */
  | { readonly kind: "ignored" };

export function choose(t: Talk, answer: string, newId: () => string): Choice {
  if (t.pending) return { kind: "ignored" };
  const a = visible(t).find((x) => x.id === answer);
  if (!a) return { kind: "ignored" };
  if (a.act) {
    if (!t.env.story.known) return { kind: "ignored" };
    const pending = { ...a.act, to: a.to, actionId: newId(), rev: t.env.story.value.rev };
    return { kind: "act", talk: { ...t, pending } };
  }
  const remember = a.remember ? { remember: a.remember } : {};
  return a.to === END
    ? { kind: "end", ...remember }
    : { kind: "talk", talk: { ...t, node: a.to, env: visit(t.scene, a.to, t.env) }, ...remember };
}

const viewOfRow = (r: StoryRow): StoryView => ({ step: r.step, rev: r.rev, facts: r.facts });

export type Settled =
  | { readonly kind: "talk"; readonly talk: Talk; readonly notice?: Notice }
  | { readonly kind: "end"; readonly notice?: Notice };

/** Übernimmt eine Serverantwort. Der Client rechnet den Folgestand nie selbst aus. */
export function settle(t: PendingTalk, r: StoryResult): Settled {
  const { to, rev } = t.pending;
  const env = r.row ? { ...t.env, story: storyView(viewOfRow(r.row)) } : t.env;
  const go = (node: string | null, notice?: Notice): Settled => {
    const n = notice ? { notice } : {};
    return node === null || node === END
      ? { kind: "end", ...n }
      : {
          kind: "talk",
          talk: { ...t, env: visit(t.scene, node, env), node, pending: null },
          ...n,
        };
  };
  // „already“ mit genau einer Revision mehr ist die eigene Aktion, deren erste Antwort verloren ging
  if (r.code === "ok" || (r.code === "already" && r.row?.rev === rev + 1)) return go(to);
  if (r.code === "already") return go(enter(t.scene, env));
  if (r.code === "stale") return go(enter(t.scene, env), "stale");
  return go(t.node, r.code);
}

export type Sender = (request: ActionRequest) => Promise<StoryResult>;
export const requestOf = (
  { scene, pending }: PendingTalk,
  who: { village: string; version: number },
): ActionRequest => ({
  village: who.village,
  story: scene.story ?? "",
  version: who.version,
  action: pending.action,
  outcome: pending.outcome,
  actionId: pending.actionId,
  rev: pending.rev,
});

/** Bei einem Netzfehler bleibt die Aktion offen: Derselbe Aufruf mit `talk` wiederholt dieselbe action_id. */
export async function perform(
  t: PendingTalk,
  who: { village: string; version: number },
  send: Sender,
): Promise<
  Settled | { readonly kind: "retry"; readonly talk: PendingTalk; readonly notice: Notice }
> {
  let r: StoryResult;
  try {
    r = await send(requestOf(t, who));
  } catch {
    return { kind: "retry", talk: t, notice: "unreachable" };
  }
  return settle(t, r);
}
