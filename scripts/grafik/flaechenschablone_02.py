"""Writes the two outline-free colour templates of picture order 02 (docs/grafik/auftraege/02-grain-handwerker-2-und-3.md): flat areas without lines or
text, in the projection, light and colours of flaechenschablone.py (order 01c). Constructions for picture orders, not game assets.
wagner:  gable to the street with a work gate, open thatched lean-to with cart wheels.  traufhaus: long side to the street, door and work hatch in it.
Usage: python3 scripts/grafik/flaechenschablone_02.py wagner|traufhaus OUT.png   (needs Pillow); prints the width of the house in world units"""
import math, sys
from PIL import Image, ImageChops, ImageDraw
SS, K = 3, 60.0                                  # supersampling, picture pixels per world unit
W, H, OX, OY = 2000, 1700, 1000.0, 1240.0
which, out = sys.argv[1:3]
SWAP = which == "traufhaus"                       # ridge along the other axis: the long wall is the left one
im = Image.new("RGB", (W * SS, H * SS), "#808080"); d = ImageDraw.Draw(im)
# g runs along the gable wall, l along the long wall (0 = middle of the tile, positive = towards the viewer), both in tiles; z in world units
def P(g, l, z=0):
    u, v = (l, g) if SWAP else (g, l)
    return ((OX + (u - v) * 16 * K) * SS, (OY + (u + v) * 8 * K - z * K) * SS)
area = lambda pts, c: d.polygon([P(*p) for p in pts], fill=c)
LIGHT = {"loam": "#d9bd8a", "oak": "#8a5e38", "stone": "#9a8d7a", "door": "#74502f"}
SHADE = {"loam": "#c6ab7c", "oak": "#7f5633", "stone": "#8f8371", "door": "#6f4b2c"}
GC, LC = (SHADE, LIGHT) if SWAP else (LIGHT, SHADE)
DARK, T = "#3d3024", .018                        # T: half a timber
A, B, C, E, R = (-.34, .12, .36, 7.5, 14.0) if which == "wagner" else (-.24, .20, .42, 7.5, 13.0)
M = (A + B) / 2; o, f, k = .045, .04, 1.1; ze = E - o / (B - M) * (R - E)   # overhang at the eaves and the gable, thickness of the thatch
gable = lambda a, b, z0, z1, c: area([(a, C, z0), (b, C, z0), (b, C, z1), (a, C, z1)], c)
long_ = lambda a, b, z0, z1, c: area([(B, a, z0), (B, b, z0), (B, b, z1), (B, a, z1)], c)
slope = lambda g: E + (R - E) * (1 - abs(g - M) / (B - M))                  # height of the gable wall at g
# long wall: plinth, sill, middle rail, posts
long_(-C, C, 0, E, LC["loam"]); long_(-C, C, 0, 1.1, LC["stone"]); long_(-C, C, 1.1, 1.6, LC["oak"]); long_(-C, C, 5.5, 6.0, LC["oak"])
for t in ((-C + T, -.12, .1, C - T) if which == "wagner" else (-C + T, -.2, .02, .24, C - T)): long_(t - T, t + T, 1.1, E, LC["oak"])
# gable wall, behind it the underside of the thatch at the far eaves
area([(A - o, C + f, ze), (M, C + f, R), (M, C, R), (A, C, E)], "#5f4429")
area([(A, C, 0), (B, C, 0), (B, C, E), (M, C, R), (A, C, E)], GC["loam"]); gable(A, B, 0, 1.1, GC["stone"]); gable(A, B, 1.1, 1.6, GC["oak"])
beam = 8.0 if which == "wagner" else 7.0
for s in (A + T, B - T): gable(s - T, s + T, 1.1, E, GC["oak"])
for s in (M - .1, M, M + .1): gable(s - T * .8, s + T * .8, beam, slope(s) - .8, GC["oak"])
gable(A + (.04 if which == "wagner" else 0), B - (.04 if which == "wagner" else 0), beam, beam + .5, GC["oak"])
if which == "wagner":
    a, b = M - .165, M + .165                    # work gate 8 units high, one leaf shut, the other folded inwards
    gable(A, B, 0, 8, GC["oak"]); gable(a, b, 0, 7.7, DARK); gable(a, M, 0, 7.7, GC["door"])
    long_(.19, .27, 2.4, 4.8, LC["door"])        # small shut hatch
    s, back, front = .20, -C, .04                # lean-to: depth, far and near end
    area([(B, back, 0), (B, front, 0), (B, front, 6), (B, back, 6)], "#4a382a")
    def wheel(l, r, g):                          # cart wheel leaning at the wall
        ring = lambda q: [(g, l + q * math.cos(i * math.pi / 24) / 16, r + q * math.sin(i * math.pi / 24)) for i in range(48)]
        area(ring(r), "#a57b4e"); area(ring(r - .45), "#4a382a")
        for i in range(4):
            x, y = math.cos(i * math.pi / 4 + .3) * (r - .3), math.sin(i * math.pi / 4 + .3) * (r - .3); n = .16
            area([(g, l + (x - y / r * n) / 16, r + y + x / r * n), (g, l + (x + y / r * n) / 16, r + y - x / r * n), (g, l - (x - y / r * n) / 16, r - y - x / r * n), (g, l - (x + y / r * n) / 16, r - y + x / r * n)], "#a57b4e")
        area(ring(.55), "#94683f")
    wheel(-.23, 2.0, B + .06); wheel(-.08, 1.7, B + .1)
    for t in (back + .02, front - .02): area([(B + s, t - T, 0), (B + s, t + T, 0), (B + s, t + T, 4.6), (B + s, t - T, 4.6)], LC["oak"])
    area([(B + s, back, 4.1), (B + s, front, 4.1), (B + s, front, 4.6), (B + s, back, 4.6)], LC["oak"])
    area([(B, front + .03, 6.3), (B, back - f, 6.3), (B + s + .04, back - f, 4.3), (B + s + .04, front + .03, 4.3)], "#7d5932")
    area([(B, front + .03, 7.2), (B, back - f, 7.2), (B + s + .04, back - f, 5.1), (B + s + .04, front + .03, 5.1)], "#8f683f")
    area([(B + s + .04, front + .03, 4.3), (B + s + .04, back - f, 4.3), (B + s + .04, back - f, 5.1), (B + s + .04, front + .03, 5.1)], "#7d5932")
    area([(B, front + .03, 6.3), (B + s + .04, front + .03, 4.3), (B + s + .04, front + .03, 5.1), (B, front + .03, 7.2)], "#a57b4e")
else:
    long_(.075, .19, 0, 5.5, LC["door"])         # door 5.5 units, foot on the ground
    long_(-.17, -.01, 2.6, 5.5, DARK)            # work hatch and its lifted shutter
    area([(B, -.175, 5.5), (B, -.005, 5.5), (B + .08, -.005, 5.2), (B + .08, -.175, 5.2)], "#94683f")
    long_(.285, .365, 2.4, 4.8, LC["door"])      # small shut hatch
    gable(M - .045, M + .045, 7.5, 9.6, GC["door"])                         # shut loft hatch
    gable(M + .05, M + .13, 2.4, 4.8, GC["door"])
# thatch: slope with overhang, its thickness at the eaves and along the gable
area([(B + o, C + f, ze), (B + o, -C - f, ze), (B + o, -C - f, ze + k), (B + o, C + f, ze + k)], "#7d5932")
area([(B + o, C + f, ze + k), (B + o, -C - f, ze + k), (M, -C - f, R + k), (M, C + f, R + k)], "#986f45")
for s in (B + o, A - o): area([(s, C + f, ze), (s, C + f, ze + k), (M, C + f, R + k), (M, C + f, R)], "#8a6238" if SWAP else "#a57b4e")
im = im.resize((W, H), Image.LANCZOS); im.save(out)
x0, _, x1, _ = ImageChops.difference(im, Image.new("RGB", im.size, "#808080")).getbbox(); print(which, "Breite %.1f Einheiten, Registerbreite %.1f" % ((x1 - x0) / K, (x1 - x0) / K / 1.15))
