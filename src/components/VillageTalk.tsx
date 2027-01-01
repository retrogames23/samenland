import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Lang } from "@/game/i18n";
import { useExchange } from "@/components/Satchel";
import { SATCHEL } from "@/game/lang/satchel";
import { VILLAGE_TALK } from "@/game/lang/village-talk";
import { WAYSIDE_TEXT } from "@/game/lang/wayside";
import { TALK_PICTURE } from "@/game/village-talk-pictures";
import { ANSWERS, type Answer, type TalkNode, type Trade } from "@/game/village-talk";

/** A conversation with somebody of another village: one question, three answers, one reply (game/village-talk.ts). */
export function VillageTalk({ uid, place, lang, trade, sex, start, onAnswer, onLeave }: {
  /** `place`: this resident of this village, as the satchel knows them; `gast`: the story is told, only things change hands. */
  uid: string | null; place: string; lang: Lang; trade: Trade; sex: "m" | "f"; start: TalkNode | "gast"; onAnswer: (a: Answer) => void; onLeave: () => void;
}) {
  const [node, setNode] = useState(start), t = VILLAGE_TALK[lang][trade], x = useExchange(uid, lang, { who: trade, place }, node);
  return (
    <div data-walk role="dialog" aria-label={t.title[sex]} className="parchment absolute inset-x-0 top-[10%] z-50 mx-auto max-h-[80dvh] w-[min(28rem,92vw)] overflow-y-auto overflow-x-hidden rounded-md px-5 py-4 text-ink shadow-[var(--shadow-panel)] animate-in fade-in zoom-in-95">
      <img src={TALK_PICTURE[trade]} alt="" width={768} height={480} className="parchment-art -mx-5 -mt-4 mb-1 block aspect-[16/10] w-[calc(100%+2.5rem)] max-w-none object-cover" />
      <div className="text-center font-display text-2xl leading-none">{t.title[sex]}</div>
      <div className="mx-auto my-2 h-px w-2/3 bg-ink/30" />
      <p className="text-sm italic leading-relaxed">{x.said ?? (node === "gast" ? SATCHEL[lang].gast : t.say[node])}</p>
      <div className="mt-3 flex flex-col gap-2">
        {node === "start" && ANSWERS.map((a) => <Button key={a} type="button" size="sm" variant="outline" className="h-auto whitespace-normal py-2 text-start" onClick={() => { x.clear(); setNode(a); onAnswer(a); }}>{t.ask[a]}</Button>)}
        {x.thanking && node !== "start" && node !== "gast" ? <Button type="button" size="sm" variant="outline" className="h-auto py-2" onClick={x.clear}>{SATCHEL[lang].more}</Button> : x.buttons}
        <button type="button" onClick={onLeave} className="hit relative mt-1 self-center font-display text-lg text-ink/70 underline decoration-ink/30 underline-offset-4 hover:text-ink">{WAYSIDE_TEXT[lang].ui.leave}</button>
      </div>
    </div>
  );
}
