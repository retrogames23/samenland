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
 */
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
  useEffect(() => {
    void refreshResources();
    if (!my || !userId || my.user_id !== userId || clock() < resourcesSince(my.realm ?? "")) return;
    // the minute tick only asks whether a day has been booked meanwhile: it shares a read that is already running
    const timer = setInterval(() => void gate.current!.fresh(), 60000);
    return () => clearInterval(timer);
    // refresh from authoritative rows (purchases), never from pointer or camera changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [my?.id, my?.realm, userId, ...deps]);
  return { res, refreshResources };
}
