import { Button } from "@/components/ui/button";
import { useExchange } from "@/components/Satchel";
import type { Lang } from "@/game/i18n";
import { HUT_UI } from "@/game/lang/forest-hut";
import { SATCHEL } from "@/game/lang/satchel";
import { WAYSIDE_TEXT } from "@/game/lang/wayside";
import { wayText } from "@/game/lang/wayside-again";
import { vignetteOf, wayNext, type Wayside } from "@/game/wayside";
import { WAY_VIGNETTE } from "@/game/wayside-vignettes";

/** The parchment of a wayside encounter or a forest hut (game/wayside.ts, game/huts.ts). */
export function WaysideTalk({ uid, lang, way, node, path, onNode, onLeave }: {
  uid: string | null; lang: Lang; way: Wayside; node: string; path: readonly string[]; onNode: (k: string) => void; onLeave: () => void;
}) {
  const e = wayText(lang, way.key), x = useExchange(uid, lang, { who: way.key, place: way.place }, node), pic = vignetteOf(way.key, node);
  // thanks for a gift come first; somebody who also remembers an answer then greets as ever
  const wait = x.thanking && node !== "start";
  return (
    <div data-walk role="dialog" aria-label={e.title} className="parchment absolute inset-x-0 top-[10%] z-50 mx-auto max-h-[80dvh] w-[min(28rem,92vw)] overflow-y-auto overflow-x-hidden rounded-md px-5 py-4 text-ink shadow-[var(--shadow-panel)] animate-in fade-in zoom-in-95">
      <img src={WAY_VIGNETTE[pic]} alt="" width={768} height={480} className={`parchment-art -mx-5 -mt-4 mb-1 block aspect-[16/10] w-[calc(100%+2.5rem)] max-w-none ${pic === "hut" ? "object-contain p-4" : "object-cover object-[50%_15%]"}`} />
      <div className="text-center font-display text-2xl leading-none">{e.title}</div>
      <div className="mx-auto my-2 h-px w-2/3 bg-ink/30" />
      <p className="text-sm italic leading-relaxed">{x.said ?? e.nodes[node]?.say}</p>
      <div className="mt-3 flex flex-col gap-2">
        {wait ? <Button type="button" size="sm" variant="outline" className="h-auto py-2" onClick={x.clear}>{SATCHEL[lang].more}</Button> : <>
          {wayNext(way.key, node, path).map((k) => <Button key={k} type="button" size="sm" variant="outline" className="h-auto whitespace-normal py-2 text-start" onClick={() => { x.clear(); onNode(k); }}>{e.nodes[k]?.ask}</Button>)}
          {x.buttons}
        </>}
        <button type="button" onClick={onLeave} className="hit relative mt-1 self-center font-display text-lg text-ink/70 underline decoration-ink/30 underline-offset-4 hover:text-ink">{way.key === "huette" ? HUT_UI[lang].leave : WAYSIDE_TEXT[lang].ui.leave}</button>
      </div>
    </div>
  );
}
