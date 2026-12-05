import { AlertTriangle, Crown, Heart, Wheat } from "lucide-react";
import type { ReactNode } from "react";
import type { Lang } from "@/game/i18n";
import { UI2 } from "@/game/lang/ui2";
import { Bar, Btn, Card, Hint, KV, Meter, Panel, Tabs } from "./primitives";

/** Dorf › Lage (UI 2). Shows only values the game has already computed for the top bar — nothing is derived here. */
export function DorfPanel(p: {
  lang: Lang; name: string; stages: string[]; rank: number; rankHint: string;
  bars: { label: string; have: number; want: number }[]; stalled?: { title: string; lines: string[]; action: { label: string; onClick: () => void } } | undefined;
  attrs: { food: number; health: number; wealth: number }; attrLabels: { food: string; health: string; wealth: string };
  residents: number; cash: number; cap: number; daily: number; money: (n: number) => string; fmt: (n: number) => string;
  links: { label: string; onClick: () => void }[]; larder?: { label: string; onClick: () => void } | undefined; resources?: ReactNode | undefined;
  tab: "lage" | "bauten"; onTab: (t: "lage" | "bauten") => void; stock: ReactNode;
  closeLabel: string; onClose: () => void;
}) {
  const u = UI2[p.lang];
  const next = p.stages[p.rank + 1];
  return (
    <Panel title={u.dorf} sub={p.name} width={900} onClose={p.onClose} closeLabel={p.closeLabel}
      tabs={<Tabs items={[{ k: "lage" as const, label: u.lageTab }, { k: "bauten" as const, label: u.bauten }]} active={p.tab} onPick={p.onTab} />}>
      {p.tab === "bauten" ? p.stock : (<>
      <Card>
        <div className="u-row" style={{ flexWrap: "wrap", gap: "4px 14px", alignItems: "baseline" }}>
          <span className="u-disp" style={{ fontSize: 22 }}>{p.stages[p.rank] ?? ""}</span>
          <span className="u-mut">{next ? u.next(next) : u.top}</span>
        </div>
        {p.bars.length > 0 && (
          <div className="u-grid" data-cols="2" style={{ marginTop: 8 }}>
            {p.bars.map((b) => (
              <div key={b.label}>
                <div className="u-row" style={{ justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}><span>{b.label}</span><b>{p.fmt(Math.min(b.have, b.want))} / {p.fmt(b.want)}</b></div>
                <Bar value={b.have} max={b.want} tone={b.have >= b.want ? "green" : "brass"} />
              </div>
            ))}
          </div>
        )}
        {p.rankHint && <div className="u-mut" style={{ marginTop: 8, fontSize: 13 }}>{p.rankHint}</div>}
      </Card>
      {p.stalled && <Hint tone="rust" icon={<AlertTriangle size={20} />} title={p.stalled.title} text={p.stalled.lines.join(" · ")} action={<Btn kind="primary" onClick={p.stalled.action.onClick}>{p.stalled.action.label}</Btn>} />}
      <div className="u-grid" data-cols="2">
        <Card title={u.figures} action={p.larder && <Btn kind="ghost" onClick={p.larder.onClick}>{p.larder.label}</Btn>}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <Meter icon={<Wheat size={16} />} label={p.attrLabels.food} value={p.attrs.food} tone="brass" />
            <Meter icon={<Heart size={16} />} label={p.attrLabels.health} value={p.attrs.health} tone="rust" />
            <Meter icon={<Crown size={16} />} label={p.attrLabels.wealth} value={p.attrs.wealth} tone="mut" />
          </div>
          <div style={{ marginTop: 8 }}><KV label={u.residents}>{p.fmt(p.residents)}</KV></div>
        </Card>
        <Card title={u.economy}>
          <div className="u-row" style={{ justifyContent: "space-between", marginBottom: 4 }}><span>{u.chest}</span><b>{p.fmt(Math.max(0, p.cash))} / {p.money(p.cap)}</b></div>
          <Bar value={Math.max(0, p.cash)} max={p.cap} tone={p.cash >= p.cap ? "rust" : "green"} />
          <div style={{ marginTop: 8 }}>
            <KV label={u.chest}>{u.chestRoom(p.money(Math.max(0, p.cap - Math.max(0, p.cash))))}</KV>
            <KV label={u.tax}>{u.perDay(p.fmt(p.daily))}</KV>
          </div>
          {p.resources && <div style={{ marginTop: 8 }}>{p.resources}</div>}
        </Card>
      </div>
      <Card title={u.more}>
        <div className="u-row" style={{ flexWrap: "wrap", gap: 8 }}>{p.links.map((l) => <Btn key={l.label} onClick={l.onClick}>{l.label}</Btn>)}</div>
      </Card>
      </>)}
    </Panel>
  );
}
