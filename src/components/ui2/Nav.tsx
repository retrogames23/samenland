import type { CSSProperties } from "react";
import { Beer, Globe, Hammer, Home } from "lucide-react";
import "./ui2.css";

export type Area = "dorf" | "bauen" | "welt" | "taverne";
const ICON = { dorf: Home, bauen: Hammer, welt: Globe, taverne: Beer } as const;
const ORDER: Area[] = ["dorf", "bauen", "welt", "taverne"];

/** The four fixed targets of UI 2 (Modell C). A dot marks a target where something waits. */
export function Nav({ active, labels, dots, onPick, style }: { active: Area | null; labels: Record<Area, string>; dots?: Partial<Record<Area, boolean>> | undefined; onPick: (a: Area) => void; style?: CSSProperties | undefined }) {
  return (
    <nav className="ui2 u-nav" aria-label={ORDER.map((a) => labels[a]).join(" · ")} style={style}>
      {ORDER.map((a) => {
        const I = ICON[a];
        return (
          <button key={a} type="button" className="u-navbtn" aria-pressed={active === a} onClick={() => onPick(a)}>
            <I size={22} aria-hidden />{labels[a]}
            {dots?.[a] && active !== a && <span className="u-navdot" aria-hidden />}
          </button>
        );
      })}
    </nav>
  );
}
