import type { CSSProperties, ReactNode, TouchEvent } from "react";
import "./ui2.css";

/** UI 2 building blocks. Pure presentation: they take finished values and never compute game state. */

export function Bar({ value, max = 100, tone = "brass" }: { value: number; max?: number | undefined; tone?: "brass" | "green" | "rust" | "mut" | "blue" | undefined }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return <div className="u-track" role="presentation"><div className="u-fill" style={{ width: `${pct}%`, background: `var(--u-${tone})` }} /></div>;
}

export function Meter({ icon, label, value, tone }: { icon: ReactNode; label: string; value: number; tone: "brass" | "green" | "rust" | "mut" }) {
  return (
    <div>
      <div className="u-row" style={{ gap: 6, marginBottom: 4 }}><span className="u-mut" aria-hidden>{icon}</span><span style={{ flex: 1 }}>{label}</span><b>{value}</b></div>
      <Bar value={value} tone={tone} />
    </div>
  );
}

export function KV({ label, children }: { label: string; children: ReactNode }) {
  return <div className="u-kv"><span className="u-mut">{label}</span><b style={{ textAlign: "end" }}>{children}</b></div>;
}

export function Card({ title, action, children }: { title?: string | undefined; action?: ReactNode | undefined; children: ReactNode }) {
  return (
    <div className="u-card">
      {(title || action) && <div className="u-row" style={{ justifyContent: "space-between", marginBottom: 8 }}>{title && <div className="u-h">{title}</div>}{action}</div>}
      {children}
    </div>
  );
}

export function Btn({ kind, onClick, children, disabled }: { kind?: "primary" | "ghost" | undefined; onClick?: () => void; children: ReactNode; disabled?: boolean | undefined }) {
  return <button type="button" className="u-btn" data-kind={kind} onClick={onClick} disabled={disabled}>{children}</button>;
}

export function Tabs<K extends string>({ items, active, onPick }: { items: { k: K; label: string }[]; active: K; onPick: (k: K) => void }) {
  return (
    <div className="u-tabs">
      {items.map((it) => <button key={it.k} type="button" className="u-tab" aria-pressed={it.k === active} onClick={() => onPick(it.k)}>{it.label}</button>)}
    </div>
  );
}

const TONE = { rust: ["var(--u-rust-bg)", "var(--u-rust)"], brass: ["var(--u-brass-bg)", "var(--u-brass)"], green: ["var(--u-green-bg)", "var(--u-green)"] } as const;
export function Hint({ tone, icon, title, text, action }: { tone: keyof typeof TONE; icon: ReactNode; title: string; text?: string | undefined; action?: ReactNode | undefined }) {
  return (
    <div className="u-hint">
      <span className="u-hinticon" style={{ background: TONE[tone][0], color: TONE[tone][1] }} aria-hidden>{icon}</span>
      <div style={{ flex: 1, minWidth: 0, lineHeight: 1.25 }}><div style={{ fontWeight: 800 }}>{title}</div>{text && <div className="u-mut" style={{ fontSize: 13 }}>{text}</div>}</div>
      {action}
    </div>
  );
}

/** One window at a time: a sheet from below on small screens, a docked panel on wide ones. */
/** swipe: touch handlers for the head of the sheet (drag it down to close on a phone). */
export function Panel({ title, sub, width, tabs, onClose, closeLabel, swipe, children }: { title: string; sub?: string | undefined; width?: number | undefined; tabs?: ReactNode | undefined; onClose: () => void; closeLabel: string;
  swipe?: { onTouchStart: (e: TouchEvent<HTMLDivElement>) => void; onTouchEnd: (e: TouchEvent<HTMLDivElement>) => void } | undefined; children: ReactNode }) {
  return (
    <section className="ui2 u-panel" aria-label={title} style={width ? ({ "--u-w": `${width}px` } as CSSProperties) : undefined}>
      <div className="u-grip" aria-hidden />
      <div className="u-phead" {...swipe}>
        <div className="u-row" style={{ alignItems: "baseline" }}>
          <h2 className="u-title">{title}</h2>
          {sub && <span className="u-mut" style={{ fontSize: 13 }}>{sub}</span>}
          <button type="button" className="u-close" aria-label={closeLabel} onClick={onClose}>×</button>
        </div>
        {tabs}
      </div>
      <div className="u-pbody">{children}</div>
    </section>
  );
}
