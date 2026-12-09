import { useMemo, useState } from "react";
import type { ChestLine } from "@/game/economy";
import { bookDays, bookKind, bookRecent, type BookFilter, type BookKind } from "@/game/chest-book";
import type { ChestBookText } from "@/game/lang/chest-book";

const FIRST_DAYS = 14;

/**
 * Chest book (Truhenbuch): income and spending of the own chest by day. Shows only lines the game already holds —
 * nothing is loaded or stored here. `chest` is the database balance, `recount` what the lines add up to.
 */
export function ChestBook(p: {
  text: ChestBookText; lines: readonly ChestLine[]; start: number; recount: number; chest: number; now: number; since: number;
  dayOf: (t: number) => number; date: (t: number) => string; fmt: (n: number) => string;
  /** display name of what a line was for (building, village); empty when the row names nothing known */
  name: (kind: BookKind, item: string) => string;
}) {
  const [filter, setFilter] = useState<BookFilter>("all");
  const [open, setOpen] = useState<number | null>(null);
  const [all, setAll] = useState(false);
  const days = useMemo(() => bookDays(p.lines, p.dayOf, filter), [p.lines, p.dayOf, filter]);
  const week = useMemo(() => bookRecent(p.lines, p.now), [p.lines, p.now]);
  const shown = all ? days : days.slice(0, FIRST_DAYS);
  const openDay = open ?? shown[0]?.day ?? null;
  const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${p.fmt(Math.abs(n))}`;
  const label = (l: ChestLine) => { const k = bookKind(l), n = k.item ? p.name(k.kind, k.item) : ""; return k.kind === "build" && n ? n : n ? `${p.text.kinds[k.kind]}: ${n}` : p.text.kinds[k.kind]; };
  return (
    <div data-testid="chest-book" className="text-sm">
      <p className="mb-1 text-xs font-semibold text-muted-foreground">{p.text.week}</p>
      <div className="mb-3 grid grid-cols-2 gap-2">
        <div className="rounded border border-border px-2 py-1"><div className="text-xs text-muted-foreground">{p.text.income}</div><div className="tabular-nums font-semibold text-primary">{signed(week.income)}</div></div>
        <div className="rounded border border-border px-2 py-1"><div className="text-xs text-muted-foreground">{p.text.spent}</div><div className="tabular-nums font-semibold">{signed(-week.spent)}</div></div>
      </div>
      {week.lost > 0 && <p className="mb-3 text-xs text-destructive">{p.text.lost}: {p.fmt(week.lost)}</p>}
      <div className="mb-2 flex gap-1" role="tablist">
        {(["all", "in", "out"] as const).map((f) => (
          <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => { setFilter(f); setOpen(null); }}
            className={`rounded border px-2 py-1 text-xs ${filter === f ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted"}`}>
            {f === "all" ? p.text.all : f === "in" ? p.text.income : p.text.spent}
          </button>
        ))}
      </div>
      {shown.length === 0 && <p className="py-2 text-muted-foreground">{p.text.empty}</p>}
      <ul className="divide-y divide-border border-y border-border">
        {shown.map((d) => (
          <li key={d.day}>
            <button type="button" aria-expanded={openDay === d.day} onClick={() => setOpen(openDay === d.day ? -1 : d.day)} className="flex w-full items-baseline justify-between gap-2 py-1.5 text-start hover:bg-muted">
              <span className="font-semibold">{p.date(d.day)}</span>
              <span className="tabular-nums text-xs">{d.income > 0 && <span className="text-primary">{signed(d.income)}</span>}{d.income > 0 && d.spent > 0 && " · "}{d.spent > 0 && <span>{signed(-d.spent)}</span>}</span>
            </button>
            {openDay === d.day && (
              <ul className="pb-1.5">
                {d.lines.map((l, i) => (
                  <li key={`${l.t}-${i}`} className="flex items-baseline justify-between gap-2 py-0.5 ps-2">
                    <span className="min-w-0 truncate">{label(l)}{l.lost > 0 && <span className="text-xs text-destructive"> ({p.text.lostPart(p.fmt(l.lost))})</span>}</span>
                    <span className={`shrink-0 tabular-nums ${l.booked > 0 ? "text-primary" : ""}`}>{signed(l.booked)}</span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
      {!all && days.length > FIRST_DAYS && <button type="button" onClick={() => setAll(true)} className="mt-2 rounded border border-border px-2 py-1 text-xs hover:bg-muted">{p.text.older}</button>}
      {(all || days.length <= FIRST_DAYS) && filter === "all" && <p className="mt-2 flex justify-between text-xs text-muted-foreground"><span>{p.text.start}</span><span className="tabular-nums">{p.fmt(p.start)}</span></p>}
      {p.recount !== p.chest && <p data-testid="chest-book-differs" className="mt-3 text-xs text-destructive">{p.text.differs(p.fmt(p.recount), p.fmt(p.chest))}</p>}
      <p className="mt-2 text-xs text-muted-foreground">{p.text.note(p.date(p.since))}</p>
    </div>
  );
}
