"""Writes docs/grafik/perspektivschablone.svg: a constructed house body in the projection of the map (tile 32x16 world units, no vanishing
point) with tile, figure, door and gate to scale. A line drawing for picture orders, not a game asset. Usage: python3 scripts/grafik/schablone.py
With --handwerker it writes the house of picture order 01 (docs/grafik/auftraege/01-schablone.svg).
With --probe FILE.svg it writes the plain body alone, to calibrate fluchtung.py and bildpruefung.py."""
import os, sys
K = 18.0                       # picture pixels per world unit at 480 px width
U, V, EAVES, RIDGE = .60, .90, 9.0, 21.0   # footprint in tiles, heights in world units
OX, OY = 315.0, 420.0
def P(u, v, z=0): return OX + (u - v) * 16 * K, OY + (u + v) * 8 * K - z * K
u0, u1, v0, v1 = -U / 2, U / 2, -V / 2, V / 2
def poly(pts, fill, extra='stroke="#3b2c1c" stroke-width="1.5"'): return '<polygon points="%s" fill="%s" %s/>' % (" ".join("%.1f,%.1f" % p for p in pts), fill, extra)
def line(a, b, c="#3b2c1c", w=1, dash=""): return '<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="%s" stroke-width="%s"%s/>' % (*a, *b, c, w, ' stroke-dasharray="6 5"' if dash else "")
def text(p, s, a="start"): return '<text x="%.0f" y="%.0f" text-anchor="%s">%s</text>' % (*p, a, s)
gable = [P(u0, v1), P(u1, v1), P(u1, v1, EAVES), P(0, v1, RIDGE), P(u0, v1, EAVES)]
body = [poly(gable, "#d9c49c"), poly([P(u1, v1), P(u1, v0), P(u1, v0, EAVES), P(u1, v1, EAVES)], "#c2ad86"),
        poly([P(u1, v1, EAVES), P(u1, v0, EAVES), P(0, v0, RIDGE), P(0, v1, RIDGE)], "#98703f")]
for i in range(1, 6):   # courses along eaves and ridge: all parallel
    t = i / 6; body.append(line(P(u1 * (1 - t), v1, EAVES + (RIDGE - EAVES) * t), P(u1 * (1 - t), v0, EAVES + (RIDGE - EAVES) * t), "#6d4d29"))
for z in (3, 6): body += [line(P(u0, v1, z), P(u1, v1, z), "#8f7a55"), line(P(u1, v1, z), P(u1, v0, z), "#7f6c4a")]
def door(a, b, z, wall): 
    q = (lambda s, h: P(s, v1, h)) if wall == "l" else (lambda s, h: P(u1, s, h)); return poly([q(a, 0), q(b, 0), q(b, z), q(a, z)], "#6a4a2c")
def handwerker():
    """House body of picture order 01: gable with door and work hatch on the left wall, wood store under a lean-to on the right wall."""
    a, b, c, e, r = -.38, .14, .42, 7.5, 15.0; m = (a + b) / 2; q = lambda s, h: P(s, c, h)
    o = [poly([P(b, -c), P(b, .02), P(b + .24, .02), P(b + .24, -c)], "#b9ab8a")]
    o += [poly([q(a, 0), q(b, 0), q(b, e), q(m, r), q(a, e)], "#d9c49c"), poly([P(b, c), P(b, -c), P(b, -c, e), P(b, c, e)], "#c2ad86")]
    o += [poly([P(b, .02), P(b + .24, .02), P(b + .24, .02, 4.2), P(b, .02, 6)], "#a08a60"), poly([P(b + .24, .02), P(b + .24, -c), P(b + .24, -c, 4.2), P(b + .24, .02, 4.2)], "#8a7550")]
    o += [poly([P(b, .02, 6), P(b, -c, 6), P(b + .24, -c, 4.2), P(b + .24, .02, 4.2)], "#7d6a4c")]
    o += [poly([P(b, c, e), P(b, -c, e), P(m, -c, r), P(m, c, r)], "#98703f")]
    o += [line(P(b + (m - b) * i / 5, c, e + (r - e) * i / 5), P(b + (m - b) * i / 5, -c, e + (r - e) * i / 5), "#6d4d29") for i in range(1, 5)]
    o += [poly([q(s, h) for s, h in z], "#6a4a2c") for z in ([(-.04, 0), (.08, 0), (.08, 5.5), (-.04, 5.5)], [(-.31, 2.4), (-.12, 2.4), (-.12, 5.5), (-.31, 5.5)])]
    return o
head = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -40 %d %d" font-family="sans-serif" font-size="14" fill="#222">'
if "--probe" in sys.argv:
    open(sys.argv[sys.argv.index("--probe") + 1], "w").write(head % (660, 680) + "".join(body) + "</svg>"); sys.exit()
o = [head % (960, 680), '<rect y="-40" width="960" height="680" fill="#f6f1e4"/>', poly([P(-.5, -.5), P(.5, -.5), P(.5, .5), P(-.5, .5)], "#dfe4c4", 'stroke="#7b8a4a" stroke-width="1.5" stroke-dasharray="6 5"')]
H = "--handwerker" in sys.argv
o += handwerker() if H else body + [door(-.2, .2, 8, "l"), door(.02, -.1, 5.5, "r")]
fx, fy = P(-.38 if H else -.1, .52 if H else .47); o += [line((fx, fy), (fx, fy - 5 * K), "#8a2be2", 6), text((20, fy + 40), "Figur 5 Einheiten") if H else text((fx - 10, fy + 18), "Figur 5 Einheiten", "end")]
x = 640
for i, s in enumerate(["Eine Kachel (gestrichelt): 32 × 16 Einheiten.", "Alle Kanten einer Richtung laufen parallel.", "Waagerechte Kanten fallen oder steigen mit 1:2,", "am First genauso wie am Boden.", "Senkrechte bleiben senkrecht und gleich lang.",
                       "", "Eingang oder Giebel: linke vordere Wand.", *(["Haustür 5,5, Werkstattluke bis 5,5 Einheiten.", "Traufe 7,5, First 15; rechts Holzlager."] if H else ["Tor 8, Haustür 5,5 Einheiten hoch.", "Traufe hier 9, First 21 Einheiten."]), "", "Licht: von oben, leicht von links.", "Linke Wand höchstens 1,2-mal so hell wie rechte."]):
    o.append(text((x, 60 + i * 26), s))
# slope triangle
o += [line((660, 470), (860, 470), w=2), line((860, 470), (860, 370), w=2), line((660, 470), (860, 370), w=2), text((750, 492), "2"), text((870, 425), "1")]
o.append(text((20, 625), "Konstruktionszeichnung, kein Bild für das Spiel. Maße in Welteinheiten, 1 Einheit = 18 Bildpunkte."))
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "docs", "grafik", "auftraege/01-schablone.svg" if H else "perspektivschablone.svg"), "w").write("\n".join(o) + "\n</svg>\n")
