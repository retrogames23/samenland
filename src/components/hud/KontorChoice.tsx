import { Input } from "@/components/ui/input";
import type { Lang } from "@/game/i18n";
import { CIVIC_T } from "@/game/lang/civic";
import { CIVIC, civicFromStore, civicKontorStop, kontorChoiceBudget, type CivicRow, type KontorChoice as Choice } from "@/game/civic";
import type { TownWay } from "@/game/character";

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
      <ul className="list-disc space-y-0.5 ps-4 text-[11px] text-muted-foreground">
        {t.kontorFacts.map((f) => <li key={f}>{f}</li>)}
        <li className="font-semibold text-ink">{t.kontorOneWay}</li>
      </ul>
      {!p.choice && <div className="text-[11px] text-muted-foreground" data-hint="choose">{t.choose}</div>}
    </fieldset>
  );
}

/**
 * An open stage: what was spent at the Kontor of what is allowed at most, the quota, and — only when it follows for
 * certain from what the client sees (civic.ts civicKontorStop) — why the Kontor delivers nothing right now. With a used-up
 * limit the missing material is named prominently. Display only.
 */
export function KontorStatus(p: {
  lang: Lang;
  row: CivicRow;
  site: TownWay | null;
  waage: boolean | number;
  quota: { wood: number; stone: number } | null;
  cash: number;
  /** wood and stone in the village store: the site takes from it first, so only the rest is a matter for the Kontor */
  store: { wood: number; stone: number } | null;
  taler: (n: number) => string;
}) {
  const t = CIVIC_T[p.lang], r = p.row, own = civicFromStore(r, p.store);
  const stop = own.all ? null : civicKontorStop({ ...r, wood_got: r.wood_got + own.wood, stone_got: r.stone_got + own.stone }, p.site, p.waage, p.quota, p.cash);
  // with no purchases released the line "0 of at most 0" would only repeat the reason below
  const facts = [r.budget > 0 ? t.kontor(p.taler(r.kontor_spent), p.taler(r.budget)) : "", r.funded_at && p.quota ? t.quota(p.quota.wood, p.quota.stone) : ""].filter(Boolean);
  return (
    <div className="space-y-0.5" data-kontor-status={stop ?? "ok"}>
      {facts.length > 0 && <div className="text-muted-foreground">{facts.join(" · ")}</div>}
      {own.all && <div className="text-ink" data-store-covers>{t.storeCovers}</div>}
      {stop && <div className="text-ink">⚠ {t.stop[stop]}</div>}
      {stop === "limit" && <div className="font-semibold text-ink" data-missing>{t.missing(Math.max(0, r.need_wood - r.wood_got), Math.max(0, r.need_stone - r.stone_got))}</div>}
    </div>
  );
}

/**
 * The card of the own village's building site before its building time runs: the bar would stand at 0 % for weeks while
 * money and material are gathered, and say nothing (player report 12/2026). Instead: what is paid or gathered, and why
 * the Kontor delivers nothing. Same words as the build menu; display only.
 */
export function CivicSiteStatus(p: Parameters<typeof KontorStatus>[0] & { paid: number }) {
  const t = CIVIC_T[p.lang], r = p.row, funding = !r.funded_at;
  const got = r.wood_got + r.stone_got, need = Math.max(1, r.need_wood + r.need_stone);
  return (
    <div className="space-y-1 text-xs" data-civic-status={funding ? "funding" : "material"}>
      <div className="text-sm">{funding ? t.paid(p.taler(p.paid), p.taler(r.price)) : t.material(r.wood_got, r.need_wood, r.stone_got, r.need_stone)}</div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted"><div className="h-full bg-brass" style={{ width: `${Math.min(100, funding ? (100 * p.paid) / Math.max(1, r.price) : (100 * got) / need)}%` }} /></div>
      <KontorStatus lang={p.lang} row={r} site={p.site} waage={p.waage} quota={p.quota} cash={p.cash} store={p.store} taler={p.taler} />
      <div className="text-muted-foreground">{t.payThen(CIVIC[r.item].days)}</div>
    </div>
  );
}
