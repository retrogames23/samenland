import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { meineVersorgungslage } from "@/lib/versorgungslage.functions";
import type { Lage } from "@/lib/versorgungslage.server";
import { useVisiblePoll } from "@/components/hooks/useVisiblePoll";

/**
 * FT5: real food of the own village (docs/ft5-nahrung-sichtbar.md). Asked only while Dorf › Lage is open on a map where the coupling runs:
 * at once, after a purchase or a newly booked day (`deps`), never on a timer. An answer for another village is dropped; a failed read
 * shows nothing – the card is information, no step depends on it.
 */
export function useVersorgungslage(
  id: string | undefined,
  offen: boolean,
  deps: readonly [unknown, unknown],
): Lage {
  const [stand, setStand] = useState<{ id: string; lage: Lage } | null>(null),
    frage = useServerFn(meineVersorgungslage),
    nr = useRef(0);
  useVisiblePoll({
    enabled: offen && !!id,
    key: [id, ...deps],
    every: null,
    onDue: () => {
      if (!id) return;
      const n = ++nr.current;
      void frage({ data: { seed: id } }).then(
        (lage) => {
          if (n === nr.current) setStand({ id, lage });
        },
        () => {
          if (n === nr.current) setStand(null);
        },
      );
    },
  });
  return offen && stand?.id === id ? stand!.lage : null;
}
