import { Check, Lock } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Btn } from "./primitives";

/** One building as the list shows it. All values come finished from the game (price, material, lock reason). */
export type BuildEntry = {
  id: string; name: string; img?: string | undefined; badges: string[]; price: string; desc: string; notes: string[]; material?: ReactNode | undefined;
  state: "ok" | "short" | "locked"; shortText?: string | undefined; lockText?: string | undefined; group?: string | undefined; onBuild: () => void;
};

function Detail({ e, buildLabel }: { e: BuildEntry; buildLabel: string }) {
  return (
    <div className="u-detail">
      {e.img && <div className="u-dimg"><img src={e.img} alt="" loading="lazy" /></div>}
      <div className="u-disp" style={{ fontSize: 22 }}>{e.name}</div>
      {e.badges.length > 0 && <div className="u-row" style={{ flexWrap: "wrap", gap: 4 }}>{e.badges.map((b) => <span key={b} className="u-pill">{b}</span>)}</div>}
      <div>{e.desc}</div>
      {e.notes.map((n) => <div key={n} className="u-mut" style={{ fontSize: 13 }}>{n}</div>)}
      {e.material}
      {e.state === "locked" ? <div className="u-mut u-row" style={{ gap: 6, fontSize: 13 }}><Lock size={14} aria-hidden />{e.lockText}</div>
        : <Btn kind={e.state === "ok" ? "primary" : undefined} disabled={e.state !== "ok"} onClick={e.onBuild}>{e.state === "ok" ? `${buildLabel} · ${e.price}` : e.shortText}</Btn>}
    </div>
  );
}

/** Compact building list (Bauen › Jetzt baubar / Später): picture, name, price and state at a glance, details on selection. */
export function BuildList({ entries, buildLabel, empty }: { entries: BuildEntry[]; buildLabel: string; empty: string }) {
  const [sel, setSel] = useState<string | null>(null);
  if (entries.length === 0) return <div className="u-empty">{empty}</div>;
  const cur = entries.find((e) => e.id === sel) ?? entries[0]!;
  let group: string | undefined;
  return (
    <div className="u-split">
      <div className="u-list">
        {entries.map((e) => {
          const head = e.group && e.group !== group ? e.group : null; group = e.group;
          return (
            <div key={e.id} style={{ display: "contents" }}>
              {head && <div className="u-h u-sep">{head}</div>}
              <div className="u-brow" data-state={e.state} data-sel={e.id === cur.id && sel !== null}>
                <button type="button" className="u-browmain" aria-expanded={e.id === sel} onClick={() => setSel(e.id === sel ? null : e.id)}>
                  <span className="u-thumb" aria-hidden>{e.img ? <img src={e.img} alt="" loading="lazy" /> : <Lock size={18} />}</span>
                  <span style={{ flex: 1, minWidth: 0, lineHeight: 1.2 }}>
                    <span className="u-bname">{e.name}</span>
                    <span className="u-mut" style={{ display: "block", fontSize: 13 }}>{e.price}{e.badges.length ? ` · ${e.badges.join(" · ")}` : ""}</span>
                  </span>
                </button>
                {e.state === "ok" && <Btn kind="primary" onClick={e.onBuild}>{buildLabel}</Btn>}
                {e.state === "short" && <span className="u-short">{e.shortText}</span>}
                {e.state === "locked" && <span className="u-pill"><Lock size={13} aria-hidden />{e.lockText}</span>}
              </div>
              {e.id === sel && <div className="u-inl"><Detail e={e} buildLabel={buildLabel} /></div>}
            </div>
          );
        })}
      </div>
      <aside className="u-aside" aria-label={cur.name}><Detail e={cur} buildLabel={buildLabel} /></aside>
    </div>
  );
}

export type StockRow = { id: string; name: string; sub?: string | undefined; img?: string | undefined; onShow?: (() => void) | undefined };

/** One line of the stock list. Declared at module level so a re-render keeps each line (and its image) mounted —
 *  a component declared inside Stock was a new type on every tick, remounting all lines and resetting the scroll. */
function StockLine({ r, show }: { r: StockRow; show: string }) {
  return (
    <div className="u-brow">
      <span className="u-thumb" aria-hidden>{r.img ? <img src={r.img} alt="" loading="lazy" /> : <Check size={18} />}</span>
      <span style={{ flex: 1, minWidth: 0, lineHeight: 1.2 }}><span className="u-bname">{r.name}</span>{r.sub && <span className="u-mut" style={{ display: "block", fontSize: 13 }}>{r.sub}</span>}</span>
      {r.onShow && <Btn onClick={r.onShow}>{show}</Btn>}
    </div>
  );
}

/** The village's buildings: bought ones, upgrades and great works, and those that grew by themselves. Shared by Dorf › Bauten and Bauen › Bestand. */
export function Stock({ bought, works, grown, labels }: { bought: StockRow[]; works: StockRow[]; grown: StockRow[]; labels: { all: string; bought: string; works: string; grown: string; show: string; none: string; building?: string | undefined } }) {
  const [only, setOnly] = useState<"all" | "bought" | "works" | "grown">("all");
  const groups = ([["bought", bought], ["works", works], ["grown", grown]] as const).filter(([k, rows]) => k !== "works" || rows.length > 0);
  const shown = groups.filter(([k]) => only === "all" || only === k);
  return (
    <>
      <div className="u-chips" role="group">
        {(["all", ...groups.map(([k]) => k)] as const).map((k) => <button key={k} type="button" className="u-chip" aria-pressed={only === k} onClick={() => setOnly(k)}>{labels[k]}{k !== "all" ? ` · ${groups.find(([g]) => g === k)![1].length}` : ""}</button>)}
      </div>
      <div className="u-grid" data-cols={shown.length > 1 ? "2" : "1"}>
        {shown.map(([k, rows]) => (
          <div key={k} className="u-list">
            <div className="u-h">{labels[k]} · {rows.length}</div>
            {rows.length ? rows.map((r) => <StockLine key={r.id} r={r} show={labels.show} />) : <div className="u-empty">{labels.none}</div>}
            {k === "grown" && labels.building && <div className="u-mut" style={{ fontSize: 13 }}>{labels.building}</div>}
          </div>
        ))}
      </div>
    </>
  );
}
