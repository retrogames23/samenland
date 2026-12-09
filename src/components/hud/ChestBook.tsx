import { useMemo, useState } from "react";
import type { ChestLine } from "@/game/economy";
import { bookDays, bookRecent, type BookFilter } from "@/game/chest-book";
import type { ChestBookText } from "@/game/lang/chest-book";

const FIRST_DAYS = 14;
// UI 2 ink for income and for lost money: measured 4.7 : 1 and 5.3 : 1 on the panel (the plain theme colours reach 3.9 and 3.1)
const IN = "text-[color:var(--u-green,var(--primary))]", LOST = "text-[color:var(--u-rust,var(--destructive))]";

/**
 * Chest book (Truhenbuch): income and spending of the own chest by day. Shows only lines the game already holds —
 * nothing is loaded or stored here. `chest` is the database balance, `recount` what the lines add up to.
 */
export function ChestBook(p: {
  text: ChestBookText; lines: readonly ChestLine[]; start: number; recount: number; chest: number; now: number; since: number;
  dayOf: (t: number) => number; date: (t: number) => string; fmt: (n: number) => string;
  /** one-line wording of a booking (chest-book-names.ts bookLabel) */
  label: (l: ChestLine) => string;
}) {
  const [filter, setFilter] = useState<BookFilter>("all");
  const [open, setOpen] = useState<number | null>(null);
  const [all, setAll] = useState(false);
  const days = useMemo(() => bookDays(p.lines, p.dayOf, filter), [p.lines, p.dayOf, filter]);
  const week = useMemo(() => bookRecent(p.lines, p.now), [p.lines, p.now]);
  const shown = all ? days : days.slice(0, FIRST_DAYS);
  const openDay = open ?? shown[0]?.day ?? null;
  const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${p.fmt(Math.abs(n))}`;
  return (
    <div data-testid="chest-book" className="text-sm">
      {/* first thing on the page, so it is seen however long the list is */}
      {p.recount !== p.chest && <p data-testid="chest-book-differs" className={`mb-3 text-xs ${LOST}`}>{p.text.differs(p.fmt(p.recount), p.fmt(p.chest))}</p>}
      <p className="mb-1 text-xs font-semibold text-muted-foreground">{p.text.week}</p>
      <div className="mb-3 grid grid-cols-2 gap-2">
        <div className="rounded border border-border px-2 py-1"><div className="text-xs text-muted-foreground">{p.text.income}</div><div className={`tabular-nums font-semibold ${IN}`}><bdi dir="ltr">{signed(week.income)}</bdi></div></div>
        <div className="rounded border border-border px-2 py-1"><div className="text-xs text-muted-foreground">{p.text.spent}</div><div className="tabular-nums font-semibold"><bdi dir="ltr">{signed(-week.spent)}</bdi></div></div>
      </div>
      {week.lost > 0 && <p data-testid="chest-book-lost" className={`mb-3 text-xs ${LOST}`}>{p.text.lost}: <bdi dir="ltr">{p.fmt(week.lost)}</bdi></p>}
      <div className="u-chips mb-2">
        {(["all", "in", "out"] as const).map((f) => (
          <button key={f} type="button" className="u-chip" data-testid="chest-book-filter" aria-pressed={filter === f} onClick={() => { setFilter(f); setOpen(null); }}>
            {f === "all" ? p.text.all : f === "in" ? p.text.income : p.text.spent}
          </button>
        ))}
      </div>
      {shown.length === 0 ? <p className="py-2 text-muted-foreground">{p.text.empty}</p> : <p className="mb-1 text-xs text-muted-foreground">{p.text.after}</p>}
      <ul className="divide-y divide-border border-y border-border">
        {shown.map((d) => (
          <li key={d.day}>
            <button type="button" aria-expanded={openDay === d.day} onClick={() => setOpen(openDay === d.day ? -1 : d.day)} className={`flex min-h-11 w-full flex-wrap items-center justify-between gap-x-2 py-1.5 text-start ${openDay === d.day ? "sticky top-0 z-[1] rounded bg-[var(--u-card,var(--background))] px-2 shadow-sm" : ""}`}>
              <span className="font-semibold">{p.date(d.day)}</span>
              <span className="flex flex-wrap justify-end gap-x-2 tabular-nums text-xs">{d.income > 0 && <bdi dir="ltr" className={IN}>{signed(d.income)}</bdi>}{d.spent > 0 && <bdi dir="ltr">{signed(-d.spent)}</bdi>}{d.lost > 0 && <span data-testid="chest-book-day-lost" className={LOST}>{p.text.lostPart(p.fmt(d.lost))}</span>}</span>
            </button>
            {openDay === d.day && (
              <ul className="pb-1.5">
                {d.lines.map((l, i) => (
                  <li key={`${l.t}-${i}`} data-testid="chest-book-line" className="flex items-start justify-between gap-3 py-1 ps-2">
                    <span className="min-w-0">
                      <span className="block break-words">{p.label(l)}</span>
                      {l.lost > 0 && <span data-testid="chest-book-line-lost" className={`block text-xs ${LOST}`}>{p.text.lostPart(p.fmt(l.lost))}</span>}
                    </span>
                    <span className="shrink-0 text-end tabular-nums">
                      <span className={`block ${l.booked > 0 ? `font-semibold ${IN}` : ""}`}><bdi dir="ltr">{signed(l.booked)}</bdi></span>
                      <span data-testid="chest-book-balance" aria-label={p.text.balance(p.fmt(l.balance))} className="block text-xs text-muted-foreground"><bdi dir="ltr">= {p.fmt(l.balance)}</bdi></span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
      {!all && days.length > FIRST_DAYS && <button type="button" onClick={() => setAll(true)} className="u-btn mt-2">{p.text.older}</button>}
      {(all || days.length <= FIRST_DAYS) && filter === "all" && <p className="mt-2 flex justify-between text-xs text-muted-foreground"><span>{p.text.start}</span><bdi dir="ltr" className="tabular-nums">{p.fmt(p.start)}</bdi></p>}
      <p className="mt-2 text-xs text-muted-foreground">{p.text.note(p.date(p.since))}</p>
    </div>
  );
}
