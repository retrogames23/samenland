import { BookOpen, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { WoodButton } from "@/components/hud/Panel";
import { useEscapeLayer } from "@/components/escape-layers";
import { Parchment } from "@/components/hud/Parchment";
import { Button } from "@/components/ui/button";
import type { Lang } from "@/game/i18n";
import { RITTER_UI } from "@/game/lang/ritter";
import { SITZ_UI } from "@/game/lang/sitz";
import { markLocal, markPlace, markSolid } from "@/game/mark-map";
import { NEUTRAL, setMarkScene, type MarkFigure, type MarkScene } from "@/game/mark-paint";
import { inDerMark, MARK_ORTE, type MarkOrt } from "@/game/story/orte";
import type { Auftritt } from "@/game/story/regie";
import type { Measurer } from "@/game/story/context";
import type { ActionRequest } from "@/game/story/service";
import type { StoryResult, StoryRow } from "@/game/story/store";
import { view } from "@/game/story/talk";
import { storyLang, storyText, type Anrede } from "./text";
import { RULE, useRitter } from "./useRitter";

/** So nah muss der Schulze stehen, um jemanden anzusprechen (Kacheln). */
export const TALK_REACH = 2.6;
/** Was das Spiel dem Baustein je Bild oder Tippen mitteilt. */
export type RitterApi = {
  /** Standort des Schulzen im Spaziergang. */
  tick: (x: number, y: number) => void;
  /** Eine gezeichnete Figur oder Stelle wurde angetippt: in Reichweite beginnt das Gespräch, sonst reitet der Schulze hin. */
  tap: (id: string, tile: readonly [number, number]) => boolean;
};
export type RitterProps = {
  lang: Lang;
  locale: string;
  village: string;
  anrede: Anrede;
  api: RefObject<RitterApi | null>;
  walk: boolean;
  /** Ein anderes Fenster ist offen. */
  covered: boolean;
  barH: number;
  /** Der Schulze steht am Fürstenhof. */
  atCourt: boolean;
  /** Kacheln am Dorfplatz, auf denen Besuch stehen kann. */
  square: () => readonly (readonly [number, number])[];
  /** Ist der Schulze daheim (nicht unterwegs)? Nur von dort führt der Knopf in die Mark. */
  home: () => boolean;
  hour: () => number;
  dayStart: () => number;
  measurer: () => Measurer;
  send: (q: ActionRequest) => Promise<StoryResult>;
  startWalk: () => void;
  rideTo: (x: number, y: number) => void;
  guideTo: (x: number, y: number) => void;
  /** Shows the march on the map, seen from the own village. */
  showMark: () => void;
  onChronicle: (events: readonly { at: number; text: string }[]) => void;
  onEvent: () => void;
  /** Steht der Rittersitz dieses Dorfs schon? */
  sitz: boolean;
  /** Platz für den Rittersitz wählen; angeboten erst nach dem Ende der Geschichte. */
  onSitz: () => void;
};

const taskOf = (step: string) => RULE.steps[step]?.task ?? null;
const TASKS = [...new Set(Object.values(RULE.steps).map((s) => s.task))];
const CHAPTERS = [4, 9, 14, 19, 24];
const chapterOf = (n: number) => CHAPTERS.findIndex((last) => n <= last) + 1;

/** Sichtbarer Zustand der Mark für diesen Ritter; ohne begonnene Geschichte der neutrale. */
function lookOf(row: StoryRow | null): Omit<MarkScene, "figures" | "spots"> {
  const f = row?.facts ?? {};
  const step = row?.step ?? "";
  const z = f["wegzeichen"];
  return {
    zeichen:
      f["kraemer"] === "busse"
        ? "kraemer"
        : z === "gerichtet"
          ? "gerichtet"
          : z === "liegt" || step.startsWith("r04_")
            ? "liegt"
            : "steht",
    steinFrei: f["kerbe_turm"] === true,
    stegNeu: f["friede_wort"] !== undefined,
    flut: step.startsWith("r08_"),
  };
}

type Placed = Auftritt & { x: number; y: number };
const BESIDE = [
  [0, 0],
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
  [2, 0],
  [0, 2],
  [-2, 0],
  [0, -2],
] as const;

/** Neben der Figur, auf dem Bildschirm zuerst rechts oder links von ihr: Auf ihrer Kachel verdeckte das Pferd sie. */
const ASIDE = [
  [1, -1],
  [-1, 1],
  [1, 1],
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
  [-1, -1],
] as const;
/** Wohin der Schulze reitet, wenn der Spieler eine Figur antippt: eine freie Kachel neben ihr, auf der niemand steht. */
export function standBeside(
  a: { x: number; y: number },
  others: readonly { x: number; y: number }[],
): [number, number] {
  const at = ASIDE.map(([i, j]): [number, number] => [a.x + i, a.y + j]).find(
    ([x, y]) => !markSolid(x, y) && !others.some((o) => o.x === x && o.y === y),
  );
  return at ?? [a.x, a.y];
}

/** Tagebuch, Gespräche und Figuren der Rittergeschichte. Wird erst geladen, wenn das eigene Dorf den Ritterschlag hat. */
export default function RitterStory(p: RitterProps) {
  const u = RITTER_UI[p.lang];
  const T = (key: string, neutral?: string) => storyText(p.lang, p.anrede, key, neutral);
  const r = useRitter({
    village: p.village,
    send: p.send,
    hour: p.hour,
    dayStart: p.dayStart,
    measurer: p.measurer,
    onDone: p.onEvent,
  });
  const [book, setBook] = useState(false);
  // die Regie hängt an Kartenstunde und Kartentag: einmal je Minute neu, ohne Anfrage
  const [minute, setMinute] = useState(0);
  useEffect(() => {
    const h = setInterval(() => setMinute((n) => n + 1), 60_000);
    return () => clearInterval(h);
  }, []);

  const { stage, talk } = r;
  const { square } = p;
  const placed = useMemo((): readonly Placed[] => {
    void minute;
    void talk; // nach jedem Gespräch neu: Erkundetes zählt
    const used = new Map<string, number>();
    const yard = square();
    return stage().flatMap((a): Placed[] => {
      const n = used.get(a.place) ?? 0;
      used.set(a.place, n + 1);
      if (a.place === "hof") return [{ ...a, x: NaN, y: NaN }];
      if (a.place === "dorf") {
        const at = yard[n % Math.max(1, yard.length)];
        return at ? [{ ...a, x: at[0], y: at[1] }] : [];
      }
      if (!inDerMark(a.place)) return [];
      const at = markPlace(a.place);
      if (!at) return [];
      const [lx, ly] = MARK_ORTE[a.place];
      const free = BESIDE.filter(([i, j]) => markLocal(lx + i, ly + j)?.fest === false);
      const [i, j] = free[n % free.length] ?? [0, 0];
      return [{ ...a, x: at[0] + i, y: at[1] + j }];
    });
  }, [stage, square, minute, talk]);

  const look = useMemo(() => lookOf(r.row), [r.row]);
  useEffect(() => {
    const at = placed.filter((a) => Number.isFinite(a.x));
    const figures: MarkFigure[] = at
      .filter((a) => a.figure !== "umgebung")
      .map((a) => ({ id: a.figure, x: a.x, y: a.y, important: a.important }));
    const spots = at
      .filter((a) => a.figure === "umgebung")
      .map(({ x, y, important }) => ({ x, y, important }));
    // Besuch am Dorfplatz und Leute der Mark stehen nur da, solange der Spieler spazieren geht
    setMarkScene(p.walk ? { ...look, figures, spots } : { ...look, figures: [], spots: [] });
  }, [placed, look, p.walk]);
  useEffect(() => () => setMarkScene(NEUTRAL), []);

  // ---- wer steht vor mir
  const [near, setNear] = useState<string | null>(null);
  const nearRef = useRef<string | null>(null);
  const placedRef = useRef(placed);
  placedRef.current = placed;
  const { atCourt } = p;
  const mayorAt = useRef<readonly [number, number] | null>(null);
  const pickNear = useCallback(
    (x: number, y: number) => {
      mayorAt.current = [x, y];
      let best: Placed | null = null;
      let d = TALK_REACH;
      for (const a of placedRef.current) {
        const h =
          a.place === "hof"
            ? atCourt
              ? 0
              : Infinity
            : Math.hypot(a.x - x, a.y - y) - (a.important ? 0.6 : 0);
        if (h < d) {
          d = h;
          best = a;
        }
      }
      const id = best?.scene.id ?? null;
      if (id !== nearRef.current) {
        nearRef.current = id;
        setNear(id);
      }
    },
    [atCourt],
  );
  const begin = (a: Placed) => {
    setBook(false);
    r.begin(a);
  };
  const beginRef = useRef(begin);
  beginRef.current = begin;
  const { api, guideTo } = p;
  useEffect(() => {
    api.current = {
      tick: pickNear,
      tap: (id, [x, y]) => {
        const a = placedRef.current.find((o) => o.figure === id && o.x === x && o.y === y);
        if (!a) return false;
        const m = mayorAt.current;
        if (m && Math.hypot(x - m[0], y - m[1]) < TALK_REACH) beginRef.current(a);
        else if (id === "umgebung") guideTo(x, y);
        else guideTo(...standBeside(a, placedRef.current));
        return true;
      },
    };
    return () => {
      api.current = null;
    };
  }, [api, pickNear, guideTo]);
  useEffect(() => {
    if (p.walk) return;
    nearRef.current = null;
    setNear(null);
  }, [p.walk]);
  const { close } = r;
  useEffect(() => {
    if (!p.walk) close();
  }, [p.walk]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Chronik des eigenen Dorfs
  const { onChronicle } = p;
  const events = r.row?.events;
  useEffect(() => {
    onChronicle(
      (events ?? []).map((e) => ({
        at: e.at,
        text: storyText(p.lang, p.anrede, `chronik.${e.key}`),
      })),
    );
  }, [events, onChronicle, p.lang, p.anrede]);

  if (r.state.kind === "none" || r.state.kind === "absent") return null;
  const here = near ? placed.find((a) => a.scene.id === near) : undefined;
  const who = (id: string) => T(`figur.${id}`);
  const goal = placed.filter((a) => a.important);
  const fresh = goal.length > 0;

  return (
    <>
      {!p.covered && !book && !talk && (
        <div
          data-walk
          className={`pointer-events-none absolute z-30 ${p.walk ? "end-2 top-2" : "start-2 md:start-28"}`}
          style={p.walk ? undefined : { top: p.barH + 8 }}
        >
          <WoodButton
            label={u.open}
            onClick={() => setBook(true)}
            className="pointer-events-auto relative h-10 gap-1.5 px-3"
          >
            <BookOpen className="h-4 w-4" aria-hidden />
            <span className="text-xs font-semibold">{u.open}</span>
            {fresh && (
              <span
                aria-hidden
                data-testid="ritter-fresh"
                className="absolute -end-1 -top-1 h-3 w-3 rounded-full border border-background bg-brass"
              />
            )}
          </WoodButton>
        </div>
      )}
      {p.walk && here && !talk && !book && (
        <div
          data-walk
          className="pointer-events-none absolute inset-x-0 bottom-[calc(var(--dock-bottom)+9rem)] z-40 flex justify-center px-3 [&>*]:pointer-events-auto"
        >
          <WoodButton
            label={here.figure === "umgebung" ? u.look : u.talk(who(here.figure))}
            onClick={() => begin(here)}
            className="h-11 max-w-full px-4"
          >
            <span className="truncate text-sm font-semibold">
              {here.figure === "umgebung"
                ? `🔎 ${u.look} · ${T(`ort.${here.place}`)}`
                : `💬 ${who(here.figure)}`}
            </span>
          </WoodButton>
        </div>
      )}
      {talk && <TalkWindow r={r} T={T} lang={p.lang} />}
      {book && (
        <div data-walk className="contents">
          <Parchment title={u.title} later={u.close} onLater={() => setBook(false)}>
            <Journal {...{ p, r, u, T, goal }} close={() => setBook(false)} />
          </Parchment>
        </div>
      )}
    </>
  );
}

type TextOf = (key: string, neutral?: string) => string;

function TalkWindow({ r, T, lang }: { r: ReturnType<typeof useRitter>; T: TextOf; lang: Lang }) {
  const u = RITTER_UI[lang];
  useEscapeLayer(r.close);
  const box = useRef<HTMLDivElement>(null);
  const node = r.talk ? `${r.talk.scene.id}.${r.talk.node}` : "";
  useEffect(() => {
    box.current?.scrollTo({ top: 0 });
    box.current?.focus({ preventScroll: true });
  }, [node]);
  if (!r.talk) return null;
  const v = view(r.talk);
  const lines = [T(v.text, v.neutral), ...v.plus.map((k) => T(k))]
    .flatMap((x) => x.split("\n"))
    .filter(Boolean);
  const name = T(`figur.${v.who}`) || T(`ort.${r.talk.scene.place}`);
  const lost = r.notice === "unreachable" && !!r.talk.pending;
  return (
    <div
      data-walk
      ref={box}
      tabIndex={-1}
      role="dialog"
      aria-label={name}
      data-testid="ritter-talk"
      data-node={node}
      lang={storyLang(lang)}
      dir="ltr"
      className="parchment absolute inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 mx-auto max-h-[72dvh] w-[min(34rem,94vw)] overflow-y-auto overflow-x-hidden rounded-md px-5 py-4 text-ink shadow-[var(--shadow-panel)] outline-none animate-in fade-in zoom-in-95 md:bottom-auto md:top-[12%]"
    >
      <button
        type="button"
        aria-label={u.leave}
        onClick={r.close}
        className="hit absolute end-2 top-2 grid h-9 w-9 place-items-center rounded-full text-ink/60 hover:text-ink"
      >
        <X className="h-4 w-4" />
      </button>
      <h2 className="pe-8 font-display text-xl leading-tight">{name}</h2>
      <div className="my-2 h-px w-2/3 bg-ink/30" />
      <div aria-live="polite" className="space-y-2 text-[15px] leading-relaxed">
        {lines.map((l, i) => (
          <p key={i} className={/^[„“"]/.test(l) ? "" : "text-ink/85"}>
            {l}
          </p>
        ))}
      </div>
      {r.notice && (
        <p
          role="status"
          lang={lang}
          data-testid="ritter-notice"
          className="mt-3 rounded border border-ink/30 bg-ink/5 px-3 py-2 text-sm"
        >
          {u.notice[r.notice]}
        </p>
      )}
      <div className="mt-3 flex flex-col gap-2">
        {lost ? (
          <Button type="button" size="sm" disabled={r.busy} onClick={r.retry}>
            {u.retry}
          </Button>
        ) : r.notice === "reload" ? (
          <Button type="button" size="sm" onClick={() => location.reload()}>
            {u.reload}
          </Button>
        ) : (
          v.answers.map((a) => (
            <Button
              key={a.id}
              type="button"
              size="sm"
              variant="outline"
              disabled={r.busy}
              data-answer={a.id}
              className="h-auto justify-start whitespace-normal py-2 text-start text-sm"
              onClick={() => r.answer(a.id)}
            >
              {T(a.text)}
            </Button>
          ))
        )}
        <button
          type="button"
          onClick={r.close}
          className="hit relative mt-1 self-center font-display text-lg text-ink/70 underline decoration-ink/30 underline-offset-4 hover:text-ink"
        >
          <span lang={lang}>{u.leave}</span>
        </button>
      </div>
    </div>
  );
}

function Journal({
  p,
  r,
  u,
  T,
  goal,
  close,
}: {
  p: RitterProps;
  r: ReturnType<typeof useRitter>;
  u: (typeof RITTER_UI)["de"];
  T: TextOf;
  goal: readonly Placed[];
  close: () => void;
}) {
  if (r.state.kind === "loading") return <p className="py-6 text-center text-sm text-ink/70">…</p>;
  if (r.state.kind === "failed") return <p className="py-4 text-sm">{u.failed}</p>;
  if (r.newer)
    return (
      <div className="py-4 text-sm">
        <p>{u.notice.reload}</p>
        <Button type="button" size="sm" className="mt-3 w-full" onClick={() => location.reload()}>
          {u.reload}
        </Button>
      </div>
    );
  const row = r.row;
  const done = row?.done === true;
  const step = row?.step ?? RULE.first;
  const task = taskOf(step);
  const n = task ? TASKS.indexOf(task) + 1 : TASKS.length;
  const waiting = r.waiting();
  const bag = Object.keys(row?.facts ?? {}).filter((k) => RULE.facts[k]?.kind === "item");
  const inside = (o: string): o is MarkOrt => inDerMark(o);
  const target = goal[0];
  const act = (f: () => void) => () => {
    close();
    f();
  };
  const place = target && inside(target.place) ? markPlace("gabelung") : null;
  const atHome = !p.walk || p.home();
  return (
    <div className="space-y-4 text-ink">
      <section>
        <div className="text-sm text-ink/70" lang={storyLang(p.lang)}>
          {u.chapter(chapterOf(n), T(`kapitel.k${chapterOf(n)}`))}
        </div>
        <h3 className="font-display text-xl leading-snug" lang={storyLang(p.lang)}>
          {done ? u.done : u.task(n, T(`titel.${task}`))}
        </h3>
        <p
          className="mt-1 text-[15px] leading-relaxed"
          data-testid="ritter-goal"
          lang={storyLang(p.lang)}
        >
          {waiting ? <span lang={p.lang}>{u.wait}</span> : T(`ziel.${step}`)}
        </p>
        {!waiting && goal.length > 0 && (
          <p className="mt-2 text-sm text-ink/80">
            📍 {u.where}: {[...new Set(goal.map((g) => T(`ort.${g.place}`)))].join(" · ")}
          </p>
        )}
        {!waiting && target && (
          <div className="mt-3 flex flex-col gap-2">
            {place && atHome && (
              <>
                <Button type="button" onClick={act(() => p.rideTo(place[0], place[1]))}>
                  🐎 {u.ride}
                </Button>
                <p className="text-xs text-ink/70">{u.rideHint}</p>
                {!p.walk && (
                  <Button type="button" variant="outline" onClick={act(p.showMark)}>
                    🗺️ {u.show}
                  </Button>
                )}
              </>
            )}
            {!p.walk && !place && (
              <Button type="button" onClick={act(p.startWalk)}>
                {u.stroll}
              </Button>
            )}
            {p.walk && Number.isFinite(target.x) && (!place || !atHome) && (
              <Button
                type="button"
                variant="outline"
                onClick={act(() => p.guideTo(target.x, target.y))}
              >
                {u.guide}
              </Button>
            )}
          </div>
        )}
        {done && (
          <div className="mt-3 flex flex-col gap-2" data-testid="ritter-sitz">
            {p.sitz ? (
              <p className="text-sm">🏰 {SITZ_UI[p.lang].stands}</p>
            ) : (
              <>
                <Button type="button" onClick={act(p.onSitz)}>
                  🏰 {SITZ_UI[p.lang].build}
                </Button>
                <p className="text-xs text-ink/70">{SITZ_UI[p.lang].status}</p>
              </>
            )}
          </div>
        )}
      </section>
      {bag.length > 0 && (
        <section>
          <h4 className="font-display text-lg">{u.bag}</h4>
          <ul className="mt-1 list-disc ps-5 text-sm" lang={storyLang(p.lang)}>
            {bag.map((k) => (
              <li key={k}>{T(`ding.${k}`)}</li>
            ))}
          </ul>
        </section>
      )}
      {!!row?.events.length && (
        <section>
          <h4 className="font-display text-lg">{u.chronicle}</h4>
          <ul className="mt-1 space-y-0.5 text-sm">
            {row.events.map((e) => (
              <li key={e.key} className="flex gap-2">
                <span className="w-20 shrink-0 text-ink/60">
                  {new Date(e.at).toLocaleDateString(p.locale, { day: "numeric", month: "short" })}
                </span>
                <span lang={storyLang(p.lang)}>{T(`chronik.${e.key}`)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
