import { AlertTriangle, BookOpen, Coins, LogIn, Settings, Shield } from "lucide-react";
import type { ReactNode } from "react";
import { Bar } from "./primitives";

/** Top bar of UI 2: identity, stage progress, chest, wood and stone, one warning. Everything else lives under Dorf.
 *  What fits depends on the bar's own width (container queries in ui2.css); on a phone the figures move to a second line. */
export function TopBar(p: {
  guest: boolean; title: string; sub: string; progress: number | null; progressLabel: string;
  chest?: { cash: string; cap: string; full: boolean; title: string } | undefined; resources?: ReactNode | undefined;
  crest?: ReactNode | undefined; warn?: { label: string; onClick: () => void } | undefined; extra?: ReactNode | undefined; date: [string, string];
  onIdentity: () => void; identityLabel: string; /** absent for a signed-in player: he may have no village on this map */
  onSignIn?: (() => void) | undefined; signIn: string;
  onHelp: () => void; help: string; onSettings: () => void; settings: string; settingsOpen: boolean;
}) {
  return (
    <div className="ui2 u-top">
      <div className="u-topin">
        <button type="button" className="u-id" onClick={p.onIdentity} aria-label={p.identityLabel} disabled={p.guest}>
          {p.crest ? <span className="u-crest u-crest-own" aria-hidden>{p.crest}</span> : <span className="u-crest" aria-hidden><Shield size={22} /></span>}
          <span style={{ minWidth: 0 }}>
            <span className="u-disp u-idname">{p.title}</span>
            <span className="u-mut u-idsub">{p.sub}</span>
          </span>
        </button>
        {p.guest && p.onSignIn && <button type="button" className="u-btn" data-kind="primary" onClick={p.onSignIn}><LogIn size={16} aria-hidden />{p.signIn}</button>}
        {p.progress != null && (
          <div className="u-prog" title={p.progressLabel}>
            <div className="u-mut u-proglabel">{p.progressLabel}</div>
            <Bar value={p.progress * 100} tone="brass" />
          </div>
        )}
        {!p.guest && (
          <div className="u-stats">
            {p.chest && (
              <span className="u-stat" title={p.chest.title} style={p.chest.full ? { color: "var(--u-rust)" } : undefined}>
                <Coins size={16} className="u-mut" aria-hidden /><b>{p.chest.cash}</b><span className="u-mut">/ {p.chest.cap}</span>
              </span>
            )}
            {p.resources}
            {p.extra}
            {p.warn && <button type="button" className="u-warn" onClick={p.warn.onClick}><AlertTriangle size={15} aria-hidden /><span className="u-warnlabel">{p.warn.label}</span></button>}
          </div>
        )}
        <span className="u-grow" />
        <div className="u-date u-mut"><div>{p.date[0]}</div><div>{p.date[1]}</div></div>
        <button type="button" className="u-iconbtn" aria-label={p.help} title={p.help} onClick={p.onHelp}><BookOpen size={20} aria-hidden /></button>
        <button type="button" className="u-iconbtn" aria-label={p.settings} title={p.settings} aria-expanded={p.settingsOpen} onClick={p.onSettings}><Settings size={20} aria-hidden /></button>
      </div>
    </div>
  );
}
