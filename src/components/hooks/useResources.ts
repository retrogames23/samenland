import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { certifyMySite } from "@/lib/resources.functions";
import { resourcesSince, type ResourceOverview } from "@/game/resources";
import { clock } from "@/game/time";
import { fresh } from "@/lib/fresh-auth";
import { CLIENT_PROTOCOL } from "@/lib/client-protocol";
import { refreshGate, type RefreshGate } from "@/lib/refresh-gate";
import { keepSame } from "@/lib/same-content";
import { useVisiblePoll } from "@/components/hooks/useVisiblePoll";
import type { Seed } from "@/game/world";

/**
 * Wood and stone of the own village, as the database books them (resource_overview: books open production first).
 * Display only — every purchase is checked again by the database. Before a map's cut-over nothing is requested at
 * all, so public maps send no extra call and work unchanged even without migration 0142. A village without a
 * certified location (0143: production waits for it) asks the trusted server once to certify it, then reloads.
 *
 * Two rules keep the read from fanning out (M4):
 *  - an answer that says the same as the one before keeps the previous object, so the hooks that depend on `res`
 *    (useCivic, useStiftung) do not ask again every minute — the answer carries no running clock, its `next` moves once
 *    per UTC day and its stocks with every booking;
 *  - one request at a time (refresh-gate.ts): a call during a running request gets exactly one follow-up, the minute
 *    tick shares a running one. An answer for a village that is no longer the own one is dropped.
 *
 * M1 (visible-poll.ts, docs/hintergrund-polling-m1.md): nothing is read for a hidden tab — neither the minute tick nor
 * the read after a changed dependency. When the tab is visible again one read follows if a dependency changed
 * meanwhile (`must`) or the last read is a minute old (`fresh`). `refreshResources` called by a player's action reads
 * at once, whatever the visibility.
 */
/** The minute tick of the resource overview (visible tabs only). */
export const RESOURCES_EVERY_MS = 60_000;
export function useResources(
  my: Seed | undefined,
  userId: string | null | undefined,
  deps: unknown[],
) {
  const [res, setRes] = useState<ResourceOverview | null>(null);
  const certifyFn = fresh(useServerFn(certifyMySite));
  const asked = useRef<string | null>(null);
  const argsRef = useRef({ my, userId });
  argsRef.current = { my, userId };
  /** One complete read (and, once per village, the location certificate with the read after it). Never called
   *  directly from outside: every caller goes through the gate, so two reads never overlap. */
  const read = async (): Promise<ResourceOverview | null> => {
    const { my, userId } = argsRef.current;
    if (!my || !userId || my.user_id !== userId || clock() < resourcesSince(my.realm ?? "")) {
      setRes(null);
      return null;
    }
    const id = my.id;
    // Paket C: the versioned path (migration 0163); the old resource_overview refuses from 7 days before the switch
    const { data, error } = await (supabase.rpc as unknown as (f: string, a: object) => PromiseLike<{ data: unknown; error: unknown }>)("resource_overview_v2", { _seed: id, _client: CLIENT_PROTOCOL });
    if (argsRef.current.my?.id !== id) return null;
    const next = error || !data ? null : (data as unknown as ResourceOverview);
    // same content → same object: nothing downstream runs again
    setRes((prev) => keepSame(prev, next));
    if (next?.active && next.site === null && asked.current !== id) {
      asked.current = id;
      try {
        await certifyFn({ data: { seed: id } });
        return await read();
      } catch {
        asked.current = null; // try again with the next refresh
        return next;
      }
    }
    return next;
  };
  const readRef = useRef(read);
  readRef.current = read;
  const gate = useRef<RefreshGate<ResourceOverview | null> | null>(null);
  gate.current ??= refreshGate(() => readRef.current());
  /** The data may have changed (purchase, booking, action): read again, after a running read if there is one. */
  const refreshResources = (): Promise<ResourceOverview | null> => gate.current!.must();
  const live =
    !!my && !!userId && my.user_id === userId && clock() >= resourcesSince(my.realm ?? "");
  // no own village, or before the map's cut-over: nothing is shown and nothing is asked
  useEffect(() => {
    if (!live) setRes(null);
  }, [live, my?.id]);
  // refresh from authoritative rows (purchases), never from pointer or camera changes — and only while the tab is
  // visible. The minute tick only asks whether a day has been booked meanwhile: it shares a read that is running.
  useVisiblePoll({
    enabled: live,
    key: [my?.id, my?.realm, userId, ...deps],
    every: RESOURCES_EVERY_MS,
    onDue: (reason) => void (reason === "change" ? gate.current!.must() : gate.current!.fresh()),
  });
  return { res, refreshResources };
}
