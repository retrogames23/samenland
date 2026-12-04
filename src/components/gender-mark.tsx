/** Small sign in front of the three figure choices at founding: ♂, ♀ and a plain ring for the neutral form.
 *  Drawn instead of typed so that all three look alike in every font and language. */
export function GenderMark({ g }: { g: "m" | "w" | "d" }) {
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" data-testid={`gender-mark-${g}`} className="shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      {g === "m" && <><circle cx="6.5" cy="9.5" r="4" /><path d="M9.5 6.5 14 2M10 2h4v4" /></>}
      {g === "w" && <><circle cx="8" cy="5.5" r="4" /><path d="M8 9.5V15M5.5 12.5h5" /></>}
      {g === "d" && <circle cx="8" cy="8" r="4" />}
    </svg>
  );
}
