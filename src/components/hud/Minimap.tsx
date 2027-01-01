import { useEffect, useRef, useState } from "react";
import type { Realm } from "@/game/time";
import { MARK_H, MARK_W, markCorner } from "@/game/mark-field";
import { MAP, terrain, type Seed } from "@/game/world";
import { WORLD_WINDOW, strollWindow, winClamp, winHas, winPx, winTile } from "@/game/minimap-window";

const N = 96;
const PAL: Record<string, string> = { deep: "#2f5566", water: "#4f7f8a", sand: "#cdb98a", forest: "#4d6a3a", mountain: "#857a6c", rock: "#857a6c", grass: "#7f9a52", hill: "#8f8a5a", fertile: "#6f8a42", meadow: "#8aa45a" };
const OFF_MAP = "#1f2b30";

/** Top-down overview of the whole map; click jumps the camera. */
/** `marks`: villages to ring (today: those a visit counts in while the Prince's "visit" decree is open). */
/**
 * `near`: show the neighbourhood around the view instead of the whole world (the mayor's stroll: on the world map a
 * long march is a few pixels). The own village stays on the map — at the rim, in its direction, when it lies outside.
 * Without `onJump` a click does nothing.
 */
export function Minimap({ realm, seeds, mine, view, onJump, marks, near }: { realm: Realm; seeds: Seed[]; mine: string | null; view: { x: number; y: number; span: number }; onJump?: ((x: number, y: number) => void) | undefined; marks?: ReadonlySet<string> | undefined; near?: boolean | undefined }) {
  const bg = useRef<HTMLCanvasElement | null>(null);
  const ref = useRef<HTMLCanvasElement>(null);
  const [bgGen, setBgGen] = useState(0);
  const win = near ? strollWindow(view.x, view.y) : WORLD_WINDOW;
  const { x0, y0, span } = win;
  useEffect(() => {
    const c = document.createElement("canvas");
    c.width = c.height = N;
    const g = c.getContext("2d")!;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = Math.floor(x0 + ((i + 0.5) * span) / N), y = Math.floor(y0 + ((j + 0.5) * span) / N);
      g.fillStyle = x < 0 || y < 0 || x >= MAP || y >= MAP ? OFF_MAP : (PAL[terrain(x, y)] ?? PAL["grass"]!);
      g.fillRect(i, j, 1, 1);
    }
    bg.current = c;
    setBgGen((n) => n + 1);
  }, [realm, x0, y0, span]); // terrain differs per map: rebake when the realm switches; the neighbourhood rebakes as it recentres
  useEffect(() => {
    const cv = ref.current; if (!cv || !bg.current) return;
    const g = cv.getContext("2d")!, W = cv.width, k = W / span, w = { x0, y0, span };
    g.imageSmoothingEnabled = false;
    g.drawImage(bg.current, 0, 0, W, W);
    const march = markCorner(); // the march of the knight story: a red frame, so its place is known before anybody rides there
    if (march) { const [mx, my] = winPx(w, W, march[0], march[1]); g.fillStyle = "rgba(138,42,42,0.22)"; g.strokeStyle = "#8a2a2a"; g.lineWidth = 2.5; g.fillRect(mx, my, MARK_W * k, MARK_H * k); g.strokeRect(mx, my, MARK_W * k, MARK_H * k); }
    const dot = near ? 1.6 : 1; // few villages on the neighbourhood map: larger dots
    for (const s of seeds) {
      const own = s.id === mine, inside = winHas(w, s.x, s.y);
      if (!inside && !(near && own)) continue;
      const r = (own ? 4 : 2.5) * dot;
      const [px, py] = inside ? winPx(w, W, s.x, s.y) : winClamp(W, r + 2, ...winPx(w, W, s.x, s.y));
      g.fillStyle = own ? "#f2c14e" : "#f4ead2";
      g.beginPath(); g.arc(px, py, r, 0, 7); g.fill();
      if (!inside) { g.strokeStyle = "#3a2a1a"; g.lineWidth = 2; g.beginPath(); g.arc(px, py, r, 0, 7); g.stroke(); } // at the rim: "that way"
      if (marks?.has(s.id)) { g.strokeStyle = "#f2c14e"; g.lineWidth = 2; g.beginPath(); g.arc(px, py, r + 3.5, 0, 7); g.stroke(); }
    }
    const sp = Math.max(6, view.span * k), [vx, vy] = winPx(w, W, view.x, view.y);
    g.strokeStyle = "#f4ead2"; g.lineWidth = 1.5;
    g.strokeRect(vx - sp / 2, vy - sp / 2, sp, sp);
  }, [seeds, mine, view, bgGen, near, x0, y0, span, marks ? [...marks].join() : ""]);
  return (
    <canvas
      ref={ref}
      width={320}
      height={320}
      data-testid="minimap"
      data-near={near || undefined}
      className={`block h-36 w-36 rounded ${onJump ? "cursor-crosshair" : "cursor-default"}`}
      onClick={(e) => {
        if (!onJump) return;
        const r = e.currentTarget.getBoundingClientRect();
        onJump(...winTile(win, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height));
      }}
    />
  );
}
