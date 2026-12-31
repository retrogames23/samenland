import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { settleTreasury } from "@/lib/treasury.functions";
import { coalescedRefresh } from "@/lib/treasury-refresh";
import { CLIENT_PROTOCOL, CLIENT_RELEASE } from "@/lib/client-protocol";
import { fresh } from "@/lib/fresh-auth";
import { useVisiblePoll } from "@/components/hooks/useVisiblePoll";
import { pageVisible } from "@/lib/page-visibility";
import type { Seed } from "@/game/world";

export type Accounting = Awaited<ReturnType<typeof settleTreasury>>;
/** The minute tick of the treasury sync (visible tabs only). */
export const TREASURY_EVERY_MS = 60_000;

/**
 * Keeps the own village's chest in step with the trusted server: books open tax days in bounded batches, refreshes
 * every minute and after authoritative row changes — while the tab is visible.
 *
 * `deps` name what makes a sync due besides the minute: Game.tsx passes the signature of the village's OWN money rows
 * (src/lib/treasury-signature.ts), not the map-wide lists — another player's purchase or a reload with the same rows
 * must not start a sync, which reads the whole map on the server. The key follows the village's id, not the Seed
 * object: a map refresh replaces every Seed object without changing the village (M2).
 *
 * M1 (visible-poll.ts, docs/hintergrund-polling-m1.md): a hidden tab starts no sync — no minute tick and none for a
 * changed signature. When the tab is visible again exactly one sync follows if the signature changed meanwhile or the
 * last one is a minute old; the sync books whatever became due in between, each day for its own instant. A sync in
 * flight when the tab is hidden runs to its end and its answer is taken. `refreshAccounting` / `refreshTreasury`
 * called by a player's action (prepareSpend) never wait for visibility.
 *
 * `spent(cost)`: a payment the server has just booked leaves the shown chest at once instead of with the next sync (seconds
 * later). It only ever lowers the last confirmed balance; the next answer replaces it. An answer whose sync began before
 * the payment may not know it: the payment is taken off that answer too and one more sync follows, so the old, higher
 * balance never comes back. If that answer did know it, the chest shows too little until the follow-up — never too much.
 *
 * `early(id)`: the map load knows the own village as soon as the list of villages is there, seconds before the map is
 * drawn and the first sync is due. It asks the server then, in a visible tab only; the first sync of that village takes
 * this answer instead of asking again. Nothing for a village that is already shown (its syncs run as always), and an
 * answer nobody took within a minute is dropped.
 */
export function useTreasurySync(
  my: Seed | undefined,
  userId: string | null | undefined,
  deps: unknown[],
) {
  const treasuryFn = fresh(useServerFn(settleTreasury));
  const [accounting, setShown] = useState<Accounting | null>(null);
  const seedRef = useRef<string | null>(null);
  seedRef.current = my?.id ?? null;
  const argsRef = useRef({ my, userId });
  argsRef.current = { my, userId };
  // payments booked in this tab, per village (running total), and the balance shown now
  const paidRef = useRef(new Map<string, number>());
  const shownRef = useRef<Accounting | null>(null);
  const running = useRef(0);
  const show = (a: Accounting | null) => {
    shownRef.current = a;
    setShown(a);
  };
  const showRef = useRef(show);
  showRef.current = show;
  // prettier-ignore
  const ask = (id: string) => treasuryFn({ data: { seed: id, client: CLIENT_PROTOCOL, rel: CLIENT_RELEASE } });
  const earlyRef = useRef<{ id: string; at: number; answer: Promise<Accounting> } | null>(null);
  const early = (id: string) => {
    if (!pageVisible() || seedRef.current === id || earlyRef.current?.id === id) return;
    const answer = ask(id);
    answer.catch(() => undefined); // the sync that takes it handles the error
    earlyRef.current = { id, at: Date.now(), answer };
  };
  // one server call per refresh; a backlog beyond the server batch is booked by later refreshes
  const runRef = useRef<(() => Promise<Accounting | null>) | null>(null);
  runRef.current ??= coalescedRefresh(async () => {
    const { my, userId } = argsRef.current;
    if (!my || !userId || my.user_id !== userId) return null;
    const id = my.id,
      paid = () => paidRef.current.get(id) ?? 0,
      before = paid();
    running.current++;
    try {
      const e = earlyRef.current;
      earlyRef.current = null;
      const result = await (e?.id === id && Date.now() - e.at < TREASURY_EVERY_MS
        ? e.answer
        : ask(id));
      const late = paid() - before;
      if (seedRef.current === id)
        showRef.current(
          late > 0 ? { ...result, balance: Math.max(0, result.balance - late) } : result,
        );
      return result;
    } catch {
      // a failed sync makes the last answer unknown: it must not keep counting as confirmed
      if (seedRef.current === id) showRef.current(null);
      return null;
    } finally {
      running.current--;
    }
  });
  const refreshAccounting = () => runRef.current!();
  const refreshTreasury = async () => (await refreshAccounting())?.settled ?? false;
  /** Changes the shown answer (a reward the server has just booked, Game.tsx claim). */
  const setAccounting = (change: (a: Accounting | null) => Accounting | null) =>
    show(change(shownRef.current));
  /** Takes a payment the server has booked off the shown chest; returns the new balance, null when none is confirmed. */
  const spent = (cost: number): number | null => {
    const id = seedRef.current,
      a = shownRef.current;
    if (!id) return null;
    const known = a?.seed === id ? a : null;
    if (!(cost > 0)) return known?.balance ?? null;
    // noted even while the chest is unknown: the answer under way may still be from before the payment
    paidRef.current.set(id, (paidRef.current.get(id) ?? 0) + cost);
    if (running.current > 0) void refreshAccounting();
    if (!known) return null;
    const balance = Math.max(0, known.balance - cost);
    show({ ...known, balance });
    return balance;
  };
  const own = !!my && !!userId && my.user_id === userId;
  // no own village (any more): the last answer belongs to nobody
  useEffect(() => {
    if (!own) showRef.current(null);
  }, [own]);
  // Refresh from authoritative rows, never from pointer/camera changes — and only while the tab is visible.
  useVisiblePoll({
    enabled: own,
    key: [my?.id, my?.user_id, userId, ...deps],
    every: TREASURY_EVERY_MS,
    onDue: () => {
      void refreshTreasury();
    },
  });
  return { accounting, setAccounting, refreshAccounting, refreshTreasury, spent, early };
}
