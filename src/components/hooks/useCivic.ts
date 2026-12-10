import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { resourcesSince } from "@/game/resources";
import { clock } from "@/game/time";
import type { CivicRow } from "@/game/civic";
import { sameContent } from "@/lib/same-content";
import type { Seed } from "@/game/world";
import { useVisiblePoll } from "@/components/hooks/useVisiblePoll";

// civic_stages / civic_quota (migration 0147) are not in the generated types yet: one narrow untyped door
type Q = { eq: (c: string, v: string) => Promise<{ data: unknown; error: unknown }> };
const table = (name: string) =>
  (supabase as unknown as { from: (t: string) => { select: (c: string) => Q } }).from(name);

/** The rows in a fixed order (stage name, then opening instant) — for comparison only, the state keeps the order read. */
export const civicOrder = (rows: CivicRow[]): CivicRow[] =>
  [...rows].sort((a, b) =>
    a.item < b.item
      ? -1
      : a.item > b.item
        ? 1
        : a.opened_at < b.opened_at
          ? -1
          : a.opened_at > b.opened_at
            ? 1
            : 0,
  );
/** `next` unless it holds the same rows as `prev` (in any order) — then `prev` itself. */
export const keepCivicRows = (prev: CivicRow[], next: CivicRow[]): CivicRow[] =>
  prev.length === next.length && sameContent(civicOrder(prev), civicOrder(next)) ? prev : next;

/**
 * Gemeindebauten of the own village as the database books them (civic_stages, civic_quota). Display only — every
 * open and instalment is checked again by the database. Like useResources: nothing is asked before the map's cut-over.
 * The material pull itself is booked by resource_refresh (resource_overview), so callers refresh resources first.
 *
 * M4: an answer that says the same as the one before keeps the previous array and quota object, so useStiftung (which
 * depends on both) does not ask again. The rows are compared in a fixed order (civicOrder) — the read has no ORDER BY,
 * so the database may return the same rows in another order. Only the answer of the request started last is taken:
 * an older, slower one never overwrites a newer state.
 *
 * M1 (visible-poll.ts): nothing is read for a hidden tab; when it is visible again one read follows if a dependency
 * changed meanwhile. `refreshCivic` called by a player's action reads at once, whatever the visibility.
 */
export function useCivic(my: Seed | undefined, userId: string | null | undefined, deps: unknown[]) {
  const [rows, setRows] = useState<CivicRow[]>([]);
  const [quota, setQuota] = useState<{ wood: number; stone: number } | null>(null);
  const argsRef = useRef({ my, userId });
  argsRef.current = { my, userId };
  const started = useRef(0);
  const refreshCivic = async () => {
    const { my, userId } = argsRef.current;
    // every call counts as the newest request — also the one that only clears, so an answer still on its way is dropped
    const mine = ++started.current;
    if (!my || !userId || my.user_id !== userId || clock() < resourcesSince(my.realm ?? "")) {
      setRows((prev) => (prev.length ? [] : prev));
      setQuota(null);
      return;
    }
    const id = my.id;
    const [st, q] = await Promise.all([
      table("civic_stages").select("*").eq("seed_id", id),
      table("civic_quota").select("wood, stone").eq("seed_id", id),
    ]);
    if (mine !== started.current || argsRef.current.my?.id !== id) return;
    const rows = st.error || !Array.isArray(st.data) ? [] : (st.data as CivicRow[]);
    setRows((prev) => keepCivicRows(prev, rows));
    const qa =
      q.error || !Array.isArray(q.data)
        ? null
        : ((q.data[0] as { wood: number; stone: number } | undefined) ?? null);
    setQuota((prev) =>
      prev && qa && prev.wood === qa.wood && prev.stone === qa.stone ? prev : qa,
    );
  };
  const live =
    !!my && !!userId && my.user_id === userId && clock() >= resourcesSince(my.realm ?? "");
  // no own village, or before the map's cut-over: refreshCivic only clears (and drops an answer still on its way)
  useEffect(() => {
    if (!live) void refreshCivic();
  }, [live, my?.id]);
  // refresh from authoritative rows (purchases, resources), never from pointer or camera changes — and only while the
  // tab is visible; no time tick
  useVisiblePoll({
    enabled: live,
    key: [my?.id, my?.realm, userId, ...deps],
    every: null,
    onDue: () => void refreshCivic(),
  });
  return { civic: rows, quota, refreshCivic };
}
