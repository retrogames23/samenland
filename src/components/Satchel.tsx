import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { WoodButton } from "@/components/hud/Panel";
import { ESC_LEVEL, pushEscapeLayer } from "@/components/escape-layers";
import type { Lang } from "@/game/i18n";
import { SATCHEL } from "@/game/lang/satchel";
import { give, ITEMS, keepSatchel, offersAt, readSatchel, take, thanked, thanksDue, thingsIn, type Offer, type Partner } from "@/game/satchel";
import { ITEM_PICTURE } from "@/game/satchel-pictures";
import { clock } from "@/game/time";

/** Giving and taking inside a conversation: `said` replaces the line of the conversation until the next answer. */
export function useExchange(uid: string | null, lang: Lang, partner: Partner, node: string) {
  const T = SATCHEL[lang];
  const [first] = useState(() => (partner.who === "huette" ? null : thanksDue(readSatchel(uid), partner, clock())));
  const [said, setSaid] = useState<string | null>(first && T.gifts[first.gift].thanks);
  useEffect(() => { if (first) keepSatchel(uid, thanked(readSatchel(uid), partner, first.item, clock())); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const act = (o: Offer) => {
    const s = readSatchel(uid), now = clock();
    keepSatchel(uid, o.kind === "take" ? take(s, partner, o.item, now) : o.kind === "give" ? give(s, partner, o.item, now) : thanked(s, partner, o.item, now));
    setSaid(o.kind === "take" ? T.items[o.item].say : o.kind === "give" ? T.gifts[o.gift].say : T.gifts[o.gift].thanks);
  };
  const buttons = offersAt(readSatchel(uid), partner, node, clock()).map((o) => (
    <Button key={`${o.kind}:${o.item}`} type="button" size="sm" variant="secondary" className="h-auto whitespace-normal py-2 text-start" onClick={() => act(o)}>
      {o.kind === "take" ? T.items[o.item].ask : o.kind === "give" ? (partner.who === "huette" ? T.bowl : T.items[o.item].give) : T.look}
    </Button>
  ));
  return { said, clear: () => setSaid(null), buttons, thanking: !!first && said === T.gifts[first.gift].thanks };
}

/** The satchel itself: a button during the stroll and a parchment with four places. */
export function SatchelBag({ uid, lang }: { uid: string | null; lang: Lang }) {
  const [open, setOpen] = useState(false), T = SATCHEL[lang];
  useEffect(() => (open ? pushEscapeLayer(() => setOpen(false), ESC_LEVEL.over) : undefined), [open]);
  const has = open ? thingsIn(readSatchel(uid)) : [];
  return (
    <>
      <WoodButton label={T.title} active={open} onClick={() => setOpen(!open)} className="pointer-events-auto h-9 px-3"><span className="text-xs">👝 {T.title}</span></WoodButton>
      {open && (
        <div role="dialog" aria-label={T.title} className="parchment pointer-events-auto fixed inset-x-0 top-[12%] z-50 mx-auto max-h-[76dvh] w-[min(26rem,92vw)] overflow-y-auto rounded-md px-5 py-4 text-ink shadow-[var(--shadow-panel)] animate-in fade-in zoom-in-95">
          <div className="text-center font-display text-2xl leading-none">{T.title}</div>
          <p className="mt-1 text-center text-xs text-ink/70">{T.hint}</p>
          <ul className="mt-3 grid grid-cols-2 gap-2">
            {ITEMS.map((_, n) => { const i = has[n]; return (
              <li key={n} className={`min-h-24 rounded border px-2 py-2 text-sm ${i ? "border-ink/40 bg-ink/5" : "grid place-items-center border-dashed border-ink/25 text-ink/50"}`}>
                {i ? <><img src={ITEM_PICTURE[i]} alt="" width={192} height={192} className="mx-auto mb-1 block size-16 sm:size-20" /><div className="text-center font-semibold">{T.items[i].name}</div><p className="mt-1 text-xs italic leading-snug">{T.items[i].note}</p></> : T.empty}
              </li>
            ); })}
          </ul>
          <button type="button" onClick={() => setOpen(false)} className="hit relative mx-auto mt-3 block font-display text-lg text-ink/70 underline decoration-ink/30 underline-offset-4 hover:text-ink">{T.close}</button>
        </div>
      )}
    </>
  );
}
