import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { clock } from "@/game/time";
import { stiftSince, type StiftBau } from "@/game/stiftung";
import { CLIENT_PROTOCOL } from "@/lib/client-protocol";
import { refreshGate, type RefreshGate } from "@/lib/refresh-gate";
import type { Seed } from "@/game/world";
import { usePageVisible, useVisiblePoll } from "@/components/hooks/useVisiblePoll";

/** One Bau in the overview (DB stift_overview, migration 0165). Times are ISO strings. */
export type StiftBauView = {
  built: boolean;
  until: string | null;
  endowed: boolean;
  /** Why no new stage can be opened (in the order stift_open checks); null = may be opened. */
  lock: "bau" | "vorrang" | "open" | "pause" | "full" | "tax" | null;
  lock_from: string | null;
  stage: {
    nr: number;
    price: number;
    paid: number;
    opened_at: string;
    funded_at: string | null;
    deposits: number;
  } | null;
  /** What "Stiften" would take now (only for a fully paid stage). */
  plan: {
    store: { wood: number; stone: number };
    kontor: { wood: number; stone: number };
    short: { wood: number; stone: number };
    cost: number;
    /** more than 14 days of Stiftungszeit left; null while the Bau was never endowed */
    full: boolean | null;
  } | null;
};
export type StiftOverview = {
  active: boolean;
  from: string;
  now?: string;
  tax?: number | null;
  price?: number;
  /** the new rule applies (migration 0234: price, access, growth); missing = no */
  neu?: boolean;
  /** lasting levy instead of growth (stiftungszeit.ts stiftAbgabe, template docs/sql/stiftung-abgabe); missing = no */
  abgabe?: boolean;
  /** stages that bring the levy so far, both Bauten together */
  wirksam?: number;
  vorrang?: { item: string; rest: number } | null;
  quota?: { wood: number; stone: number };
  reserved?: { wood: number; stone: number };
  free?: { wood: number; stone: number };
  stock?: { wood: number; stone: number };
  spital?: StiftBauView;
  waage?: StiftBauView;
};
export type StiftResult<T> = { data: T | null; error: { message?: string } | null };
type PurchaseRow = {
  id: string;
  seed_id: string;
  item: string;
  cost: number;
  created_at: string;
  x: number | null;
  y: number | null;
};
export type StiftDepositResult = {
  bau: StiftBau;
  nr: number;
  paid: number;
  price: number;
  funded: boolean;
  row: PurchaseRow;
};
export type StiftCloseResult = {
  bau: StiftBau;
  nr: number;
  done: string;
  until: string;
  kontor: number;
  rows: PurchaseRow[];
};

/**
 * One Stiftung action from the card. Whatever the answer, the card is read again afterwards: a refusal ("price changed",
 * "material short", "store full", "civic site first") means the village is not as the card showed it — without a fresh
 * overview the same stale offer would be confirmed, and refused, again and again. `refresh` must book the open days
 * first (resource overview) and read the Stiftung overview after it: stift_overview itself is read-only, and a refused
 * stift_close rolls its own day booking back.
 */
export async function stiftAttempt(run: () => Promise<boolean>, onOk: () => void, refresh: () => Promise<unknown>): Promise<boolean> {
  let ok = false;
  try {
    ok = await run();
    if (ok) onOk();
  } finally {
    await refresh();
  }
  return ok;
}

// the stift_* functions (migration 0165) are not in the generated types yet: one narrow untyped door
const rpc = (fn: string, args: object) =>
  (supabase.rpc as unknown as (f: string, a: object) => PromiseLike<StiftResult<unknown>>)(
    fn,
    args,
  );
type Res<T> = PromiseLike<StiftResult<T>>;

/** An answer older than this is read again when the tab comes back with the card open. */
export const STIFT_STALE_MS = 60_000;
/** Safety margin after a known instant, so the answer read then lies past it on the database clock; also the shortest
 *  wait of the timer, so a clock that disagrees with the database can never make it spin. */
export const STIFT_DUE_MARGIN_MS = 1000;
/** Longest single wait: a Stiftungszeit can end 28 days ahead, with the levy any number of days, more than a browser timer can hold (2^31 ms). After
 *  this wait the overview is simply read again and the timer armed anew. */
export const STIFT_DUE_MAX_WAIT_MS = 24 * 3600_000;

/**
 * The earliest FUTURE instant in an overview at which the card changes by time alone — the end of a Stiftungszeit
 * (`until`) or of a lock (`lock_from`) of either Bau — as milliseconds on the DATABASE clock, or null when there is
 * none. "Future" is judged against the answer's own `now`, never against the browser clock; an instant already
 * reached is no longer due, so it is acted on once and not again.
 */
export function stiftDueAt(o: StiftOverview | null): number | null {
  if (!o?.active || !o.now) return null;
  const now = Date.parse(o.now);
  if (!Number.isFinite(now)) return null;
  let best: number | null = null;
  for (const v of [o.spital, o.waage])
    for (const t of [v?.until, v?.lock_from]) {
      const at = t ? Date.parse(t) : NaN;
      if (Number.isFinite(at) && at > now && (best === null || at < best)) best = at;
    }
  return best;
}

/** A clock that only runs forward (never follows a changed system clock); the fallback is for runtimes without it. */
const ticks = (): number => (typeof performance !== "undefined" ? performance.now() : Date.now());

/**
 * P4 Stiftungen of the own village as the database reports them (stift_overview: read-only, books nothing) and the
 * three player actions. Display only — the database checks every action again. Before the map's switch (stiftSince:
 * the lab map since migration 0169, the placeholder 2100 on every other map) nothing is asked at all, so no public map
 * sends an extra call.
 *
 * The overview is read by the Stiftung card alone; every rule effect of a Stiftung (Kontor price, sickness) is derived
 * from the purchase rows. Its locks, its "endowed" flag and the days left come finished from the database and go stale
 * by time alone, so besides the data changes in `deps` three occasions read it again (M4):
 *  - the card opens (`cardOpen` turns true);
 *  - the tab becomes visible again while the card is open and the last good answer is older than STIFT_STALE_MS;
 *  - the earliest future instant of the answer (stiftDueAt) is reached — ONE timer, only while card and tab are
 *    visible, measured from the answer's own `now` on a forward-only clock, so a wrong or changed browser clock does
 *    not move it.
 * All reads go through one gate (refresh-gate.ts): data changes and actions ask `must` (a running read gets exactly
 * one follow-up), the three occasions ask `fresh` (a running read is shared). Two reads never overlap, so an older
 * answer cannot overwrite a newer one; an answer for a village that is no longer the own one is dropped.
 *
 * M1 (visible-poll.ts): nothing is read for a hidden tab; a data change that arrives there is read once when the tab
 * is visible again. The tab's visibility comes from the one shared store (page-visibility.ts). `refreshStiftung`
 * called by a player's action reads at once, whatever the visibility.
 */
export function useStiftung(
  my: Seed | undefined,
  userId: string | null | undefined,
  deps: unknown[],
  cardOpen = false,
) {
  const [stift, setStift] = useState<StiftOverview | null>(null);
  const argsRef = useRef({ my, userId });
  argsRef.current = { my, userId };
  const active = () => {
    const { my, userId } = argsRef.current;
    return !!my && !!userId && my.user_id === userId && clock() >= stiftSince(my.realm ?? "");
  };
  /** The last good answer: when it arrived (forward-only clock) and what the database clock said then. */
  const answered = useRef<{ at: number; dbNow: number } | null>(null);
  /** What the timer waits for: the due instant and the number of the answer it comes from (a new answer re-arms it). */
  const [due, setDue] = useState<{ at: number; answer: number } | null>(null);
  const answers = useRef(0);
  const read = async (): Promise<StiftOverview | null> => {
    const { my } = argsRef.current;
    if (!my || !active()) {
      setStift(null);
      setDue(null);
      return null;
    }
    const id = my.id;
    const { data, error } = await (rpc("stift_overview", {
      _seed: id,
      _client: CLIENT_PROTOCOL,
    }) as Res<StiftOverview>);
    if (argsRef.current.my?.id !== id) return null;
    const next = error || !data ? null : data;
    setStift(next);
    const at = stiftDueAt(next);
    if (next) answered.current = { at: ticks(), dbNow: next.now ? Date.parse(next.now) : NaN };
    setDue(at === null ? null : { at, answer: ++answers.current });
    return next;
  };
  const readRef = useRef(read);
  readRef.current = read;
  const gate = useRef<RefreshGate<StiftOverview | null> | null>(null);
  gate.current ??= refreshGate(() => readRef.current());
  /** The village's data may have changed (purchase, resources, Gemeindebau, a Stiftung action): read again. */
  const refreshStiftung = (): Promise<StiftOverview | null> => gate.current!.must();
  /** Only time has passed: share a read that is running, otherwise read once. */
  const freshen = (): Promise<StiftOverview | null> => gate.current!.fresh();
  /** Öffnen: free; the database fixes the price (4 × last booked daily tax, 7 × under the new rule). */
  const stiftOpen = (bau: StiftBau) =>
    rpc("stift_open", {
      _seed: argsRef.current.my?.id,
      _bau: bau,
      _client: CLIENT_PROTOCOL,
    }) as Res<{ bau: StiftBau; nr: number; price: number }>;
  /** Einzahlen: `n` is the number of this deposit, so a repeated request books once. */
  const stiftDeposit = (bau: StiftBau, n: number, amount: number) =>
    rpc("stift_deposit", {
      _seed: argsRef.current.my?.id,
      _bau: bau,
      _n: n,
      _amount: amount,
      _client: CLIENT_PROTOCOL,
    }) as Res<StiftDepositResult>;
  /** Stiften: `max` is the Kontor amount the player confirmed in the dialog — never more is paid. */
  const stiftClose = (bau: StiftBau, max: number) =>
    rpc("stift_close", {
      _seed: argsRef.current.my?.id,
      _bau: bau,
      _max: max,
      _client: CLIENT_PROTOCOL,
    }) as Res<StiftCloseResult>;
  const live = !!my && !!userId && my.user_id === userId && clock() >= stiftSince(my.realm ?? "");
  // no own village, or before the map's switch: the read only clears (it asks nothing)
  useEffect(() => {
    if (!live) void refreshStiftung();
  }, [live, my?.id]);
  // refresh from authoritative rows (purchases, resources), never from pointer or camera changes — and only while the
  // tab is visible (M1, visible-poll.ts): what changed in a hidden tab is read once when it is visible again
  useVisiblePoll({
    enabled: live,
    key: [my?.id, my?.realm, userId, ...deps],
    every: null,
    onDue: () => void refreshStiftung(),
  });
  const visible = usePageVisible();
  // the card opens: read (declared after the read above, so on a first render with an open card both share one read)
  const wasOpen = useRef(false);
  useEffect(() => {
    if (cardOpen && !wasOpen.current && visible) void freshen();
    wasOpen.current = cardOpen;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardOpen]);
  // the tab is visible again with the card open and an answer older than STIFT_STALE_MS: read
  const wasVisible = useRef(visible);
  useEffect(() => {
    const back = visible && !wasVisible.current;
    wasVisible.current = visible;
    if (back && cardOpen && (!answered.current || ticks() - answered.current.at > STIFT_STALE_MS)) void freshen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  // ONE timer for the earliest future instant; it exists only while card and tab are visible and goes with the card,
  // the tab, the village and the component. A new answer re-arms it; an instant already reached is no longer due.
  const dueAt = due?.at ?? null,
    dueAnswer = due?.answer ?? 0;
  useEffect(() => {
    const a = answered.current;
    if (dueAt === null || !cardOpen || !visible || !a || !Number.isFinite(a.dbNow)) return;
    const wait = dueAt - (a.dbNow + (ticks() - a.at)) + STIFT_DUE_MARGIN_MS;
    const timer = setTimeout(() => void freshen(), Math.min(STIFT_DUE_MAX_WAIT_MS, Math.max(STIFT_DUE_MARGIN_MS, wait)));
    return () => clearTimeout(timer);
  }, [dueAt, dueAnswer, cardOpen, visible, my?.id]);
  return { stift, refreshStiftung, stiftOpen, stiftDeposit, stiftClose };
}
