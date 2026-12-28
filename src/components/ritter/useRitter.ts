import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { loadWithRetry } from "@/lib/retry-load";
import { storyView, type Env } from "@/game/story/condition";
import { snapshot, type Measurer } from "@/game/story/context";
import { inMemoryPort, readMemory } from "@/game/story/memory";
import { cast, mustWait, type Auftritt } from "@/game/story/regie";
import { RITTER } from "@/game/story/regeln/ritter";
import { rowOf, STORY_COLUMNS } from "@/game/story/row";
import { anyRule, uplift } from "@/game/story/rules";
import type { ActionRequest } from "@/game/story/service";
import type { StoryResult, StoryRow } from "@/game/story/store";
import { RITTER_SZENEN } from "@/game/story/szenen/ritter";
import { choose, open, perform, type Notice, type PendingTalk, type Talk } from "@/game/story/talk";

export const RULE = anyRule(RITTER);
/** absent: Die Tabelle gibt es noch nicht (Migration nicht eingespielt); dann bleibt alles unsichtbar. */
export type RitterState =
  { kind: "none" | "loading" | "failed" | "absent" } | { kind: "ready"; row: StoryRow | null };

/** Eigener Stand, wie die heutige Regelfassung ihn sieht; null: nicht lesbar (Zeile einer neueren Fassung). */
export function positionOf(row: StoryRow | null): StoryRow | null | "newer" {
  if (!row || row.version === RULE.version) return row;
  const at = uplift(RULE, row.version, row);
  return at ? { ...row, step: at.step, facts: at.facts } : "newer";
}

type Read = () => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>;
const readRow =
  (village: string): Read =>
  () =>
    (
      supabase as unknown as {
        from: (t: string) => {
          select: (c: string) => {
            eq: (k: string, v: string) => { eq: (k: string, v: string) => { maybeSingle: Read } };
          };
        };
      }
    )
      .from("story_state")
      .select(STORY_COLUMNS)
      .eq("seed_id", village)
      .eq("story", RULE.story)
      .maybeSingle();

/**
 * Rittergeschichte im Browser. Eine Leseanfrage je geladenem Dorf, und nur für Dörfer mit Ritterschlag; danach folgt der
 * Stand den Antworten des Servers. Kein Takt, kein Realtime, keine Anfrage beim Öffnen eines Gesprächs.
 */
export function useRitter(o: {
  /** Eigenes Dorf mit Ritterschlag auf einer Karte mit Mark, sonst null. */
  village: string | null;
  send: (q: ActionRequest) => Promise<StoryResult>;
  /** Kartenstunde und Kartentag jetzt; gelesen wird beim Öffnen und je Regieschritt. */
  hour: () => number;
  dayStart: () => number;
  measurer: () => Measurer;
  onDone?: (action: string) => void;
}) {
  const [state, setState] = useState<RitterState>({ kind: "none" });
  const [talk, setTalk] = useState<Talk | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const seen = useRef<ReadonlySet<string>>(new Set());
  const now = useRef(o);
  now.current = o;

  const village = o.village;
  useEffect(() => {
    setTalk(null);
    setNotice(null);
    seen.current = new Set();
    if (!village) return void setState({ kind: "none" });
    let live = true;
    setState({ kind: "loading" });
    void loadWithRetry<RitterState>({
      isCurrent: () => live,
      onFail: (n, e) => {
        console.warn(`story read ${n} failed, retrying`, e);
        if (live) setState({ kind: "failed" });
      },
      read: async () => {
        const { data, error } = await readRow(village)();
        if (error?.code === "42P01" || error?.code === "PGRST205") return { kind: "absent" };
        if (error) throw new Error(error.message);
        const row = data ? rowOf(data) : null;
        if (data && !row) throw new Error("unreadable story row");
        return { kind: "ready", row };
      },
      apply: setState,
    });
    return () => {
      live = false;
    };
  }, [village]);

  const row = useMemo(() => (state.kind === "ready" ? positionOf(state.row) : null), [state]);
  const ready = state.kind === "ready" && row !== "newer";
  const own = ready ? (row as StoryRow | null) : null;

  const env = useCallback((): Env => {
    const c = now.current;
    return {
      context: snapshot({
        knight: { state: "ready", value: true },
        hour: { state: "ready", value: c.hour() },
        measurer: { state: "ready", value: c.measurer() },
      }),
      memory: readMemory(inMemoryPort(), { account: "", village: village ?? "" }),
      story: storyView({
        step: own?.step ?? RULE.first,
        rev: own?.rev ?? 0,
        facts: own?.facts ?? {},
      }),
      seen: seen.current,
    };
  }, [own, village]);
  /** Wartet die nächste Aufgabe auf den neuen Kartentag? Nur Anzeige; maßgeblich ist die Datenbank. */
  const waiting = useCallback(
    () => ready && mustWait(RULE, own, now.current.dayStart()),
    [ready, own],
  );
  const stage = useCallback(
    (): readonly Auftritt[] => (ready ? cast(RULE, RITTER_SZENEN, env(), waiting()) : []),
    [ready, env, waiting],
  );

  const enter = (t: Talk | null) => {
    if (t) seen.current = t.env.seen ?? seen.current;
    setTalk(t);
  };
  const begin = (a: Auftritt) => {
    setNotice(null);
    enter(open(a.scene, env()));
  };
  const run = async (t: PendingTalk) => {
    if (!village || busy) return;
    setBusy(true);
    setTalk(t);
    setNotice(null);
    const for_ = village;
    // Der Spieler darf das Fenster schließen, während die Antwort unterwegs ist: Der Stand wird trotzdem übernommen.
    const r = await perform(t, { village, version: RULE.version }, async (q) => {
      const res = await now.current.send(q);
      if (res.row && now.current.village === for_) setState({ kind: "ready", row: res.row });
      if (res.code === "ok" && now.current.village === for_) now.current.onDone?.(q.action);
      return res;
    });
    setBusy(false);
    if (now.current.village !== for_) return;
    setNotice(r.notice ?? null);
    setTalk((cur) => {
      if (!cur) return null; // inzwischen geschlossen
      if (r.kind === "end") return null;
      seen.current = r.talk.env.seen ?? seen.current;
      return r.talk;
    });
  };
  const answer = (id: string) => {
    if (!talk) return;
    const c = choose(talk, id, () => crypto.randomUUID());
    if (c.kind === "ignored") return;
    if (c.kind === "act") return void run(c.talk);
    enter(c.kind === "end" ? null : c.talk);
  };
  const retry = () => {
    if (talk?.pending) void run(talk as PendingTalk);
  };
  const close = () => {
    setTalk(null);
    setNotice(null);
  };

  return {
    state,
    ready,
    newer: row === "newer",
    row: own,
    talk,
    notice,
    busy,
    waiting,
    stage,
    begin,
    answer,
    retry,
    close,
  };
}
export type Ritter = ReturnType<typeof useRitter>;
