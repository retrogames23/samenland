import { Check, Crown, Globe, Mountain, Route, Star } from "lucide-react";
import type { ReactNode } from "react";
import { Bar, Btn, Card } from "./primitives";

/** Welt › Übersicht: one card per area with its key figure and a way in. */
export function WorldOverview({ cards }: { cards: { k: string; title: string; line: string; sub?: string | undefined; open: string; onOpen: () => void }[] }) {
  const ICON: Record<string, ReactNode> = { orte: <Globe size={20} />, handel: <Route size={20} />, gipfel: <Mountain size={20} />, hof: <Crown size={20} /> };
  return (
    <div className="u-grid" data-cols="2">
      {cards.map((c) => (
        <Card key={c.k} title={c.title} action={<Btn onClick={c.onOpen}>{c.open}</Btn>}>
          <div className="u-row"><span className="u-hinticon" style={{ background: "var(--u-bg)", color: "var(--u-wood)" }} aria-hidden>{ICON[c.k]}</span>
            <div style={{ minWidth: 0, lineHeight: 1.25 }}><div style={{ fontWeight: 800 }}>{c.line}</div>{c.sub && <div className="u-mut" style={{ fontSize: 13 }}>{c.sub}</div>}</div></div>
        </Card>
      ))}
    </div>
  );
}

/** Welt › Gipfelbuch: a counter and the village's own finds. Never a place, a key or the kind of a wonder not yet found. */
export function Gipfelbuch({ found, total, text, loading }: { found: { id: string; name: string; when: string; first: boolean; reward: string }[]; total: number; text: { count: string; rest: string; none: string; yours: string; first: string }; loading?: string | undefined }) {
  // finds not read yet: say so — never a "0 of n" that looks like a reset
  if (loading) return <Card><div className="u-mut" data-testid="gipfel-loading" style={{ fontSize: 15 }}>{loading}</div></Card>;
  return (
    <>
      <Card>
        <div className="u-disp" style={{ fontSize: 26 }}>{text.count}</div>
        <div style={{ marginTop: 8 }}><Bar value={found.length} max={Math.max(1, total)} tone="brass" /></div>
        <div className="u-mut" style={{ marginTop: 8, fontSize: 13 }}>{text.rest}</div>
      </Card>
      {found.length === 0 ? <div className="u-empty">{text.none}</div> : (
        <div className="u-list">
          <div className="u-h">{text.yours} · {found.length}</div>
          {found.map((f) => (
            <div key={f.id} className="u-brow">
              <span className="u-hinticon" style={{ background: "var(--u-green-bg)", color: "var(--u-green)", borderRadius: 99 }} aria-hidden><Check size={18} /></span>
              <span style={{ flex: 1, minWidth: 0, lineHeight: 1.2 }}><span className="u-bname">{f.name}</span><span className="u-mut" style={{ display: "block", fontSize: 13 }}>{f.when}</span></span>
              <span className="u-pill">{f.first && <Star size={13} aria-hidden />}{f.first ? `${text.first} · ${f.reward}` : f.reward}</span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/** Welt › Fürstenhof: the open decree and the ones already fulfilled, in the game's own wording. */
export function Hof({ open, done, total, text }: { open: { step: number; text: string; reward: string; hint?: string | undefined; lore?: string | null } | null; done: { step: number; text: string; reward: string; lore?: string | null }[]; total: number; text: { now: string; none: string; past: string; count: (a: number, b: number) => string; fulfilled: string; lore: string } }) {
  const note = (lore?: string | null) => lore ? <div data-testid="edict-lore" className="u-mut" style={{ marginTop: 6, fontWeight: 400 }}><b>{text.lore}:</b> {lore}</div> : null;
  return (
    <>
      <Card title={text.now} action={<span className="u-pill">{text.count(open ? open.step : done.length, total)}</span>}>
        {open ? (<><div style={{ fontWeight: 700 }}>{open.text}</div>{open.hint && <div data-testid="visit-reach" className="u-mut" style={{ marginTop: 4 }}>{open.hint}</div>}{note(open.lore)}<div className="u-row" style={{ marginTop: 8 }}><span className="u-pill">{open.reward}</span></div></>) : <div className="u-mut">{text.none}</div>}
        <div style={{ marginTop: 10 }}><Bar value={done.length} max={total} tone="blue" /></div>
      </Card>
      {done.length > 0 && (
        <Card title={`${text.past} · ${done.length}`}>
          {done.map((d) => (
            <div key={d.step} className="u-row" style={{ minHeight: 44, borderTop: "1px solid #eaddc2", alignItems: "flex-start", padding: "8px 0" }}>
              <b className="u-mut" style={{ width: 28, flex: "none" }}>{d.step}.</b><div style={{ flex: 1, minWidth: 0 }}>{d.text}{note(d.lore)}</div><span className="u-pill"><Check size={13} aria-hidden />{text.fulfilled}</span>
            </div>
          ))}
        </Card>
      )}
    </>
  );
}
