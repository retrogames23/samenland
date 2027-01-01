import { LoaderCircle } from "lucide-react";

/** "Wird gebucht …" in the place of the message line. It fades in after a moment, so an action refused at once does not flash. */
export function BookingNote({ text, overWindow }: { text: string; overWindow: boolean }) {
  return (
    <div
      role="status"
      data-testid="booking-note"
      className={`pointer-events-none flex w-full items-center gap-2 rounded-md border-2 border-wood bg-card px-3 py-2 text-foreground shadow-[var(--shadow-panel)] animate-in fade-in fill-mode-both delay-150 md:w-auto ${overWindow ? "max-md:fixed max-md:inset-x-2 max-md:z-40 max-md:w-auto" : ""}`}
      style={overWindow ? { bottom: "calc(var(--dock-bottom, 0px) + 4.5rem)" } : undefined}
    >
      <LoaderCircle
        aria-hidden
        className="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none"
      />
      <span>{text}</span>
    </div>
  );
}
