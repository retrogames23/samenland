"""Writes the three outline-free colour templates of picture order 15 (docs/grafik/auftraege/15-fachwerkhaus.md): flat areas without lines or text, in the
projection and light of the earlier templates. Constructions for picture orders, not game assets. Timber-framed town houses: a ground floor and two low jettied storeys.
korn: clay panels, tiles, eaves to the street, stepped frieze. huegel: clay panels on a rubble plinth, slate, eaves to the street. kueste: brick panels, tiles, gable to the street.
Usage: python3 scripts/grafik/flaechenschablone_15.py NAME OUT.png   (needs Pillow); prints the width of the house in world units"""
import sys
from PIL import Image, ImageChops, ImageDraw
SS, K = 3, 46.0                                  # supersampling, picture pixels per world unit
W, H, OX, OY = 1700, 1900, 850.0, 1480.0
which, out = sys.argv[1:3]
SWAP = which != "kueste"                         # ridge along the other axis, the long wall is the left one
im = Image.new("RGB", (W * SS, H * SS), "#808080"); d = ImageDraw.Draw(im)
# g runs along the gable wall, l along the long wall (0 = middle of the tile, positive = towards the viewer), both in tiles; z in world units
def P(g, l, z=0):
    u, v = (l, g) if SWAP else (g, l)
    return ((OX + (u - v) * 16 * K) * SS, (OY + (u + v) * 8 * K - z * K) * SS)
area = lambda pts, c: d.polygon([P(*p) for p in pts], fill=c)
LIGHT = {"oak": "#8a5e38", "door": "#74502f", "brick": "#a5643f", "stone": "#9a7d5d", "clay": "#d9bd8a", "field": "#9a8c78", "glass": "#5d655f", "groove": "#6b4729"}
SHADE = {"oak": "#7f5633", "door": "#6f4b2c", "brick": "#945a39", "stone": "#8a6f53", "clay": "#cfb381", "field": "#918471", "glass": "#545c57", "groove": "#634226"}
GC, LC = (SHADE, LIGHT) if SWAP else (LIGHT, SHADE)
ROOF, END, EDGE, UNDER = ("#5f5a55", "#57524d", "#4d4945", "#463f39") if which == "huegel" else ("#96543a", "#85492f", "#743f2a", "#54382a")
T, J = .015, .03                                 # half a timber, overhang of each storey
B, C = .245, .395                                # half the width of the gable, half the length of the long wall, on the ground
fill = "brick" if which == "kueste" else "clay"
plinth, foot = {"korn": ("field", .9), "huegel": ("stone", 2.0), "kueste": ("brick", .9)}[which]
Z = {"korn": (0, 8.6, 12.7, 16.4), "huegel": (0, 7.6, 11.9, 15.6), "kueste": (0, 7.6, 11.9, 15.6)}[which]   # floors; the last one is the eaves
E = Z[3]; R = E + 7.6
b, c = B + 2 * J, C + 2 * J                      # top storey
gable = lambda a, e, z0, z1, col, p: area([(a, p, z0), (e, p, z0), (e, p, z1), (a, p, z1)], col)
long_ = lambda a, e, z0, z1, col, p: area([(p, a, z0), (p, e, z0), (p, e, z1), (p, a, z1)], col)
front, back = (long_, gable) if SWAP else (gable, long_)
FC, BC = (LC, GC) if SWAP else (GC, LC)
# posts of the street wall on the ground floor keep clear of its openings; the storeys above have one regular row
street = {"korn": (-C + T, -.05, .07, .225, C - T), "huegel": (-C + T, -.24, -.06, .1, .25, C - T), "kueste": (-B + T, .005, B - T)}[which]
ground = {"l": street if SWAP else (-C + T, -.2, 0, .2, C - T), "g": (-B + T, 0, B - T) if SWAP else street}
def row(n, m): return [(-n + T) + i * 2 * (n - T) / m for i in range(m + 1)]
for s in range(3):
    g, l, z0, z1 = B + s * J, C + s * J, Z[s], Z[s + 1]
    if s:                                        # underside and brackets of the jetty
        q, r = g - J, l - J
        area([(g, -l, z0), (g, l, z0), (q, r, z0), (q, -r, z0)], UNDER); area([(-g, l, z0), (g, l, z0), (q, r, z0), (-q, r, z0)], UNDER)
        for t in (ground["l"] if s == 1 else row(r, 6)): area([(q, t - T, z0 - 1.5), (q, t + T, z0 - 1.5), (g, t + T, z0), (g, t - T, z0)], LC["oak"])
        for t in (ground["g"] if s == 1 else row(q, 4)): area([(t - T, r, z0 - 1.5), (t + T, r, z0 - 1.5), (t + T, l, z0), (t - T, l, z0)], GC["oak"])
    for draw, col, n, p, posts in ((long_, LC, l, g, ground["l"] if not s else row(l, 6)), (gable, GC, g, l, ground["g"] if not s else row(g, 4))):
        draw(-n, n, z0, z1, col[fill], p); y = z0
        if not s: draw(-n, n, 0, foot, col[plinth], p); y = foot
        draw(-n, n, y, y + .9, col["oak"], p); draw(-n, n, z1 - .5, z1, col["oak"], p)
        for t in posts: draw(t - T, t + T, y, z1, col["oak"], p)
        if s and which == "korn":                # the stepped frieze: a sunk band of steps down and up again in the sill beam
            k = len(posts) - 1
            for i in range(k):
                a, e = posts[i] + T, posts[i + 1] - T; w = (e - a) / 7
                for j in range(7): draw(a + j * w, a + (j + 1) * w + .0005, y + .16 + .16 * abs(3 - j), y + .74, col["groove"], p)
# openings of the street wall
S = B if SWAP else C
def framed(a, e, z0, z1, col): front(a - .014, e + .014, z0 - .45, z1 + .45, FC["oak"], S); front(a, e, z0, z1, FC[col], S)
def panes(*mid):
    for m in mid: framed(m - .034, m + .034, 3.3, 5.5, "glass")
if which == "korn":                              # gate with a flat pointed arch, heated room, chamber above it
    bow = lambda s: (2.56 - 2.2 * s * s) ** .5 - .6
    for grow, col in ((.022, "oak"), (0, "door")):
        side = [(.105 + grow, 0)] + [((.105 + grow) * bow(i / 24), 5.0 + (2.3 + grow * 16) * i / 24) for i in range(25)]
        area([(S, -.2 - x, y) for x, y in side] + [(S, -.2 + x, y) for x, y in reversed(side)], FC[col])
    front(-.202, -.198, 0, 7.2, "#5e4026", S)
    panes(.148, .302); framed(.115, .181, 6.7, 7.7, "door"); framed(.269, .335, 6.7, 7.7, "door")
elif which == "huegel":
    front(-.2, -.1, 0, 6.0, FC["oak"], S); front(-.182, -.118, 0, 5.4, FC["door"], S); panes(.02, .175)
else:
    front(.055, .175, 0, 6.1, FC["oak"], S); front(.075, .155, 0, 5.5, FC["door"], S); panes(-.165, -.07)
back(*((.07, .16) if SWAP else (-.14, -.06)), 3.2, 5.0, BC["door"], C if SWAP else B)
# hatches of the storage storeys, each in the middle of one panel; on the eaves side the roof hides those of the top storey
def hatch(s, i):
    n = (C if SWAP else B) + s * J; x = row(n, 6 if SWAP else 4); m = (x[i] + x[i + 1]) / 2
    front(m - .033, m + .033, Z[s] + 1.35, Z[s] + 3.0, FC["door"], (B if SWAP else C) + s * J)
for s, i in {"korn": ((1, 1), (1, 4)), "huegel": ((1, 0), (1, 3), (1, 5)), "kueste": ((1, 0), (1, 3), (2, 1), (2, 2))}[which]: hatch(s, i)
# gable triangle
half = lambda z: (R - z) / (R - E) * b
o, f, k = .045, .03, .6; ze = E - o / b * (R - E)
area([(-b - o, c + f, ze), (0, c + f, R), (b + o, c + f, ze), (b, c, E), (0, c, R), (-b, c, E)], UNDER)
area([(-b, c, E), (b, c, E), (0, c, R)], GC[fill])
z = E + 3.5
area([(-half(z), c, z), (half(z), c, z), (half(z + .6), c, z + .6), (-half(z + .6), c, z + .6)], GC["oak"])
for s in (-.15, 0, .15): gable(s - T, s + T, E, R - abs(s) / b * (R - E) - .6, GC["oak"], c)
gable(-b, b, E - .3, E + .5, GC["oak"], c)
if not SWAP: gable(.026, .104, E + .95, E + 2.9, GC["door"], c)
# roof: slope with overhang, its thickness at the eaves and along the gable
area([(b + o, c + f, ze), (b + o, -c - f, ze), (b + o, -c - f, ze + k), (b + o, c + f, ze + k)], EDGE)
area([(b + o, c + f, ze + k), (b + o, -c - f, ze + k), (0, -c - f, R + k), (0, c + f, R + k)], ROOF)
for e in (b + o, -b - o): area([(e, c + f, ze), (e, c + f, ze + k), (0, c + f, R + k), (0, c + f, R)], END)
im = im.resize((W, H), Image.LANCZOS); im.save(out)
x0, y0, x1, y1 = ImageChops.difference(im, Image.new("RGB", im.size, "#808080")).getbbox()
print(which, "Breite %.1f, Höhe %.1f Einheiten, Registerbreite %.1f" % ((x1 - x0) / K, (y1 - y0) / K, (x1 - x0) / K / 1.15), (x0, y0, x1, y1))
