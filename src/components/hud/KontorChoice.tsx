import { Input } from "@/components/ui/input";
import type { Lang } from "@/game/i18n";
import { CIVIC_T } from "@/game/lang/civic";
import { kontorChoiceBudget, type KontorChoice as Choice } from "@/game/civic";

/**
 * Opening a Gemeindebau stage: "buy material at the Kontor?" — three answers, none preselected. Display only: the parent
 * turns the answer into the one stored number (civic.ts kontorChoiceBudget → DB civic_open _budget, which checks it again).
 * The rule itself is unchanged: a limit, never prepaid, only delivered material is charged, raised later but never lowered.
 */
export function KontorChoice(p: {
  lang: Lang;
  /** unique per stage: names the radio group */
  id: string;
  /** the whole material of the stage at today's Kontor price (civicBudgetMax) */
  max: number;
  taler: (n: number) => string;
  choice: Choice | null;
  /** the typed amount of "own", digits only */
  own: string;
  onChoice: (c: Choice) => void;
  onOwn: (v: string) => void;
}) {
  const t = CIVIC_T[p.lang], full = t.optFull(p.taler(p.max)), own = t.optOwn(p.taler(1), p.taler(p.max));
  const ownBad = p.choice === "own" && kontorChoiceBudget("own", Math.floor(+p.own || 0), p.max) === null;
  const row = (c: Choice, [title, text]: [string, string], extra?: React.ReactNode) => (
    <label key={c} data-choice={c} className={`flex cursor-pointer items-start gap-2 rounded border p-1.5 ${p.choice === c ? "border-brass bg-brass/15" : "border-ink/15"}`}>
      <input type="radio" name={`kontor-${p.id}`} className="mt-0.5 h-4 w-4 shrink-0 accent-primary" checked={p.choice === c} onChange={() => p.onChoice(c)} />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink">{title}</span>
        <span className="block text-muted-foreground">{text}</span>
        {extra}
      </span>
    </label>
  );
  return (
    <fieldset className="mt-1 space-y-1">
      <legend className="font-semibold text-ink">{t.kontorAsk}</legend>
      <div className="text-muted-foreground">{t.kontorIntro}</div>
      {row("none", t.optNone)}
      {row("full", full)}
      {row("own", own, (
        <Input type="number" inputMode="numeric" min={1} max={p.max} placeholder={`1–${p.max}`} aria-label={t.ownLabel} aria-invalid={ownBad}
          className={`mt-1 h-8 w-32 text-xs ${ownBad ? "border-destructive" : ""}`} value={p.own}
          onFocus={() => { if (p.choice !== "own") p.onChoice("own"); }}
          onChange={(e) => { p.onOwn(e.target.value.replace(/[^0-9]/g, "")); if (p.choice !== "own") p.onChoice("own"); }} />
      ))}
      <div className="text-[11px] text-muted-foreground">{t.kontorFacts}</div>
      <div className="text-[11px] font-semibold text-ink">{t.kontorOneWay}</div>
      {!p.choice && <div className="text-[11px] text-muted-foreground" data-hint="choose">{t.choose}</div>}
    </fieldset>
  );
}
