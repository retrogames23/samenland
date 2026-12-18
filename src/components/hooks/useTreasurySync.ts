import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { settleTreasury } from "@/lib/treasury.functions";
import { coalescedRefresh } from "@/lib/treasury-refresh";
import { CLIENT_PROTOCOL, CLIENT_RELEASE } from "@/lib/client-protocol";
import { fresh } from "@/lib/fresh-auth";
import { useVisiblePoll } from "@/components/hooks/useVisiblePoll";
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
 */
export function useTreasurySync(my: Seed | undefined, userId: string | null | undefined, deps: unknown[]) {
  const treasuryFn = fresh(useServerFn(settleTreasury));
  const [accounting, setAccounting] = useState<Accounting | null>(null);
  const seedRef = useRef<string | null>(null);
  seedRef.current = my?.id ?? null;
  const argsRef = useRef({ my, userId });
  argsRef.current = { my, userId };
  // one server call per refresh; a backlog beyond the server batch is booked by later refreshes
  const runRef = useRef<(() => Promise<Accounting | null>) | null>(null);
  runRef.current ??= coalescedRefresh(async () => {
    const { my, userId } = argsRef.current;
    if (!my || !userId || my.user_id !== userId) return null;
    const id = my.id;
    try {
      const result = await treasuryFn({ data: { seed: id, client: CLIENT_PROTOCOL, rel: CLIENT_RELEASE } });
      if (seedRef.current === id) setAccounting(result);
      return result;
    } catch {
      // a failed sync makes the last answer unknown: it must not keep counting as confirmed
      if (seedRef.current === id) setAccounting(null);
      return null;
    }
  });
  const refreshAccounting = () => runRef.current!();
  const refreshTreasury = async () => (await refreshAccounting())?.settled ?? false;
  const own = !!my && !!userId && my.user_id === userId;
  // no own village (any more): the last answer belongs to nobody
  useEffect(() => {
    if (!own) setAccounting(null);
  }, [own]);
  // Refresh from authoritative rows, never from pointer/camera changes — and only while the tab is visible.
  useVisiblePoll({
    enabled: own,
    key: [my?.id, my?.user_id, userId, ...deps],
    every: TREASURY_EVERY_MS,
    onDue: () => { void refreshTreasury(); },
  });
  return { accounting, setAccounting, refreshAccounting, refreshTreasury };
}
