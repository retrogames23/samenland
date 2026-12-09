import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Panel } from "@/components/ui2/primitives";
import { X } from "lucide-react";
import { useEscapeLayer } from "@/components/escape-layers";

/** Short haptic tick on phones that support it; silently ignored elsewhere. */
export const buzz = (ms = 8) => { try { navigator.vibrate?.(ms); } catch { /* unsupported */ } };

/** UI 2: a parchment rendered inside <Dock> becomes a docked window (beside the map, not modal) instead of a sheet in the
 *  middle — for things one looks up (larder, town profile, villagers, chronicle, settings pages). `title`/`tabs` put it
 *  under an area's own head, so a tab never opens a second window on top of the first. */
export type DockValue = { barH: number; title?: string | undefined; sub?: string | undefined; tabs?: ReactNode | undefined; width?: number | undefined };
const DockCtx = createContext<DockValue | null>(null);
export function Dock({ value, children }: { value: DockValue | null; children: ReactNode }) { return <DockCtx.Provider value={value}>{children}</DockCtx.Provider>; }

/** Illustrated parchment overlay for decisions (road, charter, encounters).
 *  On phones it rises from the bottom as a sheet within thumb reach and closes with a downward swipe. */
export function Parchment({ image, title, later, onLater, wide, action, children }: {
  image?: string | undefined; title: string; later: string; onLater: () => void; wide?: boolean; action?: ReactNode; children: ReactNode;
}) {
  useEscapeLayer(onLater); // Escape = the close cross, also from inside a field; the newest parchment first
  const y0 = useRef<number | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  // soft fade + chevron while the parchment can be scrolled further down
  const checkMore = () => { const el = body.current; if (el) setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 8); };
  useEffect(() => { checkMore(); const el = body.current; if (!el) return; const ro = new ResizeObserver(checkMore); ro.observe(el); return () => ro.disconnect(); }, [children]);
  const dock = useContext(DockCtx);
  if (dock) return (
    <div className="contents" style={{ "--bar-h": `${dock.barH + 8}px` } as CSSProperties}>
      <div data-testid="sheet-catcher-dock" className="ui2 u-catch" style={{ top: dock.barH }} aria-hidden onClick={onLater} />
      <Panel title={dock.title ?? title} sub={dock.sub} width={dock.width ?? 900} tabs={dock.tabs} onClose={onLater} closeLabel={later}>
        <div className="u-legacy u-docked">
          {dock.title && <h2 className="u-ct">{title}</h2>}
          {children}
          {/* a text button below only where there is a real choice; plain closing is the cross */}
          {action && <div className="u-actions">{action}<button type="button" className="u-btn" data-kind="ghost" onClick={onLater}>{later}</button></div>}
        </div>
      </Panel>
    </div>
  );
  return (
    <div className="absolute inset-0 z-40 grid place-items-center bg-foreground/40 p-3 backdrop-blur-[1px] max-md:place-items-end max-md:p-0">
      <div ref={body} onScroll={checkMore}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => { y0.current = e.currentTarget.scrollTop <= 0 && e.target === e.currentTarget.querySelector("img") ? e.touches[0]!.clientY : null; }}
        onTouchEnd={(e) => { if (y0.current != null && e.changedTouches[0]!.clientY - y0.current > 80) onLater(); y0.current = null; }}
        className={`parchment relative max-h-full w-full overflow-y-auto overflow-x-hidden overscroll-contain max-md:max-h-[88dvh] max-md:rounded-b-none max-md:pb-[env(safe-area-inset-bottom)] max-md:animate-in max-md:slide-in-from-bottom ${wide ? "max-w-2xl" : "max-w-xl"} max-md:max-w-none`}>
        <div aria-hidden className="sticky top-0 z-10 mx-auto h-0 md:hidden"><div className="mx-auto mt-1.5 h-1 w-12 rounded-full bg-ink/30" /></div>
        {/* zero-height sticky rail keeps the close cross in reach while the parchment scrolls */}
        <div className="sticky top-0 z-20 h-0">
          <button type="button" aria-label={later} onClick={onLater}
            className="hit absolute end-2 top-2 grid h-9 w-9 place-items-center rounded-full bg-parchment/90 text-ink/60 shadow-sm hover:bg-parchment hover:text-ink md:h-7 md:w-7">
            <X className="h-4 w-4" />
          </button>
        </div>
        {image && (
          <img src={image} alt="" width={768} height={480} className="parchment-art mx-auto block aspect-[16/10] max-h-[22dvh] w-full object-cover object-[50%_15%] sm:max-h-[36vh]" />
        )}
        <div className="px-5 pb-5 pt-2 sm:px-8">
          <h2 className="text-center font-display text-4xl leading-none text-ink max-md:text-3xl">{title}</h2>
          <div className="mx-auto my-2 h-px w-2/3 bg-ink/30" />
          {children}
          {/* sticky footer: the primary action and "later" stay visible however long the text runs */}
          <div className="sticky bottom-0 z-10 -mx-5 -mb-5 mt-4 bg-parchment/95 px-5 pb-4 pt-3 sm:-mx-8 sm:px-8 max-md:pb-[calc(1rem+env(safe-area-inset-bottom))]">
            {more && <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-10 h-10 bg-gradient-to-t from-parchment/95 to-transparent"><span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 animate-bounce text-ink/50">▾</span></div>}
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
              {action}
              <button type="button" onClick={onLater} className="hit relative font-display text-xl text-ink/70 underline decoration-ink/30 underline-offset-4 hover:text-ink">{later}</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import sealUrl from "@/assets/wax-seal.webp";
/** Wax seal reminder for a postponed decision. */
export function WaxSeal({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" title={label} aria-label={label} onClick={onClick}
      className="hit pointer-events-auto relative block h-12 w-12 transition-transform hover:scale-105">
      <img src={sealUrl} alt="" width={48} height={48} className="h-12 w-12 object-contain drop-shadow-md" />
    </button>
  );
}
