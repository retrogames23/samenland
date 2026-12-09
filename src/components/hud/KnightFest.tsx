import { type ReactNode } from "react";
import { Parchment } from "./Parchment";

/**
 * The accolade parchment. The accolade always happens during a stroll, and stroll mode hides every direct child of the
 * game root that does not carry `data-walk` (Game.tsx) — so this frame carries it, and during a stroll it lies above the
 * stroll controls. Outside a stroll it is a plain `contents` box and the parchment sits where every parchment sits.
 */
export function KnightFest({ walk, image, title, later, onLater, children }: {
  walk: boolean; image: string | undefined; title: string; later: string; onLater: () => void; children: ReactNode;
}) {
  return (
    <div data-walk data-testid="knight-fest" className={walk ? "absolute inset-0 z-[60]" : "contents"}>
      <Parchment image={image} title={title} later={later} onLater={onLater}>{children}</Parchment>
    </div>
  );
}
